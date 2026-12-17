// Small shared UI pieces.
import { useEffect, useMemo, useState, useCallback } from 'react'
import { copyText, renderMarkdown, makeFlagRegex } from '../util.js'
import { useStore } from '../store.js'

export function Modal({ title, onClose, children, wide = false, footer = null }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="btn ghost sm" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function CopyBtn({ text, label = 'Copy', className = 'btn sm', title }) {
  return <button type="button" className={className} title={title || 'Copy to clipboard'} onClick={(e) => { e.stopPropagation(); copyText(text) }}>{label}</button>
}

export function Markdown({ text, className = '' }) {
  const html = useMemo(() => renderMarkdown(text), [text])
  return <div className={`md ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs">
      {tabs.map(([k, label]) => (
        <button key={k} className={`tab ${value === k ? 'active' : ''}`} onClick={() => onChange(k)}>{label}</button>
      ))}
    </div>
  )
}

export const Spinner = ({ label }) => <span className="spinner-wrap"><span className="spinner" />{label && <span>{label}</span>}</span>

export const ErrorBox = ({ error }) => (error ? <div className="error-box">{String(error.message || error)}</div> : null)

/** Run an async action with busy/error/result state. */
export function useAction(fn) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const run = useCallback(async (...args) => {
    setBusy(true)
    setError(null)
    try {
      const r = await fn(...args)
      setResult(r)
      return r
    } catch (e) {
      setError(e)
      return undefined
    } finally {
      setBusy(false)
    }
  }, [fn])
  return { busy, error, result, run, setResult, setError }
}

export function useFlagRegex() {
  const src = useStore((s) => s.settings.flag_regex)
  return useMemo(() => makeFlagRegex(src), [src])
}

const MAX_HIGHLIGHT = 3_000_000

/** Plain-text output with flag-regex matches highlighted. */
export function FlagText({ text, className = '', maxHeight }) {
  const re = useFlagRegex()
  const parts = useMemo(() => {
    const s = String(text ?? '')
    if (!s || s.length > MAX_HIGHLIGHT) return [s]
    const out = []
    let last = 0
    const rx = new RegExp(re.source, 'g')
    for (const m of s.matchAll(rx)) {
      if (!m[0]) continue
      if (m.index > last) out.push(s.slice(last, m.index))
      out.push(<mark key={m.index} className="flag-hit">{m[0]}</mark>)
      last = m.index + m[0].length
    }
    if (last < s.length) out.push(s.slice(last))
    return out
  }, [text, re])
  return <pre className={`out ${className}`} style={maxHeight ? { maxHeight } : undefined}>{parts}</pre>
}

export function Flags({ flags }) {
  if (!flags?.length) return null
  return (
    <div className="flags-found">
      <div className="flags-title">🚩 Possible flags found</div>
      {flags.map((f) => (
        <div key={f} className="flag-row">
          <code>{f}</code>
          <CopyBtn text={f} />
        </div>
      ))}
    </div>
  )
}

export function Field({ label, children, hint, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function Collapsible({ title, children, defaultOpen = false, extra = null, className = '' }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={`collapsible ${open ? 'open' : ''} ${className}`}>
      <div className="collapsible-head" onClick={() => setOpen(!open)}>
        <span className="caret">{open ? '▾' : '▸'}</span>
        <span className="collapsible-title">{title}</span>
        {extra && <span className="collapsible-extra" onClick={(e) => e.stopPropagation()}>{extra}</span>}
      </div>
      {open && <div className="collapsible-body">{children}</div>}
    </div>
  )
}

export function Avatar({ nick, size = 22, title }) {
  const color = useMemo(() => {
    let h = 0
    for (const ch of nick || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0
    return `hsl(${h % 360} 65% 55%)`
  }, [nick])
  return (
    <span className="avatar" title={title || nick} style={{ width: size, height: size, background: color, fontSize: size * 0.48 }}>
      {(nick || '?').slice(0, 2).toUpperCase()}
    </span>
  )
}

export function StatusPill({ status }) {
  return <span className={`pill status-${status}`}>{status}</span>
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>
}
