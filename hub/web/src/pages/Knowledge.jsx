// Knowledge base search: researched notes, mirrored cheat-sheet repos, the team's PDFs and saved pages.
// Keyword search (SQLite FTS5); every word must match, with prefix matching. Deep link: #/kb?q=...
import { useEffect, useRef, useState } from 'react'
import { get, post, del } from '../api.js'
import { useStore } from '../store.js'
import { fmtAgo } from '../util.js'
import { Markdown, CopyBtn, Spinner, Empty } from '../components/ui.jsx'
import { toastError } from '../components/Toasts.jsx'

const CATS = ['', 'osint', 'stego', 'web', 'forensics', 'misc', 'crypto', 'rev', 'pwn', 'system', 'writeups']

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
const highlight = (s) => escapeHtml(s).replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>')

export default function Knowledge({ route }) {
  const initial = route.query?.q || ''
  const [q, setQ] = useState(initial)
  const [cat, setCat] = useState('')
  const [source, setSource] = useState('')
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [doc, setDoc] = useState(null)
  const [facets, setFacets] = useState({ sources: [], categories: [] })
  const kb = useStore((s) => s.kb)
  const input = useRef(null)

  useEffect(() => { get('/api/kb/facets').then(setFacets).catch(() => {}) }, [kb?.lastIndexed])
  useEffect(() => { input.current?.focus() }, [])
  useEffect(() => {
    if (!q.trim()) { setRes(null); return }
    const t = setTimeout(async () => {
      setBusy(true)
      try { setRes(await get(`/api/kb/search?q=${encodeURIComponent(q)}&category=${cat}&source=${encodeURIComponent(source)}&limit=50`)) } catch (e) { toastError(e) } finally { setBusy(false) }
    }, 180)
    return () => clearTimeout(t)
  }, [q, cat, source, kb?.lastIndexed])

  const open = async (id) => { try { setDoc(await get(`/api/kb/doc/${id}`)) } catch (e) { toastError(e) } }

  return (
    <div className="page kb-page">
      <div className="page-head">
        <h1>Knowledge base</h1>
        <span className="muted small">
          {kb?.indexing ? <><Spinner /> indexing {kb.progress}…</> : `${(kb?.docs || 0).toLocaleString()} sections · indexed ${fmtAgo(kb?.lastIndexed)}`}
        </span>
        <span className="grow" />
        <button className="btn sm" onClick={() => post('/api/kb/reindex').catch(toastError)}>Re-index</button>
      </div>
      <div className="toolbar">
        <input ref={input} className="search grow kb-search" placeholder="Search: e.g. stegsnow, png crc height, jinja2 ssti, usb hid pcap, exif gps…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="">All sources</option>
          {facets.sources.map((s) => <option key={s.source} value={s.source}>{s.source} ({s.n})</option>)}
        </select>
      </div>
      <div className="seg kb-cats">
        {CATS.map((c) => <button key={c || 'all'} className={cat === c ? 'active' : ''} onClick={() => setCat(c)}>{c || 'all'}</button>)}
      </div>
      <div className="kb-grid">
        <div className="kb-results">
          {busy && <Spinner label="Searching…" />}
          {res && !res.results.length && <Empty>No matches. Try fewer or different words.</Empty>}
          {res?.loose && <div className="muted small">No section matched every word; showing sections that match some of them.</div>}
          {res?.results.map((r) => (
            <button key={r.id} className={`kb-hit ${doc?.id === r.id ? 'active' : ''}`} onClick={() => open(r.id)}>
              <div className="kb-hit-title">{r.title}{r.heading && r.heading !== r.title ? <span className="muted"> › {r.heading}</span> : null}</div>
              <div className="kb-hit-snip" dangerouslySetInnerHTML={{ __html: highlight(r.snippet) }} />
              <div className="kb-hit-meta"><span className="pill">{r.category}</span> <span className="muted small">{r.source}</span></div>
            </button>
          ))}
          {!q && <KbHome onPick={setQ} />}
        </div>
        <div className="kb-doc">
          {doc ? <Doc doc={doc} onOpen={open} /> : <div className="muted small pad">Select a result to read it here.</div>}
        </div>
      </div>
    </div>
  )
}

function Doc({ doc, onOpen }) {
  const isMd = /\.(md|markdown)$/i.test(doc.path) || doc.source === 'notes'
  return (
    <div className="card">
      <div className="card-title">{doc.title}{doc.heading ? <span className="muted"> › {doc.heading}</span> : null}</div>
      <div className="row small muted" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <span className="pill">{doc.category}</span><span>{doc.source}</span><span className="mono">{doc.path}</span>
        {doc.url && <a href={doc.url} target="_blank" rel="noreferrer">source ↗</a>}
        {doc.source === 'saved' && <a href={`/api/kb/saved/${doc.path.split('/')[1]}/html`} target="_blank" rel="noreferrer">saved copy ↗</a>}
        {doc.source === 'local' && /\.pdf/i.test(doc.path) && <a href={`/api/kb/file?path=${encodeURIComponent(doc.path)}`} target="_blank" rel="noreferrer">open PDF ↗</a>}
        <CopyBtn text={doc.body} label="Copy" />
      </div>
      {isMd ? <Markdown text={doc.body} /> : <pre className="kb-pre">{doc.body}</pre>}
      {doc.siblings?.length > 1 && (
        <div className="kb-siblings">
          <div className="field-label">In this file</div>
          {doc.siblings.map((s) => <button key={s.id} className={`link-btn ${s.id === doc.id ? 'active' : ''}`} onClick={() => onOpen(s.id)}>{s.heading || '(intro)'}</button>)}
        </div>
      )}
    </div>
  )
}

function KbHome({ onPick }) {
  const [saved, setSaved] = useState([])
  useEffect(() => { get('/api/kb/saved').then(setSaved).catch(() => {}) }, [])
  const ideas = ['stegsnow', 'zsteg', 'png crc', 'steghide stegseek', 'spectrogram', 'exif gps', 'reverse image', 'wayback', 'google dork', 'sherlock username', 'sqli union', 'ssti jinja2', 'jwt none', 'lfi php filter', 'wireshark export objects', 'usb keyboard pcap', 'dns exfiltration', 'tshark', 'base64', 'vigenere', 'rsa small e', 'brainfuck', 'pyjail', 'gtfobins suid']
  return (
    <div className="card">
      <div className="card-title">Try</div>
      <div className="tags">{ideas.map((i) => <button key={i} className="tag" onClick={() => onPick(i)}>{i}</button>)}</div>
      {saved.length > 0 && (
        <>
          <div className="card-title" style={{ marginTop: 12 }}>Saved pages</div>
          {saved.map((s) => (
            <div key={s.id} className="row small" style={{ gap: 8 }}>
              <a className="ellipsis grow" href={s.url} target="_blank" rel="noreferrer">{s.title}</a>
              <span className="muted">{s.nick} · {fmtAgo(s.created_at)}</span>
              <button className="btn ghost sm" onClick={() => del(`/api/kb/saved/${s.id}`).then(() => setSaved(saved.filter((x) => x.id !== s.id))).catch(toastError)}>✕</button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
