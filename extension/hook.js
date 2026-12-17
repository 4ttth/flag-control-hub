// Runs in the page's own JavaScript world so it can see CTFd's API calls. It wraps window.fetch and only acts on
//   POST /api/v1/challenges/attempt   flag submissions (checked with the hub first, then recorded)
//   GET  /api/v1/challenges[/<id>]    challenge names/categories, and which challenge you opened
//   POST /api/v1/unlocks              hint unlocks
// Everything else passes through untouched. It talks to content.js with window.postMessage.
(() => {
  if (window.__flagControlHook) return
  window.__flagControlHook = true

  const ATTEMPT = /\/api\/v1\/challenges\/attempt\/?(?:[?#]|$)/
  const ONE = /\/api\/v1\/challenges\/(\d+)\/?(?:[?#]|$)/
  const LIST = /\/api\/v1\/challenges\/?(?:[?#]|$)/
  const UNLOCK = /\/api\/v1\/unlocks\/?(?:[?#]|$)/
  const meta = new Map() // remote id -> { name, category }
  let lastViewed = null
  let seq = 0
  const waiters = new Map()

  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.__fc !== 'reply') return
    const w = waiters.get(e.data.id)
    if (w) { waiters.delete(e.data.id); w(e.data.payload) }
  })
  // Ask content.js something and wait (max 20 s: the user may be reading a "submit again?" prompt).
  const ask = (type, payload, timeout = 20000) => new Promise((resolve) => {
    const id = ++seq
    waiters.set(id, resolve)
    window.postMessage({ __fc: 'ask', id, type, payload }, '*')
    setTimeout(() => { if (waiters.has(id)) { waiters.delete(id); resolve(null) } }, timeout)
  })
  const tell = (type, payload) => window.postMessage({ __fc: 'event', type, payload }, '*')

  const urlOf = (input) => (typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url || '')
  async function jsonBody(input, init) {
    let b = init?.body
    if (b == null && input instanceof Request) { try { b = await input.clone().text() } catch {} }
    if (typeof b !== 'string') return null
    try { return JSON.parse(b) } catch { return null }
  }
  function domMeta() {
    const q = (s) => document.querySelector(s)?.textContent?.trim()
    return { name: q('.challenge-name') || q('#challenge-window .modal-title') || q('.modal.show .modal-title'), category: q('.challenge-category') }
  }

  const realFetch = window.fetch
  window.fetch = async function (input, init) {
    const url = urlOf(input)
    const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()
    try {
      if (method === 'POST' && ATTEMPT.test(url)) {
        const body = await jsonBody(input, init)
        const rid = body?.challenge_id != null ? String(body.challenge_id) : null
        const submission = body?.submission != null ? String(body.submission) : null
        if (rid && submission != null) {
          const info = { remote_id: rid, submission, ...domMeta(), ...meta.get(rid) }
          const verdict = await ask('check', info)
          if (verdict?.block) {
            // The player chose not to resubmit: answer the page ourselves, nothing reaches the platform.
            return new Response(JSON.stringify({ success: true, data: { status: 'paused', message: verdict.message || 'Not submitted (Flag Control).' } }), { status: 200, headers: { 'Content-Type': 'application/json' } })
          }
          const res = await realFetch.apply(this, arguments)
          res.clone().json()
            .then((j) => tell('submit', { ...info, status: j?.data?.status || (res.ok ? 'unknown' : `http_${res.status}`), message: j?.data?.message || j?.message || '' }))
            .catch(() => tell('submit', { ...info, status: res.ok ? 'unknown' : `http_${res.status}` }))
          return res
        }
      }
      if (method === 'POST' && UNLOCK.test(url)) {
        const body = await jsonBody(input, init)
        const res = await realFetch.apply(this, arguments)
        if (res.ok && (body?.type || 'hints') === 'hints') tell('unlock', { remote_id: lastViewed, hint_id: body?.target, ...meta.get(lastViewed) })
        return res
      }
      if (method === 'GET' && (ONE.test(url) || LIST.test(url))) {
        const res = await realFetch.apply(this, arguments)
        res.clone().json().then((j) => {
          const one = url.match(ONE)
          if (one && j?.data) {
            const rid = String(j.data.id ?? one[1])
            meta.set(rid, { name: j.data.name, category: j.data.category })
            lastViewed = rid
            tell('view', { remote_id: rid, name: j.data.name, category: j.data.category })
          } else if (Array.isArray(j?.data)) {
            for (const c of j.data) if (c?.id != null) meta.set(String(c.id), { name: c.name, category: c.category })
          }
        }).catch(() => {})
        return res
      }
    } catch (e) {
      // Never break the platform because of the extension.
      console.debug('[flag-control]', e)
    }
    return realFetch.apply(this, arguments)
  }
})()
