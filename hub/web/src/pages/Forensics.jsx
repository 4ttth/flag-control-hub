import { useCallback, useState } from 'react'
import { tool } from '../api.js'
import { useStore } from '../store.js'
import FilePicker from '../components/FilePicker.jsx'
import { Field, Flags, FlagText, Collapsible, ErrorBox, Spinner, CopyBtn, useAction } from '../components/ui.jsx'
import { Artifacts } from './Stego.jsx'

export default function Forensics({ route }) {
  const [file, setFile] = useState(route.query.file || '')
  return (
    <div className="page">
      <div className="page-head"><h1>Network forensics</h1><span className="muted small">tshark summaries, exported objects and stream following</span></div>
      <div className="card"><Field label="Capture (.pcap / .pcapng)"><FilePicker value={file} onChange={setFile} filter={(f) => /\.(pcapng?|cap)$/i.test(f.name)} /></Field></div>
      {file && <Summary key={file} file={file} />}
      {file && <Stream key={`s-${file}`} file={file} />}
    </div>
  )
}

function Summary({ file }) {
  const flagRegex = useStore((s) => s.settings.flag_regex)
  const fn = useCallback(() => tool('/forensics/pcap', { file, flag_regex: flagRegex }), [file, flagRegex])
  const { busy, error, result: r, run } = useAction(fn)
  return (
    <div className="card">
      <div className="card-title">Summary</div>
      <div className="row"><button className="btn primary" disabled={busy} onClick={run}>{busy ? 'Analyzing…' : 'Analyze capture'}</button>{busy && <Spinner label="big captures take a while" />}</div>
      <ErrorBox error={error} />
      {r && (
        <div className="results">
          {r.workdir && <div className="muted small">Output in <code>/ctf/{r.workdir}</code></div>}
          <Flags flags={r.flags} />
          {r.results.map((t, i) => (
            <Collapsible key={i} defaultOpen={i < 2} title={<><span className={`dot ${t.ok ? 'ok' : 'bad'}`} /> {t.tool}</>} extra={<CopyBtn text={t.output} />}>
              <FlagText text={t.output} maxHeight="400px" />
            </Collapsible>
          ))}
          {r.artifacts?.length > 0 && <Artifacts list={r.artifacts} />}
        </div>
      )}
    </div>
  )
}

function Stream({ file }) {
  const flagRegex = useStore((s) => s.settings.flag_regex)
  const [index, setIndex] = useState(0)
  const [proto, setProto] = useState('tcp')
  const [mode, setMode] = useState('ascii')
  const fn = useCallback(() => tool('/forensics/stream', { file, index: Number(index) || 0, proto, mode, flag_regex: flagRegex }), [file, index, proto, mode, flagRegex])
  const { busy, error, result: r, run } = useAction(fn)
  return (
    <div className="card">
      <div className="card-title">Follow stream</div>
      <form className="row wrap" onSubmit={(e) => { e.preventDefault(); run() }}>
        <Field label="Stream #"><input type="number" min={0} value={index} onChange={(e) => setIndex(e.target.value)} style={{ width: 90 }} /></Field>
        <Field label="Protocol"><select value={proto} onChange={(e) => setProto(e.target.value)}>{['tcp', 'udp', 'http', 'tls'].map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field label="Mode"><select value={mode} onChange={(e) => setMode(e.target.value)}>{['ascii', 'hex', 'raw'].map((p) => <option key={p}>{p}</option>)}</select></Field>
        <button className="btn primary" disabled={busy}>{busy ? 'Loading…' : 'Follow'}</button>
        <button type="button" className="btn" disabled={busy || Number(index) <= 0} onClick={() => setIndex(Math.max(0, Number(index) - 1))}>◀</button>
        <button type="button" className="btn" disabled={busy} onClick={() => setIndex(Number(index) + 1)}>▶</button>
      </form>
      <ErrorBox error={error} />
      {r && <><Flags flags={r.flags} /><FlagText text={r.output} maxHeight="600px" /></>}
    </div>
  )
}
