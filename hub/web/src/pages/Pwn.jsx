import { useCallback, useEffect, useMemo, useState } from 'react'
import { tool } from '../api.js'
import { useStore } from '../store.js'
import { useLocalState } from '../util.js'
import { cyclic, cyclicFind, pack, escapeBytes, parseBytes, unpack, parseConnection, pwnTemplate } from '../lib/pwn.js'
import FilePicker from '../components/FilePicker.jsx'
import { Tabs, Field, FlagText, CopyBtn, ErrorBox, Spinner, Collapsible, useAction } from '../components/ui.jsx'

export default function Pwn({ route }) {
  const [file, setFile] = useState(route.query.file || '')
  const [tab, setTab] = useLocalState('pwn.tab', 'binary')
  const [info, setInfo] = useState(null)
  useEffect(() => { if (route.query.chal) setTab('template') }, [route.query.chal])
  return (
    <div className="page">
      <div className="page-head"><h1>Pwn & Reversing</h1></div>
      <div className="card"><Field label="Binary"><FilePicker value={file} onChange={(f) => { setFile(f); setInfo(null) }} /></Field></div>
      <Tabs tabs={[['binary', 'Binary info'], ['rop', 'ROP gadgets'], ['disasm', 'Disassembly'], ['cyclic', 'Cyclic & pack'], ['template', 'Exploit template']]} value={tab} onChange={setTab} />
      {tab === 'binary' && <Info file={file} info={info} setInfo={setInfo} />}
      {tab === 'rop' && <Rop file={file} />}
      {tab === 'disasm' && <Disasm file={file} info={info} />}
      {tab === 'cyclic' && <><Cyclic /><Pack /></>}
      {tab === 'template' && <Template file={file} info={info} chalId={route.query.chal} />}
    </div>
  )
}

const NeedFile = () => <div className="card muted">Pick a binary first.</div>

