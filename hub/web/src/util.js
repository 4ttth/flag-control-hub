import { useEffect, useState } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { toast } from './components/Toasts.jsx'

// ---------- clipboard (the hub runs over plain HTTP, so navigator.clipboard is usually unavailable) ----------

export async function copyText(text, label = 'Copied') {
  const s = String(text ?? '')
  let ok = false
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(s); ok = true } catch {}
  }
  if (!ok) {
    const ta = document.createElement('textarea')
    ta.value = s
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0'
    document.body.appendChild(ta)
    const sel = document.getSelection()
    const prev = sel && sel.rangeCount ? sel.getRangeAt(0) : null
    ta.select()
    ta.setSelectionRange(0, s.length)
    try { ok = document.execCommand('copy') } catch {}
    document.body.removeChild(ta)
    if (prev) { sel.removeAllRanges(); sel.addRange(prev) }
  }
  toast(ok ? label : 'Copy failed — select the text and press Ctrl+C', { kind: ok ? 'ok' : 'error', timeout: 1800 })
  return ok
}

// ---------- formatting ----------

export function fmtSize(n) {
  if (n == null) return ''
  if (n < 1024) return `${n} B`
  const u = ['KB', 'MB', 'GB', 'TB']
  let i = -1
  do { n /= 1024; i++ } while (n >= 1024 && i < u.length - 1)
  return `${n.toFixed(n < 10 ? 1 : 0)} ${u[i]}`
}

export function fmtTime(t) {
  if (!t) return ''
  const d = new Date(t)
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function fmtAgo(t) {
  if (!t) return 'never'
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86400)}d ago`
}

// ---------- markdown (always sanitized) ----------

marked.setOptions({ gfm: true, breaks: true })
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
})

export const renderMarkdown = (md) => DOMPurify.sanitize(marked.parse(String(md || '')))
export const renderInline = (md) => DOMPurify.sanitize(marked.parseInline(String(md || '')))

// ---------- bytes / base64 ----------

/** UTF-8 string -> base64 */
export function b64encode(str) {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export function b64ToBytes(b64) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

export const cyberchefUrl = (input) => (input ? `/cyberchef/#input=${encodeURIComponent(b64encode(String(input)))}` : '/cyberchef/')

export const rawUrl = (relPath) => '/files/raw/' + String(relPath).split('/').map(encodeURIComponent).join('/')

// ---------- flag regex ----------

export function makeFlagRegex(src) {
  try { return new RegExp(src, 'g') } catch { return /[A-Za-z0-9_]{2,20}\{[^}\s]{2,200}\}/g }
}

export function findFlags(text, re) {
  const out = new Set()
  const rx = new RegExp(re.source, 'g')
  for (const m of String(text || '').matchAll(rx)) { if (m[0]) out.add(m[0]); if (out.size > 50) break }
  return [...out]
}

// ---------- hash routing ----------

export function parseHash(hash = window.location.hash) {
  const h = hash.replace(/^#\/?/, '')
  const [p, q = ''] = h.split('?')
  const parts = p.split('/').filter(Boolean)
  return { parts, page: parts[0] || 'board', query: Object.fromEntries(new URLSearchParams(q)) }
}

export function useRoute() {
  const [route, setRoute] = useState(() => parseHash())
  useEffect(() => {
    const on = () => setRoute(parseHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export const navigate = (h) => { window.location.hash = h }

/** Pick the most useful tool page for a file name. */
export function toolForFile(name = '') {
  const n = name.toLowerCase()
  if (/\.(pcap|pcapng|cap)$/.test(n)) return 'forensics'
  if (/\.(png|jpe?g|gif|bmp|webp|tiff?|wav|mp3|flac|ppm|pgm)$/.test(n)) return 'stego'
  if (!/\.[a-z0-9]{1,5}$/.test(n) || /\.(elf|bin|out|so)$/.test(n) || /^libc/.test(n)) return 'pwn'
  return 'stego'
}

export function useLocalState(key, initial) {
  const [v, setV] = useState(() => {
    try { const s = localStorage.getItem(key); return s == null ? initial : JSON.parse(s) } catch { return initial }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)) } catch {} }, [key, v])
  return [v, setV]
}

export const STATUS_LABEL = { todo: 'To do', working: 'Working', stuck: 'Stuck', solved: 'Solved' }

const COLORS = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#2dd4bf', '#60a5fa', '#a78bfa', '#f472b6', '#94a3b8', '#34d399']
export function nickColor(nick = '') {
  let h = 0
  for (const ch of nick) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return COLORS[h % COLORS.length]
}
