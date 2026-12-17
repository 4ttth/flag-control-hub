import { useCallback, useState } from 'react'
import { tool } from '../api.js'
import { useStore } from '../store.js'
import { fmtSize, rawUrl } from '../util.js'
import FilePicker from '../components/FilePicker.jsx'
import JobViewer from '../components/JobViewer.jsx'
import { Field, Flags, FlagText, Collapsible, ErrorBox, Spinner, Modal, CopyBtn, useAction } from '../components/ui.jsx'

export default function Stego({ route }) {
  const [file, setFile] = useState(route.query.file || '')
  return (
    <div className="page">
      <div className="page-head"><h1>Stego & Files</h1><span className="muted small">Aperisolve-style: file, exiftool, binwalk, zsteg, steghide, bit planes, strings…</span></div>
      <div className="card">
        <Field label="File"><FilePicker value={file} onChange={setFile} /></Field>
      </div>
      {file && <Analyze key={file} file={file} />}
      {file && <Stegseek file={file} />}
      {file && <Strings file={file} />}
    </div>
  )
}

function Analyze({ file }) {
  const flagRegex = useStore((s) => s.settings.flag_regex)
  const [password, setPassword] = useState('')
  const [big, setBig] = useState(null)
  const fn = useCallback(() => tool('/stego/analyze', { file, password, flag_regex: flagRegex }), [file, password, flagRegex])
  const { busy, error, result: r, run } = useAction(fn)

  return (
    <div className="card">
      <div className="card-title">Full analysis</div>
      <form className="row wrap" onSubmit={(e) => { e.preventDefault(); run() }}>
        <Field label="steghide/outguess password"><input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="(empty)" /></Field>
        <button className="btn primary" disabled={busy}>{busy ? 'Analyzing…' : 'Analyze'}</button>
        {busy && <Spinner label="This can take up to a minute for big files" />}
      </form>
      <ErrorBox error={error} />
      {r && (
        <div className="results">
          <div className="muted small">Type: <code>{r.mime}</code>{r.workdir && <> · output in <code>/ctf/{r.workdir}</code></>}</div>
          <Flags flags={r.flags} />
          {r.images?.length > 0 && (
            <>
              <div className="section-title">Image views ({r.images.length})</div>
              <div className="img-grid">
                {r.images.map((im) => (
                  <figure key={im.path} className="img-tile" onClick={() => setBig(im)}>
                    <img src={rawUrl(im.path)} alt={im.label} loading="lazy" />
                    <figcaption>{im.label}</figcaption>
                  </figure>
                ))}
              </div>
            </>
          )}
          <div className="section-title">Tool outputs</div>
          {r.results.map((t, i) => (
            <Collapsible
              key={i}
              defaultOpen={/flag|found|extract/i.test(t.output || '') && t.ok && (t.output || '').length < 4000}
              title={<><span className={`dot ${t.ok ? 'ok' : t.missing ? 'muted' : 'bad'}`} /> {t.tool} <span className="muted small">{(t.output || '').split('\n').length} lines</span></>}
              extra={<CopyBtn text={t.output} />}
            >
              {t.cmd && <div className="job-cmd"><code>{t.cmd}</code></div>}
              <FlagText text={t.output} maxHeight="400px" />
            </Collapsible>
          ))}
          {r.artifacts?.length > 0 && <Artifacts list={r.artifacts} />}
        </div>
      )}
      {big && (
        <Modal wide title={big.label} onClose={() => setBig(null)} footer={<a className="btn" href={rawUrl(big.path)} target="_blank" rel="noreferrer">Open full size</a>}>
          <div className="preview-img pixel"><img src={rawUrl(big.path)} alt={big.label} /></div>
        </Modal>
      )}
    </div>
  )
}

export function Artifacts({ list }) {
  return (
    <Collapsible title={`Extracted files / artifacts (${list.length})`} defaultOpen={list.length <= 20}>
      <table className="table small">
        <tbody>
          {list.map((a) => (
            <tr key={a.path}>
              <td className="ellipsis"><a href={rawUrl(a.path)} target="_blank" rel="noreferrer">{a.path.split('/').slice(2).join('/') || a.path}</a></td>
              <td className="num muted">{fmtSize(a.size)}</td>
              <td className="actions">
                <a className="btn sm" href={`#/stego?file=${encodeURIComponent(a.path)}`}>Analyze</a>
                <a className="btn sm" href={rawUrl(a.path)} download>⬇</a>
                <CopyBtn text={`/ctf/${a.path}`} label="Path" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Collapsible>
  )
}

function Stegseek({ file }) {
  const [wordlist, setWordlist] = useState('rockyou')
  const [job, setJob] = useState(null)
  const fn = useCallback(() => tool('/stego/stegseek', { file, wordlist }), [file, wordlist])
  const { busy, error, run } = useAction(fn)
  return (
    <div className="card">
      <div className="card-title">Stegseek (crack steghide passphrase)</div>
      <form className="row wrap" onSubmit={async (e) => { e.preventDefault(); const j = await run(); if (j) setJob(j) }}>
        <Field label="Wordlist" hint="rockyou, a /usr/share/… path, or a hub file path"><input value={wordlist} onChange={(e) => setWordlist(e.target.value)} /></Field>
        <button className="btn" disabled={busy}>Start job</button>
      </form>
      <ErrorBox error={error} />
      {job && <JobViewer job={job} onClose={() => setJob(null)} />}
    </div>
  )
}

function Strings({ file }) {
  const flagRegex = useStore((s) => s.settings.flag_regex)
  const [min, setMin] = useState(6)
  const [grep, setGrep] = useState('')
  const fn = useCallback(() => tool('/file/strings', { file, min: Number(min) || 4, grep, flag_regex: flagRegex }), [file, min, grep, flagRegex])
  const { busy, error, result: r, run } = useAction(fn)
  return (
    <div className="card">
      <div className="card-title">Strings</div>
      <form className="row wrap" onSubmit={(e) => { e.preventDefault(); run() }}>
        <Field label="Min length"><input type="number" value={min} onChange={(e) => setMin(e.target.value)} style={{ width: 80 }} /></Field>
        <Field label="Filter (regex, case-insensitive)" className="grow"><input value={grep} onChange={(e) => setGrep(e.target.value)} placeholder="e.g. flag|pass|key" /></Field>
        <button className="btn" disabled={busy}>{busy ? 'Running…' : 'Run strings'}</button>
      </form>
      <ErrorBox error={error} />
      {r && (
        <>
          <Flags flags={r.flags} />
          <div className="muted small">{r.count} lines{r.count > r.lines.length ? ` (showing ${r.lines.length})` : ''}</div>
          <FlagText text={r.lines.join('\n')} maxHeight="400px" />
        </>
      )}
    </div>
  )
}
