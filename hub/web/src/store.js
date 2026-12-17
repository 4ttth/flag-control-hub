// Tiny global store fed by REST on login and kept live by Socket.IO events.
import { useSyncExternalStore } from 'react'
import { io } from 'socket.io-client'
import { get } from './api.js'
import { toast, alertSound, flashTitle } from './components/Toasts.jsx'

const initial = {
  me: null,
  challenges: [],
  files: [],
  clips: [],
  attempts: [],
  kb: null,
  archive: null,
  sopVersion: 0,
  presence: [],
  hooks: [],
  hookRequests: {}, // hookId -> [requests] (only for hooks that were opened)
  submissions: [], // live feed, newest first
  settings: { team_name: '', flag_regex: '[A-Za-z0-9_]{2,20}\\{[^}\\s]{2,200}\\}', hub_public_url: '' },
  platform: { config: { type: 'manual' }, syncing: false, lastSync: null, lastError: null, scoreboard: [] },
  internet: null,
  connected: false,
  sound: true,
}

let state = initial
const listeners = new Set()

export const getState = () => state
export function setState(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  for (const l of listeners) l()
}
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l) }

/** Select a slice. The selector must return something stable (a field of the state), not a new object. */
export const useStore = (sel) => useSyncExternalStore(subscribe, () => sel(state))

const upsert = (list, row, { prepend = false } = {}) => {
  const i = list.findIndex((x) => x.id === row.id)
  if (i >= 0) { const next = list.slice(); next[i] = row; return next }
  return prepend ? [row, ...list] : [...list, row]
}
const remove = (list, id) => list.filter((x) => x.id !== id)

try { state = { ...state, sound: localStorage.getItem('sound') !== '0' } } catch {}
export function setPref(key, value) {
  setState({ [key]: value })
  try { localStorage.setItem(key, value ? '1' : '0') } catch {}
}

let socket = null
export const getSocket = () => socket

export async function loadAll() {
  const [challenges, files, clips, settings, platform, presence, attempts, kb] = await Promise.all([
    get('/api/challenges'), get('/api/files'), get('/api/clips'),
    get('/api/settings'), get('/api/platform'), get('/api/presence'), get('/api/attempts?limit=2000'), get('/api/kb/status'),
  ])
  setState({ challenges, files, clips, settings, platform, presence, attempts, kb })
}

export function connect(me) {
  setState({ me })
  if (socket) socket.disconnect()
  socket = io({ transports: ['websocket', 'polling'] })
  socket.on('connect', () => {
    setState({ connected: true })
    socket.emit('view', currentView)
    loadAll().catch(() => {}) // resync anything missed while disconnected
  })
  socket.on('disconnect', () => setState({ connected: false }))
  socket.on('connect_error', (e) => {
    setState({ connected: false })
    if (e?.message === 'unauthorized') setState({ me: null })
  })

  socket.on('chal', (c) => setState((s) => ({ challenges: upsert(s.challenges, c) })))
  socket.on('chal:del', (id) => setState((s) => ({ challenges: remove(s.challenges, id) })))
  socket.on('file', (f) => setState((s) => ({ files: upsert(s.files, f, { prepend: true }) })))
  socket.on('file:del', (id) => setState((s) => ({ files: remove(s.files, id) })))
  socket.on('clip', (c) => setState((s) => ({ clips: upsert(s.clips, c, { prepend: true }) })))
  socket.on('clip:del', (id) => setState((s) => ({ clips: remove(s.clips, id) })))
  socket.on('presence', (presence) => setState({ presence }))
  socket.on('settings', (settings) => setState({ settings }))
  socket.on('platform', (platform) => setState({ platform }))
  socket.on('submission', (sub) => setState((s) => ({ submissions: [sub, ...s.submissions].slice(0, 200) })))
  socket.on('hook', (h) => setState((s) => ({ hooks: upsert(s.hooks, { count: 0, ...s.hooks.find((x) => x.id === h.id), ...h }, { prepend: true }) })))
  socket.on('hook:del', (id) => setState((s) => ({ hooks: remove(s.hooks, id) })))
  socket.on('hookreq', (r) => setState((s) => ({
    hooks: s.hooks.map((h) => (h.id === r.hook_id ? { ...h, count: (h.count || 0) + 1 } : h)),
    hookRequests: s.hookRequests[r.hook_id] ? { ...s.hookRequests, [r.hook_id]: [r, ...s.hookRequests[r.hook_id]].slice(0, 500) } : s.hookRequests,
  })))
  socket.on('msg', onMessage)
  socket.on('attempt', (a) => setState((s) => ({ attempts: upsert(s.attempts, a, { prepend: true }) })))
  socket.on('attempt:del', (id) => setState((s) => ({ attempts: remove(s.attempts, id) })))
  socket.on('kb', (kb) => setState({ kb }))
  socket.on('archive', (archive) => setState({ archive }))
  socket.on('sops', () => setState((s) => ({ sopVersion: s.sopVersion + 1 })))
}

// Activity events (solves, new challenges, help requests) become toasts. There is no team chat.
const seenEvents = new Set()
function onMessage(m) {
  const s = getState()
  if (seenEvents.has(m.id)) return
  seenEvents.add(m.id)
  // System messages are authored by "system" but start with the actor's nickname.
  const escaped = String(s.me || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const mine = m.author === s.me || (s.me && new RegExp(`^\\W*${escaped}\\b`).test(m.content))
  if (mine) return
  if (!['solve', 'help', 'new'].includes(m.kind)) return
  toast(m.content.replace(/^\p{Extended_Pictographic}️?\s*/u, ''), { kind: m.kind, href: m.challenge_id ? `#/board/${m.challenge_id}` : null, timeout: m.kind === 'help' ? 12000 : 7000 })
  if (s.sound) alertSound(m.kind)
  flashTitle(m.kind === 'solve' ? '🚩 Solve!' : m.kind === 'help' ? '🆘 Help!' : '🆕 New')
}

let currentView = null
/** Tell teammates which challenge this tab is looking at (null = none). */
export function setView(id) {
  currentView = Number.isInteger(id) ? id : null
  socket?.emit('view', currentView)
}

export function disconnect() {
  socket?.disconnect()
  socket = null
  seenEvents.clear()
  state = { ...initial, sound: state.sound }
  for (const l of listeners) l()
}

export async function pollInternet() {
  try {
    const r = await get('/api/online/status')
    setState({ internet: !!r.internet })
  } catch { setState({ internet: false }) }
}

export const chalById = (id) => state.challenges.find((c) => c.id === Number(id))
