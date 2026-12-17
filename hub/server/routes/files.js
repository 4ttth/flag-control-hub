import fs from 'node:fs'
import express from 'express'
import multer from 'multer'
import { all, get, TMP_DIR } from '../db.js'
import { getChal, chalDir, uniqueRelPath, absPath, registerFile, deleteFile } from '../models.js'
import { postMessage } from '../realtime.js'

const upload = multer({ dest: TMP_DIR, limits: { fileSize: 4 * 1024 ** 3, files: 50 } })
const r = express.Router()

r.get('/', (req, res) => {
  if (req.query.challenge_id) {
    return res.json(all('SELECT * FROM files WHERE challenge_id = ? ORDER BY id DESC', Number(req.query.challenge_id)))
  }
  res.json(all('SELECT * FROM files ORDER BY id DESC'))
})

r.post('/', upload.array('files'), (req, res) => {
  const chal = req.body.challenge_id ? getChal(req.body.challenge_id) : null
  const dir = chalDir(chal)
  const out = []
  for (const f of req.files || []) {
    // multer gives latin1-decoded names; recover UTF-8.
    const name = Buffer.from(f.originalname, 'latin1').toString('utf8')
    const relPath = uniqueRelPath(dir, name)
    fs.renameSync(f.path, absPath(relPath))
    out.push(registerFile({ challengeId: chal?.id ?? null, name: relPath.split('/').pop(), relPath, uploadedBy: req.user }))
  }
  if (out.length && req.body.announce !== '0') {
    postMessage({
      kind: 'system',
      content: `${req.user} uploaded ${out.map((f) => '`' + f.name + '`').join(', ')}${chal ? ` to **${chal.name}**` : ''}`,
      challengeId: chal?.id ?? null,
    })
  }
  res.json(out)
})

const findFile = (id) => get('SELECT * FROM files WHERE id = ?', Number(id))

r.get('/:id/download', (req, res) => {
  const f = findFile(req.params.id)
  if (!f) return res.status(404).json({ error: 'not found' })
  res.download(absPath(f.rel_path), f.name)
})

/** Inline view in a sandboxed origin so hostile challenge HTML/SVG cannot touch the hub. */
r.get('/:id/view', (req, res) => {
  const f = findFile(req.params.id)
  if (!f) return res.status(404).json({ error: 'not found' })
  res.setHeader('Content-Security-Policy', 'sandbox')
  res.sendFile(absPath(f.rel_path))
})

/** First N bytes (base64) for the hex/text preview. */
r.get('/:id/head', (req, res) => {
  const f = findFile(req.params.id)
  if (!f) return res.status(404).json({ error: 'not found' })
  const n = Math.min(Number(req.query.bytes) || 4096, 65536)
  const fd = fs.openSync(absPath(f.rel_path), 'r')
  try {
    const buf = Buffer.alloc(n)
    const read = fs.readSync(fd, buf, 0, n, 0)
    res.json({ size: f.size, data: buf.subarray(0, read).toString('base64') })
  } finally { fs.closeSync(fd) }
})

r.delete('/:id', (req, res) => {
  if (!deleteFile(req.params.id)) return res.status(404).json({ error: 'not found' })
  res.json({ ok: true })
})

export default r