function Info({ file, info, setInfo }) {
  const fn = useCallback(() => tool('/pwn/info', { file }), [file])
  const { busy, error, run } = useAction(fn)
  const og = useAction(useCallback(() => tool('/pwn/onegadget', { file }), [file]))
  if (!file) return <NeedFile />
  const prot = info && !info.error ? [
    ['RELRO', info.relro || 'none', info.relro === 'Full'], ['Canary', info.canary ? 'yes' : 'no', info.canary],
    ['NX', info.nx ? 'yes' : 'no', info.nx], ['PIE', info.pie ? 'yes' : 'no', info.pie],
  ] : []
  return (
    <div className="card">
      <div className="row wrap">
        <button className="btn primary" disabled={busy} onClick={async () => { const r = await run(); if (r) setInfo(r) }}>{busy ? 'Analyzing…' : 'Analyze ELF'}</button>
        <button className="btn" disabled={og.busy} onClick={og.run}>{og.busy ? 'Running…' : 'one_gadget (for libc)'}</button>
        {(busy || og.busy) && <Spinner />}
      </div>
      <ErrorBox error={error || og.error} />
      {og.result && <FlagText text={og.result.output} maxHeight="300px" />}
      {info && (
        <div className="results">
          <div className="mono small">{info.file}</div>
          {info.error ? <div className="error-box">{info.error}</div> : (
            <>
              <div className="prot">
                <span className="chip">{info.arch} · {info.bits}-bit · {info.endian}</span>
                {info.static && <span className="chip">static</span>}
                {prot.map(([k, v, on]) => <span key={k} className={`chip ${on ? 'chip-bad' : 'chip-ok'}`} title={on ? 'protection on' : 'protection off'}>{k}: {v}</span>)}
              </div>
              <div className="mono small">entry {info.entry}{info.binsh && <> · "/bin/sh" at {info.binsh}</>}</div>
              {Object.keys(info.interesting || {}).length > 0 && (
                <Collapsible title={`Interesting symbols (${Object.keys(info.interesting).length})`} defaultOpen>
                  <SymTable obj={info.interesting} />
                </Collapsible>
              )}
              <Collapsible title={`Functions (${info.functions.length})`}>
                <SymTable obj={Object.fromEntries(info.functions.map((f) => [f.name, f.addr]))} />
              </Collapsible>
              <Collapsible title={`PLT (${Object.keys(info.plt || {}).length})`}><SymTable obj={info.plt} /></Collapsible>
              <Collapsible title={`GOT (${Object.keys(info.got || {}).length})`}><SymTable obj={info.got} /></Collapsible>
              <Collapsible title="checksec"><pre className="out small">{info.checksec}</pre></Collapsible>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function SymTable({ obj }) {
  return (
    <table className="table small mono">
      <tbody>
        {Object.entries(obj || {}).map(([k, v]) => (
          <tr key={k}><td className="ellipsis">{k}</td><td>{v}</td><td className="actions"><CopyBtn text={v} className="btn ghost sm" /></td></tr>
        ))}
      </tbody>
    </table>
  )
}

function Rop({ file }) {
  const [filter, setFilter] = useState('')
  const [depth, setDepth] = useState(10)
  const fn = useCallback(() => tool('/pwn/rop', { file, filter, depth: Number(depth) || 10 }), [file, filter, depth])
  const { busy, error, result: r, run } = useAction(fn)
  if (!file) return <NeedFile />
  return (
    <div className="card">
      <form className="row wrap" onSubmit={(e) => { e.preventDefault(); run() }}>
        <Field label="Filter (regex)" className="grow"><input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="pop rdi" /></Field>
        <Field label="Depth"><input type="number" value={depth} onChange={(e) => setDepth(e.target.value)} style={{ width: 70 }} /></Field>
        <button className="btn primary" disabled={busy}>{busy ? 'Searching…' : 'Find gadgets'}</button>
      </form>
      <ErrorBox error={error} />
      {r && (
        <>
          {r.error && <div className="error-box">{r.error}</div>}
          {Object.keys(r.useful || {}).length > 0 && (
            <table className="table small mono">
              <tbody>{Object.entries(r.useful).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td><td className="actions"><CopyBtn text={v.split(' ')[0]} label="addr" className="btn ghost sm" /></td></tr>)}</tbody>
            </table>
          )}
          <div className="muted small">{r.total} gadgets{r.total > r.lines.length ? ` (showing ${r.lines.length})` : ''}</div>
          <pre className="out small" style={{ maxHeight: 500 }}>{r.lines.join('\n')}</pre>
        </>
      )}
    </div>
  )
}

function Disasm({ file, info }) {
  const [func, setFunc] = useState('main')
  const [engine, setEngine] = useState('objdump')
  const fn = useCallback(() => tool('/pwn/disasm', { file, func, engine }), [file, func, engine])
  const { busy, error, result: r, run } = useAction(fn)
  if (!file) return <NeedFile />
  return (
    <div className="card">
      <form className="row wrap" onSubmit={(e) => { e.preventDefault(); run() }}>
        <Field label="Function">
          <input list="fn-list" value={func} onChange={(e) => setFunc(e.target.value)} />
          <datalist id="fn-list">{(info?.functions || []).map((f) => <option key={f.name} value={f.name} />)}</datalist>
        </Field>
        <Field label="Engine">
          <select value={engine} onChange={(e) => setEngine(e.target.value)}>
            <option value="objdump">objdump</option><option value="r2">radare2 (pdf)</option><option value="r2dec">radare2 (pdc pseudo-C)</option>
          </select>
        </Field>
        <button className="btn primary" disabled={busy}>{busy ? 'Disassembling…' : 'Disassemble'}</button>
      </form>
      <ErrorBox error={error} />
      {r && <FlagText text={r.output} maxHeight="600px" />}
    </div>
  )
}

function Cyclic() {
  const [len, setLen] = useState(200)
  const [n, setN] = useState(4)
  const [find, setFind] = useState('')
  const pattern = useMemo(() => cyclic(Math.min(Number(len) || 0, 100000), Number(n)), [len, n])
  const offset = useMemo(() => (find.trim() ? cyclicFind(find, Number(n)) : null), [find, n])
  return (
    <div className="card">
      <div className="card-title">Cyclic pattern <span className="muted small">same as pwntools cyclic()</span></div>
      <div className="row wrap">
        <Field label="Length"><input type="number" value={len} onChange={(e) => setLen(e.target.value)} style={{ width: 100 }} /></Field>
        <Field label="n"><select value={n} onChange={(e) => setN(e.target.value)}><option value={4}>4 (32-bit)</option><option value={8}>8 (64-bit)</option></select></Field>
        <CopyBtn text={pattern} label="Copy pattern" className="btn" />
      </div>
      <pre className="out small clamp wrap-any">{pattern}</pre>
      <div className="row wrap">
        <Field label="Find offset of" hint="0x6161616c, decimal, or the raw chars (laaa)" className="grow"><input className="mono" value={find} onChange={(e) => setFind(e.target.value)} /></Field>
        {offset != null && <div className="big-num">{offset >= 0 ? `offset ${offset}` : 'not found'}</div>}
      </div>
    </div>
  )
}

function Pack() {
  const [num, setNum] = useState('0x401136')
  const [bytesIn, setBytesIn] = useState('')
  const [mode, setMode] = useState('escaped')
  let packed = ''
  try { packed = num.trim() ? `p32: ${escapeBytes(pack(num, 32))}\np64: ${escapeBytes(pack(num, 64))}` : '' } catch { packed = 'not a number' }
  let unpacked = ''
  try {
    if (bytesIn) {
      const b = parseBytes(bytesIn, mode)
      unpacked = `u32: 0x${unpack(b, 32).toString(16)}\nu64: 0x${unpack(b, 64).toString(16)}  (${b.length} bytes)`
    }
  } catch (e) { unpacked = e.message }
  return (
    <div className="card">
      <div className="card-title">Little-endian pack / unpack</div>
      <div className="grid-2">
        <div>
          <Field label="Integer"><input className="mono" value={num} onChange={(e) => setNum(e.target.value)} /></Field>
          <pre className="out small">{packed}</pre>
        </div>
        <div>
          <div className="row">
            <Field label="Bytes" className="grow"><input className="mono" value={bytesIn} onChange={(e) => setBytesIn(e.target.value)} placeholder="\x36\x11\x40" /></Field>
            <Field label="as"><select value={mode} onChange={(e) => setMode(e.target.value)}><option value="escaped">\x escaped</option><option value="hex">hex</option><option value="text">text</option></select></Field>
          </div>
          <pre className="out small">{unpacked}</pre>
        </div>
      </div>
    </div>
  )
}

function Template({ file, info, chalId }) {
  const challenges = useStore((s) => s.challenges)
  const [chal, setChal] = useState(chalId || '')
  const [host, setHost] = useState('')
  const [port, setPort] = useState('')
  const [libc, setLibc] = useState('')
  useEffect(() => {
    const c = challenges.find((x) => x.id === Number(chal))
    const conn = c && parseConnection(c.connection_info || '')
    if (conn) { setHost(conn.host); setPort(conn.port) }
  }, [chal, challenges])
  const script = pwnTemplate({ binary: file ? `/ctf/${file}` : '', host, port, arch: info?.arch || 'amd64', libc: libc ? `/ctf/${libc}` : '' })
  return (
    <div className="card">
      <div className="row wrap">
        <Field label="Challenge">
          <select value={chal} onChange={(e) => setChal(e.target.value)}>
            <option value="">—</option>
            {challenges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Host"><input value={host} onChange={(e) => setHost(e.target.value)} /></Field>
        <Field label="Port"><input value={port} onChange={(e) => setPort(e.target.value)} style={{ width: 90 }} /></Field>
        <Field label="libc" className="grow"><FilePicker value={libc} onChange={setLibc} placeholder="(optional)" /></Field>
      </div>
      <div className="field-label row">solve.py <span className="muted small">run with <code>python3 solve.py REMOTE</code> or <code>GDB</code></span><span className="grow" /><CopyBtn text={script} /></div>
      <pre className="out mono">{script}</pre>
    </div>
  )
}
