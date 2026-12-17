import { useEffect, useMemo, useState } from 'react'
import { get, post, patch, del, tool } from '../api.js'
import { useStore, setState } from '../store.js'
import { fmtTime, useLocalState } from '../util.js'
import { Tabs, Field, CopyBtn, ErrorBox, Empty, FlagText } from '../components/ui.jsx'
import { toastError, toast } from '../components/Toasts.jsx'

export default function Web() {
  const [tab, setTab] = useLocalState('web.tab', 'hooks')
  return (
    <div className="page">
      <div className="page-head"><h1>Web</h1></div>
      <Tabs tabs={[['hooks', 'Request catcher'], ['jwt', 'JWT']]} value={tab} onChange={setTab} />
      {tab === 'hooks' && <Hooks />}
      {tab === 'jwt' && <Jwt />}
    </div>
  )
}

// ---------------------------------------------------------------- request catcher

function Hooks() {
  const hooks = useStore((s) => s.hooks)
  const [sel, setSel] = useLocalState('web.hook', null)
  const [label, setLabel] = useState('')

  useEffect(() => { get('/api/hooks').then((h) => setState({ hooks: h })).catch(toastError) }, [])

  async function create(e) {
    e.preventDefault()
    try {
      const h = await post('/api/hooks', { label: label || 'hook' })
      setLabel('')
      setSel(h.id)
    } catch (err) { toastError(err) }
  }

  const current = hooks.find((h) => h.id === sel)
  return (
    <div className="hooks">
      <div className="card hooks-list">
        <form className="row" onSubmit={create}>
          <input className="grow" placeholder="Label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <button className="btn primary">+ New</button>
        </form>
        {!hooks.length && <div className="muted small pad">No hooks yet. A hook is a public URL that logs every request it receives.</div>}
        {hooks.map((h) => (
          <div key={h.id} className={`list-row ${sel === h.id ? 'active' : ''}`} onClick={() => setSel(h.id)}>
            <span className="grow ellipsis">{h.label}</span>
            <span className="badge-num">{h.count || 0}</span>
          </div>
        ))}
      </div>
      {current ? <HookDetail key={current.id} hook={current} onDeleted={() => setSel(null)} /> : <Empty>Select or create a hook.</Empty>}
    </div>
  )
}

