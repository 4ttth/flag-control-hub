// Live collaborative markdown notes: CodeMirror 6 bound to a Yjs doc over y-websocket.
import { useEffect, useRef, useState } from 'react'
import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { EditorView, basicSetup } from 'codemirror'
import { keymap } from '@codemirror/view'
import { indentWithTab } from '@codemirror/commands'
import { markdown } from '@codemirror/lang-markdown'
import { oneDark } from '@codemirror/theme-one-dark'
import { yCollab } from 'y-codemirror.next'
import { useStore } from '../store.js'
import { nickColor } from '../util.js'
import { Markdown } from './ui.jsx'

export default function Notes({ room, title = 'notes' }) {
  const me = useStore((s) => s.me)
  const host = useRef(null)
  const ytextRef = useRef(null)
  const [status, setStatus] = useState('connecting')
  const [peers, setPeers] = useState([])
  const [mode, setMode] = useState('edit') // edit | split | preview
  const [preview, setPreview] = useState('')

  useEffect(() => {
    const ydoc = new Y.Doc()
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const provider = new WebsocketProvider(`${proto}//${window.location.host}/yjs`, room, ydoc, { maxBackoffTime: 5000 })
    const ytext = ydoc.getText('codemirror') // the server reads this key for exports
    ytextRef.current = ytext
    const undoManager = new Y.UndoManager(ytext)
    const color = nickColor(me || '')
    provider.awareness.setLocalStateField('user', { name: me || 'anon', color, colorLight: color + '33' })

    const onStatus = ({ status: st }) => setStatus(st)
    const onSync = (synced) => { if (synced) setStatus('connected') }
    const onAwareness = () => {
      const names = []
      provider.awareness.getStates().forEach((st, id) => {
        if (id !== ydoc.clientID && st.user?.name) names.push(st.user.name)
      })
      setPeers([...new Set(names)])
    }
    provider.on('status', onStatus)
    provider.on('sync', onSync)
    provider.awareness.on('change', onAwareness)

    const update = () => setPreview(ytext.toString())
    ytext.observe(update)
    update()

    const view = new EditorView({
      parent: host.current,
      doc: ytext.toString(),
      extensions: [
        basicSetup,
        keymap.of([indentWithTab]),
        markdown(),
        oneDark,
        EditorView.lineWrapping,
        EditorView.theme({ '&': { height: '100%' }, '.cm-scroller': { overflow: 'auto' } }),
        yCollab(ytext, provider.awareness, { undoManager }),
      ],
    })

    return () => {
      ytext.unobserve(update)
      provider.awareness.off('change', onAwareness)
      view.destroy()
      provider.destroy()
      ydoc.destroy()
    }
  }, [room, me])

  function exportMd() {
    const blob = new Blob([ytextRef.current?.toString() || ''], { type: 'text/markdown' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${title.replace(/[^\w.-]+/g, '_')}.md`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return (
    <div className="notes">
      <div className="notes-bar">
        <span className={`dot ${status === 'connected' ? 'ok' : 'bad'}`} title={status} />
        <span className="muted small">{status === 'connected' ? 'live' : status}</span>
        {peers.length > 0 && <span className="muted small">· also editing: {peers.join(', ')}</span>}
        <span className="grow" />
        <div className="seg">
          {['edit', 'split', 'preview'].map((m) => (
            <button key={m} className={mode === m ? 'active' : ''} onClick={() => setMode(m)}>{m}</button>
          ))}
        </div>
        <button className="btn sm" onClick={exportMd}>Export .md</button>
      </div>
      <div className={`notes-body mode-${mode}`}>
        <div className="notes-editor" ref={host} />
        <div className="notes-preview"><Markdown text={preview || '_Nothing written yet._'} /></div>
      </div>
    </div>
  )
}
