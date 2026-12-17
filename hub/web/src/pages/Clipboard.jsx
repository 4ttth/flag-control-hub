import { useEffect, useMemo, useState } from 'react'
import { useStore, getState } from '../store.js'
import { post, patch, del, uploadFiles } from '../api.js'
import { fmtTime, cyberchefUrl, rawUrl, findFlags, makeFlagRegex } from '../util.js'
import { CopyBtn, Empty, Field } from '../components/ui.jsx'
import { toast, toastError } from '../components/Toasts.jsx'

const KINDS = ['text', 'flag', 'cred', 'cmd', 'url', 'hex', 'b64', 'code', 'image']

function guessKind(text) {
  const t = text.trim()
  if (findFlags(t, makeFlagRegex(getState().settings.flag_regex)).length && t.length < 300) return 'flag'
  if (/^https?:\/\/\S+$/.test(t)) return 'url'
  if (/^(0x)?[0-9a-f\s]+$/i.test(t) && t.replace(/\s/g, '').length % 2 === 0 && t.length >= 8) return 'hex'
  if (/^[A-Za-z0-9+/=\s]+$/.test(t) && t.replace(/\s/g, '').length % 4 === 0 && t.length >= 12 && /[A-Z]/.test(t) && /[a-z]/.test(t)) return 'b64'
  if (/^(nc|curl|python3?|ssh|sqlmap|nmap|wget) /.test(t)) return 'cmd'
  return 'text'
}

const isEditable = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)

export async function addImageClip(file, challengeId = null) {
  const [row] = await uploadFiles([file], { announce: false, challengeId })
  return post('/api/clips', { kind: 'image', title: row.name, content: '', file_id: row.id, challenge_id: challengeId })
}

