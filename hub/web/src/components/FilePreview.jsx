// Hex / text / image preview of a hub file (uses /api/files/:id/head for the first bytes).
import { useEffect, useMemo, useState } from 'react'
import { get } from '../api.js'
import { b64ToBytes, fmtSize, rawUrl, toolForFile, navigate } from '../util.js'
import { Modal, Tabs, Spinner, ErrorBox, FlagText } from './ui.jsx'

const IMG_RE = /\.(png|jpe?g|gif|bmp|webp|ico)$/i

export function hexdump(bytes, offset = 0) {
  const lines = []
  for (let i = 0; i < bytes.length; i += 16) {
    const chunk = bytes.subarray(i, i + 16)
    const hex = Array.from(chunk, (b) => b.toString(16).padStart(2, '0'))
    const left = hex.slice(0, 8).join(' ').padEnd(23)
    const right = hex.slice(8).join(' ').padEnd(23)
    const ascii = Array.from(chunk, (b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.')).join('')
    lines.push(`${(offset + i).toString(16).padStart(8, '0')}  ${left}  ${right}  |${ascii}|`)
  }
  return lines.join('\n')
}

export default function FilePreview({ file, onClose }) {
  const isImg = IMG_RE.test(file.name)
  const [mode, setMode] = useState(isImg ? 'image' : 'hex')
  const [bytes, setBytes] = useState(null)
  const [size, setSize] = useState(file.size)
  const [limit, setLimit] = useState(4096)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    setError(null)
    get(`/api/files/${file.id}/head?bytes=${limit}`)
      .then((r) => { if (alive) { setBytes(b64ToBytes(r.data)); setSize(r.size) } })
      .catch((e) => alive && setError(e))
    return () => { alive = false }
  }, [file.id, limit])

  const text = useMemo(() => (bytes ? new TextDecoder('utf-8', { fatal: false }).decode(bytes) : ''), [bytes])
  const tabs = [['hex', 'Hex'], ['text', 'Text'], ...(isImg ? [['image', 'Image']] : [])]

  return (
    <Modal
      wide
      title={`${file.name} · ${fmtSize(size)}`}
      onClose={onClose}
      footer={
        <>
          <a className="btn" href={`/api/files/${file.id}/download`}>Download</a>
          <a className="btn" href={`/api/files/${file.id}/view`} target="_blank" rel="noreferrer">Open raw</a>
          <button className="btn" onClick={() => { onClose(); navigate(`/${toolForFile(file.name)}?file=${encodeURIComponent(file.rel_path)}`) }}>Analyze in tool</button>
          {bytes && bytes.length < size && limit < 65536 && <button className="btn" onClick={() => setLimit(65536)}>Load 64 KB</button>}
        </>
      }
    >
      <Tabs tabs={tabs} value={mode} onChange={setMode} />
      <ErrorBox error={error} />
      {mode === 'image' ? (
        <div className="preview-img"><img src={rawUrl(file.rel_path)} alt={file.name} /></div>
      ) : !bytes ? <Spinner label="Loading…" /> : mode === 'hex' ? (
        <pre className="out hex">{hexdump(bytes)}{bytes.length < size ? `\n… showing first ${bytes.length} of ${size} bytes` : ''}</pre>
      ) : (
        <FlagText text={text + (bytes.length < size ? `\n\n… showing first ${bytes.length} of ${size} bytes` : '')} />
      )}
    </Modal>
  )
}
