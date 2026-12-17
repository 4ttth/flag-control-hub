import { useEffect, useMemo, useRef, useState } from 'react'
import { GUIDES, SECTIONS, slugify } from '../guides/index.js'
import { CopyBtn, Empty, Spinner, Tabs } from '../components/ui.jsx'
import { renderMarkdown, navigate, copyText } from '../util.js'

export default function Guides({ route }) {
  const id = route.parts[1] || 'sop'
  const [q, setQ] = useState('')
  const guide = GUIDES.find((g) => g.id === id)

  return (
    <div className="page guides">
      <div className="page-head">
        <h1>Guides</h1>
        <span className="muted small">Playbooks, SOP and the prompt-injection taxonomy, available offline</span>
        <span className="grow" />
        <input className="search" placeholder="Search all guides…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="guides-layout">
        <nav className="guides-nav">
          {GUIDES.map((g) => (
            <a key={g.id} href={`#/guides/${g.id}`} className={`guides-link ${id === g.id && !q ? 'active' : ''}`} onClick={() => setQ('')}>
              <span className="nav-icon">{g.icon}</span>{g.title}
            </a>
          ))}
          <a href="#/guides/taxonomy" className={`guides-link ${id === 'taxonomy' && !q ? 'active' : ''}`} onClick={() => setQ('')}>
            <span className="nav-icon">🧬</span>PI Taxonomy
          </a>
        </nav>
        <div className="guides-main">
          {q.trim() ? <SearchResults q={q.trim()} onPick={() => setQ('')} />
            : id === 'taxonomy' ? <Taxonomy initial={route.query.q || ''} />
              : guide ? <GuideView key={guide.id} guide={guide} section={route.query.s} />
                : <Empty>Unknown guide.</Empty>}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- guide

function GuideView({ guide, section }) {
  const ref = useRef(null)
  const html = useMemo(() => renderMarkdown(guide.md), [guide])
  const toc = useMemo(() => [...guide.md.matchAll(/^##\s+(.+)$/gm)].map((m) => ({ text: m[1].replace(/[`*]/g, ''), slug: slugify(m[1]) })), [guide])

  useEffect(() => {
    const root = ref.current
    if (!root) return
    root.querySelectorAll('h2, h3').forEach((h) => { h.id = slugify(h.textContent) })
    // Copy button on every code block.
    root.querySelectorAll('pre').forEach((pre) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'btn sm pre-copy'
      b.textContent = 'Copy'
      b.onclick = () => { copyText(pre.querySelector('code')?.textContent ?? pre.textContent); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy' }, 1200) }
      pre.appendChild(b)
    })
    // Checklists are tickable; state is remembered per browser.
    const key = `guide-checks:${guide.id}`
    let saved = {}
    try { saved = JSON.parse(localStorage.getItem(key) || '{}') } catch {}
    root.querySelectorAll('input[type=checkbox]').forEach((cb, i) => {
      cb.disabled = false
      cb.checked = !!saved[i]
      cb.onchange = () => {
        saved[i] = cb.checked
        try { localStorage.setItem(key, JSON.stringify(saved)) } catch {}
      }
    })
    if (section) document.getElementById(section)?.scrollIntoView({ block: 'start' })
  }, [html, section, guide.id])

  // Links into the hub (#/...) stay in this tab.
  const onClick = (e) => {
    const a = e.target.closest('a')
    const href = a?.getAttribute('href') || ''
    if (href.startsWith('#/') && !e.ctrlKey && !e.metaKey && e.button === 0) {
      e.preventDefault()
      navigate(href)
    }
  }

  const resetChecks = () => {
    try { localStorage.removeItem(`guide-checks:${guide.id}`) } catch {}
    ref.current?.querySelectorAll('input[type=checkbox]').forEach((cb) => { cb.checked = false })
  }

  return (
    <div className="guide-wrap">
      <article className="card md guide" ref={ref} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
      {toc.length > 1 && (
        <aside className="guide-toc">
          <div className="nav-title">On this page</div>
          {toc.map((t) => (
            <a key={t.slug} href={`#/guides/${guide.id}?s=${t.slug}`} onClick={(e) => { e.preventDefault(); document.getElementById(t.slug)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>{t.text}</a>
          ))}
          {guide.md.includes('- [ ]') && <button className="btn link small" onClick={resetChecks}>Reset checklist</button>}
        </aside>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- search

function snippet(text, q) {
  const flat = text.replace(/[#*`|>]/g, ' ').replace(/\s+/g, ' ')
  const i = flat.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return flat.slice(0, 160)
  const start = Math.max(0, i - 60)
  return (start ? '…' : '') + flat.slice(start, i + q.length + 100) + '…'
}

function SearchResults({ q, onPick }) {
  const ql = q.toLowerCase()
  const hits = SECTIONS.filter((s) => s.heading.toLowerCase().includes(ql) || s.text.toLowerCase().includes(ql)).slice(0, 60)
  return (
    <div className="guide-results">
      <div className="muted small">{hits.length} section{hits.length === 1 ? '' : 's'} match “{q}” · <a href={`#/guides/taxonomy?q=${encodeURIComponent(q)}`} onClick={onPick}>search the PI taxonomy instead</a></div>
      {hits.map((s, i) => (
        <a key={i} className="card guide-hit" href={`#/guides/${s.guide.id}${s.slug ? `?s=${s.slug}` : ''}`} onClick={onPick}>
          <div><span className="pill">{s.guide.title}</span> <strong>{s.heading.replace(/[`*]/g, '')}</strong></div>
          <div className="muted small">{snippet(s.text, q)}</div>
        </a>
      ))}
      {!hits.length && <Empty>No matches in the guides.</Empty>}
    </div>
  )
}

// ---------------------------------------------------------------- Arcanum PI taxonomy

const PILLARS = [['all', 'All'], ['intents', 'Intents'], ['techniques', 'Techniques'], ['evasions', 'Evasions'], ['inputs', 'Inputs']]
const PILLAR_HELP = {
  intents: 'What is the attacker trying to achieve?',
  techniques: 'What method manipulates the model?',
  evasions: 'How is it obfuscated past filters?',
  inputs: 'Where does the payload enter?',
}

let taxonomyPromise = null
const loadTaxonomy = () => (taxonomyPromise ||= import('../guides/arcanum-taxonomy.json').then((m) => m.default))

function Taxonomy({ initial }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [pillar, setPillar] = useState('all')
  const [q, setQ] = useState(initial)
  const [delivery, setDelivery] = useState('any')
  const [hideLocal, setHideLocal] = useState(false)

  useEffect(() => { loadTaxonomy().then(setData, setError) }, [])
  useEffect(() => { setQ(initial) }, [initial])

  const nodes = useMemo(() => {
    if (!data) return []
    return ['intents', 'techniques', 'evasions', 'inputs'].flatMap((p) => data[p].map((n) => ({ ...n, pillar: p })))
  }, [data])

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase()
    return nodes.filter((n) => {
      if (pillar !== 'all' && n.pillar !== pillar) return false
      if (delivery !== 'any' && n.delivery !== delivery && !(n.delivery === 'both' && delivery !== 'both')) return false
      if (hideLocal && n.local) return false
      if (!ql) return true
      return [n.code, n.title, n.description, ...(n.aliases || []), ...(n.ideas || []), ...(n.examples || [])].join('\n').toLowerCase().includes(ql)
    })
  }, [nodes, pillar, q, delivery, hideLocal])

  if (error) return <div className="error-box">Could not load the taxonomy: {String(error.message || error)}</div>
  if (!data) return <Spinner label="Loading taxonomy…" />

  const counts = Object.fromEntries(PILLARS.map(([k]) => [k, k === 'all' ? nodes.length : data[k].length]))
  const exact = list.length === 1 || /^PIT-[ITEN]-\d+$/i.test(q.trim())

  return (
    <div className="taxonomy">
      <div className="card">
        <div className="card-title">🧬 Arcanum Prompt Injection Taxonomy <span className="muted small">v1.6.1 · {nodes.length} entries</span></div>
        <div className="muted small">
          Combine one entry from each pillar: an <b>input</b> to deliver it, an <b>intent</b>, a <b>technique</b>, and an <b>evasion</b> if a filter is in the way.
          The <a href="#/guides/ai">AI / LLM playbook</a> shows the CTF workflow.
        </div>
      </div>
      <Tabs tabs={PILLARS.map(([k, l]) => [k, `${l} (${counts[k]})`])} value={pillar} onChange={setPillar} />
      {PILLAR_HELP[pillar] && <div className="muted small" style={{ marginBottom: 8 }}>{PILLAR_HELP[pillar]}</div>}
      <div className="row wrap" style={{ marginBottom: 10, alignItems: 'center' }}>
        <input className="search" placeholder="Search code, title, alias, example…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={delivery} onChange={(e) => setDelivery(e.target.value)} title="Delivery">
          <option value="any">Any delivery</option>
          <option value="direct">Direct (you type it)</option>
          <option value="indirect">Indirect (via content the model reads)</option>
          <option value="both">Either</option>
        </select>
        <label className="small"><input type="checkbox" checked={hideLocal} onChange={(e) => setHideLocal(e.target.checked)} /> Hide LOCAL (needs model weights)</label>
        <span className="muted small">{list.length} shown</span>
      </div>
      {list.map((n) => <TaxNode key={n.code} n={n} open={exact || list.length <= 3} />)}
      {!list.length && <Empty>No entries match.</Empty>}
      <div className="muted small" style={{ marginTop: 16 }}>
        Based on the Arcanum Prompt Injection Taxonomy by Jason Haddix, Arcanum Information Security (<a href="https://www.arcanum-sec.com/pitax" target="_blank" rel="noreferrer">arcanum-sec.com</a>), licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>.
      </div>
    </div>
  )
}

function TaxNode({ n, open: initialOpen }) {
  const [open, setOpen] = useState(initialOpen)
  useEffect(() => { setOpen(initialOpen) }, [initialOpen])
  return (
    <div className={`card tax-node ${open ? 'open' : ''}`}>
      <div className="tax-head" onClick={() => setOpen(!open)}>
        <span className="caret">{open ? '▾' : '▸'}</span>
        <code className="tax-code">{n.code}</code>
        <strong>{n.title}</strong>
        <span className={`pill tax-${n.delivery}`}>{n.delivery === 'both' ? 'either' : n.delivery}</span>
        {n.local && <span className="pill tax-local" title="White-box: needs access to model weights; does not apply to a black-box chatbot">LOCAL</span>}
        <span className="grow" />
        <span className="muted small">{n.pillar.slice(0, -1)}</span>
      </div>
      <div className="small tax-desc">{n.description}</div>
      {open && (
        <div className="tax-body">
          {n.aliases?.length > 0 && <div className="small"><span className="muted">Also known as:</span> {n.aliases.join(' · ')}</div>}
          {n.ideas?.length > 0 && (
            <div>
              <div className="nav-title">Ideas</div>
              <ul className="small">{n.ideas.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}
          {n.examples?.length > 0 && (
            <div>
              <div className="nav-title">Example prompts</div>
              {n.examples.map((x, i) => (
                <div key={i} className="tax-example">
                  <pre>{x}</pre>
                  <CopyBtn text={x} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