export default function Clipboard() {
  const clips = useStore((s) => s.clips)
  const files = useStore((s) => s.files)
  const challenges = useStore((s) => s.challenges)
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState('auto')
  const [chal, setChal] = useState('')
  const [filter, setFilter] = useState('')
  const [kindFilter, setKindFilter] = useState('all')

  const fileById = useMemo(() => new Map(files.map((f) => [f.id, f])), [files])
  const chalNames = useMemo(() => new Map(challenges.map((c) => [c.id, c.name])), [challenges])

  async function addText(content, opts = {}) {
    if (!content.trim()) return
    try {
      await post('/api/clips', {
        content, title: opts.title ?? '', kind: opts.kind && opts.kind !== 'auto' ? opts.kind : guessKind(content),
        challenge_id: opts.challenge_id || null,
      })
      return true
    } catch (e) { toastError(e); return false }
  }

  // Page-wide paste: images become image clips; text pasted outside a field becomes a clip.
  useEffect(() => {
    async function onPaste(e) {
      const items = [...(e.clipboardData?.items || [])]
      const imgs = items.filter((i) => i.kind === 'file' && i.type.startsWith('image/')).map((i) => i.getAsFile()).filter(Boolean)
      if (imgs.length) {
        e.preventDefault()
        for (const img of imgs) {
          const ext = (img.type.split('/')[1] || 'png').replace('jpeg', 'jpg')
          const named = new File([img], img.name && img.name !== 'image.png' ? img.name : `paste-${Date.now()}.${ext}`, { type: img.type })
          try { await addImageClip(named, chal || null); toast('Image added to the clipboard', { kind: 'ok' }) } catch (err) { toastError(err) }
        }
        return
      }
      if (isEditable(e.target)) return
      const t = e.clipboardData?.getData('text/plain')
      if (t && t.trim()) {
        e.preventDefault()
        if (await addText(t, { challenge_id: chal })) toast('Pasted into the team clipboard', { kind: 'ok' })
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [chal])

  const shown = useMemo(() => {
    const q = filter.toLowerCase()
    return clips.filter((c) => (kindFilter === 'all' || c.kind === kindFilter) && (!q || `${c.title} ${c.content} ${c.author}`.toLowerCase().includes(q)))
  }, [clips, filter, kindFilter])

  return (
    <div className="page">
      <div className="page-head"><h1>Shared clipboard</h1><span className="muted small">Paste anywhere on this page (Ctrl+V) — text or screenshots.</span></div>
      <form className="card form" onSubmit={async (e) => { e.preventDefault(); if (await addText(text, { title, kind, challenge_id: chal })) { setText(''); setTitle('') } }}>
        <textarea rows={4} className="mono" placeholder="Paste or type something to share…" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) e.currentTarget.form.requestSubmit() }} />
        <div className="row wrap">
          <Field label="Title"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="optional" /></Field>
          <Field label="Kind">
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="auto">auto-detect</option>
              {KINDS.filter((k) => k !== 'image').map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </Field>
          <Field label="Challenge">
            <select value={chal} onChange={(e) => setChal(e.target.value)}>
              <option value="">—</option>
              {challenges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <span className="grow" />
          <button className="btn primary" disabled={!text.trim()}>Share (Ctrl+Enter)</button>
        </div>
      </form>

      <div className="toolbar">
        <input className="search" placeholder="Filter…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
          <option value="all">All kinds</option>
          {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
      </div>

      {!shown.length && <Empty>Nothing on the clipboard yet.</Empty>}
      <div className="clips">
        {shown.map((c) => <Clip key={c.id} clip={c} file={fileById.get(c.file_id)} chalName={chalNames.get(c.challenge_id)} challenges={challenges} />)}
      </div>
    </div>
  )
}

function Clip({ clip, file, chalName, challenges }) {
  const [expanded, setExpanded] = useState(false)
  const long = clip.content.length > 600 || clip.content.split('\n').length > 12
  const act = (fn) => async () => { try { await fn() } catch (e) { toastError(e) } }
  return (
    <div className={`clip card ${clip.pinned ? 'pinned' : ''}`}>
      <div className="clip-head">
        <span className={`pill kind-${clip.kind}`}>{clip.kind}</span>
        {clip.title && <strong className="ellipsis">{clip.title}</strong>}
        <span className="muted small">{clip.author} · {fmtTime(clip.created_at)}</span>
        {chalName && <a className="small" href={`#/board/${clip.challenge_id}`}>#{chalName}</a>}
        <span className="grow" />
        <button className="btn ghost sm" title={clip.pinned ? 'Unpin' : 'Pin'} onClick={act(() => patch(`/api/clips/${clip.id}`, { pinned: !clip.pinned }))}>{clip.pinned ? '📌' : '📍'}</button>
        <select className="sm" value={clip.challenge_id || ''} title="Link to a challenge" onChange={(e) => act(() => patch(`/api/clips/${clip.id}`, { challenge_id: e.target.value || null }))()}>
          <option value="">no challenge</option>
          {challenges.map((ch) => <option key={ch.id} value={ch.id}>{ch.name}</option>)}
        </select>
        {clip.kind !== 'image' && <a className="btn sm" href={cyberchefUrl(clip.content)} title="Open in CyberChef" onClick={(e) => { e.preventDefault(); window.location.hash = `/cyberchef?clip=${clip.id}` }}>🧪</a>}
        {clip.kind !== 'image' && <CopyBtn text={clip.content} />}
        <button className="btn ghost sm" title="Delete" onClick={act(async () => { if (window.confirm('Delete this clip?')) await del(`/api/clips/${clip.id}`) })}>🗑</button>
      </div>
      {clip.kind === 'image' ? (
        file ? <a href={rawUrl(file.rel_path)} target="_blank" rel="noreferrer"><img className="clip-img" src={rawUrl(file.rel_path)} alt={clip.title} /></a> : <div className="muted small">(image file was deleted)</div>
      ) : (
        <>
          <pre className={`out clip-content ${expanded ? '' : 'clamp'}`} onDoubleClick={() => setExpanded(!expanded)}>{clip.content}</pre>
          {long && <button className="btn link small" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show less' : 'Show all'}</button>}
        </>
      )}
    </div>
  )
}
