// Platform integration: config and periodic read-only sync (challenges, files, solves, scoreboard) with the
// host's own token. The hub never submits flags: each teammate submits on the platform with their own account,
// and the browser extension records it (see attempts.js).
import fs from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { get, run, now, getJSONSetting, setJSONSetting } from '../db.js'
import { emit, postMessage } from '../realtime.js'
import { insertChal, updateChal, getChal, chalDir, uniqueRelPath, absPath, registerFile } from '../models.js'
import { makeHttp } from './http.js'
import { ctfd } from './ctfd.js'
import { rctf } from './rctf.js'
import { gzctf } from './gzctf.js'
import { archivePending } from '../archiver.js'

const CLIENTS = { ctfd, rctf, gzctf }
const SECRET_FIELDS = ['token', 'cookie', 'password', 'teamToken']
const DEFAULT = { type: 'manual', url: '', token: '', cookie: '', teamToken: '', username: '', password: '', gameId: '', insecure: false, interval: 300, autoDownload: true, archive: true }

const state = { syncing: false, lastSync: null, lastError: null, lastCount: 0, scoreboard: [], nextSync: null }
let timer = null

export const getConfig = () => ({ ...DEFAULT, ...getJSONSetting('platform', {}) })

const mask = (v) => (v ? `••••${String(v).slice(-4)}` : '')

export function publicStatus() {
  const cfg = getConfig()
  const masked = { ...cfg }
  for (const f of SECRET_FIELDS) masked[f] = mask(cfg[f])
  return { config: masked, ...state }
}

/** Merge new config; secret fields left blank or still masked keep their stored value. */
export function setConfig(input) {
  const cur = getConfig()
  const next = { ...cur }
  for (const k of Object.keys(DEFAULT)) {
    if (!(k in input)) continue
    let v = input[k]
    if (SECRET_FIELDS.includes(k)) {
      if (v === null) { next[k] = ''; continue }
      if (v === '' || String(v).startsWith('••••')) continue
    }
    if (k === 'interval') v = Math.max(60, Number(v) || 300)
    if (k === 'insecure' || k === 'autoDownload' || k === 'archive') v = !!v
    next[k] = typeof v === 'string' ? v.trim() : v
  }
  if (!['manual', ...Object.keys(CLIENTS)].includes(next.type)) throw new Error('unknown platform type')
  setJSONSetting('platform', next)
  scheduleSync(2000)
  emit('platform', publicStatus())
  return publicStatus()
}

function client(cfg = getConfig()) {
  const make = CLIENTS[cfg.type]
  if (!make) return null
  if (!cfg.url) throw new Error('Platform URL is not set')
  return make(cfg)
}

export async function testConnection() {
  const c = client()
  if (!c) return { ok: true, message: 'Manual mode — nothing to test' }
  const r = await c.test()
  return { ok: true, message: `Connected as ${r.who ?? '?'} — ${r.challenges} challenges visible` }
}

const stripQuery = (u) => String(u).split('?')[0]

async function downloadFiles(c, chal, remoteFiles, cfg) {
  const http = makeHttp(cfg)
  for (const f of remoteFiles) {
    const key = stripQuery(f.url)
    if (get('SELECT id FROM files WHERE challenge_id = ? AND origin_url = ?', chal.id, key)) continue
    const relPath = uniqueRelPath(chalDir(chal), f.name)
    const tmp = absPath(relPath) + '.part'
    try {
      const res = await http(f.url, { headers: c.fileHeaders(), timeout: 10 * 60 * 1000 })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(tmp))
      fs.renameSync(tmp, absPath(relPath))
      registerFile({ challengeId: chal.id, name: relPath.split('/').pop(), relPath, uploadedBy: 'platform', source: 'platform', originUrl: key })
    } catch (e) {
      fs.rmSync(tmp, { force: true })
      console.warn(`[sync] file download failed for ${chal.name}/${f.name}: ${e.message}`)
    }
  }
}

