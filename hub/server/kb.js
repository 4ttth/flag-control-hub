// Offline knowledge base: full-text search (SQLite FTS5, BM25 ranking) over
//   kb/notes/**.md    researched technique notes (one result per "## " section)
//   kb/mirrors/**     shallow clones of open cheat-sheet / writeup repos
//   kb/local/**       the team's own PDFs, markdown and text files
//   saved pages       pages a teammate saved with the browser extension
// Plain keyword search only: no AI or embeddings (many events ban AI tools during play).
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { DatabaseSync } from 'node:sqlite'
import { DATA_DIR, now } from './db.js'
import { emit } from './realtime.js'

export const KB_DIR = path.resolve(process.env.KB_DIR || (fs.existsSync('/kb') ? '/kb' : path.join(process.cwd(), '..', 'kb')))
const SAVED_DIR = path.join(DATA_DIR, 'saved')
fs.mkdirSync(SAVED_DIR, { recursive: true })

const kdb = new DatabaseSync(path.join(DATA_DIR, 'kb.db'))
kdb.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS saved (
  id INTEGER PRIMARY KEY AUTOINCREMENT, url TEXT, title TEXT, text TEXT, nick TEXT, created_at INTEGER
);
`)
const FTS_SQL = `CREATE VIRTUAL TABLE IF NOT EXISTS kb USING fts5(
  title, heading, body, tags,
  source UNINDEXED, category UNINDEXED, path UNINDEXED, url UNINDEXED,
  tokenize = 'porter unicode61 remove_diacritics 2'
)`
kdb.exec(FTS_SQL)

const meta = (k) => kdb.prepare('SELECT value FROM meta WHERE key = ?').get(k)?.value ?? null
const setMeta = (k, v) => kdb.prepare('INSERT OR REPLACE INTO meta(key, value) VALUES(?, ?)').run(k, String(v))

const pendingNotes = new Set() // notes written while a full reindex was running
const state = { indexing: false, progress: '', docs: 0, lastIndexed: Number(meta('last_indexed')) || null, error: null }

// ---------- walking and splitting ----------

const TEXT_EXT = new Set(['.md', '.markdown', '.txt', '.yml', '.yaml', '.rst', '.adoc'])
const SKIP_DIRS = new Set(['.git', 'node_modules', '.github', 'zh', 'ja', 'ko', 'fr', 'es', 'de', 'ru', 'pt', 'it', 'tr', 'uk', 'ua', 'images', 'img', 'assets', 'static', 'vendor'])
const MAX_FILE = 3 * 1024 * 1024
const MAX_CHUNK = 7000

// Async on purpose: over Docker Desktop's Windows bind mount every file call is slow, and
// synchronous walking froze the whole server for minutes at startup.
async function* walk(dir) {
  let entries = []
  try { entries = await fs.promises.readdir(dir, { withFileTypes: true }) } catch { return }
  for (const e of entries) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name.toLowerCase())) yield* walk(p) }
    else if (e.isFile()) yield p
  }
}

async function signature() {
  let n = 0, t = 0
  // Mirrors hold tens of thousands of files: compare only each repo's top folder (a re-clone changes it).
  try {
    for (const e of await fs.promises.readdir(path.join(KB_DIR, 'mirrors'), { withFileTypes: true })) {
      const s = await fs.promises.stat(path.join(KB_DIR, 'mirrors', e.name)); n++; t += Math.floor(s.mtimeMs / 1000)
    }
  } catch {}
  for (const sub of ['notes', 'local']) {
    for await (const p of walk(path.join(KB_DIR, sub))) {
      try { const s = await fs.promises.stat(p); n++; t += Math.floor(s.mtimeMs / 1000) + s.size } catch {}
    }
  }
  return `${n}:${t}:v3`
}

function frontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!m) return { fm: {}, body: text }
  const fm = {}
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':')
    if (i > 0) fm[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim().replace(/^\[|\]$/g, '')
  }
  return { fm, body: text.slice(m[0].length) }
}

/** Split markdown into sections at headings (level <= maxLevel), keeping the heading path. */
function splitMarkdown(body, maxLevel = 3) {
  const out = []
  const stack = []
  let cur = { heading: '', lines: [] }
  let inFence = false
  const flush = () => {
    const text = cur.lines.join('\n').trim()
    if (text || cur.heading) out.push({ heading: cur.heading, body: text })
  }
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence
    const m = !inFence && line.match(/^(#{1,6})\s+(.*)$/)
    if (m && m[1].length <= maxLevel) {
      flush()
      const level = m[1].length
      stack.length = level - 1
      stack[level - 1] = m[2].replace(/[#*`]/g, '').trim()
      cur = { heading: stack.filter(Boolean).join(' › '), lines: [] }
    } else {
      cur.lines.push(line)
    }
  }
  flush()
  // Very long sections are split so a result points at the right place.
  const final = []
  for (const s of out) {
    if (s.body.length <= MAX_CHUNK) { final.push(s); continue }
    const parts = s.body.split(/\n{2,}/)
    let buf = ''
    let n = 1
    for (const p of parts) {
      if (buf && buf.length + p.length > MAX_CHUNK) { final.push({ heading: `${s.heading} (${n++})`, body: buf }); buf = '' }
      buf += (buf ? '\n\n' : '') + p
    }
    if (buf) final.push({ heading: n > 1 ? `${s.heading} (${n})` : s.heading, body: buf })
  }
  return final
}

