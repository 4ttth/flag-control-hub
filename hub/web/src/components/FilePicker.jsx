// Choose an existing hub file or upload a new one. Calls onChange(rel_path, fileRow).
import { useMemo, useRef, useState } from 'react'
import { useStore } from '../store.js'
import { uploadFiles } from '../api.js'
import { fmtSize } from '../util.js'
import { toastError } from './Toasts.jsx'

export default function FilePicker({ value, onChange, filter, placeholder = 'Choose a file…' }) {
  const files = useStore((s) => s.files)
  const challenges = useStore((s) => s.challenges)
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)

  const groups = useMemo(() => {
    const names = new Map(challenges.map((c) => [c.id, c.name]))
    const g = new Map()
    for (const f of files) {
      if (filter && !filter(f) && f.rel_path !== value) continue
      const key = f.challenge_id ? names.get(f.challenge_id) || `#${f.challenge_id}` : 'Shared'
      if (!g.has(key)) g.set(key, [])
      g.get(key).push(f)
    }
    return [...g.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [files, challenges, filter, value])

  const known = files.some((f) => f.rel_path === value)

  async function upload(list) {
    if (!list?.length) return
    setBusy(true)
    try {
      const rows = await uploadFiles(list)
      if (rows[0]) onChange(rows[0].rel_path, rows[0])
    } catch (e) { toastError(e) } finally { setBusy(false) }
  }

  return (
    <div
      className={`filepicker ${drag ? 'drag' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files) }}
    >
      <select value={value || ''} onChange={(e) => onChange(e.target.value, files.find((f) => f.rel_path === e.target.value))}>
        <option value="">{placeholder}</option>
        {value && !known && <option value={value}>{value}</option>}
        {groups.map(([g, list]) => (
          <optgroup key={g} label={g}>
            {list.map((f) => <option key={f.id} value={f.rel_path}>{f.name} ({fmtSize(f.size)})</option>)}
          </optgroup>
        ))}
      </select>
      <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Upload…'}</button>
      <input ref={input} type="file" hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
    </div>
  )
}
