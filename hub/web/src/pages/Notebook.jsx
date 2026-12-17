// The notebook: one entry per challenge the team has touched on the platform (seen through the extension),
// with what was tried, the category SOP checklist and live notes. Challenge content itself is not shown here;
// it stays on the CTF platform (the hub still keeps a synced copy in the background).
import { useEffect, useMemo, useState } from 'react'
import { useStore, setView, getSocket } from '../store.js'
import { get, post, patch, del } from '../api.js'
import { fmtTime, fmtAgo, navigate, STATUS_LABEL } from '../util.js'
import { Avatar, Empty, Modal, Field, ErrorBox } from '../components/ui.jsx'
import Notes from '../components/Notes.jsx'
import { toast, toastError } from '../components/Toasts.jsx'

const ICON = { correct: '✅', incorrect: '❌', already_solved: '✅', ratelimited: '⏳', paused: '⏸', blocked: '🛑' }

export default function Notebook({ route }) {
  const id = Number(route.parts[1])
  return id ? <Entry id={id} /> : <EntryList />
}

function useActivity() {
  const attempts = useStore((s) => s.attempts)
  return useMemo(() => {
    const by = new Map()
    for (const a of attempts) {
      if (!a.challenge_id) continue
      const e = by.get(a.challenge_id) || { tries: 0, solved: false, last: 0, people: new Set() }
      if (a.kind === 'submit') e.tries++
      if (a.status === 'correct') e.solved = true
      e.last = Math.max(e.last, a.created_at)
      e.people.add(a.nick)
      by.set(a.challenge_id, e)
    }
    return by
  }, [attempts])
}

function EntryList() {
  const challenges = useStore((s) => s.challenges)
  const activity = useActivity()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)

  const { groups, hidden } = useMemo(() => {
    const needle = q.toLowerCase()
    let hiddenCount = 0
    const g = new Map()
    for (const c of challenges) {
      const act = activity.get(c.id)
      const touched = act || c.source === 'manual' || c.status !== 'todo' || c.assignees.length
      if (!touched) { hiddenCount++; continue }
      if (needle && !`${c.name} ${c.category}`.toLowerCase().includes(needle)) continue
      g.set(c.category, [...(g.get(c.category) || []), { c, act }])
    }
    for (const list of g.values()) list.sort((a, b) => (b.act?.last || b.c.updated_at) - (a.act?.last || a.c.updated_at))
    return { groups: [...g.entries()].sort((a, b) => a[0].localeCompare(b[0])), hidden: hiddenCount }
  }, [challenges, activity, q])

  return (
    <div className="page notebook">
      <div className="page-head">
        <h1>Notebook</h1>
        <input className="search" placeholder="Filter entries…" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="grow" />
        <button className="btn primary" onClick={() => setAdding(true)}>+ New entry</button>
      </div>
      <p className="muted small">
        An entry appears when a teammate opens or attempts a challenge on the platform (with the Flag Control extension), or when you add one by hand.
        {hidden > 0 && ` ${hidden} synced challenge${hidden === 1 ? ' is' : 's are'} saved in the background and hidden here.`}
      </p>
      {!groups.length && <Empty>No entries yet. Install the extension (Settings → Browser extension) and open a challenge on the platform.</Empty>}
      {groups.map(([cat, list]) => (
        <div key={cat} className="nb-group">
          <div className="nb-cat">{cat} <span className="badge-num">{list.length}</span></div>
          {list.map(({ c, act }) => (
            <a key={c.id} className={`nb-row ${c.status === 'solved' ? 'nb-solved' : ''}`} href={`#/board/${c.id}`}>
              <span className="nb-name">{c.status === 'solved' ? '🚩 ' : ''}{c.name}</span>
              <span className={`pill s-${c.status}`}>{STATUS_LABEL[c.status]}</span>
              <span className="muted small">{act ? `${act.tries} tr${act.tries === 1 ? 'y' : 'ies'}` : ''}</span>
              <span className="nb-people">{[...(act?.people || c.assignees)].slice(0, 4).map((n) => <Avatar key={n} nick={n} size={18} />)}</span>
              <span className="muted small">{fmtAgo(act?.last || c.updated_at)}</span>
            </a>
          ))}
        </div>
      ))}
      {adding && <NewEntry onClose={() => setAdding(false)} />}
    </div>
  )
}

