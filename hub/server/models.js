import fs from 'node:fs'
import path from 'node:path'
import { all, get, run, now, FILES_DIR, getSetting } from './db.js'
import { emit, postMessage } from './realtime.js'

export const STATUSES = ['todo', 'working', 'stuck', 'solved']
const JSON_FIELDS = ['tags', 'hints', 'remote_files', 'assignees']

export function parseChal(row) {
  if (!row) return null
  const out = { ...row }
  for (const f of JSON_FIELDS) {
    try { out[f] = JSON.parse(row[f] || '[]') } catch { out[f] = [] }
  }
  return out
}

export const getChal = (id) => parseChal(get('SELECT * FROM challenges WHERE id = ?', Number(id)))
export const listChals = () => all('SELECT * FROM challenges ORDER BY category, points, name').map(parseChal)

export function insertChal(fields) {
  const f = {
    source: 'manual', remote_id: null, name: 'untitled', category: 'misc', points: 0,
    description: '', connection_info: '', tags: [], hints: [], remote_files: [], solves: 0,
    status: 'todo', priority: 0, assignees: [], flag: null, solved_by: null, solved_at: null,
    ...fields,
  }
  const t = now()
  const info = run(
    `INSERT INTO challenges(source, remote_id, name, category, points, description, connection_info,
      tags, hints, remote_files, solves, status, priority, assignees, flag, solved_by, solved_at, created_at, updated_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    f.source, f.remote_id, String(f.name).slice(0, 200), String(f.category || 'misc').slice(0, 60),
    Number(f.points) || 0, f.description || '', f.connection_info || '',
    JSON.stringify(f.tags), JSON.stringify(f.hints), JSON.stringify(f.remote_files),
    Number(f.solves) || 0, f.status, f.priority, JSON.stringify(f.assignees), f.flag, f.solved_by, f.solved_at, t, t
  )
  const chal = getChal(Number(info.lastInsertRowid))
  emit('chal', chal)
  return chal
}

const EDITABLE = ['name', 'category', 'points', 'description', 'connection_info', 'tags', 'hints',
  'remote_files', 'solves', 'status', 'priority', 'assignees', 'flag', 'solved_by', 'solved_at']

/**
 * Update a challenge, broadcast it, and post activity messages for status changes.
 * `actor` is the nickname responsible (or 'platform').
 */
export function updateChal(id, patch, actor = 'system') {
  const cur = getChal(id)
  if (!cur) return null
  const changes = {}
  for (const k of EDITABLE) {
    if (!(k in patch)) continue
    let v = patch[k]
    if (k === 'status' && !STATUSES.includes(v)) continue
    if (JSON.stringify(v) === JSON.stringify(cur[k])) continue
    changes[k] = v
  }
  if (changes.status === 'solved' && cur.status !== 'solved') {
    changes.solved_by = changes.solved_by || actor
    changes.solved_at = changes.solved_at || now()
  } else if (changes.status && changes.status !== 'solved' && cur.status === 'solved') {
    changes.solved_by = null
    changes.solved_at = null
  }
  const keys = Object.keys(changes)
  if (!keys.length) return cur
  const sets = keys.map((k) => `${k} = ?`).join(', ')
  const vals = keys.map((k) => (JSON_FIELDS.includes(k) ? JSON.stringify(changes[k]) : changes[k]))
  run(`UPDATE challenges SET ${sets}, updated_at = ? WHERE id = ?`, ...vals, now(), cur.id)
  const chal = getChal(cur.id)
  emit('chal', chal)

  if (changes.status === 'solved') {
    postMessage({ kind: 'solve', content: `🚩 ${chal.solved_by} solved **${chal.name}** (${chal.category}, ${chal.points} pts)`, challengeId: chal.id })
  } else if (changes.status === 'stuck') {
    postMessage({ kind: 'system', content: `${actor} marked **${chal.name}** as stuck`, challengeId: chal.id })
  }
  return chal
}

export function deleteChal(id) {
  const chal = getChal(id)
  if (!chal) return false
  for (const f of all('SELECT * FROM files WHERE challenge_id = ?', chal.id)) deleteFile(f.id)
  run('DELETE FROM challenges WHERE id = ?', chal.id)
  run('DELETE FROM submissions WHERE challenge_id = ?', chal.id)
  run('UPDATE clips SET challenge_id = NULL WHERE challenge_id = ?', chal.id)
  run('DELETE FROM notes WHERE name = ?', `chal-${chal.id}`)
  emit('chal:del', chal.id)
  return true
}

// ---------- files ----------

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'x'

export function safeName(name) {
  const base = path.basename(String(name || 'file')).replace(/[\x00-\x1f<>:"/\\|?*]+/g, '_').replace(/^\.+/, '_')
  return base.slice(0, 180) || 'file'
}

export function chalDir(chal) {
  return chal ? `${chal.id}-${slug(chal.name)}` : 'shared'
}

/** Pick a relative path inside FILES_DIR that does not exist yet. */
export function uniqueRelPath(dir, name) {
  const clean = safeName(name)
  fs.mkdirSync(path.join(FILES_DIR, dir), { recursive: true })
  const ext = path.extname(clean)
  const stem = clean.slice(0, clean.length - ext.length)
  let candidate = clean
  for (let i = 1; fs.existsSync(path.join(FILES_DIR, dir, candidate)); i++) candidate = `${stem}_${i}${ext}`
  return `${dir}/${candidate}`
}

export function absPath(relPath) {
  const p = path.resolve(FILES_DIR, relPath)
  if (!p.startsWith(path.resolve(FILES_DIR) + path.sep)) throw new Error('bad path')
  return p
}

export function registerFile({ challengeId = null, name, relPath, uploadedBy, source = 'upload', originUrl = null }) {
  const size = fs.statSync(absPath(relPath)).size
  const info = run(
    'INSERT INTO files(challenge_id, name, rel_path, size, uploaded_by, source, origin_url, created_at) VALUES(?,?,?,?,?,?,?,?)',
    challengeId, name, relPath, size, uploadedBy, source, originUrl, now()
  )
  const row = get('SELECT * FROM files WHERE id = ?', Number(info.lastInsertRowid))
  emit('file', row)
  return row
}

export function deleteFile(id) {
  const f = get('SELECT * FROM files WHERE id = ?', Number(id))
  if (!f) return false
  try { fs.rmSync(absPath(f.rel_path), { force: true }) } catch {}
  run('DELETE FROM files WHERE id = ?', f.id)
  emit('file:del', f.id)
  return true
}

export function flagRegex() {
  const src = getSetting('flag_regex') || '[A-Za-z0-9_]{2,20}\\{[^}\\s]{2,200}\\}'
  try { return new RegExp(src, 'g') } catch { return /[A-Za-z0-9_]{2,20}\{[^}\s]{2,200}\}/g }
}
