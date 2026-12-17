import { useCallback, useEffect, useState } from 'react'
import { get, post, put, del, tool } from '../api.js'
import { useStore } from '../store.js'
import { fmtAgo } from '../util.js'
import { Field, ErrorBox, Spinner, useAction } from '../components/ui.jsx'
import { toast, toastError } from '../components/Toasts.jsx'

export default function Settings() {
  return (
    <div className="page settings">
      <div className="page-head"><h1>Settings</h1></div>
      <Extension />
      <TeamSettings />
      <Platform />
      <SopEditor />
      <div className="grid-2">
        <ArchiveStatus />
        <KbStatus />
      </div>
      <BulkImport />
      <div className="grid-2">
        <CyberChefUpdate />
        <div className="card">
          <div className="card-title">Writeups</div>
          <p className="muted small">Download every entry's notes, plus solved entries and their flags, as one Markdown file. Many events forbid publishing competition data or vulnerability details without the organizers' clearance: keep this file inside the team.</p>
          <a className="btn" href="/api/challenges/export/writeups">Export writeups.md</a>
        </div>
      </div>
      <ToolboxHealth />
    </div>
  )
}

function TeamSettings() {
  const settings = useStore((s) => s.settings)
  const [f, setF] = useState(settings)
  const [error, setError] = useState(null)
  useEffect(() => { setF(settings) }, [settings])
  async function save(e) {
    e.preventDefault()
    setError(null)
    try { await put('/api/settings', f); toast('Settings saved', { kind: 'ok' }) } catch (err) { setError(err) }
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <form className="card form" onSubmit={save}>
      <div className="card-title">Team</div>
      <div className="grid-2">
        <Field label="Team name" hint="Shown in the sidebar and highlighted on the scoreboard"><input value={f.team_name} onChange={set('team_name')} /></Field>
        <Field label="Flag regex" hint="Used to highlight flags in tool output and for auto-decode"><input className="mono" value={f.flag_regex} onChange={set('flag_regex')} /></Field>
      </div>
      <Field label="Hub LAN URL (optional)" hint="LAN address challenge servers on the venue network use to reach this laptop, e.g. http://10.0.0.5:8080. Used for request-catcher links. Do not expose the hub to the internet (no tunnels): most events ban unauthorized external systems."><input value={f.hub_public_url} onChange={set('hub_public_url')} placeholder={window.location.origin} /></Field>
      <ErrorBox error={error} />
      <div className="row end"><button className="btn primary">Save</button></div>
    </form>
  )
}

const TYPE_FIELDS = {
  manual: [],
  ctfd: [['url', 'Platform URL', 'https://ctf.example.com'], ['token', 'Access token', 'Settings → Access Tokens on CTFd', true], ['cookie', 'or session cookie', 'session=…  (used when no token)', true]],
  rctf: [['url', 'Platform URL', 'https://ctf.example.com'], ['teamToken', 'Team login link or team token', 'https://ctf.example.com/login?token=…', true], ['token', 'or auth token', 'Bearer token from local storage', true]],
  gzctf: [['url', 'Platform URL', 'https://ctf.example.com'], ['gameId', 'Game ID', 'the number in /games/<id>'], ['cookie', 'GZCTF_Token cookie', 'GZCTF_Token=…', true], ['username', 'or username', ''], ['password', 'and password', '', true]],
}