function NewEntry({ onClose }) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('misc')
  const [error, setError] = useState(null)
  async function save(e) {
    e.preventDefault()
    try { const c = await post('/api/challenges', { name, category }); onClose(); navigate(`/board/${c.id}`) } catch (err) { setError(err) }
  }
  return (
    <Modal title="New notebook entry" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Field label="Title"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Category" hint="Picks the SOP checklist"><input value={category} onChange={(e) => setCategory(e.target.value)} /></Field>
        <ErrorBox error={error} />
        <div className="row end"><button className="btn primary" disabled={!name.trim()}>Create</button></div>
      </form>
    </Modal>
  )
}

function Entry({ id }) {
  const chal = useStore((s) => s.challenges.find((c) => c.id === id))
  const me = useStore((s) => s.me)
  const presence = useStore((s) => s.presence)
  useEffect(() => { setView(id); return () => setView(null) }, [id])
  if (!chal) return <div className="page"><Empty>Entry not found. <a href="#/board">Back to the notebook</a></Empty></div>

  const act = (fn) => async (...a) => { try { await fn(...a) } catch (e) { toastError(e) } }
  const setStatus = act((status) => patch(`/api/challenges/${id}`, { status }))
  const joined = chal.assignees.includes(me)
  const join = act(() => post(`/api/challenges/${id}/join`))
  const help = act(async () => {
    const message = window.prompt('What do you need help with? (optional)')
    if (message === null) return
    await post(`/api/challenges/${id}/help`, { message })
    toast('Help request sent to the team', { kind: 'ok' })
  })
  const remove = act(async () => {
    if (!window.confirm(`Delete the entry "${chal.name}" with its notes and history?`)) return
    await del(`/api/challenges/${id}`)
    navigate('/board')
  })
  const viewers = presence.filter((p) => p.views.includes(id) && p.nick !== me).map((p) => p.nick)

  return (
    <div className="page nb-entry">
      <div className="chal-head">
        <a className="btn ghost sm" href="#/board">← Notebook</a>
        <h1>{chal.name}</h1>
        <span className="chip">{chal.category}</span>
        <span className="grow" />
        <a className="btn sm" href={`#/kb?q=${encodeURIComponent(chal.category)}`}>📚 Search KB</a>
        {chal.source === 'manual' && <button className="btn sm danger" onClick={remove}>Delete</button>}
      </div>
      <div className="chal-controls">
        <div className="seg status-seg">
          {['todo', 'working', 'stuck', 'solved'].map((s) => (
            <button key={s} className={`${chal.status === s ? 'active' : ''} s-${s}`} onClick={() => chal.status !== s && setStatus(s)}>{STATUS_LABEL[s]}</button>
          ))}
        </div>
        <button className={`btn ${joined ? '' : 'primary'}`} onClick={join}>{joined ? 'Leave' : "🙋 I'm on it"}</button>
        <button className="btn warn" onClick={help}>🆘 Ask for help</button>
        <span className="grow" />
        <div className="people">
          {chal.assignees.map((n) => <span key={n} className="person"><Avatar nick={n} size={20} /> {n}</span>)}
          {viewers.filter((v) => !chal.assignees.includes(v)).map((n) => <span key={n} className="viewer">👁 {n}</span>)}
        </div>
      </div>
      <div className="chal-grid">
        <div className="chal-left">
          <Attempts chal={chal} />
          <Sop chal={chal} />
        </div>
        <div className="chal-right">
          <div className="card notes-card">
            <div className="card-title">Notes</div>
            <Notes room={`chal-${chal.id}`} title={chal.name} />
          </div>
        </div>
      </div>
    </div>
  )
}

