// One-time archive of what each challenge links to: a headless Chromium opens every http(s) link found in the
// description and connection info ONCE (no link following), saves the rendered HTML, a screenshot, every
// resource the page loaded, and the list of outgoing links. Chromium closes when the batch is done.
// Archives live in /data/files/<challenge>/_archive/ (visible in the terminal), not in the hub UI.
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { db, all, get, run, now, FILES_DIR } from './db.js'
import { emit } from './realtime.js'
import { listChals, chalDir, safeName } from './models.js'
import { reachable } from './platforms/http.js'

db.exec(`
CREATE TABLE IF NOT EXISTS archive_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, challenge_id INTEGER, url TEXT, status TEXT, detail TEXT,
  dir TEXT, resources INTEGER DEFAULT 0, created_at INTEGER,
  UNIQUE(challenge_id, url)
);
`)

const state = { running: false, current: null, lastRun: null, lastError: null, available: null }
const MAX_RESOURCE = 50 * 1024 * 1024
const URL_RE = /\bhttps?:\/\/[^\s"'<>()\]\\`]+/gi

export function linksOf(chal) {
  const text = `${chal.description || ''}\n${chal.connection_info || ''}`
  const urls = new Set()
  for (const m of text.matchAll(URL_RE)) urls.add(m[0].replace(/[.,;:!?*_]+$/, ''))
  return [...urls].slice(0, 25)
}

async function loadChromium() {
  try {
    const { chromium } = await import('playwright-core')
    return chromium
  } catch (e) {
    state.available = false
    throw new Error('Playwright is not installed in this image (rebuild the hub image).')
  }
}

function resourcePath(base, url, i) {
  let u
  try { u = new URL(url) } catch { return path.join(base, 'resources', `res-${i}`) }
  const parts = [safeName(u.host), ...u.pathname.split('/').filter(Boolean).map(safeName)]
  if (!parts[parts.length - 1] || u.pathname.endsWith('/')) parts.push('index.html')
  if (u.search) parts[parts.length - 1] += '_' + safeName(u.search.slice(1)).slice(0, 40)
  return path.join(base, 'resources', ...parts)
}

async function archiveUrl(browser, chal, url, idx) {
  let host = 'link'
  try { host = new URL(url).host } catch {}
  const base = path.join(FILES_DIR, chalDir(chal), '_archive', `${String(idx).padStart(2, '0')}-${safeName(host)}`)
  fs.mkdirSync(base, { recursive: true })
  const context = await browser.newContext({ ignoreHTTPSErrors: true, acceptDownloads: true, viewport: { width: 1366, height: 900 } })
  const page = await context.newPage()
  let saved = 0
  const pending = []
  page.on('response', (res) => {
    pending.push((async () => {
      try {
        const body = await res.body()
        if (!body || body.length > MAX_RESOURCE) return
        const p = resourcePath(base, res.url(), saved)
        fs.mkdirSync(path.dirname(p), { recursive: true })
        fs.writeFileSync(fs.existsSync(p) ? `${p}_${saved}` : p, body)
        saved++
      } catch {}
    })())
  })
  page.on('download', (d) => {
    pending.push(d.saveAs(path.join(base, 'downloads', safeName(d.suggestedFilename()))).catch(() => {}))
  })
  try {
    const resp = await page.goto(reachable(url), { waitUntil: 'networkidle', timeout: 45_000 }).catch(async (e) => {
      if (/networkidle|Timeout/i.test(e.message)) return null // slow page: keep what loaded
      throw e
    })
    await page.waitForTimeout(1500)
    fs.writeFileSync(path.join(base, 'page.html'), await page.content())
    await page.screenshot({ path: path.join(base, 'screenshot.png'), fullPage: true, timeout: 20_000 }).catch(() => {})
    const links = await page.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.href))]).catch(() => [])
    fs.writeFileSync(path.join(base, 'links.txt'), links.join('\n'))
    await Promise.allSettled(pending)
    const info = { url, final_url: page.url(), status: resp?.status() ?? null, title: await page.title().catch(() => ''), saved_at: new Date().toISOString(), resources: saved, links: links.length }
    fs.writeFileSync(path.join(base, 'info.json'), JSON.stringify(info, null, 2))
    return { status: 'ok', detail: `HTTP ${info.status ?? '?'} · ${saved} resources · ${links.length} links`, dir: path.relative(FILES_DIR, base), resources: saved }
  } finally {
    await context.close().catch(() => {})
  }
}

/** Archive every link of every platform challenge that has not been archived yet. */
export async function archivePending({ challengeIds = null, retryFailed = false } = {}) {
  if (state.running) return status()
  const todo = []
  for (const chal of listChals()) {
    if (challengeIds && !challengeIds.includes(chal.id)) continue
    linksOf(chal).forEach((url, i) => {
      const done = get('SELECT status FROM archive_log WHERE challenge_id = ? AND url = ?', chal.id, url)
      if (!done || (retryFailed && done.status !== 'ok')) todo.push({ chal, url, idx: i + 1 })
    })
  }
  if (!todo.length) return status()
  state.running = true
  state.lastError = null
  emit('archive', status())
  let browser = null
  try {
    const chromium = await loadChromium()
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
    state.available = true
    for (const { chal, url, idx } of todo) {
      state.current = `${chal.name}: ${url}`
      emit('archive', status())
      let r
      try { r = await archiveUrl(browser, chal, url, idx) } catch (e) { r = { status: 'error', detail: e.message.split('\n')[0].slice(0, 300), dir: null, resources: 0 } }
      run(`INSERT INTO archive_log(challenge_id, url, status, detail, dir, resources, created_at) VALUES(?,?,?,?,?,?,?)
           ON CONFLICT(challenge_id, url) DO UPDATE SET status = excluded.status, detail = excluded.detail, dir = excluded.dir, resources = excluded.resources, created_at = excluded.created_at`,
      chal.id, url, r.status, r.detail, r.dir, r.resources, now())
    }
  } catch (e) {
    state.lastError = e.message
    console.warn('[archive]', e.message)
  } finally {
    await browser?.close().catch(() => {}) // Chromium closes as soon as the batch is done.
    state.running = false
    state.current = null
    state.lastRun = now()
    emit('archive', status())
  }
  return status()
}

export function status() {
  const counts = get("SELECT COUNT(*) total, SUM(status = 'ok') ok, SUM(status != 'ok') failed FROM archive_log")
  return { ...state, total: counts.total || 0, ok: counts.ok || 0, failed: counts.failed || 0 }
}

export const archiveRouter = express.Router()
archiveRouter.get('/', (req, res) => res.json({ ...status(), log: all('SELECT a.*, c.name FROM archive_log a LEFT JOIN challenges c ON c.id = a.challenge_id ORDER BY a.id DESC LIMIT 300') }))
archiveRouter.post('/run', (req, res) => { archivePending({ retryFailed: !!req.body?.retryFailed }).catch(() => {}); res.json(status()) })
