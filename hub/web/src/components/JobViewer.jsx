// Polls a toolbox job and shows its output live, with a Stop button.
import { useEffect, useRef, useState } from 'react'
import { tool, del } from '../api.js'
import { FlagText, Flags, useFlagRegex } from './ui.jsx'
import { findFlags, fmtAgo } from '../util.js'
import { toastError } from './Toasts.jsx'

export default function JobViewer({ job: initial, onClose }) {
  const [job, setJob] = useState(initial)
  const [error, setError] = useState(null)
  const re = useFlagRegex()
  const timer = useRef(null)

  useEffect(() => {
    setJob(initial)
    setError(null)
    if (!initial?.id) return
    let alive = true
    const poll = async () => {
      try {
        const j = await tool(`/jobs/${initial.id}?tail=200000`)
        if (!alive) return
        setJob(j)
        if (j.status === 'running') timer.current = setTimeout(poll, 1500)
      } catch (e) {
        if (!alive) return
        setError(e.message)
        timer.current = setTimeout(poll, 4000)
      }
    }
    poll()
    return () => { alive = false; clearTimeout(timer.current) }
  }, [initial?.id])

  if (!job) return null
  const stop = async () => {
    try { setJob(await del(`/api/tools/jobs/${job.id}`)) } catch (e) { toastError(e) }
  }
  const running = job.status === 'running'
  const elapsed = Math.round(((job.ended || Date.now() / 1000) - job.started) || 0)
  return (
    <div className="job">
      <div className="job-head">
        <span className={`pill job-${job.status}`}>{running ? '● running' : job.status}</span>
        <strong>{job.title}</strong>
        <span className="muted">{elapsed}s{job.code != null ? ` · exit ${job.code}` : ''}</span>
        <span className="grow" />
        {running && <button className="btn danger sm" onClick={stop}>Stop</button>}
        {onClose && <button className="btn ghost sm" onClick={onClose}>✕</button>}
      </div>
      <div className="job-cmd"><code>{job.cmd}</code></div>
      {error && <div className="muted small">Polling error: {error}</div>}
      <Flags flags={findFlags(job.output, re)} />
      <FlagText text={job.output || (running ? 'waiting for output…' : '')} maxHeight="420px" />
    </div>
  )
}

/** List of recent jobs from the toolbox with a viewer for the selected one. */
export function JobList({ filter }) {
  const [jobs, setJobs] = useState([])
  const [sel, setSel] = useState(null)
  useEffect(() => {
    let alive = true
    const load = () => tool('/jobs').then((j) => alive && setJobs(j)).catch(() => {})
    load()
    const t = setInterval(load, 5000)
    return () => { alive = false; clearInterval(t) }
  }, [])
  const list = filter ? jobs.filter(filter) : jobs
  if (!list.length) return null
  return (
    <div className="joblist">
      <div className="section-title">Recent jobs</div>
      {list.slice(0, 10).map((j) => (
        <div key={j.id} className={`joblist-row ${sel?.id === j.id ? 'active' : ''}`} onClick={() => setSel(sel?.id === j.id ? null : j)}>
          <span className={`pill job-${j.status}`}>{j.status}</span>
          <span className="grow ellipsis">{j.title}</span>
          <span className="muted small">{fmtAgo(j.started * 1000)}</span>
        </div>
      ))}
      {sel && <JobViewer job={sel} onClose={() => setSel(null)} />}
    </div>
  )
}
