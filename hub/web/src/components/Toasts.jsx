// In-app notifications. The Notification API needs a secure context, so we use toasts, a beep and a title flash.
import { useEffect, useState } from 'react'
import DOMPurify from 'dompurify'
import { marked } from 'marked'

let push = null
const queue = []
let seq = 0

export function toast(text, { kind = 'info', timeout = 4000, href = null } = {}) {
  const t = { id: ++seq, text: String(text), kind, href }
  if (push) push(t, timeout)
  else queue.push([t, timeout])
}
export const toastError = (e) => toast(e?.message || String(e), { kind: 'error', timeout: 6000 })

let audioCtx = null
export function alertSound(kind = 'info') {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)()
    const notes = kind === 'solve' ? [660, 880, 1320] : kind === 'help' ? [880, 440, 880] : [740, 990]
    notes.forEach((f, i) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      const t0 = audioCtx.currentTime + i * 0.13
      g.gain.setValueAtTime(0.0001, t0)
      g.gain.exponentialRampToValueAtTime(0.15, t0 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12)
      o.connect(g).connect(audioCtx.destination)
      o.start(t0)
      o.stop(t0 + 0.13)
    })
  } catch {}
}

let flashTimer = null
let baseTitle = null
export function flashTitle(text) {
  if (!document.hidden) return
  if (baseTitle == null) baseTitle = document.title
  clearInterval(flashTimer)
  let on = false
  flashTimer = setInterval(() => {
    on = !on
    document.title = on ? text : baseTitle
  }, 1000)
  const stop = () => {
    clearInterval(flashTimer)
    document.title = baseTitle
    document.removeEventListener('visibilitychange', stop)
  }
  document.addEventListener('visibilitychange', stop)
}

export function setBaseTitle(t) {
  baseTitle = t
  if (!document.hidden || flashTimer == null) document.title = t
}

const ICON = { solve: '🚩', help: '🆘', new: '🆕', error: '⚠️', ok: '✓', info: 'ℹ️' }

export default function Toasts() {
  const [items, setItems] = useState([])
  useEffect(() => {
    push = (t, timeout) => {
      setItems((xs) => [...xs.slice(-5), t])
      if (timeout) setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== t.id)), timeout)
    }
    while (queue.length) push(...queue.shift())
    return () => { push = null }
  }, [])
  const close = (id) => setItems((xs) => xs.filter((x) => x.id !== id))
  return (
    <div className="toasts">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`} onClick={() => { if (t.href) window.location.hash = t.href.slice(1); close(t.id) }}>
          <span className="toast-icon">{ICON[t.kind] || ICON.info}</span>
          <span className="toast-text" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(marked.parseInline(t.text)) }} />
          <button className="toast-x" onClick={(e) => { e.stopPropagation(); close(t.id) }}>×</button>
        </div>
      ))}
    </div>
  )
}