const CAT_HINTS = [
  [/osint|recon|dork|geoint|socmint/i, 'osint'], [/steg|image|audio|exif|lsb/i, 'stego'],
  [/forens|pcap|wireshark|network|memory|volatil|disk|dfir|log/i, 'forensics'],
  [/web|sql|xss|ssti|ssrf|lfi|jwt|xxe|csrf|deserial|upload|graphql|php|api/i, 'web'],
  [/crypt|rsa|cipher|hash|xor|aes/i, 'crypto'], [/reverse|rev|ghidra|assembly|malware/i, 'rev'],
  [/pwn|exploit|heap|rop|buffer|format.string|binary/i, 'pwn'],
  [/privesc|privilege|linux|windows|active.directory|gtfo|lolbas|shell/i, 'system'],
]
const guessCategory = (s) => CAT_HINTS.find(([re]) => re.test(s))?.[1] || 'misc'

function githubUrl(rel) {
  // mirrors/<owner>_<repo>/<path> -> https://github.com/<owner>/<repo>/blob/HEAD/<path>
  const [, dir, ...rest] = rel.split('/')
  const i = dir.indexOf('_')
  if (i < 0) return ''
  return `https://github.com/${dir.slice(0, i)}/${dir.slice(i + 1)}/blob/HEAD/${rest.map(encodeURIComponent).join('/')}`
}

let pdfjs = null
async function pdfText(file) {
  if (!pdfjs) {
    try { pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs') } catch (e) { console.warn('[kb] pdfjs unavailable:', e.message); return [] }
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(fs.readFileSync(file)), isEvalSupported: false, useSystemFonts: false, verbosity: 0 }).promise
  const pages = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const tc = await page.getTextContent()
    let text = ''
    let lastY = null
    for (const it of tc.items) {
      const y = it.transform?.[5]
      if (lastY !== null && Math.abs(y - lastY) > 2) text += '\n'
      text += it.str + (it.hasEOL ? '\n' : ' ')
      lastY = y
    }
    pages.push(text.replace(/[ \t]+/g, ' ').trim())
  }
  await doc.destroy()
  return pages
}

// ---------- indexing ----------

const tick = () => new Promise((r) => setImmediate(r))

