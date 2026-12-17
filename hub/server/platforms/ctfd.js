// CTFd (v3.x) client. Auth: API access token (Settings → Access Tokens) or a session cookie.
import { makeHttp, readJSON, baseUrl, absolutize, fileNameFromUrl, cookieHeader, mapLimit } from './http.js'

export function ctfd(cfg) {
  const base = baseUrl(cfg.url)
  const http = makeHttp(cfg)

  const authHeaders = () => {
    const h = { Accept: 'application/json' }
    // CTFd only honours API tokens when the request says Content-Type: application/json, even on GET;
    // without it the token is ignored and you get a 302 to the login page.
    if (cfg.token) { h.Authorization = `Token ${cfg.token.trim()}`; h['Content-Type'] = 'application/json' }
    const cookie = cookieHeader(cfg.cookie, 'session')
    if (cookie) h.Cookie = cookie
    return h
  }

  async function api(path, opts = {}) {
    const headers = { ...authHeaders(), ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...opts.headers }
    const res = await http(`${base}/api/v1${path}`, { ...opts, headers })
    const json = await readJSON(res, `CTFd ${path}`)
    if (!res.ok && !json.data) throw new Error(`CTFd ${path}: HTTP ${res.status} ${json.message || JSON.stringify(json.errors || '')}`)
    return json
  }

  // Cookie-authenticated POSTs need the CSRF nonce embedded in the page.
  async function csrfNonce() {
    const res = await http(`${base}/challenges`, { headers: authHeaders() })
    const html = await res.text()
    const m = html.match(/csrfNonce['"]?\s*:\s*["']([0-9a-f]+)["']/i)
    return m?.[1]
  }

  const norm = (d) => ({
    remote_id: String(d.id),
    name: d.name,
    category: d.category || 'misc',
    points: d.value ?? 0,
    description: d.description || '',
    connection_info: d.connection_info || '',
    tags: (d.tags || []).map((t) => (typeof t === 'string' ? t : t.value)).filter(Boolean),
    hints: (d.hints || []).map((h) => ({ cost: h.cost ?? 0, content: h.content ?? null })),
    files: (d.files || []).map((u) => {
      const url = absolutize(base, u)
      return { url, name: fileNameFromUrl(url) }
    }),
    solves: d.solves ?? 0,
    solved: !!d.solved_by_me,
  })

  return {
    fileHeaders: authHeaders,

    async test() {
      const me = await api('/users/me')
      const list = await api('/challenges')
      return { who: me.data?.name, challenges: (list.data || []).length }
    },

    async fetchAll() {
      const list = (await api('/challenges')).data || []
      return mapLimit(list, 4, async (c) => {
        try {
          const detail = (await api(`/challenges/${c.id}`)).data || {}
          return norm({ ...c, ...detail, solved_by_me: c.solved_by_me ?? detail.solved_by_me })
        } catch {
          return norm(c)
        }
      })
    },

    async submit(remoteId, flag) {
      const headers = {}
      if (!cfg.token && cfg.cookie) {
        const nonce = await csrfNonce()
        if (nonce) headers['CSRF-Token'] = nonce
      }
      const json = await api('/challenges/attempt', {
        method: 'POST',
        headers,
        body: JSON.stringify({ challenge_id: Number(remoteId), submission: flag }),
      })
      const status = json.data?.status
      const map = { correct: 'correct', incorrect: 'incorrect', already_solved: 'already_solved', ratelimited: 'ratelimited', paused: 'error' }
      return { result: map[status] || 'error', message: json.data?.message || json.message || status || 'unknown response' }
    },

    async scoreboard() {
      const json = await api('/scoreboard')
      return (json.data || []).slice(0, 50).map((x) => ({ pos: x.pos, name: x.name, score: x.score }))
    },
  }
}