function Attempts({ chal }) {
  const all = useStore((s) => s.attempts)
  const list = useMemo(() => all.filter((a) => a.challenge_id === chal.id), [all, chal.id])
  const submits = list.filter((a) => a.kind !== 'view')
  const viewers = [...new Set(list.filter((a) => a.kind === 'view').map((a) => a.nick))]
  return (
    <div className="card">
      <div className="card-title">What we tried <span className="muted small">recorded from the platform by the extension</span></div>
      {chal.status === 'solved' && <div className="solved-box">🚩 Solved by <strong>{chal.solved_by || '?'}</strong> {chal.solved_at ? `at ${fmtTime(chal.solved_at)}` : ''}</div>}
      {!submits.length && <div className="muted small">No submissions yet.</div>}
      {submits.length > 0 && (
        <table className="table small subs">
          <tbody>
            {submits.map((a) => (
              <tr key={a.id}>
                <td>{a.kind === 'unlock' ? '💡' : ICON[a.status] || '·'}</td>
                <td className="mono ellipsis" title={a.submission || a.message}>{a.kind === 'unlock' ? 'unlocked a hint' : a.submission}</td>
                <td>{a.nick}</td>
                <td className="muted" title={a.message || ''}>{a.status || ''}</td>
                <td className="muted">{fmtTime(a.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {viewers.length > 0 && <div className="muted small" style={{ marginTop: 8 }}>Opened by: {viewers.join(', ')}</div>}
    </div>
  )
}

function Sop({ chal }) {
  const [s, setS] = useState(null)
  const [sops, setSops] = useState({})
  const version = useStore((st) => st.sopVersion)
  useEffect(() => {
    get(`/api/sop/challenge/${chal.id}`).then(setS).catch(() => {})
    get('/api/sop').then((r) => setSops(r.sops)).catch(() => {})
  }, [chal.id, chal.category, version])
  useEffect(() => {
    const sock = getSocket()
    const on = (next) => { if (next?.challenge_id === chal.id) setS(next) }
    sock?.on('sop', on)
    return () => sock?.off('sop', on)
  }, [chal.id])
  if (!s) return null
  const done = new Map(s.checks.map((c) => [c.idx, c]))
  const assign = async (key) => { try { setS(await post(`/api/sop/challenge/${chal.id}/assign`, { key: key || null })) } catch (e) { toastError(e) } }
  const toggle = async (idx) => { try { setS(await post(`/api/sop/challenge/${chal.id}/check`, { idx, done: !done.has(idx) })) } catch (e) { toastError(e) } }
  return (
    <div className="card">
      <div className="card-title">
        SOP {s.label ? <span className="muted small">· {s.label} · {done.size}/{s.items.length}</span> : null}
        <span className="grow" />
        <select value={s.override ? s.key : ''} onChange={(e) => assign(e.target.value)} title="Use another category's SOP for this entry">
          <option value="">{s.matched && !s.override ? `Category default (${s.label})` : 'Category default'}</option>
          {Object.entries(sops).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>
      {!s.matched && (
        <div className="muted small">
          No SOP matches the category "{chal.category}". Pick one above, or create one under <a href="#/settings">Settings → SOP checklists</a>.
        </div>
      )}
      <div className="sop-list">
        {s.items.map((item, i) => {
          const c = done.get(i)
          return (
            <label key={i} className={`sop-item ${c ? 'done' : ''}`}>
              <input type="checkbox" checked={!!c} onChange={() => toggle(i)} />
              <span className="grow">{item}</span>
              {c && <span className="muted small" title={fmtTime(c.done_at)}>{c.done_by}</span>}
            </label>
          )
        })}
      </div>
    </div>
  )
}