export async function reindex({ force = false } = {}) {
  if (state.indexing) return status()
  const sig = await signature()
  if (!force && sig === meta('signature') && Number(meta('docs')) > 0) { state.docs = Number(meta('docs')); return status() }
  state.indexing = true
  state.error = null
  emit('kb', status())
  const ins = () => kdb.prepare('INSERT INTO kb(title, heading, body, tags, source, category, path, url) VALUES(?,?,?,?,?,?,?,?)')
  let count = 0
  try {
    kdb.exec('DROP TABLE IF EXISTS kb')
    kdb.exec(FTS_SQL)
    const stmt = ins()
    let batch = 0
    const add = (row) => {
      if (batch === 0) kdb.exec('BEGIN')
      stmt.run(row.title || '', row.heading || '', row.body || '', row.tags || '', row.source, row.category || 'misc', row.path || '', row.url || '')
      count++
      if (++batch >= 500) { kdb.exec('COMMIT'); batch = 0 }
    }

    // 1. researched notes
    state.progress = 'notes'
    for await (const file of walk(path.join(KB_DIR, 'notes'))) {
      if (path.extname(file).toLowerCase() !== '.md') continue
      addNote(file, add)
    }

    // 2. mirrored repos
    const mirrors = path.join(KB_DIR, 'mirrors')
    let files = 0
    for await (const file of walk(mirrors)) {
      const ext = path.extname(file).toLowerCase()
      // GTFOBins keeps one YAML entry per binary in _gtfobins/ with no file extension.
      const gtfo = ext === '' && /[\/]_gtfobins[\/]/.test(file)
      if (!TEXT_EXT.has(ext) && !gtfo) continue
      let size = 0
      try { size = (await fs.promises.stat(file)).size } catch { continue }
      if (size > MAX_FILE || size < 40) continue
      const rel = path.relative(KB_DIR, file).split(path.sep).join('/')
      const repo = rel.split('/')[1] || 'mirror'
      state.progress = `mirrors: ${repo}`
      // Windows bind mounts sometimes fail a read with EINVAL/EIO: retry once, then skip the file
      // instead of aborting the whole index.
      let text
      try { text = await fs.promises.readFile(file, 'utf8') } catch {
        await new Promise((r) => setTimeout(r, 200))
        try { text = await fs.promises.readFile(file, 'utf8') } catch (e) { console.warn(`[kb] skipped ${rel}: ${e.code || e.message}`); continue }
      }
      const { fm, body } = frontmatter(text)
      text = body
      const base = path.basename(file, ext)
      const title = fm.title || (base.toLowerCase() === 'readme' || base.toLowerCase() === 'index' ? path.basename(path.dirname(file)) : base)
      const category = guessCategory(rel)
      const url = githubUrl(rel)
      if (ext === '.md' || ext === '.markdown') {
        for (const s of splitMarkdown(text, 3)) add({ title, heading: s.heading, body: s.body, tags: repo, source: repo, category, path: rel, url })
      } else {
        const tags = gtfo ? `${repo} gtfobins ${base} sudo suid shell file-read file-write reverse-shell privilege escalation` : repo
        const heading = gtfo ? `GTFOBins: ${base}` : ''
        for (let i = 0; i < text.length; i += MAX_CHUNK) add({ title, heading: i ? `${heading} part ${i / MAX_CHUNK + 1}` : heading, body: text.slice(i, i + MAX_CHUNK), tags, source: repo, category: gtfo ? 'system' : category, path: rel, url })
      }
      if (++files % 50 === 0) await tick()
    }

    // 3. the team's own documents
    for await (const file of walk(path.join(KB_DIR, 'local'))) {
      const ext = path.extname(file).toLowerCase()
      const rel = path.relative(KB_DIR, file).split(path.sep).join('/')
      const title = path.basename(file, ext)
      state.progress = `local: ${title}`
      try {
        if (ext === '.pdf') {
          const pages = await pdfText(file)
          pages.forEach((p, i) => { if (p.trim()) add({ title, heading: `page ${i + 1}`, body: p, tags: 'pdf local', source: 'local', category: guessCategory(title), path: `${rel}#page=${i + 1}`, url: '' }) })
        } else if (TEXT_EXT.has(ext)) {
          for (const s of splitMarkdown(fs.readFileSync(file, 'utf8'), 3)) add({ title, heading: s.heading, body: s.body, tags: 'local', source: 'local', category: guessCategory(title), path: rel, url: '' })
        }
      } catch (e) { console.warn(`[kb] ${rel}: ${e.message}`) }
      await tick()
    }

    // 4. pages saved from the extension
    for (const s of kdb.prepare('SELECT * FROM saved').all()) addSavedRow(s, add)

    if (batch) kdb.exec('COMMIT')
    kdb.exec("INSERT INTO kb(kb) VALUES('optimize')")
    setMeta('signature', sig)
    setMeta('docs', count)
    setMeta('last_indexed', now())
    state.lastIndexed = now()
    state.docs = count
  } catch (e) {
    try { kdb.exec('ROLLBACK') } catch {}
    state.error = e.message
    console.error('[kb] index failed:', e)
  } finally {
    state.indexing = false
    state.progress = ''
    for (const file of pendingNotes) { try { indexOneNote(file) } catch (e) { console.warn('[kb] note:', e.message) } }
    pendingNotes.clear()
    emit('kb', status())
  }
  console.log(`[kb] indexed ${count} sections from ${KB_DIR}`)
  return status()
}