function Platform() {
  const platform = useStore((s) => s.platform)
  const [f, setF] = useState(platform.config)
  const [dirty, setDirty] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [busy, setBusy] = useState('')
  useEffect(() => { if (!dirty) setF(platform.config) }, [platform.config, dirty])

  const set = (k) => (e) => { setDirty(true); setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }) }

  async function save() {
    setBusy('save')
    try { await put('/api/platform', f); setDirty(false); toast('Platform settings saved — syncing shortly', { kind: 'ok' }) } catch (e) { toastError(e) } finally { setBusy('') }
  }
  async function test() {
    setBusy('test')
    setTestResult(null)
    try {
      if (dirty) { await put('/api/platform', f); setDirty(false) }
      setTestResult(await post('/api/platform/test'))
    } catch (e) { setTestResult({ ok: false, message: e.message }) } finally { setBusy('') }
  }
  async function sync() {
    setBusy('sync')
    try {
      const r = await post('/api/platform/sync')
      toast(r.lastError ? `Sync failed: ${r.lastError}` : `Synced ${r.lastCount} challenges`, { kind: r.lastError ? 'error' : 'ok' })
    } catch (e) { toastError(e) } finally { setBusy('') }
  }

  const fields = TYPE_FIELDS[f.type] || []
  return (
    <div className="card form">
      <div className="card-title">CTF platform</div>
      <div className="row wrap">
        <Field label="Type">
          <select value={f.type} onChange={set('type')}>
            <option value="manual">Manual (no platform)</option>
            <option value="ctfd">CTFd</option>
            <option value="rctf">rCTF</option>
            <option value="gzctf">GZCTF</option>
          </select>
        </Field>
        {f.type !== 'manual' && <>
          <Field label="Sync every (s)"><input type="number" min={60} value={f.interval} onChange={set('interval')} style={{ width: 90 }} /></Field>
          <label className="check"><input type="checkbox" checked={!!f.autoDownload} onChange={set('autoDownload')} /> download challenge files</label>
          <label className="check"><input type="checkbox" checked={!!f.archive} onChange={set('archive')} /> archive linked pages once (headless Chromium)</label>
          <label className="check" title="For self-signed certificates"><input type="checkbox" checked={!!f.insecure} onChange={set('insecure')} /> ignore TLS errors</label>
        </>}
      </div>
      {fields.map(([k, label, hint, secret]) => (
        <Field key={k} label={label} hint={secret ? `${hint ? hint + ' · ' : ''}stored on the hub; leave the masked value to keep it` : hint}>
          <div className="row">
            <input className="grow mono" type={k === 'password' ? 'password' : 'text'} value={f[k] ?? ''} onChange={set(k)} placeholder={secret ? '' : hint} autoComplete="off" />
            {secret && f[k] && <button type="button" className="btn sm ghost" onClick={() => { setDirty(true); setF({ ...f, [k]: null }) }} title="Clear the stored value">Clear</button>}
          </div>
        </Field>
      ))}
      <div className="row wrap">
        <button className="btn primary" disabled={!!busy} onClick={save}>{busy === 'save' ? 'Saving…' : 'Save'}</button>
        {f.type !== 'manual' && <button className="btn" disabled={!!busy} onClick={test}>{busy === 'test' ? 'Testing…' : 'Test connection'}</button>}
        {f.type !== 'manual' && <button className="btn" disabled={!!busy || platform.syncing} onClick={sync}>{busy === 'sync' || platform.syncing ? 'Syncing…' : 'Sync now'}</button>}
        {dirty && <span className="muted small">unsaved changes</span>}
      </div>
      {testResult && <div className={testResult.ok ? 'ok-box' : 'error-box'}>{testResult.message}</div>}
      {platform.config?.type !== 'manual' && (
        <div className="muted small">
          Last sync {fmtAgo(platform.lastSync)}{platform.lastCount ? ` · ${platform.lastCount} challenges` : ''}
          {platform.nextSync ? ` · next in ${Math.max(0, Math.round((platform.nextSync - Date.now()) / 1000))}s` : ''}
        </div>
      )}
      {platform.lastError && <div className="error-box">Last error: {platform.lastError}</div>}
    </div>
  )
}

function BulkImport() {
  const [text, setText] = useState('')
  const fn = useCallback(() => post('/api/challenges/bulk', { text }), [text])
  const { busy, error, run } = useAction(fn)
  return (
    <div className="card form">
      <div className="card-title">Bulk import</div>
      <p className="muted small">One challenge per line, <code>category | name | points | description</code>, or a JSON array of <code>{'{name, category, points, description, connection_info}'}</code>. Lines starting with # are ignored.</p>
      <textarea rows={6} className="mono" value={text} onChange={(e) => setText(e.target.value)} placeholder={'web | Baby SQLi | 100 | Login as admin\npwn | ret2win | 200\ncrypto | Tiny RSA | 150'} />
      <ErrorBox error={error} />
      <div className="row end">
        <button className="btn primary" disabled={!text.trim() || busy} onClick={async () => {
          const r = await run()
          if (r) { toast(`Imported ${r.created} challenge(s)`, { kind: 'ok' }); setText('') }
        }}>{busy ? 'Importing…' : 'Import'}</button>
      </div>
    </div>
  )
}

