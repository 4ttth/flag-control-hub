// Activity captured by the browser extension on the CTF platform: flag submissions, challenge views, hint unlocks.
// Teammates submit on the platform with their own accounts; the hub only records what happened.
import express from 'express'
import { db, all, get, run, now } from './db.js'
import { emit, postMessage } from './realtime.js'
import { getChal, insertChal, updateChal } from './models.js'
import { getConfig } from './platforms/index.js'

db.exec(`
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'submit',          -- submit | view | unlock
  nick TEXT, challenge_id INTEGER, remote_id TEXT,
  submission TEXT, status TEXT, message TEXT,
  page_origin TEXT, created_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_attempts_chal ON attempts(challenge_id);
CREATE INDEX IF NOT EXISTS idx_attempts_remote ON attempts(remote_id);
`)

const clean = (v, n = 2000) => (v == null ? null : String(v).slice(0, n))
const normFlag = (s) => String(s || '').trim()

/** Find the hub's copy of a platform challenge, or create a placeholder from what the page showed. */
export function resolveChallenge({ remote_id, name, category }) {
  const type = getConfig().type === 'manual' ? 'ctfd' : getConfig().type
  if (remote_id != null && remote_id !== '') {
    const row = get('SELECT id FROM challenges WHERE remote_id = ? AND source != ? ORDER BY source = ? DESC LIMIT 1', String(remote_id), 'manual', type)
    if (row) return getChal(row.id)
    return insertChal({
      source: type, remote_id: String(remote_id),
      name: clean(name, 200) || `Challenge #${remote_id}`, category: clean(category, 60) || 'uncategorized',
    })
  }
  return null
}

export const attemptsRouter = express.Router()

attemptsRouter.get('/', (req, res) => {
  const cid = req.query.challenge_id ? Number(req.query.challenge_id) : null
  const rows = cid
    ? all('SELECT * FROM attempts WHERE challenge_id = ? ORDER BY id DESC LIMIT 500', cid)
    : all('SELECT * FROM attempts ORDER BY id DESC LIMIT ?', Math.min(Number(req.query.limit) || 300, 2000))
  res.json(rows)
})

/** Before a submission: has the team already tried this, or already solved the challenge? */
attemptsRouter.get('/check', (req, res) => {
  const remoteId = clean(req.query.remote_id, 60)
  const submission = normFlag(req.query.submission)
  const chal = remoteId ? get('SELECT id, name, status, solved_by, solved_at FROM challenges WHERE remote_id = ? AND source != ?', remoteId, 'manual') : null
  const same = chal && submission
    ? all("SELECT nick, status, created_at FROM attempts WHERE kind = 'submit' AND challenge_id = ? AND submission = ? ORDER BY id DESC LIMIT 5", chal.id, submission)
    : []
  const elsewhere = submission
    ? all("SELECT a.nick, a.status, a.created_at, c.name FROM attempts a LEFT JOIN challenges c ON c.id = a.challenge_id WHERE a.kind = 'submit' AND a.submission = ? AND (a.challenge_id IS NOT ? ) ORDER BY a.id DESC LIMIT 5", submission, chal?.id ?? null)
    : []
  const tries = chal ? get("SELECT COUNT(*) n FROM attempts WHERE kind = 'submit' AND challenge_id = ?", chal.id).n : 0
  res.json({
    challenge: chal ? { id: chal.id, name: chal.name, solved: chal.status === 'solved', solved_by: chal.solved_by, solved_at: chal.solved_at } : null,
    same, elsewhere, tries,
  })
})

/** Record one event from the extension. */
attemptsRouter.post('/', (req, res) => {
  const b = req.body || {}
  const kind = ['submit', 'view', 'unlock'].includes(b.kind) ? b.kind : 'submit'
  const chal = resolveChallenge({ remote_id: b.remote_id, name: b.name, category: b.category })
  // Fill in a better name/category if the placeholder was created before the platform sync ran.
  if (chal && chal.name.startsWith('Challenge #') && b.name) updateChal(chal.id, { name: clean(b.name, 200) }, req.user)
  if (chal && chal.category === 'uncategorized' && b.category) updateChal(chal.id, { category: clean(b.category, 60) }, req.user)

  if (kind === 'view') {
    // Views are frequent: keep one per person per challenge per 10 minutes.
    const recent = chal && get("SELECT id FROM attempts WHERE kind = 'view' AND nick = ? AND challenge_id = ? AND created_at > ?", req.user, chal.id, now() - 600_000)
    if (recent) return res.json({ ok: true, deduped: true })
  }
  const info = run(
    'INSERT INTO attempts(kind, nick, challenge_id, remote_id, submission, status, message, page_origin, created_at) VALUES(?,?,?,?,?,?,?,?,?)',
    kind, req.user, chal?.id ?? null, clean(b.remote_id, 60), kind === 'submit' ? normFlag(b.submission).slice(0, 2000) : null,
    clean(b.status, 40), clean(b.message, 500), clean(b.origin, 200), now()
  )
  const row = get('SELECT * FROM attempts WHERE id = ?', Number(info.lastInsertRowid))
  emit('attempt', row)

  if (kind === 'submit' && chal) {
    if (b.status === 'correct') {
      updateChal(chal.id, { status: 'solved', flag: row.submission, solved_by: req.user }, req.user)
    } else if (b.status === 'already_solved' && chal.status !== 'solved') {
      updateChal(chal.id, { status: 'solved', solved_by: req.user }, req.user)
    } else if (chal.status === 'todo') {
      updateChal(chal.id, { status: 'working', assignees: [...new Set([...chal.assignees, req.user])] }, req.user)
    }
  }
  if (kind === 'unlock' && chal) {
    postMessage({ kind: 'system', content: `💡 ${req.user} unlocked a hint on **${chal.name}**`, challengeId: chal.id })
  }
  res.json(row)
})

attemptsRouter.delete('/:id', (req, res) => {
  run('DELETE FROM attempts WHERE id = ?', Number(req.params.id))
  emit('attempt:del', Number(req.params.id))
  res.json({ ok: true })
})
