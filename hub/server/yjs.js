// Real-time collaborative notes: y-websocket server with SQLite persistence.
import { createRequire } from 'node:module'
import { WebSocketServer } from 'ws'
import { get, run, now } from './db.js'

const require = createRequire(import.meta.url)
// Use the same CommonJS Yjs instance as y-websocket's server utils.
const Y = require('yjs')
const { setupWSConnection, setPersistence, docs } = require('y-websocket/bin/utils')

const TEXT_KEY = 'codemirror'
const timers = new Map()

function save(name, ydoc) {
  clearTimeout(timers.get(name))
  timers.delete(name)
  const state = Y.encodeStateAsUpdate(ydoc)
  const text = ydoc.getText(TEXT_KEY).toString()
  run(`INSERT INTO notes(name, state, text, updated_at) VALUES(?, ?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET state = excluded.state, text = excluded.text, updated_at = excluded.updated_at`,
    name, state, text, now())
}

setPersistence({
  provider: null,
  bindState: (name, ydoc) => {
    const row = get('SELECT state FROM notes WHERE name = ?', name)
    if (row?.state) Y.applyUpdate(ydoc, row.state)
    ydoc.on('update', () => {
      clearTimeout(timers.get(name))
      timers.set(name, setTimeout(() => save(name, ydoc), 1500))
    })
  },
  writeState: async (name, ydoc) => save(name, ydoc),
})

const wss = new WebSocketServer({ noServer: true })
export const NOTE_NAME_RE = /^[\w.-]{1,64}$/

export function handleYjsUpgrade(req, socket, head) {
  const name = decodeURIComponent(req.url.slice('/yjs/'.length).split('?')[0])
  if (!NOTE_NAME_RE.test(name)) return socket.destroy()
  wss.handleUpgrade(req, socket, head, (ws) => setupWSConnection(ws, req, { docName: name }))
}

/** Current note text — live document if open, otherwise the last saved snapshot. */
export function noteText(name) {
  const live = docs.get(name)
  if (live) return live.getText(TEXT_KEY).toString()
  return get('SELECT text FROM notes WHERE name = ?', name)?.text || ''
}

export function flushNotes() {
  for (const [name, doc] of docs) save(name, doc)
}
