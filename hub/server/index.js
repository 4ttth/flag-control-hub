import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import httpProxy from 'http-proxy'
import AdmZip from 'adm-zip'
import { Server as IOServer } from 'socket.io'
import { FILES_DIR } from './db.js'
import { authRouter, requireAuth, userFromHeaders } from './auth.js'
import { initRealtime } from './realtime.js'
import { handleYjsUpgrade, flushNotes } from './yjs.js'
import challenges from './routes/challenges.js'
import files from './routes/files.js'
import { clips, settings, presence } from './routes/team.js'
import { hookCatcher, hooksApi } from './routes/hooks.js'
import { platform, online, cyberchef, notes, CYBERCHEF_DATA_DIR } from './routes/system.js'
import { scheduleSync } from './platforms/index.js'
import { attemptsRouter } from './attempts.js'
import { sopRouter } from './sop.js'
import { kbRouter, reindex } from './kb.js'
import { archiveRouter } from './archiver.js'

process.umask(0) // the toolbox terminal (non-root) must be able to write into shared files

const PORT = Number(process.env.PORT) || 8080
const TOOLBOX_URL = process.env.TOOLBOX_URL || 'http://127.0.0.1:8000'
const TERMINAL_URL = process.env.TERMINAL_URL || 'http://127.0.0.1:7681'
const ROOT = process.cwd()
const DIST = path.join(ROOT, 'dist')

const app = express()
const server = http.createServer(app)
const io = new IOServer(server, { destroyUpgrade: false, maxHttpBufferSize: 1e6 })
initRealtime(io)

const proxy = httpProxy.createProxyServer({ proxyTimeout: 15 * 60 * 1000, timeout: 15 * 60 * 1000 })
proxy.on('error', (err, req, res) => {
  if (res && typeof res.writeHead === 'function' && !res.headersSent) {
    res.writeHead(502, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: `Toolbox unreachable (${err.code || err.message}). Is the toolbox container running?` }))
  } else {
    res?.destroy?.()
  }
})

app.disable('x-powered-by')
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'same-origin')
  next()
})

// Public: request catcher endpoints (targets call these).
app.use('/hook', hookCatcher)

app.use('/api/auth', express.json(), authRouter)

// Toolbox API + web terminal, proxied before any body parser so streams pass through untouched.
app.use('/api/tools', requireAuth, (req, res) => {
  req.headers['x-hub-user'] = req.user
  proxy.web(req, res, { target: TOOLBOX_URL })
})
app.use('/term', requireAuth, (req, res) => {
  req.url = '/term' + req.url
  proxy.web(req, res, { target: TERMINAL_URL })
})

// The browser extension, zipped on the fly for teammates to install (Load unpacked).
const EXT_DIR = path.resolve(process.env.EXT_DIR || (fs.existsSync('/extension') ? '/extension' : path.join(process.cwd(), '..', 'extension')))
app.get('/extension.zip', requireAuth, (req, res) => {
  if (!fs.existsSync(path.join(EXT_DIR, 'manifest.json'))) return res.status(404).send('Extension folder not found on the hub.')
  const zip = new AdmZip()
  zip.addLocalFolder(EXT_DIR, 'flag-control-extension')
  res.setHeader('Content-Type', 'application/zip')
  res.setHeader('Content-Disposition', 'attachment; filename="flag-control-extension.zip"')
  res.end(zip.toBuffer())
})

app.use('/api', requireAuth, express.json({ limit: '10mb' }))
app.use('/api/challenges', challenges)
app.use('/api/files', files)
app.use('/api/clips', clips)
app.use('/api/settings', settings)
app.use('/api/presence', presence)
app.use('/api/hooks', hooksApi)
app.use('/api/platform', platform)
app.use('/api/online', online)
app.use('/api/cyberchef', cyberchef)
app.use('/api/notes', notes)
app.use('/api/attempts', attemptsRouter)
app.use('/api/sop', sopRouter)
app.use('/api/kb', kbRouter)
app.use('/api/archive', archiveRouter)
app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }))

// Raw file serving (tool artifacts, bit planes...). Sandboxed so hostile files can't script the hub.
app.use('/files/raw', requireAuth, (req, res, next) => {
  res.setHeader('Content-Security-Policy', 'sandbox')
  next()
}, express.static(FILES_DIR, { index: false, dotfiles: 'allow' }))

// CyberChef: prefer a copy updated at runtime (data volume) over the one bundled in the image.
const ccUpdated = express.static(CYBERCHEF_DATA_DIR)
const ccBundled = express.static(path.join(ROOT, 'cyberchef'))
app.use('/cyberchef', (req, res, next) => {
  if (!userFromHeaders(req.headers)) return res.status(401).send('Log in to the hub first.')
  const handler = fs.existsSync(path.join(CYBERCHEF_DATA_DIR, 'index.html')) ? ccUpdated : ccBundled
  handler(req, res, () => res.status(404).send('CyberChef is not installed. Use Settings → Update CyberChef, or rebuild the hub image.'))
})

app.use(express.static(DIST, { index: 'index.html' }))
app.get('*', (req, res) => {
  const index = path.join(DIST, 'index.html')
  if (fs.existsSync(index)) return res.sendFile(index)
  res.status(404).send('Frontend not built. Run `npm run build` in hub/.')
})

app.use((err, req, res, next) => {
  console.error(err)
  if (res.headersSent) return next(err)
  res.status(err.status || 500).json({ error: err.message || 'server error' })
})

server.on('upgrade', (req, socket, head) => {
  if (req.url.startsWith('/socket.io/')) return // handled by socket.io
  const user = userFromHeaders(req.headers)
  if (!user) {
    socket.end('HTTP/1.1 401 Unauthorized\r\n\r\n')
    return
  }
  if (req.url.startsWith('/yjs/')) return handleYjsUpgrade(req, socket, head)
  if (req.url.startsWith('/term/')) {
    // ttyd passes ?arg=… to the session script: arg1 = nickname (forced), arg2 = tmux session to join.
    const u = new URL(req.url, 'http://hub')
    const wanted = u.searchParams.getAll('arg')[1] || user
    const session = wanted.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || user
    u.searchParams.delete('arg')
    u.searchParams.append('arg', user)
    u.searchParams.append('arg', session)
    req.url = u.pathname + u.search
    return proxy.ws(req, socket, head, { target: TERMINAL_URL })
  }
  socket.destroy()
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Flag Control listening on http://0.0.0.0:${PORT}`)
  scheduleSync(3000)
  setTimeout(() => reindex().catch((e) => console.error('[kb]', e)), 1500)
})

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    try { flushNotes() } catch {}
    process.exit(0)
  })
}