function CyberChefUpdate() {
  const internet = useStore((s) => s.internet)
  const [v, setV] = useState(null)
  const load = () => get('/api/cyberchef/version').then(setV).catch(() => {})
  useEffect(() => { load() }, [])
  const fn = useCallback(() => post('/api/cyberchef/update'), [])
  const { busy, error, run } = useAction(fn)
  return (
    <div className="card">
      <div className="card-title">CyberChef</div>
      <div className="small">Bundled: <code>{v?.bundled || 'none'}</code> · Updated copy: <code>{v?.updated || 'none'}</code></div>
      <p className="muted small">Downloads the latest release from GitHub into the data volume. Needs internet.</p>
      <ErrorBox error={error} />
      <button className="btn" disabled={busy || internet === false} onClick={async () => { const r = await run(); if (r) { toast(`CyberChef updated to ${r.version}`, { kind: 'ok' }); load() } }}>
        {busy ? 'Updating…' : 'Update CyberChef'}
      </button>
    </div>
  )
}

function ToolboxHealth() {
  const fn = useCallback(() => tool('/health'), [])
  const { busy, error, result, run } = useAction(fn)
  useEffect(() => { run() }, [run])
  return (
    <div className="card">
      <div className="card-title">Toolbox <span className="grow" /><button className="btn sm" onClick={run} disabled={busy}>Refresh</button></div>
      {busy && <Spinner />}
      <ErrorBox error={error} />
      {result && (
        <>
          <div className="small">rockyou: {result.rockyou ? '✅' : '❌'} · SecLists: {result.seclists ? '✅' : '❌'}</div>
          <div className="tool-grid">
            {Object.entries(result.tools).map(([t, ok]) => <span key={t} className={`chip ${ok ? 'chip-ok' : 'chip-bad'}`}>{ok ? '✓' : '✗'} {t}</span>)}
          </div>
        </>
      )}
    </div>
  )
}

function Extension() {
  return (
    <div className="card">
      <div className="card-title">Browser extension (every teammate)</div>
      <ol className="small steps">
        <li><a className="btn sm" href="/extension.zip">Download flag-control-extension.zip</a> and unzip it.</li>
        <li>Chrome/Edge → <span className="mono">chrome://extensions</span> → turn on <b>Developer mode</b> → <b>Load unpacked</b> → pick the unzipped folder.</li>
        <li>Click the extension icon, enter <span className="mono">{window.location.origin}</span>, the team passphrase, your nickname and the CTF platform URL, then <b>Connect</b>.</li>
        <li>Submit flags on the platform with your own account as usual. The extension records every try here, warns before a repeat, and shows a 📚 knowledge-base tooltip when you highlight text.</li>
      </ol>
    </div>
  )
}

