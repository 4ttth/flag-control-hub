import { userFromHeaders } from './auth.js'
import { get, run, now } from './db.js'

let io = null
const presence = new Map() // socket.id -> { nick, view }
let presenceTimer = null

export function initRealtime(server) {
  io = server
  io.use((socket, next) => {
    const user = userFromHeaders(socket.request.headers)
    if (!user) return next(new Error('unauthorized'))
    socket.data.user = user
    next()
  })
  io.on('connection', (socket) => {
    presence.set(socket.id, { nick: socket.data.user, view: null })
    schedulePresence()
    socket.on('view', (challengeId) => {
      const p = presence.get(socket.id)
      if (!p) return
      p.view = Number.isInteger(challengeId) ? challengeId : null
      schedulePresence()
    })
    socket.on('disconnect', () => {
      presence.delete(socket.id)
      schedulePresence()
    })
  })
}

export function presenceList() {
  const byNick = new Map()
  for (const { nick, view } of presence.values()) {
    const e = byNick.get(nick) || { nick, views: [] }
    if (view != null && !e.views.includes(view)) e.views.push(view)
    byNick.set(nick, e)
  }
  return [...byNick.values()].sort((a, b) => a.nick.localeCompare(b.nick))
}

function schedulePresence() {
  if (presenceTimer) return
  presenceTimer = setTimeout(() => {
    presenceTimer = null
    io?.emit('presence', presenceList())
  }, 250)
}

export function emit(event, data) {
  io?.emit(event, data)
}

/** Store an activity event (system / solve / new / help) and broadcast it. */
export function postMessage({ author = 'system', kind = 'system', content, challengeId = null }) {
  const info = run(
    'INSERT INTO messages(author, kind, content, challenge_id, created_at) VALUES(?, ?, ?, ?, ?)',
    author, kind, content, challengeId, now()
  )
  const row = get('SELECT * FROM messages WHERE id = ?', Number(info.lastInsertRowid))
  emit('msg', row)
  return row
}
