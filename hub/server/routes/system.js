// Platform config/sync, online lookups, CyberChef updater, notes.
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import AdmZip from 'adm-zip'
import { fetch } from 'undici'
import { DATA_DIR } from '../db.js'
import { publicStatus, setConfig, testConnection, syncNow } from '../platforms/index.js'
import { noteText, NOTE_NAME_RE } from '../yjs.js'

export const platform = express.Router()

platform.get('/', (req, res) => res.json(publicStatus()))

platform.put('/', (req, res) => {
  try { res.json(setConfig(req.body || {})) } catch (e) { res.status(400).json({ error: e.message }) }
})

platform.post('/test', async (req, res) => {
  try { res.json(await testConnection()) } catch (e) { res.json({ ok: false, message: e.message }) }
})

platform.post('/sync', async (req, res) => res.json(await syncNow()))

// ---------- online lookups (the venue internet may be flaky; everything degrades gracefully) ----------

export const online = express.Router()
let netCache = { at: 0, ok: null }

export async function internetUp() {
  if (Date.now() - netCache.at < 30_000) return netCache.ok
  let ok = false
  try {
    const r = await fetch('https://1.1.1.1/cdn-cgi/trace', { signal: AbortSignal.timeout(3000) })
    ok = r.ok
  } catch {}
  netCache = { at: Date.now(), ok }
  return ok
}

online.get('/status', async (req, res) => res.json({ internet: await internetUp() }))

online.get('/factordb', async (req, res) => {
  const n = String(req.query.n || '').trim()
  if (!/^\d+$/.test(n)) return res.status(400).json({ error: 'n must be a decimal integer' })
  try {
    const r = await fetch(`http://factordb.com/api?query=${n}`, { signal: AbortSignal.timeout(8000) })
    const j = await r.json()
    // status: C composite (no factors known), CF partially factored, FF fully factored, P prime, PRP, U unknown
    res.json({ status: j.status, factors: (j.factors || []).map(([f, e]) => ({ factor: String(f), exp: e })) })
  } catch (e) {
    res.status(502).json({ error: 'factordb unreachable: ' + e.message })
  }
})

// ---------- CyberChef ----------

export const CYBERCHEF_DATA_DIR = path.join(DATA_DIR, 'cyberchef')
export const cyberchef = express.Router()

function versionOf(dir) {
  try { return fs.readFileSync(path.join(dir, 'VERSION'), 'utf8').trim() } catch { return null }
}

cyberchef.get('/version', (req, res) => {
  const bundled = path.resolve('cyberchef')
  res.json({ updated: versionOf(CYBERCHEF_DATA_DIR), bundled: versionOf(bundled) })
})

cyberchef.post('/update', async (req, res) => {
  try {
    const rel = await (await fetch('https://api.github.com/repos/gchq/CyberChef/releases/latest', {
      headers: { 'User-Agent': 'ctf-hub', Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000),
    })).json()
    const asset = (rel.assets || []).find((a) => a.name.endsWith('.zip'))
    if (!asset) throw new Error('No zip asset in latest release')
    const zipRes = await fetch(asset.browser_download_url, { signal: AbortSignal.timeout(180000) })
    if (!zipRes.ok) throw new Error(`download HTTP ${zipRes.status}`)
    const zip = new AdmZip(Buffer.from(await zipRes.arrayBuffer()))
    const tmp = CYBERCHEF_DATA_DIR + '.new'
    fs.rmSync(tmp, { recursive: true, force: true })
    zip.extractAllTo(tmp, true)
    const html = fs.readdirSync(tmp).find((f) => /^CyberChef.*\.html$/.test(f))
    if (!html) throw new Error('CyberChef html not found in zip')
    fs.renameSync(path.join(tmp, html), path.join(tmp, 'index.html'))
    fs.writeFileSync(path.join(tmp, 'VERSION'), rel.tag_name || asset.name)
    fs.rmSync(CYBERCHEF_DATA_DIR, { recursive: true, force: true })
    fs.renameSync(tmp, CYBERCHEF_DATA_DIR)
    res.json({ ok: true, version: rel.tag_name })
  } catch (e) {
    res.status(502).json({ error: 'Update failed (internet needed): ' + e.message })
  }
})

// ---------- notes ----------

export const notes = express.Router()
notes.get('/:name', (req, res) => {
  if (!NOTE_NAME_RE.test(req.params.name)) return res.status(400).json({ error: 'bad name' })
  res.json({ text: noteText(req.params.name) })
})
