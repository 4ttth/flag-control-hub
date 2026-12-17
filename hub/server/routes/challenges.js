import express from 'express'
import { all } from '../db.js'
import { getChal, listChals, insertChal, updateChal, deleteChal, STATUSES } from '../models.js'
import { postMessage } from '../realtime.js'
import { submitFlag } from '../platforms/index.js'
import { noteText } from '../yjs.js'

const r = express.Router()

r.get('/', (req, res) => res.json(listChals()))

r.post('/', (req, res) => {
  const { name, category, points, description, connection_info, tags } = req.body || {}
  if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name required' })
  const chal = insertChal({
    name: name.trim(), category: (category || 'misc').trim(), points: Number(points) || 0,
    description: description || '', connection_info: connection_info || '',
    tags: Array.isArray(tags) ? tags : [],
  })
  postMessage({ kind: 'new', content: `${req.user} added challenge **${chal.name}** (${chal.category})`, challengeId: chal.id })
  res.json(chal)
})

/**
 * Bulk import. Accepts either a JSON array of {name, category, points, description, connection_info}
 * or one challenge per line: "category | name | points | description".
 */
r.post('/bulk', (req, res) => {
  const text = String(req.body?.text || '').trim()
  let items = []
  if (text.startsWith('[')) {
    try { items = JSON.parse(text) } catch (e) { return res.status(400).json({ error: 'Invalid JSON: ' + e.message }) }
  } else {
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim() || line.trim().startsWith('#')) continue
      const parts = line.split('|').map((s) => s.trim())
      if (parts.length === 1) items.push({ name: parts[0] })
      else items.push({ category: parts[0], name: parts[1], points: parts[2], description: parts.slice(3).join(' | ') })
    }
  }
  const created = []
  for (const it of items) {
    if (!it?.name) continue
    created.push(insertChal({
      name: String(it.name), category: String(it.category || 'misc'), points: Number(it.points ?? it.value) || 0,
      description: String(it.description || ''), connection_info: String(it.connection_info || ''),
    }))
  }
  if (created.length) postMessage({ kind: 'new', content: `${req.user} imported ${created.length} challenge(s)` })
  res.json({ created: created.length })
})

r.get('/export/writeups', (req, res) => {
  const chals = listChals()
  let md = `# Writeups\n\n_Exported ${new Date().toISOString()}_\n\n`
  for (const c of chals) {
    const notes = noteText(`chal-${c.id}`).trim()
    if (!notes && c.status !== 'solved') continue
    md += `---\n\n## ${c.name}\n\n**Category:** ${c.category} · **Points:** ${c.points} · **Status:** ${c.status}`
    if (c.solved_by) md += ` · **Solved by:** ${c.solved_by}`
    md += '\n\n'
    if (c.flag) md += `**Flag:** \`${c.flag}\`\n\n`
    if (c.description) md += `### Description\n\n${c.description.trim()}\n\n`
    if (notes) md += `### Notes\n\n${notes}\n\n`
  }
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
  res.setHeader('Content-Disposition', 'attachment; filename="writeups.md"')
  res.send(md)
})

r.get('/:id', (req, res) => {
  const chal = getChal(req.params.id)
  if (!chal) return res.status(404).json({ error: 'not found' })
  res.json(chal)
})

r.patch('/:id', (req, res) => {
  const body = { ...(req.body || {}) }
  if (body.status && !STATUSES.includes(body.status)) return res.status(400).json({ error: 'bad status' })
  if ('points' in body) body.points = Number(body.points) || 0
  if (body.status === 'solved') body.solved_by = req.user
  const chal = updateChal(req.params.id, body, req.user)
  if (!chal) return res.status(404).json({ error: 'not found' })
  res.json(chal)
})

r.delete('/:id', (req, res) => {
  const chal = getChal(req.params.id)
  if (!chal) return res.status(404).json({ error: 'not found' })
  deleteChal(chal.id)
  postMessage({ kind: 'system', content: `${req.user} deleted challenge **${chal.name}**` })
  res.json({ ok: true })
})

/** Toggle the current user in the assignee list. */
r.post('/:id/join', (req, res) => {
  const chal = getChal(req.params.id)
  if (!chal) return res.status(404).json({ error: 'not found' })
  const set = new Set(chal.assignees)
  const joining = !set.has(req.user)
  joining ? set.add(req.user) : set.delete(req.user)
  const patch = { assignees: [...set] }
  if (joining && chal.status === 'todo') patch.status = 'working'
  if (!set.size && chal.status === 'working') patch.status = 'todo'
  const updated = updateChal(chal.id, patch, req.user)
  postMessage({ kind: 'system', content: `${req.user} ${joining ? 'is working on' : 'left'} **${chal.name}**`, challengeId: chal.id })
  res.json(updated)
})

r.post('/:id/help', (req, res) => {
  const chal = getChal(req.params.id)
  if (!chal) return res.status(404).json({ error: 'not found' })
  const note = String(req.body?.message || '').slice(0, 500)
  postMessage({ author: req.user, kind: 'help', content: `🆘 ${req.user} needs help on **${chal.name}**${note ? ': ' + note : ''}`, challengeId: chal.id })
  res.json({ ok: true })
})

r.get('/:id/submissions', (req, res) => {
  res.json(all('SELECT * FROM submissions WHERE challenge_id = ? ORDER BY id DESC LIMIT 100', Number(req.params.id)))
})

r.post('/:id/submit', async (req, res) => {
  const chal = getChal(req.params.id)
  if (!chal) return res.status(404).json({ error: 'not found' })
  const flag = String(req.body?.flag || '').trim()
  if (!flag) return res.status(400).json({ error: 'flag required' })
  try {
    res.json(await submitFlag(chal, flag, req.user))
  } catch (e) {
    res.status(502).json({ error: e.message })
  }
})

export default r
