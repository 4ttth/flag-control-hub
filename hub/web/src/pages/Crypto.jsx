import { useCallback, useMemo, useState } from 'react'
import { tool, get } from '../api.js'
import { useStore } from '../store.js'
import { useLocalState } from '../util.js'
import { OPS, PARAM_CHOICES, autoDecode } from '../lib/ciphers.js'
import JobViewer from '../components/JobViewer.jsx'
import { Tabs, Field, Flags, FlagText, CopyBtn, ErrorBox, Spinner, useAction, useFlagRegex } from '../components/ui.jsx'

export default function Crypto() {
  const [tab, setTab] = useLocalState('crypto.tab', 'classical')
  const internet = useStore((s) => s.internet)
  return (
    <div className="page">
      <div className="page-head"><h1>Crypto</h1></div>
      <Tabs tabs={[['classical', 'Ciphers & encodings'], ['auto', 'Auto-decode'], ['rsa', 'RSA'], ['hash', 'Hashes']]} value={tab} onChange={setTab} />
      {tab === 'classical' && <Classical />}
      {tab === 'auto' && <AutoDecode />}
      {tab === 'rsa' && <Rsa />}
      {tab === 'hash' && <Hashes />}
      {internet && (
        <div className="card">
          <div className="card-title">Online helpers <span className="muted small">(internet is up)</span></div>
          <div className="links">
            <a href="https://www.dcode.fr/cipher-identifier" target="_blank" rel="noreferrer">dCode cipher identifier</a>
            <a href="https://quipqiup.com/" target="_blank" rel="noreferrer">quipqiup (substitution)</a>
            <a href="https://www.guballa.de/vigenere-solver" target="_blank" rel="noreferrer">Vigenère solver</a>
            <a href="http://factordb.com/" target="_blank" rel="noreferrer">factordb</a>
            <a href="https://crackstation.net/" target="_blank" rel="noreferrer">CrackStation</a>
            <a href="https://hashes.com/en/decrypt/hash" target="_blank" rel="noreferrer">hashes.com</a>
            <a href="https://www.boxentriq.com/code-breaking" target="_blank" rel="noreferrer">Boxentriq</a>
            <a href="https://cryptii.com/" target="_blank" rel="noreferrer">cryptii</a>
          </div>
        </div>
      )}
    </div>
  )
}

