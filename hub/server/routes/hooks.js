// Request catcher: public /hook/<id>/... endpoints that log every request and broadcast it live.
import crypto from 'node:crypto'
import express from 'express'
import { all, get, run, now } from '../db.js'
import { emit } from '../realtime.js'

const MAX_REQUESTS_PER_HOOK = 500

export const hookCatcher = express.Router()

hookCatcher.all(['/:id', '/:id/*'], express.raw({ type: () => true, limit: '5mb' }), (req, res) => {
  const hook = get('SELECT * FROM hooks WHERE id = ?', req.params.id)
  if (!hook) return res.status(404).send('not found')
  const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0)
  const bodyText = body.includes(0) ? 'base64:' + body.toString('base64') : body.toString('utf8')
  const info = run(
    'INSERT INTO hook_requests(hook_id, method, url, headers, body, ip, created_at) VALUES(?,?,?,?,?,?,?)',
    hook.id, req.method, req.originalUrl, JSON.stringify(req.headers), bodyText, req.socket.remoteAddress || '', now()
  )
  run(`DELETE FROM hook_requests WHERE hook_id = ? AND id NOT IN
       (SELECT id FROM hook_requests WHERE hook_id = ? ORDER BY id DESC LIMIT ${MAX_REQUESTS_PER_HOOK})`, hook.id, hook.id)
  emit('hookreq', get('SELECT * FROM hook_requests WHERE id = ?', Number(info.lastInsertRowid)))

  res.set({
    'Access-Control-Allow-Origin': req.headers.origin || '*',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': '*',
    'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || '*',
    // Hosted payloads run in an opaque origin so they can never reach the hub API.
    'Content-Security-Policy': 'sandbox allow-scripts allow-forms allow-popups allow-modals allow-top-navigation',
    'Content-Type': hook.resp_type || 'text/plain',
  })
  res.status(hook.resp_status || 200).send(hook.resp_body ?? 'ok')
})

export const hooksApi = express.Router()

hooksApi.get('/', (req, res) => {
  res.json(all(`SELECT h.*, (SELECT COUNT(*) FROM hook_requests r WHERE r.hook_id = h.id) AS count
                FROM hooks h ORDER BY created_at DESC`))
})

hooksApi.post('/', (req, res) => {
  const id = crypto.randomBytes(5).toString('hex')
  run('INSERT INTO hooks(id, label, created_by, created_at) VALUES(?,?,?,?)',
    id, String(req.body?.label || 'hook').slice(0, 80), req.user, now())
  const row = get('SELECT * FROM hooks WHERE id = ?', id)
  emit('hook', row)
  res.json(row)
})

hooksApi.patch('/:id', (req, res) => {
  const h = get('SELECT * FROM hooks WHERE id = ?', req.params.id)
  if (!h) return res.status(404).json({ error: 'not found' })
  const b = req.body || {}
  run('UPDATE hooks SET label = ?, resp_status = ?, resp_type = ?, resp_body = ? WHERE id = ?',
    'label' in b ? String(b.label).slice(0, 80) : h.label,
    'resp_status' in b ? Math.min(Math.max(Number(b.resp_status) || 200, 100), 599) : h.resp_status,
    'resp_type' in b ? String(b.resp_type).slice(0, 100) : h.resp_type,
    'resp_body' in b ? String(b.resp_body).slice(0, 1_000_000) : h.resp_body,
    h.id)
  const row = get('SELECT * FROM hooks WHERE id = ?', h.id)
  emit('hook', row)
  res.json(row)
})

hooksApi.delete('/:id', (req, res) => {
  run('DELETE FROM hook_requests WHERE hook_id = ?', req.params.id)
  run('DELETE FROM hooks WHERE id = ?', req.params.id)
  emit('hook:del', req.params.id)
  res.json({ ok: true })
})

hooksApi.get('/:id/requests', (req, res) => {
  res.json(all('SELECT * FROM hook_requests WHERE hook_id = ? ORDER BY id DESC LIMIT 200', req.params.id))
})

hooksApi.delete('/:id/requests', (req, res) => {
  run('DELETE FROM hook_requests WHERE hook_id = ?', req.params.id)
  res.json({ ok: true })
})
