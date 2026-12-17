import { useMemo, useRef, useState } from 'react'
import { useStore } from '../store.js'
import { del, uploadFiles } from '../api.js'
import { fmtSize, fmtTime, toolForFile } from '../util.js'
import { CopyBtn, Empty } from '../components/ui.jsx'
import FilePreview from '../components/FilePreview.jsx'
import { toastError } from '../components/Toasts.jsx'

export default function Files() {
  const files = useStore((s) => s.files)
  const challenges = useStore((s) => s.challenges)
  const [target, setTarget] = useState('')
  const [q, setQ] = useState('')
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [showSynced, setShowSynced] = useState(false)
  const input = useRef(null)

  const groups = useMemo(() => {
    const needle = q.toLowerCase()
    const byChal = new Map()
    for (const f of files) {
      if (!showSynced && f.source === 'platform') continue
      if (needle && !f.rel_path.toLowerCase().includes(needle)) continue
      const k = f.challenge_id || 0
      byChal.set(k, [...(byChal.get(k) || []), f])
    }
    const names = new Map(challenges.map((c) => [c.id, c]))
    return [...byChal.entries()]
      .map(([id, list]) => ({ id, chal: names.get(id), list }))
      .sort((a, b) => (a.id === 0 ? 1 : b.id === 0 ? -1 : (a.chal?.name || '').localeCompare(b.chal?.name || '')))
  }, [files, challenges, q, showSynced])

  async function upload(list) {
    if (!list?.length) return
    setBusy(true)
    try { await uploadFiles(list, { challengeId: target || null }) } catch (e) { toastError(e) } finally { setBusy(false) }
  }

  async function remove(f) {
    if (!window.confirm(`Delete ${f.name}?`)) return
    try { await del(`/api/files/${f.id}`) } catch (e) { toastError(e) }
  }

  return (
    <div className="page">
      <div className="page-head"><h1>Files</h1><span className="muted small">Everything here is also under <code>/ctf/</code> in the terminal.</span></div>
      <div
        className={`card dropzone big ${drag ? 'drag' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files) }}
      >
        <div className="row wrap">
          <span>Drop files here or</span>
          <button className="btn primary" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Choose files'}</button>
          <input ref={input} type="file" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
          <span>to attach to</span>
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Shared (no challenge)</option>
            {challenges.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      <div className="toolbar">
        <input className="search" placeholder="Filter by name…" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="check small"><input type="checkbox" checked={showSynced} onChange={(e) => setShowSynced(e.target.checked)} /> show attachments synced from the platform</label>
      </div>

      {!files.length && <Empty>No files yet.</Empty>}
      {groups.map(({ id, chal, list }) => {
        const visible = list
        return (
          <section key={id} className="card">
            <div className="card-title">
              {id === 0 ? 'Shared' : chal ? <a href={`#/board/${id}`}>{chal.name}</a> : `Challenge #${id}`}
              <span className="muted small">{visible.length} file(s)</span>
            </div>
            <table className="table files-table">
              <tbody>
                {visible.map((f) => (
                  <tr key={f.id}>
                    <td className="ellipsis"><button className="btn link" onClick={() => setPreview(f)}>{f.name}</button></td>
                    <td className="muted num">{fmtSize(f.size)}</td>
                    <td className="muted">{f.source === 'platform' ? 'platform' : f.uploaded_by}</td>
                    <td className="muted">{fmtTime(f.created_at)}</td>
                    <td className="actions">
                      <a className="btn sm" href={`#/${toolForFile(f.name)}?file=${encodeURIComponent(f.rel_path)}`}>Analyze</a>
                      <a className="btn sm" href={`/api/files/${f.id}/download`}>⬇</a>
                      <CopyBtn text={`/ctf/${f.rel_path}`} label="Path" />
                      <button className="btn sm ghost" onClick={() => remove(f)}>🗑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      })}
      {preview && <FilePreview file={preview} onClose={() => setPreview(null)} />}
    </div>
  )
}
