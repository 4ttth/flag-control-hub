import fs from 'node:fs'
import { fetch, Agent } from 'undici'

const insecureAgent = new Agent({ connect: { rejectUnauthorized: false } })

// Inside Docker, "localhost" is the hub's own container. A platform the user runs on the same
// machine (http://localhost:8000) is reached through the host instead.
const IN_DOCKER = fs.existsSync('/.dockerenv')
export function reachable(url) {
  if (!IN_DOCKER) return url
  try {
    const u = new URL(url)
    if (/^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/i.test(u.hostname)) { u.hostname = 'host.docker.internal'; return u.toString() }
  } catch {}
  return url
}

/** fetch with timeout and optional "ignore TLS errors" (self-signed certs are common at LAN events). */
export function makeHttp(cfg) {
  return (url, opts = {}) =>
    fetch(reachable(url), {
      redirect: 'follow',
      ...opts,
      dispatcher: cfg.insecure ? insecureAgent : undefined,
      signal: opts.signal || AbortSignal.timeout(opts.timeout || 20000),
    }).catch((e) => {
      // undici only says "fetch failed"; the reason (refused, DNS, TLS, timeout) is in e.cause.
      const c = e.cause
      const why = c?.code === 'ECONNREFUSED' ? 'connection refused' : c?.code === 'ENOTFOUND' ? 'host not found' : c?.code || c?.message || e.name
      let host = url
      try { host = new URL(url).host } catch {}
      throw new Error(`cannot reach ${host} (${why})`, { cause: e })
    })
}

export async function readJSON(res, label) {
  const text = await res.text()
  try {
    return JSON.parse(text)
  } catch {
    const hint = res.status === 403 || res.status === 401 ? ' (check token/cookie)' : ' (check the URL — got HTML instead of JSON)'
    throw new Error(`${label}: HTTP ${res.status}${hint}`)
  }
}

export const baseUrl = (u) => String(u || '').trim().replace(/\/+$/, '')

export function absolutize(base, u) {
  if (!u) return u
  try { return new URL(u, base + '/').toString() } catch { return u }
}

export function fileNameFromUrl(u) {
  try {
    const p = new URL(u).pathname
    return decodeURIComponent(p.split('/').filter(Boolean).pop() || 'file')
  } catch { return 'file' }
}

/** Normalise "name=value; other=x" or a bare value into a Cookie header. */
export function cookieHeader(cookie, defaultName) {
  const c = String(cookie || '').trim()
  if (!c) return undefined
  return c.includes('=') ? c : `${defaultName}=${c}`
}

export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length)
  let i = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++
      out[idx] = await fn(items[idx], idx)
    }
  })
  await Promise.all(workers)
  return out
}