function addNote(file, add) {
  const rel = path.relative(KB_DIR, file).split(path.sep).join('/')
  const { fm, body } = frontmatter(fs.readFileSync(file, 'utf8'))
  const title = fm.title || path.basename(file, '.md')
  const category = (fm.category || guessCategory(rel)).split('|')[0].trim()
  const sources = (fm.sources || '').split(',').map((s) => s.trim()).filter(Boolean)
  for (const s of splitMarkdown(body, 2)) {
    if (!s.body && !s.heading) continue
    const link = (s.body.match(/https?:\/\/[^\s)>\]]+/) || [])[0] || sources[0] || ''
    add({ title, heading: s.heading.replace(/^[^›]*›\s*/, '') || title, body: s.body, tags: fm.tags || '', source: 'notes', category, path: rel, url: link })
  }
  return rel
}

function addSavedRow(s, add) {
  const text = s.text || ''
  for (let i = 0; i < Math.max(text.length, 1); i += MAX_CHUNK) {
    add({ title: s.title || s.url, heading: i ? `part ${i / MAX_CHUNK + 1}` : 'saved page', body: text.slice(i, i + MAX_CHUNK), tags: `saved ${s.nick || ''}`, source: 'saved', category: guessCategory(`${s.title} ${s.url}`), path: `saved/${s.id}`, url: s.url })
  }
}

export function status() {
  return { ...state, dir: KB_DIR, sources: state.indexing ? [] : sources() }
}

function sources() {
  try { return kdb.prepare('SELECT source, COUNT(*) n FROM kb GROUP BY source ORDER BY n DESC').all().map((r) => ({ ...r })) } catch { return [] }
}

// ---------- search ----------

/** Turn free text into a safe FTS5 query: every word must match (prefix), quoted to avoid syntax errors. */
function ftsQuery(q, mode = 'AND') {
  const words = (String(q).toLowerCase().match(/[\p{L}\p{N}_]+/gu) || []).filter((w) => w.length > 1 || /\d/.test(w)).slice(0, 12)
  if (!words.length) return null
  return words.map((w) => `"${w}"*`).join(` ${mode} `)
}

export function search(q, { category = '', source = '', limit = 20, offset = 0 } = {}) {
  const run = (mode) => {
    const match = ftsQuery(q, mode)
    if (!match) return []
    const where = ['kb MATCH ?']
    const params = [match]
    if (category) { where.push('category = ?'); params.push(category) }
    if (source) { where.push('source = ?'); params.push(source) }
    // Weights: title 6, heading 4, body 1, tags 3. Researched notes get a small boost.
    return kdb.prepare(`SELECT rowid AS id, title, heading, source, category, path, url,
        snippet(kb, 2, char(1), char(2), ' … ', 28) AS snippet,
        bm25(kb, 6.0, 4.0, 1.0, 3.0) - (CASE source WHEN 'notes' THEN 2.0 WHEN 'local' THEN 1.0 WHEN 'saved' THEN 1.0 ELSE 0 END) AS score
      FROM kb WHERE ${where.join(' AND ')} ORDER BY score LIMIT ? OFFSET ?`).all(...params, limit, offset).map((r) => ({ ...r }))
  }
  let results = run('AND')
  let loose = false
  if (!results.length) { results = run('OR'); loose = results.length > 0 }
  return { results, loose }
}

// ---------- routes ----------

export const kbRouter = express.Router()