function Classical() {
  const [input, setInput] = useLocalState('crypto.input', '')
  const [opId, setOpId] = useLocalState('crypto.op', 'caesar-all')
  const [params, setParams] = useLocalState('crypto.params', {})
  const op = OPS.find((o) => o.id === opId) || OPS[0]
  const output = useMemo(() => {
    if (!input) return ''
    try { return op.run(input, params) } catch (e) { return '⚠ ' + e.message }
  }, [input, op, params])

  return (
    <div className="card">
      <div className="split">
        <div className="split-col">
          <Field label="Input"><textarea rows={10} className="mono" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste ciphertext…" /></Field>
          <div className="row wrap">
            <Field label="Operation">
              <select value={opId} onChange={(e) => setOpId(e.target.value)}>
                {OPS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </Field>
            {(op.params || []).map((p) => (
              <Field key={p} label={p}>
                {PARAM_CHOICES[p] ? (
                  <select value={params[p] || PARAM_CHOICES[p][0]} onChange={(e) => setParams({ ...params, [p]: e.target.value })}>
                    {PARAM_CHOICES[p].map((c) => <option key={c}>{c}</option>)}
                  </select>
                ) : (
                  <input value={params[p] ?? ''} onChange={(e) => setParams({ ...params, [p]: e.target.value })} style={{ width: p === 'key' ? 180 : 80 }} />
                )}
              </Field>
            ))}
          </div>
        </div>
        <div className="split-col">
          <div className="field-label row">Output <span className="grow" /><CopyBtn text={output} /><button className="btn sm" onClick={() => setInput(output)}>↩ Use as input</button></div>
          <FlagText text={output} className="tall" />
        </div>
      </div>
    </div>
  )
}

function AutoDecode() {
  const [input, setInput] = useLocalState('crypto.auto', '')
  const re = useFlagRegex()
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  function run() {
    setBusy(true)
    setTimeout(() => {
      setRes(autoDecode(input.trim(), re))
      setBusy(false)
    }, 10)
  }
  return (
    <div className="card">
      <p className="muted small">Tries chains of base64/32/58/85, hex, binary, decimal, octal, URL and morse decoding (plus ROT-N, ROT47, Atbash and reverse at every step) until the team flag regex <code>{re.source}</code> matches.</p>
      <Field label="Input"><textarea rows={6} className="mono" value={input} onChange={(e) => setInput(e.target.value)} /></Field>
      <div className="row"><button className="btn primary" disabled={!input.trim() || busy} onClick={run}>{busy ? 'Searching…' : 'Auto-decode'}</button></div>
      {res && (
        res.found.length ? (
          <div className="flags-found">
            <div className="flags-title">🚩 Found</div>
            {res.found.map((f, i) => (
              <div key={i}>
                <div className="chain">{f.chain.length ? f.chain.join(' → ') : '(as is)'}</div>
                <FlagText text={f.text} />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="muted">No flag found. Intermediate decodings:</div>
            {!res.tree.length && <div className="muted small">Nothing decoded — not a supported encoding.</div>}
            {res.tree.map((n, i) => (
              <div key={i} className="tree-node">
                <div className="chain">{n.chain.join(' → ')} <CopyBtn text={n.text} className="btn ghost sm" /></div>
                <pre className="out small clamp">{n.text}</pre>
              </div>
            ))}
          </>
        )
      )}
    </div>
  )
}

const RSA_FIELDS = ['n', 'e', 'c', 'p', 'q', 'd', 'dp']

function Rsa() {
  const flagRegex = useStore((s) => s.settings.flag_regex)
  const internet = useStore((s) => s.internet)
  const [f, setF] = useLocalState('crypto.rsa', { n: '', e: '65537', c: '', p: '', q: '', d: '', dp: '', pem: '' })
  const [online, setOnline] = useState(true)
  const [job, setJob] = useState(null)
  const [attack, setAttack] = useState('all')
  const [timeout, setTimeoutS] = useState(120)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const solve = useCallback(() => tool('/crypto/rsa', { ...f, online: online && !!internet, flag_regex: flagRegex }), [f, online, internet, flagRegex])
  const quick = useAction(solve)
  const startTool = useCallback(() => tool('/crypto/rsactftool', { n: f.n, e: f.e, c: f.c, pem: f.pem, attack, timeout: Number(timeout) || 120 }), [f, attack, timeout])
  const rct = useAction(startTool)
  const fdbFn = useCallback(() => get(`/api/online/factordb?n=${encodeURIComponent(f.n.trim())}`), [f.n])
  const fdb = useAction(fdbFn)
  const r = quick.result

  return (
    <>
      <div className="card">
        <p className="muted small">Numbers can be decimal or 0x-hex. Paste a PEM public key instead of n/e if you have one. Quick solve tries small e, Fermat, common factors, Wiener, given p/q/d/dp{internet ? ' and factordb' : ''}.</p>
        <div className="grid-2">
          {RSA_FIELDS.map((k) => (
            <Field key={k} label={k}><textarea rows={k === 'n' || k === 'c' ? 3 : 1} className="mono" value={f[k]} onChange={set(k)} /></Field>
          ))}
          <Field label="PEM public key"><textarea rows={3} className="mono" value={f.pem} onChange={set('pem')} placeholder="-----BEGIN PUBLIC KEY-----" /></Field>
        </div>
        <div className="row wrap">
          <button className="btn primary" disabled={quick.busy} onClick={quick.run}>{quick.busy ? 'Solving…' : 'Quick solve'}</button>
          {internet && <label className="check"><input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} /> use factordb</label>}
          {internet && <button className="btn" disabled={!/^\d+$/.test(f.n.trim()) || fdb.busy} onClick={fdb.run}>factordb lookup</button>}
          <button className="btn ghost" onClick={() => setF({ n: '', e: '65537', c: '', p: '', q: '', d: '', dp: '', pem: '' })}>Clear</button>
        </div>
        <ErrorBox error={quick.error || fdb.error} />
        {fdb.result && (
          <div className="out small">factordb: <strong>{fdb.result.status}</strong> {fdb.result.factors.map((x) => `${x.factor}${x.exp > 1 ? '^' + x.exp : ''}`).join(' × ')}</div>
        )}
        {r && (
          <div className="results">
            <Flags flags={r.flags} />
            {r.plaintext != null && (
              <div>
                <div className="field-label row">Plaintext {r.method && <span className="muted small">via {r.method}</span>}<span className="grow" /><CopyBtn text={r.plaintext} /></div>
                <FlagText text={r.plaintext} />
                {r.m_hex && <div className="muted small mono ellipsis">m = {r.m_hex}</div>}
              </div>
            )}
            {r.factors?.length > 0 && <div className="mono small">factors: {r.factors.join(' × ')}</div>}
            {r.d && <div className="mono small ellipsis">d = {r.d}</div>}
            <FlagText text={(r.log || []).join('\n')} className="small" />
          </div>
        )}
      </div>
      <div className="card">
        <div className="card-title">RsaCtfTool (background job)</div>
        <div className="row wrap">
          <Field label="Attack"><input value={attack} onChange={(e) => setAttack(e.target.value)} style={{ width: 160 }} /></Field>
          <Field label="Timeout per attack (s)"><input type="number" value={timeout} onChange={(e) => setTimeoutS(e.target.value)} style={{ width: 90 }} /></Field>
          <button className="btn" disabled={rct.busy} onClick={async () => { const j = await rct.run(); if (j) setJob(j) }}>Start RsaCtfTool</button>
        </div>
        <ErrorBox error={rct.error} />
        {job && <JobViewer job={job} onClose={() => setJob(null)} />}
      </div>
    </>
  )
}

function Hashes() {
  const [hash, setHash] = useLocalState('crypto.hash', '')
  const [c, setC] = useState({ engine: 'john', format: '', mode: '', attack: 'wordlist', mask: '', wordlist: 'rockyou', rules: false })
  const [job, setJob] = useState(null)
  const idFn = useCallback(() => tool('/crypto/hashid', { hash: hash.split('\n')[0].trim() }), [hash])
  const ident = useAction(idFn)
  const crackFn = useCallback(() => tool('/crypto/crack', { hash, ...c }), [hash, c])
  const crack = useAction(crackFn)
  const set = (k) => (e) => setC({ ...c, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  return (
    <div className="card">
      <Field label="Hash(es) — one per line"><textarea rows={3} className="mono" value={hash} onChange={(e) => setHash(e.target.value)} /></Field>
      <div className="row"><button className="btn" disabled={!hash.trim() || ident.busy} onClick={ident.run}>{ident.busy ? 'Identifying…' : 'Identify'}</button></div>
      <ErrorBox error={ident.error} />
      {ident.result && (
        ident.result.candidates?.length ? (
          <table className="table small">
            <thead><tr><th>Type</th><th>hashcat -m</th><th>john</th><th /></tr></thead>
            <tbody>
              {ident.result.candidates.map((x, i) => (
                <tr key={i}>
                  <td title={x.description || ''}>{x.name}</td>
                  <td className="mono">{x.hashcat ?? '—'}</td>
                  <td className="mono">{x.john ?? '—'}</td>
                  <td className="actions">
                    {x.hashcat != null && <button className="btn sm" onClick={() => setC({ ...c, engine: 'hashcat', mode: String(x.hashcat) })}>use hashcat</button>}
                    {x.john && <button className="btn sm" onClick={() => setC({ ...c, engine: 'john', format: x.john })}>use john</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <FlagText text={ident.result.raw || 'No candidates.'} />
      )}

      <div className="section-title">Crack</div>
      <div className="row wrap">
        <Field label="Engine">
          <select value={c.engine} onChange={set('engine')}><option value="john">john</option><option value="hashcat">hashcat</option></select>
        </Field>
        {c.engine === 'john'
          ? <Field label="--format" hint="blank = auto"><input value={c.format} onChange={set('format')} style={{ width: 140 }} /></Field>
          : <Field label="-m mode"><input value={c.mode} onChange={set('mode')} style={{ width: 90 }} /></Field>}
        <Field label="Attack">
          <select value={c.attack} onChange={set('attack')}><option value="wordlist">wordlist</option><option value="mask">mask</option></select>
        </Field>
        {c.attack === 'mask'
          ? <Field label="Mask"><input value={c.mask} onChange={set('mask')} placeholder="?l?l?l?l?d?d" /></Field>
          : <>
            <Field label="Wordlist"><input value={c.wordlist} onChange={set('wordlist')} style={{ width: 200 }} /></Field>
            <label className="check"><input type="checkbox" checked={c.rules} onChange={set('rules')} /> rules</label>
          </>}
        <button className="btn primary" disabled={!hash.trim() || crack.busy} onClick={async () => { const j = await crack.run(); if (j) setJob(j) }}>Start cracking</button>
        {crack.busy && <Spinner />}
      </div>
      <ErrorBox error={crack.error} />
      {job && <JobViewer job={job} onClose={() => setJob(null)} />}
    </div>
  )
}
