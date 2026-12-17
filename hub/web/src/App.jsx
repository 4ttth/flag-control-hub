import { useEffect, useMemo, useState } from 'react'
import { get, post, setUnauthorizedHandler } from './api.js'
import { useStore, setState, connect, disconnect, loadAll, pollInternet, setPref } from './store.js'
import { useRoute, fmtAgo } from './util.js'
import Toasts, { setBaseTitle } from './components/Toasts.jsx'
import { Avatar, Spinner } from './components/ui.jsx'
import Login from './pages/Login.jsx'
import Notebook from './pages/Notebook.jsx'
import Knowledge from './pages/Knowledge.jsx'
import Clipboard from './pages/Clipboard.jsx'
import Files from './pages/Files.jsx'
import CyberChef from './pages/CyberChef.jsx'
import Stego from './pages/Stego.jsx'
import Crypto from './pages/Crypto.jsx'
import Web from './pages/Web.jsx'
import Pwn from './pages/Pwn.jsx'
import Forensics from './pages/Forensics.jsx'
import Terminal from './pages/Terminal.jsx'
import Settings from './pages/Settings.jsx'
import Guides from './pages/Guides.jsx'

const NAV = [
  ['Team', [['board', '📓', 'Notebook'], ['kb', '📚', 'Knowledge base'], ['clipboard', '📋', 'Clipboard'], ['files', '📁', 'Files']]],
  ['Tools', [
    ['cyberchef', '🧪', 'CyberChef'], ['stego', '🖼️', 'Stego & Files'], ['crypto', '🔐', 'Crypto'],
    ['web', '🌐', 'Web'], ['pwn', '💥', 'Pwn'], ['forensics', '🔎', 'Forensics'], ['terminal', '⌨️', 'Terminal'],
  ]],
  ['', [['guides', '📖', 'Guides'], ['settings', '⚙️', 'Settings']]],
]

const PAGES = {
  board: Notebook, chal: Notebook, kb: Knowledge, clipboard: Clipboard, files: Files, cyberchef: CyberChef, stego: Stego,
  crypto: Crypto, web: Web, pwn: Pwn, forensics: Forensics, terminal: Terminal, settings: Settings, guides: Guides,
}

export default function App() {
  const me = useStore((s) => s.me)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    setUnauthorizedHandler(() => { disconnect() })
    get('/api/auth/me')
      .then(async (r) => { await loadAll(); connect(r.nickname) })
      .catch(() => {})
      .finally(() => setChecking(false))
  }, [])

  if (checking) return <div className="center-screen"><Spinner label="Loading Flag Control…" /></div>
  return (
    <>
      {me ? <Shell /> : <Login onLogin={async (nick) => { await loadAll(); connect(nick) }} />}
      <Toasts />
    </>
  )
}

function Shell() {
  const route = useRoute()
  const teamName = useStore((s) => s.settings.team_name)
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    pollInternet()
    const t = setInterval(pollInternet, 60_000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { setBaseTitle(teamName ? `${teamName} · Flag Control` : 'Flag Control') }, [teamName])
  useEffect(() => { setNavOpen(false) }, [route.page, route.parts[1]])

  const Page = PAGES[route.page] || Board
  // Full-height pages render edge to edge.
  const full = ['cyberchef', 'terminal'].includes(route.page)

  return (
    <div className={`shell ${navOpen ? 'nav-open' : ''}`}>
      <aside className="nav">
        <a className="brand" href="#/board">
          <span className="brand-flag">⚑</span>
          <span>{teamName || 'Flag Control'}</span>
        </a>
        <nav>
          {NAV.map(([group, items]) => (
            <div key={group || 'x'} className="nav-group">
              {group && <div className="nav-title">{group}</div>}
              {items.map(([key, icon, label]) => (
                <a key={key} href={`#/${key}`} className={`nav-link ${route.page === key || (key === 'board' && route.page === 'chal') ? 'active' : ''}`}>
                  <span className="nav-icon">{icon}</span>{label}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <Online />
      </aside>
      <div className="nav-scrim" onClick={() => setNavOpen(false)} />
      <div className="main">
        <TopBar onMenu={() => setNavOpen(!navOpen)} />
        <main className={`content ${full ? 'content-full' : ''}`}>
          <Page key={route.page === 'kb' ? `kb-${route.query.q || ''}` : `${route.page}-${route.parts[1] || ''}`} route={route} />
        </main>
      </div>
    </div>
  )
}

function TopBar({ onMenu }) {
  const challenges = useStore((s) => s.challenges)
  const platform = useStore((s) => s.platform)
  const internet = useStore((s) => s.internet)
  const connected = useStore((s) => s.connected)
  const me = useStore((s) => s.me)
  const sound = useStore((s) => s.sound)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 15000); return () => clearInterval(t) }, [])

  const attempts = useStore((s) => s.attempts)
  const stats = useMemo(() => ({
    solved: challenges.filter((c) => c.status === 'solved').length,
    tries: attempts.filter((a) => a.kind === 'submit').length,
  }), [challenges, attempts])

  const type = platform.config?.type || 'manual'
  let sync = null
  if (type !== 'manual') {
    sync = platform.syncing ? <span className="chip"><Spinner /> syncing {type}</span>
      : platform.lastError ? <a className="chip chip-bad" href="#/settings" title={platform.lastError}>⚠ {type} sync error</a>
        : <span className="chip chip-ok" title={`Last sync ${fmtAgo(platform.lastSync)}`}>⟳ {type} · {fmtAgo(platform.lastSync)}</span>
  }

  return (
    <header className="topbar">
      <button className="btn ghost menu-btn" onClick={onMenu}>☰</button>
      <div className="stat"><strong>{stats.solved}</strong> solved</div>
      <div className="stat"><strong>{stats.tries}</strong> submissions</div>
      <span className="grow" />
      {sync}
      <span className={`chip ${internet ? 'chip-ok' : internet === false ? 'chip-muted' : ''}`} title="Internet access from the hub (optional features)">
        {internet ? '🌍 online' : internet === false ? '✈ offline' : '…'}
      </span>
      {!connected && <span className="chip chip-bad" title="Live updates disconnected — reconnecting">⚡ reconnecting</span>}
      <button className="btn ghost sm" title={sound ? 'Alert sounds on' : 'Alert sounds off'} onClick={() => setPref('sound', !sound)}>{sound ? '🔔' : '🔕'}</button>
      <span className="me"><Avatar nick={me} size={24} /> {me}</span>
      <button className="btn ghost sm" onClick={async () => { try { await post('/api/auth/logout') } catch {} disconnect(); setState({ me: null }) }}>Log out</button>
    </header>
  )
}

function Online() {
  const presence = useStore((s) => s.presence)
  const challenges = useStore((s) => s.challenges)
  const names = useMemo(() => new Map(challenges.map((c) => [c.id, c.name])), [challenges])
  return (
    <div className="online">
      <div className="nav-title">Online · {presence.length}</div>
      {presence.map((p) => (
        <div key={p.nick} className="online-row">
          <Avatar nick={p.nick} size={20} />
          <span className="online-nick">{p.nick}</span>
          {p.views.length > 0 && (
            <a className="online-view ellipsis" href={`#/board/${p.views[0]}`} title={p.views.map((v) => names.get(v)).join(', ')}>
              {names.get(p.views[0]) || `#${p.views[0]}`}
            </a>
          )}
        </div>
      ))}
    </div>
  )
}
