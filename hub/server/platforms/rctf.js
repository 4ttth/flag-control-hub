// rCTF client. Auth: team token (from the login link ...?token=XXXX) or an auth token (Bearer).
import { makeHttp, readJSON, baseUrl, absolutize, fileNameFromUrl } from './http.js'

export function rctf(cfg) {
  const base = baseUrl(cfg.url)
  const http = makeHttp(cfg)
  let authToken = cfg.token?.trim() || null

  function teamToken() {
    const t = String(cfg.teamToken || '').trim()
    try { return new URL(t).searchParams.get('token') || t } catch { return t }
  }

  async function login() {
    if (authToken) return authToken
    if (!cfg.teamToken) throw new Error('rCTF: set a team token (login link) or an auth token')
    const res = await http(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamToken: teamToken() }),
    })
    const json = await readJSON(res, 'rCTF login')
    if (json.kind !== 'goodLogin') throw new Error(`rCTF login failed: ${json.message || json.kind}`)
    authToken = json.data.authToken
    return authToken
  }

  const authHeaders = () => ({ Accept: 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) })

  async function api(path, opts = {}) {
    await login()
    const headers = { ...authHeaders(), ...(opts.body ? { 'Content-Type': 'application/json' } : {}) }
    const res = await http(`${base}/api/v1${path}`, { ...opts, headers })
    return { res, json: await readJSON(res, `rCTF ${path}`) }
  }

  return {
    fileHeaders: () => ({}), // rCTF file URLs are public (often cloud storage)

    async test() {
      const { json } = await api('/users/me')
      if (json.kind !== 'goodUserData') throw new Error(json.message || json.kind)
      const { json: c } = await api('/challs')
      return { who: json.data?.name, challenges: (c.data || []).length }
    },

    async fetchAll() {
      const { json } = await api('/challs')
      if (json.kind !== 'goodChallenges') throw new Error(`rCTF: ${json.message || json.kind}`)
      let solved = new Set()
      try {
        const { json: me } = await api('/users/me')
        solved = new Set((me.data?.solves || []).map((s) => String(s.id)))
      } catch {}
      return (json.data || []).map((c) => ({
        remote_id: String(c.id),
        name: c.name,
        category: c.category || 'misc',
        points: c.points ?? 0,
        description: c.description || '',
        connection_info: '',
        tags: c.author ? [`author: ${c.author}`] : [],
        hints: [],
        files: (c.files || []).map((f) => {
          const url = absolutize(base, f.url)
          return { url, name: f.name || fileNameFromUrl(url) }
        }),
        solves: c.solves ?? 0,
        solved: solved.has(String(c.id)),
      }))
    },

    async submit(remoteId, flag) {
      const { json } = await api(`/challs/${encodeURIComponent(remoteId)}/submit`, { method: 'POST', body: JSON.stringify({ flag }) })
      const map = { goodFlag: 'correct', badFlag: 'incorrect', badAlreadySolvedChallenge: 'already_solved', badRateLimit: 'ratelimited' }
      return { result: map[json.kind] || 'error', message: json.message || json.kind }
    },

    async scoreboard() {
      const { json } = await api('/leaderboard/now?limit=50&offset=0')
      return (json.data?.leaderboard || []).map((x, i) => ({ pos: i + 1, name: x.name, score: x.score }))
    },
  }
}
