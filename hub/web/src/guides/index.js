// Built-in playbooks shown on the Guides page. Each is a Markdown file bundled at build time.
import sop from './sop.md?raw'
import triage from './triage.md?raw'
import web from './web.md?raw'
import crypto from './crypto.md?raw'
import pwn from './pwn.md?raw'
import rev from './rev.md?raw'
import forensics from './forensics.md?raw'
import stego from './stego.md?raw'
import osint from './osint.md?raw'
import misc from './misc.md?raw'
import ai from './ai.md?raw'
import resources from './resources.md?raw'

export const GUIDES = [
  { id: 'sop', icon: '📋', title: 'Team SOP', md: sop },
  { id: 'triage', icon: '⏱️', title: 'First 15 minutes', md: triage },
  { id: 'web', icon: '🌐', title: 'Web', md: web },
  { id: 'crypto', icon: '🔐', title: 'Crypto', md: crypto },
  { id: 'pwn', icon: '💥', title: 'Pwn', md: pwn },
  { id: 'rev', icon: '🧩', title: 'Reversing', md: rev },
  { id: 'forensics', icon: '🔎', title: 'Forensics', md: forensics },
  { id: 'stego', icon: '🖼️', title: 'Stego', md: stego },
  { id: 'osint', icon: '🛰️', title: 'OSINT', md: osint },
  { id: 'misc', icon: '🎲', title: 'Misc', md: misc },
  { id: 'ai', icon: '🤖', title: 'AI / LLM', md: ai },
  { id: 'resources', icon: '🔗', title: 'Resources', md: resources },
]

export const slugify = (s) => String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Split every guide into its `##` sections for search. */
export const SECTIONS = GUIDES.flatMap((g) => {
  const out = []
  let cur = { guide: g, heading: g.title, slug: '', text: '' }
  for (const line of g.md.split('\n')) {
    const m = /^##\s+(.+)/.exec(line)
    if (m) {
      out.push(cur)
      cur = { guide: g, heading: m[1].trim(), slug: slugify(m[1]), text: '' }
    } else {
      cur.text += line + '\n'
    }
  }
  out.push(cur)
  return out
})
