const $ = (id) => document.getElementById(id)
const send = (msg) => chrome.runtime.sendMessage(msg).then((r) => { if (!r?.ok) throw new Error(r?.error || 'error'); return r.data })

function status(text, cls = '') {
  $('status').className = `status ${cls}`
  $('status').textContent = text
}

async function refresh() {
  const cfg = await send({ type: 'config' })
  $('hub').value = cfg.hubUrl || ''
  $('nick').value = cfg.nick || ''
  $('ctf').value = cfg.ctfOrigin || ''
  $('everywhere').checked = !!cfg.tooltipEverywhere
  if (cfg.connected) {
    try {
      const me = await send({ type: 'me' })
      status(`Connected to ${cfg.hubUrl} as ${me.nickname}${cfg.ctfOrigin ? ` · recording on ${cfg.ctfOrigin}` : ' · recording on any CTFd site'}`, 'ok')
      $('login').classList.add('hidden')
      $('connected').classList.remove('hidden')
      return
    } catch (e) {
      status(`Hub unreachable: ${e.message}`, 'err')
    }
  } else {
    status('Not connected')
  }
  $('login').classList.remove('hidden')
  $('connected').classList.add('hidden')
}

$('login').addEventListener('submit', async (e) => {
  e.preventDefault()
  status('Connecting…')
  try {
    await send({ type: 'login', hubUrl: $('hub').value, passphrase: $('pass').value, nickname: $('nick').value.trim(), ctfUrl: $('ctf').value.trim() })
    $('pass').value = ''
    await refresh()
  } catch (err) { status(err.message, 'err') }
})

$('everywhere').addEventListener('change', (e) => send({ type: 'setOptions', options: { tooltipEverywhere: e.target.checked } }))
$('logout').addEventListener('click', async () => { await send({ type: 'logout' }); refresh() })
$('open').addEventListener('click', async () => { const cfg = await send({ type: 'config' }); chrome.tabs.create({ url: cfg.hubUrl }) })
$('save').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  status('Saving page…')
  try {
    const r = await send({ type: 'savePage', tabId: tab.id })
    status(`Saved "${r.title}" to the knowledge base`, 'ok')
  } catch (err) { status(`Save failed: ${err.message}`, 'err') }
})

refresh()