function SopEditor() {
  const challenges = useStore((s) => s.challenges)
  const version = useStore((s) => s.sopVersion)
  const [data, setData] = useState(null)
  const [edit, setEdit] = useState(null)
  const load = useCallback(() => get('/api/sop').then(setData).catch(toastError), [])
  useEffect(() => { load() }, [load, version])
  if (!data) return null
  const cats = [...new Set(challenges.map((c) => c.category))].sort()
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  async function save() {
    try {
      await put(`/api/sop/${encodeURIComponent(edit.key)}`, { label: edit.label, items: edit.text })
      setEdit(null); load(); toast('SOP saved', { kind: 'ok' })
    } catch (e) { toastError(e) }
  }
  async function alias(category, key) {
    try { await post('/api/sop/alias', { category, key }); load() } catch (e) { toastError(e) }
  }
  return (
    <div className="card">
      <div className="card-title">SOP checklists <span className="grow" /><button className="btn sm" onClick={() => setEdit({ key: '', label: '', text: '', isNew: true })}>+ New SOP</button></div>
      <p className="muted small">Each notebook entry shows the checklist of its category. Edit them here, add one for a category this CTF invents, and map platform categories to an SOP.</p>
      <div className="sop-keys">
        {Object.entries(data.sops).map(([k, v]) => (
          <button key={k} className="tag" onClick={() => setEdit({ key: k, label: v.label, text: v.items.join('\n') })}>{v.label} · {v.items.length}</button>
        ))}
      </div>
      {cats.length > 0 && (
        <table className="table small" style={{ marginTop: 10 }}>
          <thead><tr><th>Platform category</th><th>Uses SOP</th></tr></thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c}>
                <td>{c}</td>
                <td>
                  <select value={data.aliases[norm(c)] || ''} onChange={(e) => alias(c, e.target.value || null)}>
                    <option value="">automatic</option>
                    {Object.entries(data.sops).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {edit && (
        <div className="form" style={{ marginTop: 12 }}>
          <div className="grid-2">
            <Field label="Key" hint="Short id, e.g. hardware or blockchain"><input value={edit.key} disabled={!edit.isNew} onChange={(e) => setEdit({ ...edit, key: e.target.value })} /></Field>
            <Field label="Label"><input value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} /></Field>
          </div>
          <Field label="Steps, one per line"><textarea rows={12} className="mono" value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} /></Field>
          <div className="row end">
            {!edit.isNew && <button className="btn ghost" onClick={async () => { await del(`/api/sop/${encodeURIComponent(edit.key)}`).catch(toastError); setEdit(null); load() }}>Reset to default</button>}
            <button className="btn" onClick={() => setEdit(null)}>Cancel</button>
            <button className="btn primary" disabled={!edit.key.trim()} onClick={save}>Save</button>
          </div>
        </div>
      )}
    </div>
  )
}

function ArchiveStatus() {
  const live = useStore((s) => s.archive)
  const [data, setData] = useState(null)
  const load = useCallback(() => get('/api/archive').then(setData).catch(() => {}), [])
  useEffect(() => { load() }, [load, live?.running, live?.lastRun])
  const s = live || data
  return (
    <div className="card">
      <div className="card-title">Link archive</div>
      <p className="muted small">After each sync, a headless Chromium opens every link in new challenges once (no link following), saves the page, its resources and a screenshot to <span className="mono">/ctf/&lt;challenge&gt;/_archive/</span> in the terminal, then closes.</p>
      {s && <div className="small">{s.running ? <><Spinner /> {s.current}</> : `${s.ok || 0} saved · ${s.failed || 0} failed · last run ${fmtAgo(s.lastRun)}`}</div>}
      {s?.lastError && <div className="error-box">{s.lastError}</div>}
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn sm" onClick={() => post('/api/archive/run', {}).catch(toastError)}>Archive new links now</button>
        <button className="btn sm" onClick={() => post('/api/archive/run', { retryFailed: true }).catch(toastError)}>Retry failed</button>
      </div>
      {data?.log?.filter((l) => l.status !== 'ok').slice(0, 8).map((l) => <div key={l.id} className="muted small ellipsis" title={l.detail}>⚠ {l.name}: {l.url} — {l.detail}</div>)}
    </div>
  )
}

function KbStatus() {
  const kb = useStore((s) => s.kb)
  return (
    <div className="card">
      <div className="card-title">Knowledge base index</div>
      {kb && <div className="small">{kb.indexing ? <><Spinner /> indexing {kb.progress}…</> : `${(kb.docs || 0).toLocaleString()} sections · indexed ${fmtAgo(kb.lastIndexed)}`}</div>}
      {kb?.error && <div className="error-box">{kb.error}</div>}
      <div className="muted small">{kb?.sources?.map((s) => `${s.source} ${s.n}`).join(' · ')}</div>
      <p className="muted small">Drop PDFs or notes into <span className="mono">flag-control/kb/local/</span> on the host laptop, then re-index.</p>
      <button className="btn sm" onClick={() => post('/api/kb/reindex').catch(toastError)}>Re-index now</button>
    </div>
  )
}
