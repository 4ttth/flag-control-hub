import { useState } from 'react'
import { post } from '../api.js'

export default function Login({ onLogin }) {
  const [passphrase, setPassphrase] = useState('')
  const [nickname, setNickname] = useState(() => { try { return localStorage.getItem('nickname') || '' } catch { return '' } })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const r = await post('/api/auth/login', { passphrase, nickname: nickname.trim() })
      try { localStorage.setItem('nickname', r.nickname) } catch {}
      await onLogin(r.nickname)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="center-screen">
      <form className="login card" onSubmit={submit}>
        <div className="login-brand"><span className="brand-flag">⚑</span> Flag Control</div>
        <p className="muted">Enter the team passphrase and pick a nickname.</p>
        <label className="field">
          <span className="field-label">Team passphrase</span>
          <input type="password" autoFocus={!passphrase} value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="current-password" />
        </label>
        <label className="field">
          <span className="field-label">Nickname</span>
          <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={24} pattern="[A-Za-z0-9_\-]{1,24}" title="1-24 letters, digits, _ or -" autoComplete="username" />
        </label>
        {error && <div className="error-box">{error}</div>}
        <button className="btn primary block" disabled={busy || !passphrase || !nickname.trim()}>{busy ? 'Logging in…' : 'Join the team'}</button>
      </form>
    </div>
  )
}
