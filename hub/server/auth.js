import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { DATA_DIR } from './db.js'

const COOKIE = 'hub_session'
const MAX_AGE = 14 * 24 * 3600 * 1000

function persistedSecret(file, gen) {
  const p = path.join(DATA_DIR, file)
  try { return fs.readFileSync(p, 'utf8').trim() } catch {}
  const v = gen()
  fs.writeFileSync(p, v, { mode: 0o600 })
  return v
}

const SECRET = process.env.SESSION_SECRET || persistedSecret('session.secret', () => crypto.randomBytes(32).toString('hex'))

let PASSPHRASE = process.env.TEAM_PASSPHRASE
if (!PASSPHRASE) {
  PASSPHRASE = persistedSecret('passphrase.txt', () => crypto.randomBytes(9).toString('base64url'))
  console.warn('\n' + '='.repeat(60))
  console.warn(' TEAM_PASSPHRASE not set. Using generated passphrase:')
  console.warn('   ' + PASSPHRASE)
  console.warn(' (stored in data/passphrase.txt — set TEAM_PASSPHRASE in .env)')
  console.warn('='.repeat(60) + '\n')
}

// Changing the passphrase invalidates every existing session.
const KEY = crypto.createHmac('sha256', SECRET).update(PASSPHRASE).digest()

const sign = (data) => crypto.createHmac('sha256', KEY).update(data).digest('base64url')

export function makeToken(nick) {
  const payload = Buffer.from(JSON.stringify({ n: nick, t: Date.now() })).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return null
  const expected = sign(payload)
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  try {
    const { n, t } = JSON.parse(Buffer.from(payload, 'base64url').toString())
    if (Date.now() - t > MAX_AGE) return null
    return n
  } catch { return null }
}

export function parseCookies(header = '') {
  const out = {}
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i < 0) continue
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

/** Browser sessions use the cookie; the extension sends the same signed token as a Bearer header. */
export const userFromHeaders = (headers) => {
  const auth = headers.authorization || ''
  if (auth.startsWith('Bearer ')) return verifyToken(auth.slice(7).trim())
  return verifyToken(parseCookies(headers.cookie)[COOKIE])
}

export function requireAuth(req, res, next) {
  const user = userFromHeaders(req.headers)
  if (!user) return res.status(401).json({ error: 'not logged in' })
  req.user = user
  next()
}

export const NICK_RE = /^[A-Za-z0-9_-]{1,24}$/

const attempts = new Map()
function rateLimited(ip) {
  const t = Date.now()
  const list = (attempts.get(ip) || []).filter((x) => t - x < 60_000)
  list.push(t)
  attempts.set(ip, list)
  return list.length > 10
}

export const authRouter = express.Router()

authRouter.post('/login', (req, res) => {
  const { passphrase, nickname } = req.body || {}
  if (rateLimited(req.socket.remoteAddress)) return res.status(429).json({ error: 'Too many attempts, wait a minute.' })
  if (typeof nickname !== 'string' || !NICK_RE.test(nickname)) {
    return res.status(400).json({ error: 'Nickname: 1-24 chars, letters/digits/_/- only.' })
  }
  const a = Buffer.from(String(passphrase || ''))
  const b = Buffer.from(PASSPHRASE)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({ error: 'Wrong team passphrase.' })
  }
  const token = makeToken(nickname)
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', maxAge: MAX_AGE, path: '/' })
  // The extension keeps the token; the web app relies on the httpOnly cookie.
  res.json(req.body?.client === 'extension' ? { nickname, token } : { nickname })
})

authRouter.post('/logout', (req, res) => {
  res.clearCookie(COOKIE, { path: '/' })
  res.json({ ok: true })
})

authRouter.get('/me', (req, res) => {
  const user = userFromHeaders(req.headers)
  if (!user) return res.status(401).json({ error: 'not logged in' })
  res.json({ nickname: user })
})