kbRouter.get('/search', (req, res) => {
  const q = String(req.query.q || '').slice(0, 300)
  try {
    res.json({ q, ...search(q, {
      category: String(req.query.category || ''), source: String(req.query.source || ''),
      limit: Math.min(Number(req.query.limit) || 20, 100), offset: Math.max(Number(req.query.offset) || 0, 0),
    }) })
  } catch (e) { res.status(400).json({ error: e.message }) }
})

kbRouter.get('/doc/:id', (req, res) => {
  const row = kdb.prepare('SELECT rowid AS id, title, heading, body, tags, source, category, path, url FROM kb WHERE rowid = ?').get(Number(req.params.id))
  if (!row) return res.status(404).json({ error: 'not found' })
  // Neighbouring sections of the same file, for context.
  const siblings = kdb.prepare('SELECT rowid AS id, heading FROM kb WHERE path = ? ORDER BY rowid LIMIT 200').all(row.path).map((r) => ({ ...r }))
  res.json({ ...row, siblings })
})

kbRouter.get('/facets', (req, res) => {
  res.json({
    categories: kdb.prepare('SELECT category, COUNT(*) n FROM kb GROUP BY category ORDER BY n DESC').all().map((r) => ({ ...r })),
    sources: sources(),
  })
})

kbRouter.get('/status', (req, res) => res.json(status()))
kbRouter.post('/reindex', (req, res) => { reindex({ force: true }).catch(() => {}); res.json(status()) })

kbRouter.get('/saved', (req, res) => {
  res.json(kdb.prepare('SELECT id, url, title, nick, created_at, length(text) AS chars FROM saved ORDER BY id DESC LIMIT 500').all().map((r) => ({ ...r })))
})

/** Save a page from the extension. Body: { url, title, text, html }. */
kbRouter.post('/saved', express.json({ limit: '25mb' }), (req, res) => {
  const b = req.body || {}
  const url = String(b.url || '').slice(0, 2000)
  if (!/^https?:\/\//.test(url)) return res.status(400).json({ error: 'url required' })
  const text = String(b.text || '').slice(0, 2_000_000)
  const info = kdb.prepare('INSERT INTO saved(url, title, text, nick, created_at) VALUES(?,?,?,?,?)').run(url, String(b.title || url).slice(0, 300), text, req.user, now())
  const id = Number(info.lastInsertRowid)
  if (b.html) fs.writeFileSync(path.join(SAVED_DIR, `${id}.html`), String(b.html).slice(0, 20_000_000))
  const row = kdb.prepare('SELECT * FROM saved WHERE id = ?').get(id)
  if (!state.indexing) {
    const stmt = kdb.prepare('INSERT INTO kb(title, heading, body, tags, source, category, path, url) VALUES(?,?,?,?,?,?,?,?)')
    addSavedRow(row, (r) => stmt.run(r.title, r.heading, r.body, r.tags, r.source, r.category, r.path, r.url))
  }
  emit('kb:saved', { id, url, title: row.title, nick: req.user })
  res.json({ id, url, title: row.title })
})

kbRouter.get('/saved/:id/html', (req, res) => {
  const p = path.join(SAVED_DIR, `${Number(req.params.id)}.html`)
  if (!fs.existsSync(p)) return res.status(404).send('No HTML copy saved for this page.')
  res.setHeader('Content-Security-Policy', 'sandbox')
  res.type('html').send(fs.readFileSync(p))
})

kbRouter.delete('/saved/:id', (req, res) => {
  const id = Number(req.params.id)
  kdb.prepare('DELETE FROM saved WHERE id = ?').run(id)
  try { kdb.prepare('DELETE FROM kb WHERE path = ?').run(`saved/${id}`) } catch {}
  fs.rmSync(path.join(SAVED_DIR, `${id}.html`), { force: true })
  res.json({ ok: true })
})

// ---------- research ingest ----------
// A researcher (a person or a scripted session) logs in like the extension and posts
// notes here. Each note is a markdown file in kb/notes/research/<category>/<slug>.md,
// so it lives in the repo; PUT with the same category+slug replaces it.

const RESEARCH_DIR = path.join(KB_DIR, 'notes', 'research')
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/
const oneLine = (s, n) => String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, n)