export async function syncNow() {
  const cfg = getConfig()
  if (cfg.type === 'manual') return publicStatus()
  if (state.syncing) return publicStatus()
  state.syncing = true
  emit('platform', publicStatus())
  try {
    const c = client(cfg)
    const remote = await c.fetchAll()
    const firstImport = !get('SELECT id FROM challenges WHERE source = ? LIMIT 1', cfg.type)
    const fresh = []
    for (const rc of remote) {
      const row = get('SELECT id FROM challenges WHERE source = ? AND remote_id = ?', cfg.type, rc.remote_id)
      const fields = {
        name: rc.name, category: rc.category, points: rc.points, description: rc.description,
        connection_info: rc.connection_info, tags: rc.tags, hints: rc.hints, remote_files: rc.files, solves: rc.solves,
      }
      let chal
      if (!row) {
        chal = insertChal({
          ...fields, source: cfg.type, remote_id: rc.remote_id,
          status: rc.solved ? 'solved' : 'todo', solved_by: rc.solved ? 'platform' : null, solved_at: rc.solved ? now() : null,
        })
        fresh.push(chal)
      } else {
        const cur = getChal(row.id)
        if (rc.solved && cur.status !== 'solved') fields.status = 'solved'
        chal = updateChal(row.id, fields, cur.solved_by || 'platform')
      }
      if (cfg.autoDownload && rc.files.length) await downloadFiles(c, chal, rc.files, cfg)
    }
    if (fresh.length) {
      if (firstImport || fresh.length > 5) {
        postMessage({ kind: 'new', content: `📥 Imported ${fresh.length} challenges from ${cfg.type.toUpperCase()}` })
      } else {
        for (const ch of fresh) postMessage({ kind: 'new', content: `🆕 New challenge: **${ch.name}** (${ch.category}, ${ch.points} pts)`, challengeId: ch.id })
      }
    }
    try { state.scoreboard = await c.scoreboard() } catch (e) { console.warn('[sync] scoreboard:', e.message) }
    state.lastError = null
    state.lastCount = remote.length
    // Archive linked pages once per new link, in the background; Chromium closes when done.
    if (cfg.archive) archivePending().catch((e) => console.warn('[archive]', e.message))
  } catch (e) {
    state.lastError = e.message
    console.warn('[sync] failed:', e.message)
  } finally {
    state.syncing = false
    state.lastSync = now()
    scheduleSync()
    emit('platform', publicStatus())
  }
  return publicStatus()
}

export function scheduleSync(delay) {
  clearTimeout(timer)
  const cfg = getConfig()
  if (cfg.type === 'manual') { state.nextSync = null; return }
  const ms = delay ?? cfg.interval * 1000
  state.nextSync = now() + ms
  timer = setTimeout(() => syncNow().catch(() => {}), ms)
}

export async function submitFlag(chal, flag, user) {
  const cfg = getConfig()
  let result, message
  // Never submit to the platform from the hub: solves must come from each player's own account.
  if (chal.source !== 'manual') {
    throw new Error('Submit this flag on the CTF platform with your own account; the extension records it here.')
  }
  result = 'recorded'
  message = 'Saved (manual challenge)'
  const info = run('INSERT INTO submissions(challenge_id, author, flag, result, message, created_at) VALUES(?,?,?,?,?,?)',
    chal.id, user, flag, result, message, now())
  const sub = get('SELECT * FROM submissions WHERE id = ?', Number(info.lastInsertRowid))
  emit('submission', sub)
  if (result === 'correct' || result === 'recorded' || result === 'already_solved') {
    updateChal(chal.id, { status: 'solved', flag, solved_by: chal.solved_by && chal.status === 'solved' ? chal.solved_by : user }, user)
  } else if (result === 'incorrect') {
    postMessage({ kind: 'system', content: `❌ ${user} submitted a wrong flag for **${chal.name}**`, challengeId: chal.id })
  }
  return sub
}

export const scoreboard = () => state.scoreboard
