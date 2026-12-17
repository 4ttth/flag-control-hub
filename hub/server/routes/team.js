// Clipboard, settings and presence endpoints.
import express from 'express'
import { all, get, run, now, getSetting, setSetting } from '../db.js'
import { emit, presenceList } from '../realtime.js'

export const clips = express.Router()

clips.get('/', (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 300, 1000)
  res.json(all('SELECT * FROM clips ORDER BY pinned DESC, id DESC LIMIT ?', limit))
})

clips.post('/', (req, res) => {
  const { content = '', kind = 'text', title = '', file_id = null, challenge_id = null } = req.body || {}
  if (!String(content).trim() && !file_id) return res.status(400).json({ error: 'empty clip' })
  if (String(content).length > 2_000_000) return res.status(413).json({ error: 'clip too large (2 MB max) — upload it as a file' })
  const info = run(
    'INSERT INTO clips(author, kind, title, content, file_id, challenge_id, pinned, created_at) VALUES(?,?,?,?,?,?,0,?)',
    req.user, String(kind).slice(0, 20), String(title).slice(0, 200), String(content),
    file_id ? Number(file_id) : null, challenge_id ? Number(challenge_id) : null, now()
  )
  const row = get('SELECT * FROM clips WHERE id = ?', Number(info.lastInsertRowid))
  emit('clip', row)
  res.json(row)
})

clips.patch('/:id', (req, res) => {
  const cur = get('SELECT * FROM clips WHERE id = ?', Number(req.params.id))
  if (!cur) return res.status(404).json({ error: 'not found' })
  const b = req.body || {}
  run('UPDATE clips SET pinned = ?, title = ?, kind = ?, challenge_id = ? WHERE id = ?',
    'pinned' in b ? (b.pinned ? 1 : 0) : cur.pinned,
    'title' in b ? String(b.title).slice(0, 200) : cur.title,
    'kind' in b ? String(b.kind).slice(0, 20) : cur.kind,
    'challenge_id' in b ? (b.challenge_id ? Number(b.challenge_id) : null) : cur.challenge_id,
    cur.id)
  const row = get('SELECT * FROM clips WHERE id = ?', cur.id)
  emit('clip', row)
  res.json(row)
})

clips.delete('/:id', (req, res) => {
  run('DELETE FROM clips WHERE id = ?', Number(req.params.id))
  emit('clip:del', Number(req.params.id))
  res.json({ ok: true })
})

export const settings = express.Router()

const SETTINGS_KEYS = ['team_name', 'flag_regex', 'hub_public_url']

export function publicSettings() {
  return {
    team_name: getSetting('team_name', ''),
    flag_regex: getSetting('flag_regex', '[A-Za-z0-9_]{2,20}\\{[^}\\s]{2,200}\\}'),
    hub_public_url: getSetting('hub_public_url', ''),
  }
}

settings.get('/', (req, res) => res.json(publicSettings()))

settings.put('/', (req, res) => {
  const b = req.body || {}
  if ('flag_regex' in b) {
    try { new RegExp(b.flag_regex) } catch (e) { return res.status(400).json({ error: 'Invalid regex: ' + e.message }) }
  }
  for (const k of SETTINGS_KEYS) if (k in b) setSetting(k, String(b[k] ?? '').slice(0, 500))
  const s = publicSettings()
  emit('settings', s)
  res.json(s)
})

export const presence = express.Router()
presence.get('/', (req, res) => res.json(presenceList()))