function HookDetail({ hook, onDeleted }) {
  const publicUrl = useStore((s) => s.settings.hub_public_url)
  const requests = useStore((s) => s.hookRequests[hook.id])
  const [resp, setResp] = useState({ resp_status: hook.resp_status, resp_type: hook.resp_type, resp_body: hook.resp_body, label: hook.label })
  const [open, setOpen] = useState(null)

  useEffect(() => {
    get(`/api/hooks/${hook.id}/requests`).then((rows) => setState((s) => ({ hookRequests: { ...s.hookRequests, [hook.id]: rows } }))).catch(toastError)
  }, [hook.id])

  const base = (publicUrl || window.location.origin).replace(/\/+$/, '')
  const url = `${base}/hook/${hook.id}`

  async function save(e) {
    e.preventDefault()
    try { await patch(`/api/hooks/${hook.id}`, resp); toast('Response saved', { kind: 'ok' }) } catch (err) { toastError(err) }
  }
  async function clear() {
    try {
      await del(`/api/hooks/${hook.id}/requests`)
      setState((s) => ({ hookRequests: { ...s.hookRequests, [hook.id]: [] }, hooks: s.hooks.map((h) => (h.id === hook.id ? { ...h, count: 0 } : h)) }))
    } catch (err) { toastError(err) }
  }
  async function remove() {
    if (!window.confirm('Delete this hook and its requests?')) return
    try { await del(`/api/hooks/${hook.id}`); onDeleted() } catch (err) { toastError(err) }
  }

  const set = (k) => (e) => setResp({ ...resp, [k]: e.target.value })

  return (
    <div className="hook-detail">
      <div className="card">
        <div className="card-title">{hook.label} <span className="muted small">by {hook.created_by}</span><span className="grow" /><button className="btn sm danger" onClick={remove}>Delete</button></div>
        <div className="conn">
          <code className="conn-code">{url}</code>
          <CopyBtn text={url} />
        </div>
        {!publicUrl && <div className="muted small">Using this page's address. Set a public hub URL in Settings if the target reaches the laptop by another address.</div>}
        <form className="form" onSubmit={save}>
          <div className="row wrap">
            <Field label="Label"><input value={resp.label} onChange={set('label')} /></Field>
            <Field label="Status"><input type="number" value={resp.resp_status} onChange={set('resp_status')} style={{ width: 90 }} /></Field>
            <Field label="Content-Type" className="grow"><input value={resp.resp_type} onChange={set('resp_type')} /></Field>
          </div>
          <Field label="Response body"><textarea rows={4} className="mono" value={resp.resp_body} onChange={set('resp_body')} /></Field>
          <div className="row end"><button className="btn primary">Save response</button></div>
        </form>
      </div>
      <div className="card">
        <div className="card-title">Requests <span className="muted small">{requests?.length || 0} (live)</span><span className="grow" /><button className="btn sm" onClick={clear}>Clear</button></div>
        {!requests?.length && <div className="muted small">Waiting for requests…</div>}
        {(requests || []).map((r) => (
          <div key={r.id} className={`req ${open === r.id ? 'open' : ''}`}>
            <div className="req-head" onClick={() => setOpen(open === r.id ? null : r.id)}>
              <span className="pill">{r.method}</span>
              <span className="mono ellipsis grow">{r.url}</span>
              <span className="muted small">{r.ip}</span>
              <span className="muted small">{fmtTime(r.created_at)}</span>
            </div>
            {open === r.id && <RequestBody req={r} />}
          </div>
        ))}
      </div>
    </div>
  )
}

function RequestBody({ req }) {
  const headers = useMemo(() => {
    try { return Object.entries(JSON.parse(req.headers || '{}')).map(([k, v]) => `${k}: ${v}`).join('\n') } catch { return req.headers }
  }, [req.headers])
  const query = useMemo(() => {
    try { return [...new URL(req.url, 'http://x').searchParams].map(([k, v]) => `${k} = ${v}`).join('\n') } catch { return '' }
  }, [req.url])
  return (
    <div className="req-body">
      {query && <><div className="field-label row">Query <span className="grow" /><CopyBtn text={query} /></div><FlagText text={query} /></>}
      <div className="field-label">Headers</div>
      <pre className="out small">{headers}</pre>
      {req.body && <><div className="field-label row">Body <span className="grow" /><CopyBtn text={req.body} /></div><FlagText text={req.body} maxHeight="300px" /></>}
    </div>
  )
}

// ---------------------------------------------------------------- JWT

function b64urlDecode(s) {
  const t = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}
function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function Jwt() {
  const [token, setToken] = useLocalState('web.jwt', '')
  const [header, setHeader] = useState('')
  const [payload, setPayload] = useState('')
  const [secret, setSecret] = useState('')
  const [alg, setAlg] = useState('HS256')
  const [out, setOut] = useState('')
  const [error, setError] = useState(null)

  useEffect(() => {
    setError(null)
    const parts = token.trim().split('.')
    if (parts.length < 2) { setHeader(''); setPayload(''); return }
    try {
      setHeader(JSON.stringify(JSON.parse(b64urlDecode(parts[0])), null, 2))
      setPayload(JSON.stringify(JSON.parse(b64urlDecode(parts[1])), null, 2))
    } catch (e) { setError(new Error('Not a valid JWT: ' + e.message)) }
  }, [token])

  const parsedPayload = useMemo(() => { try { return JSON.parse(payload) } catch { return null } }, [payload])
  const exp = parsedPayload?.exp ? new Date(parsedPayload.exp * 1000) : null

  async function sign() {
    setError(null)
    try {
      const h = JSON.parse(header || '{}')
      const p = JSON.parse(payload || '{}')
      const r = await tool('/web/jwt/sign', { header: h, payload: p, secret, alg })
      setOut(r.token)
    } catch (e) { setError(e) }
  }
  function unsigned() {
    setError(null)
    try {
      const h = { ...JSON.parse(header || '{}'), alg: 'none' }
      setOut(`${b64urlEncode(JSON.stringify(h))}.${b64urlEncode(JSON.stringify(JSON.parse(payload || '{}')))}.`)
    } catch (e) { setError(e) }
  }

  return (
    <div className="card">
      <Field label="Token"><textarea rows={3} className="mono" value={token} onChange={(e) => setToken(e.target.value)} placeholder="eyJ…" /></Field>
      <ErrorBox error={error} />
      <div className="grid-2">
        <Field label="Header"><textarea rows={6} className="mono" value={header} onChange={(e) => setHeader(e.target.value)} /></Field>
        <Field label="Payload" hint={exp ? `exp: ${exp.toLocaleString()}${exp < new Date() ? ' (expired)' : ''}` : null}>
          <textarea rows={6} className="mono" value={payload} onChange={(e) => setPayload(e.target.value)} />
        </Field>
      </div>
      <div className="row wrap">
        <Field label="Algorithm">
          <select value={alg} onChange={(e) => setAlg(e.target.value)}>{['HS256', 'HS384', 'HS512'].map((a) => <option key={a}>{a}</option>)}</select>
        </Field>
        <Field label="Secret" className="grow"><input value={secret} onChange={(e) => setSecret(e.target.value)} /></Field>
        <button className="btn primary" onClick={sign}>Sign</button>
        <button className="btn" onClick={unsigned}>alg=none</button>
      </div>
      <div className="muted small">Signing runs in the toolbox, because <code>crypto.subtle</code> isn't available over plain HTTP.</div>
      {out && (
        <div>
          <div className="field-label row">Result <span className="grow" /><CopyBtn text={out} /><button className="btn sm" onClick={() => setToken(out)}>Decode it</button></div>
          <pre className="out mono wrap-any">{out}</pre>
        </div>
      )}
    </div>
  )
}