kbRouter.get('/notes', async (req, res) => {
  const out = []
  for await (const file of walk(path.join(KB_DIR, 'notes'))) {
    if (path.extname(file).toLowerCase() !== '.md') continue
    const { fm } = frontmatter(fs.readFileSync(file, 'utf8').slice(0, 4000))
    const st = fs.statSync(file)
    out.push({ path: path.relative(KB_DIR, file).split(path.sep).join('/'), title: fm.title || path.basename(file, '.md'), category: fm.category || '', tags: fm.tags || '', bytes: st.size, updated: Math.floor(st.mtimeMs) })
  }
  res.json(out.sort((a, b) => a.path.localeCompare(b.path)))
})

/** Body: { category, slug, title, tags?, sources?: string[], markdown } */
kbRouter.put('/notes', express.json({ limit: '1mb' }), (req, res) => {
  const b = req.body || {}
  const category = String(b.category || '').toLowerCase()
  const slug = String(b.slug || '').toLowerCase()
  if (!SLUG_RE.test(category) || !SLUG_RE.test(slug)) return res.status(400).json({ error: 'category and slug: lowercase letters, digits and dashes' })
  const markdown = String(b.markdown || '').trim()
  if (markdown.length < 50) return res.status(400).json({ error: 'markdown is required (at least 50 characters)' })
  const title = oneLine(b.title, 200) || slug
  const sources = (Array.isArray(b.sources) ? b.sources : []).map((s) => oneLine(s, 500).replace(/,/g, '%2C')).filter((s) => /^https?:\/\//.test(s)).slice(0, 50)
  const doc = ['---', `title: ${title}`, `category: ${category}`, `tags: ${oneLine(b.tags, 300)}`, `sources: ${sources.join(', ')}`, `author: ${req.user}`, '---', '', markdown, ''].join('\n')

  const file = path.join(RESEARCH_DIR, category, `${slug}.md`)
  const created = !fs.existsSync(file)
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, doc)
  } catch (e) {
    return res.status(500).json({ error: `cannot write ${file}: ${e.code || e.message} (is the kb volume read-only?)` })
  }

  // Index just this note, unless a full reindex is already running (it will pick it up).
  const rel = path.relative(KB_DIR, file).split(path.sep).join('/')
  let sections = null
  if (state.indexing) pendingNotes.add(file)
  else {
    try { sections = indexOneNote(file) } catch (e) { return res.status(500).json({ error: `saved but not indexed: ${e.message}` }) }
  }
  emit('kb', status())
  res.status(created ? 201 : 200).json({ path: rel, created, sections, queued: sections === null })
})

function indexOneNote(file) {
  const rel = path.relative(KB_DIR, file).split(path.sep).join('/')
  let n = 0
  kdb.exec('BEGIN')
  try {
    kdb.prepare('DELETE FROM kb WHERE path = ?').run(rel)
    const stmt = kdb.prepare('INSERT INTO kb(title, heading, body, tags, source, category, path, url) VALUES(?,?,?,?,?,?,?,?)')
    addNote(file, (r) => { stmt.run(r.title, r.heading, r.body, r.tags, r.source, r.category, r.path, r.url); n++ })
    kdb.exec('COMMIT')
  } catch (e) { kdb.exec('ROLLBACK'); throw e }
  return n
}

kbRouter.delete('/notes', (req, res) => {
  const rel = String(req.query.path || '')
  const p = path.resolve(KB_DIR, rel)
  if (!p.startsWith(RESEARCH_DIR + path.sep) || !p.endsWith('.md')) return res.status(400).json({ error: 'only notes under notes/research/ can be deleted' })
  fs.rmSync(p, { force: true })
  try { kdb.prepare('DELETE FROM kb WHERE path = ?').run(rel) } catch {}
  emit('kb', status())
  res.json({ ok: true })
})

/** Serve a mirrored or local file (images referenced by notes, PDFs). */
kbRouter.get('/file', (req, res) => {
  const rel = String(req.query.path || '').replace(/#.*$/, '')
  const p = path.resolve(KB_DIR, rel)
  if (!p.startsWith(KB_DIR + path.sep) || !fs.existsSync(p)) return res.status(404).send('not found')
  res.setHeader('Content-Security-Policy', 'sandbox')
  res.sendFile(p)
})
