// GZCTF client. Auth: GZCTF_Token cookie, or username + password. Needs the game ID (from /games/<id>).
import { makeHttp, readJSON, baseUrl, absolutize, fileNameFromUrl, cookieHeader, mapLimit } from './http.js'

export function gzctf(cfg) {
  const base = baseUrl(cfg.url)
  const http = makeHttp(cfg)
  const gid = String(cfg.gameId || '').trim()
  let cookie = cookieHeader(cfg.cookie, 'GZCTF_Token')

  async function login() {
    if (cookie) return
    if (!cfg.username || !cfg.password) throw new Error('GZCTF: set a GZCTF_Token cookie or username + password')
    const res = await http(`${base}/api/account/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ userName: cfg.username, password: cfg.password }),
    })
    if (!res.ok) throw new Error(`GZCTF login failed: HTTP ${res.status}`)
    const set = res.headers.getSetCookie?.() || []
    const tok = set.map((c) => c.split(';')[0]).find((c) => c.startsWith('GZCTF_Token='))
    if (!tok) throw new Error('GZCTF login: no GZCTF_Token cookie returned')
    cookie = tok
  }

  const authHeaders = () => ({ Accept: 'application/json', ...(cookie ? { Cookie: cookie } : {}) })

  async function api(path, opts = {}) {
    await login()
    const headers = { ...authHeaders(), ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }
    const res = await http(`${base}/api${path}`, { ...opts, headers })
    const json = await readJSON(res, `GZCTF ${path}`)
    if (!res.ok) throw new Error(`GZCTF ${path}: HTTP ${res.status} ${json.title || ''}`)
    return json
  }

  function requireGame() {
    if (!gid) throw new Error('GZCTF: set the game ID (the number in /games/<id>)')
  }

  return {
    fileHeaders: authHeaders,

    async test() {
      requireGame()
      const me = await api('/account/profile')
      const det = await api(`/game/${gid}/details`)
      const count = Object.values(det.challenges || {}).reduce((n, l) => n + l.length, 0)
      return { who: me.userName, challenges: count }
    },

    async fetchAll() {
      requireGame()
      const det = await api(`/game/${gid}/details`)
      const solvedIds = new Set((det.rank?.solvedChallenges || []).map((s) => String(s.id)))
      const flat = []
      for (const [cat, list] of Object.entries(det.challenges || {})) for (const c of list) flat.push({ ...c, category: c.category || cat })
      return mapLimit(flat, 4, async (c) => {
        let d = {}
        try { d = await api(`/game/${gid}/challenges/${c.id}`) } catch {}
        const url = d.context?.url ? absolutize(base, d.context.url) : null
        return {
          remote_id: String(c.id),
          name: c.title || d.title,
          category: c.category || d.category || 'misc',
          points: c.score ?? d.score ?? 0,
          description: d.content || '',
          connection_info: d.context?.instanceEntry || '',
          tags: d.type ? [d.type] : [],
          hints: (d.hints || []).map((h) => ({ cost: 0, content: h })),
          files: url ? [{ url, name: fileNameFromUrl(url) }] : [],
          solves: c.solved ?? 0,
          solved: solvedIds.has(String(c.id)),
        }
      })
    },

    async submit(remoteId, flag) {
      requireGame()
      const sid = await api(`/game/${gid}/challenges/${remoteId}`, { method: 'POST', body: JSON.stringify({ flag }) })
      for (let i = 0; i < 15; i++) {
        await new Promise((r) => setTimeout(r, 1000))
        const status = await api(`/game/${gid}/challenges/${remoteId}/status/${sid}`)
        if (status === 'FlagSubmitted') continue
        const map = { Accepted: 'correct', WrongAnswer: 'incorrect', CheatDetected: 'error' }
        return { result: map[status] || 'error', message: String(status) }
      }
      return { result: 'error', message: 'Timed out waiting for judgement — check the platform' }
    },

    async scoreboard() {
      requireGame()
      const sb = await api(`/game/${gid}/scoreboard`)
      return (sb.items || []).slice(0, 50).map((x) => ({ pos: x.rank, name: x.name, score: x.score }))
    },
  }
}
