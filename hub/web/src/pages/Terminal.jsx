import { useState } from 'react'
import { useStore } from '../store.js'

// ttyd in an iframe. The hub forces arg 1 to the logged-in nickname; arg 2 is the tmux session to join.
export default function Terminal() {
  const me = useStore((s) => s.me)
  const presence = useStore((s) => s.presence)
  const [session, setSession] = useState(me)
  const [nonce, setNonce] = useState(0)
  const src = `/term/?arg=${encodeURIComponent(me)}&arg=${encodeURIComponent(session)}`
  const others = presence.map((p) => p.nick).filter((n) => n !== me)
  return (
    <div className="frame-page">
      <div className="frame-bar">
        <strong>Terminal</strong>
        <div className="seg">
          <button className={session === me ? 'active' : ''} onClick={() => setSession(me)}>Mine</button>
          <button className={session === 'team' ? 'active' : ''} onClick={() => setSession('team')}>Team (shared)</button>
          {others.map((n) => <button key={n} className={session === n ? 'active' : ''} onClick={() => setSession(n)} title={`Join ${n}'s tmux session`}>👥 {n}</button>)}
        </div>
        <span className="muted small">files are in <code>/ctf</code></span>
        <span className="grow" />
        <button className="btn sm" onClick={() => setNonce(nonce + 1)}>Reconnect</button>
        <a className="btn sm" href={src} target="_blank" rel="noreferrer">Open in new tab ↗</a>
      </div>
      <iframe key={`${src}-${nonce}`} className="frame term-frame" src={src} title="Terminal" />
    </div>
  )
}
