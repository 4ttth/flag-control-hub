// Service worker: the only part that talks to the hub. Content scripts and the popup send it messages.
const getCfg = () => chrome.storage.local.get(['hubUrl', 'token', 'nick', 'ctfOrigin', 'tooltipEverywhere'])

function normalizeHub(input) {
  let s = String(input || '').trim()
  if (!s) return ''
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s
  const u = new URL(s)
  if (!u.port && u.protocol === 'http:' && !/:\d+$/.test(u.host)) u.port = '11816'
  return u.origin
}

async function hub(path, { method = 'GET', body } = {}) {
  const cfg = await getCfg()
  if (!cfg.hubUrl || !cfg.token) throw new Error('Not connected: open the Flag Control popup and connect to the hub.')
  const res = await fetch(cfg.hubUrl + path, {
    method,
    headers: { Authorization: `Bearer ${cfg.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch { data = { error: text.slice(0, 200) } }
  if (res.status === 401) await chrome.storage.local.remove('token')
  if (!res.ok) throw new Error(data?.error || `Hub HTTP ${res.status}`)
  return data
}

async function login({ hubUrl, passphrase, nickname, ctfUrl }) {
  const origin = normalizeHub(hubUrl)
  const res = await fetch(origin + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passphrase, nickname, client: 'extension' }),
    signal: AbortSignal.timeout(10000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.token) throw new Error(data.error || `Hub HTTP ${res.status}`)
  let ctfOrigin = ''
  if (ctfUrl) { try { ctfOrigin = new URL(/^https?:/i.test(ctfUrl) ? ctfUrl : 'https://' + ctfUrl).origin } catch {} }
  await chrome.storage.local.set({ hubUrl: origin, token: data.token, nick: data.nickname, ctfOrigin })
  return { hubUrl: origin, nick: data.nickname, ctfOrigin }
}

async function savePage(tabId) {
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => ({ url: location.href, title: document.title, text: document.body?.innerText || '', html: document.documentElement.outerHTML }),
  })
  return hub('/api/kb/saved', { method: 'POST', body: result })
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  (async () => {
    switch (msg?.type) {
      case 'config': return getCfg().then(({ token, ...rest }) => ({ ...rest, connected: !!token }))
      case 'login': return login(msg)
      case 'logout': await chrome.storage.local.remove(['token']); return { ok: true }
      case 'setOptions': await chrome.storage.local.set(msg.options || {}); return { ok: true }
      case 'check': return hub(`/api/attempts/check?remote_id=${encodeURIComponent(msg.remote_id || '')}&submission=${encodeURIComponent(msg.submission ?? '')}`)
      case 'record': return hub('/api/attempts', { method: 'POST', body: msg.event })
      case 'history': return hub(`/api/attempts?challenge_id=${Number(msg.challenge_id)}`)
      case 'search': return hub(`/api/kb/search?q=${encodeURIComponent(msg.q)}&limit=8`)
      case 'savePage': return savePage(msg.tabId ?? sender.tab?.id)
      case 'me': return hub('/api/auth/me')
      default: throw new Error('unknown message')
    }
  })().then((data) => reply({ ok: true, data }), (e) => reply({ ok: false, error: e.message }))
  return true // async reply
})

// Right-click → search the knowledge base in the hub.
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'fc-search', title: 'Search Flag Control KB for "%s"', contexts: ['selection'] })
  chrome.contextMenus.create({ id: 'fc-save', title: 'Save this page to the Flag Control KB', contexts: ['page'] })
})
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const { hubUrl } = await getCfg()
  if (info.menuItemId === 'fc-search' && hubUrl) chrome.tabs.create({ url: `${hubUrl}/#/kb?q=${encodeURIComponent(info.selectionText || '')}` })
  if (info.menuItemId === 'fc-save' && tab?.id) savePage(tab.id).catch((e) => console.warn('[flag-control] save failed', e))
})
