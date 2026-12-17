// Isolated-world bridge: receives events from hook.js, checks/records them through the background worker,
// warns before repeated submissions, shows a small team-history widget on the CTF platform, and a knowledge-base
// tooltip when you highlight text.
(() => {
  if (window.top !== window) return // top frame only
  let cfg = null
  const ready = chrome.runtime.sendMessage({ type: 'config' }).then((r) => { cfg = r?.ok ? r.data : null; return cfg }).catch(() => null)
  const send = (msg) => chrome.runtime.sendMessage(msg).then((r) => { if (!r?.ok) throw new Error(r?.error || 'extension error'); return r.data })
  const onPlatform = () => cfg?.connected && (!cfg.ctfOrigin || cfg.ctfOrigin === location.origin)

  // ---------- events from the page ----------
  window.addEventListener('message', async (e) => {
    if (e.source !== window || !e.data || (e.data.__fc !== 'ask' && e.data.__fc !== 'event')) return
    await ready
    if (!onPlatform()) {
      if (e.data.__fc === 'ask') window.postMessage({ __fc: 'reply', id: e.data.id, payload: null }, '*')
      return
    }
    const { type, payload } = e.data
    if (e.data.__fc === 'ask' && type === 'check') {
      let verdict = null
      try { verdict = await checkBeforeSubmit(payload) } catch (err) { toast(`Flag Control: hub unreachable (${err.message}). Submitting anyway.`, 'warn') }
      window.postMessage({ __fc: 'reply', id: e.data.id, payload: verdict }, '*')
      return
    }
    if (e.data.__fc === 'event') {
      const event = { kind: type, origin: location.origin, ...payload }
      send({ type: 'record', event })
        .then(() => {
          if (type === 'submit') {
            const ok = ['correct', 'already_solved'].includes(payload.status)
            toast(`Flag Control: saved ${ok ? '✅' : '❌'} ${payload.status} for ${payload.name || 'challenge #' + payload.remote_id}`, ok ? 'ok' : 'info')
          }
          if (type === 'view' || type === 'submit') showHistory(payload.remote_id, payload.name)
        })
        .catch((err) => toast(`Flag Control: could not record (${err.message})`, 'warn'))
    }
  })

  const ago = (t) => {
    const s = Math.round((Date.now() - t) / 1000)
    return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.round(s / 3600)}h ago`
  }

  async function checkBeforeSubmit(p) {
    const r = await send({ type: 'check', remote_id: p.remote_id, submission: p.submission })
    const name = r.challenge?.name || p.name || `challenge #${p.remote_id}`
    if (r.same?.length) {
      const a = r.same[0]
      const okGo = window.confirm(`Flag Control\n\n${a.nick} already submitted this exact flag for "${name}" ${ago(a.created_at)} (result: ${a.status || '?'}).\n\nSubmit it again anyway?`)
      if (!okGo) return { block: true, message: `Not submitted: ${a.nick} already tried this flag (${a.status || '?'}).` }
    } else if (r.challenge?.solved) {
      const okGo = window.confirm(`Flag Control\n\n"${name}" is already solved by ${r.challenge.solved_by || 'the team'}.\n\nSubmit anyway?`)
      if (!okGo) return { block: true, message: `Not submitted: already solved by ${r.challenge.solved_by || 'the team'}.` }
    } else if (r.elsewhere?.length) {
      toast(`Flag Control: this flag was already tried on "${r.elsewhere[0].name}" by ${r.elsewhere[0].nick}.`, 'warn')
    }
    if (r.tries) toast(`Flag Control: ${r.tries} team ${r.tries === 1 ? 'try' : 'tries'} on this challenge so far.`, 'info')
    return null
  }

  // ---------- UI (shadow DOM so the platform's CSS can't touch it) ----------
  let root = null
  function ui() {
    if (root) return root
    const host = document.createElement('div')
    host.id = 'flag-control-ui'
    host.style.cssText = 'all: initial; position: fixed; z-index: 2147483647; top: 0; left: 0; width: 0; height: 0;'
    document.documentElement.appendChild(host)
    root = host.attachShadow({ mode: 'open' })
    root.innerHTML = `<style>
      :host { all: initial; }
      * { box-sizing: border-box; font-family: system-ui, -apple-system, Segoe UI, sans-serif; }
      .toasts { position: fixed; right: 16px; bottom: 16px; display: flex; flex-direction: column; gap: 6px; width: 340px; }
      .toast { background: #0f172a; color: #e2e8f0; border: 1px solid #1e40af; border-radius: 8px; padding: 9px 12px; font-size: 13px; box-shadow: 0 8px 24px rgba(0,0,0,.35); }
      .toast.ok { border-color: #15803d; background: #052e16; } .toast.warn { border-color: #b45309; background: #2a1a05; }
      .fab { position: fixed; display: none; background: #1d4ed8; color: #fff; border: none; border-radius: 6px; padding: 4px 9px; font-size: 12px; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.35); }
      .panel { position: fixed; display: none; width: 420px; max-height: 60vh; overflow: auto; background: #0f172a; color: #e2e8f0; border: 1px solid #334155; border-radius: 10px; box-shadow: 0 12px 40px rgba(0,0,0,.45); font-size: 13px; }
      .panel header { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid #1e293b; position: sticky; top: 0; background: #0f172a; }
      .panel header b { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .panel a { color: #93c5fd; text-decoration: none; } .panel a:hover { text-decoration: underline; }
      .hit { padding: 8px 12px; border-bottom: 1px solid #1e293b; }
      .hit .t { font-weight: 600; } .hit .t span { color: #94a3b8; font-weight: 400; }
      .hit .s { color: #94a3b8; font-size: 12px; margin-top: 3px; overflow-wrap: anywhere; }
      .hit mark { background: #fcd34d33; color: #fde68a; }
      .hit .m { font-size: 11px; color: #64748b; margin-top: 3px; }
      .x { background: none; border: none; color: #94a3b8; cursor: pointer; font-size: 15px; }
      .empty { padding: 12px; color: #94a3b8; }
      .hist { position: fixed; right: 16px; top: 16px; width: 320px; max-height: 45vh; overflow: auto; background: #0f172a; color: #e2e8f0; border: 1px solid #334155; border-radius: 10px; font-size: 12.5px; box-shadow: 0 8px 24px rgba(0,0,0,.35); display: none; }
      .hist header { display: flex; gap: 8px; align-items: center; padding: 7px 10px; border-bottom: 1px solid #1e293b; }
      .hist header b { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .row { display: grid; grid-template-columns: 18px 1fr auto; gap: 6px; padding: 5px 10px; border-bottom: 1px solid #1e293b; }
      .row code { font-family: ui-monospace, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .row small { color: #94a3b8; }
    </style>
    <div class="toasts"></div>
    <button class="fab">📚 Search KB</button>
    <div class="panel"><header><b></b><a class="open" target="_blank">open in hub ↗</a><button class="x" title="Close">✕</button></header><div class="body"></div></div>
    <div class="hist"><header><b></b><button class="x" title="Hide">✕</button></header><div class="body"></div></div>`
    root.querySelector('.panel .x').onclick = () => { root.querySelector('.panel').style.display = 'none' }
    root.querySelector('.hist .x').onclick = () => { root.querySelector('.hist').style.display = 'none' }
    return root
  }

  function toast(text, kind = 'info') {
    if (!document.documentElement) return
    const box = ui().querySelector('.toasts')
    const el = document.createElement('div')
    el.className = `toast ${kind}`
    el.textContent = text
    box.appendChild(el)
    setTimeout(() => el.remove(), kind === 'warn' ? 9000 : 5000)
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const ICON = { correct: '✅', incorrect: '❌', already_solved: '✅', ratelimited: '⏳', paused: '⏸' }

  // Team history for the challenge that is open on the platform.
  async function showHistory(remoteId, name) {
    try {
      const chk = await send({ type: 'check', remote_id: remoteId, submission: '' })
      if (!chk.challenge) return
      const list = (await send({ type: 'history', challenge_id: chk.challenge.id })).filter((a) => a.kind !== 'view')
      const h = ui().querySelector('.hist')
      h.querySelector('b').textContent = `${chk.challenge.solved ? '🚩 ' : ''}${chk.challenge.name || name} · ${list.length} team ${list.length === 1 ? 'entry' : 'entries'}`
      h.querySelector('.body').innerHTML = list.length
        ? list.slice(0, 30).map((a) => `<div class="row"><span>${a.kind === 'unlock' ? '💡' : ICON[a.status] || '·'}</span><code title="${esc(a.submission || '')}">${a.kind === 'unlock' ? 'hint unlocked' : esc(a.submission)}</code><small>${esc(a.nick)} · ${ago(a.created_at)}</small></div>`).join('')
        : '<div class="empty">Nobody has submitted on this one yet.</div>'
      h.style.display = 'block'
    } catch {}
  }

  // ---------- highlight → knowledge-base tooltip ----------
  let lastSel = ''
  document.addEventListener('mouseup', async (e) => {
    await ready
    if (!cfg?.connected || !(onPlatform() || cfg.tooltipEverywhere)) return
    if (e.composedPath().some((n) => n?.id === 'flag-control-ui')) return
    setTimeout(() => {
      const sel = window.getSelection()
      const text = sel?.toString().trim().replace(/\s+/g, ' ') || ''
      const fab = ui().querySelector('.fab')
      if (text.length < 2 || text.length > 300) { fab.style.display = 'none'; return }
      lastSel = text
      const rect = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : { left: e.clientX, bottom: e.clientY }
      fab.style.left = `${Math.min(window.innerWidth - 130, Math.max(4, rect.left))}px`
      fab.style.top = `${Math.min(window.innerHeight - 34, rect.bottom + 6)}px`
      fab.style.display = 'block'
      fab.onclick = () => { fab.style.display = 'none'; search(lastSel, rect) }
    }, 10)
  }, true)
  document.addEventListener('mousedown', (e) => {
    if (!root || e.composedPath().some((n) => n?.id === 'flag-control-ui')) return
    root.querySelector('.fab').style.display = 'none'
  }, true)

  async function search(q, rect) {
    const panel = ui().querySelector('.panel')
    panel.querySelector('b').textContent = `KB: ${q}`
    panel.querySelector('.open').href = `${cfg.hubUrl}/#/kb?q=${encodeURIComponent(q)}`
    panel.querySelector('.body').innerHTML = '<div class="empty">Searching…</div>'
    panel.style.left = `${Math.min(window.innerWidth - 430, Math.max(4, rect.left))}px`
    panel.style.top = `${Math.min(window.innerHeight * 0.4, rect.bottom + 8)}px`
    panel.style.display = 'block'
    try {
      const [kb, tried] = await Promise.all([
        send({ type: 'search', q }),
        send({ type: 'check', remote_id: '', submission: q }).catch(() => null),
      ])
      let html = ''
      if (tried?.elsewhere?.length) {
        html += `<div class="hit"><div class="t">⚠ Already submitted by the team</div>${tried.elsewhere.map((a) => `<div class="s">${esc(a.nick)} on "${esc(a.name || '?')}" → ${esc(a.status || '?')} · ${ago(a.created_at)}</div>`).join('')}</div>`
      }
      html += kb.results.length
        ? kb.results.map((r) => `<div class="hit"><div class="t">${esc(r.title)}${r.heading && r.heading !== r.title ? ` <span>› ${esc(r.heading)}</span>` : ''}</div>
            <div class="s">${esc(r.snippet).replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>')}</div>
            <div class="m">${esc(r.category)} · ${esc(r.source)}${r.url ? ` · <a href="${esc(r.url)}" target="_blank">source ↗</a>` : ''}</div></div>`).join('')
        : '<div class="empty">No matches in the knowledge base.</div>'
      if (kb.loose) html = '<div class="empty">No section matched every word; partial matches:</div>' + html
      panel.querySelector('.body').innerHTML = html
    } catch (err) {
      panel.querySelector('.body').innerHTML = `<div class="empty">${esc(err.message)}</div>`
    }
  }
})()
