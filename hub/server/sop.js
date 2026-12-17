// Per-category SOP checklists. Defaults come from kb/notes/**/sop*.json (plus a built-in fallback);
// the team can edit them, add SOPs for categories the CTF invents, and pick an SOP per challenge.
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { db, all, get, run, now, getJSONSetting, setJSONSetting } from './db.js'
import { emit } from './realtime.js'
import { getChal } from './models.js'
import { KB_DIR } from './kb.js'

db.exec(`
CREATE TABLE IF NOT EXISTS chal_sop (challenge_id INTEGER PRIMARY KEY, sop_key TEXT);
CREATE TABLE IF NOT EXISTS sop_checks (
  challenge_id INTEGER, sop_key TEXT, idx INTEGER, done_by TEXT, done_at INTEGER,
  PRIMARY KEY (challenge_id, sop_key, idx)
);
`)

const FALLBACK = {
  stego: ['Run file, exiftool and strings -n 6 on the file', 'Check the magic bytes match the extension; fix a broken header', 'binwalk -e / foremost for appended or embedded files', 'Images: zsteg -a (PNG/BMP) and look at every bit plane', 'Try steghide with an empty password, then stegseek with rockyou', 'Audio: open the spectrogram; listen for morse, DTMF, SSTV', 'Text: look for trailing whitespace or zero-width characters (stegsnow)', 'Check dimensions/CRC of PNG IHDR; try a taller height', 'Look for passwords in the description, filename and metadata', 'Write what you tried in the notes before switching tools'],
  osint: ['Write down every concrete clue: names, handles, dates, places, image details', 'Reverse-search images on Google Lens, Bing, Yandex and TinEye', 'Read EXIF/GPS metadata of every provided file', 'Search usernames across sites (sherlock / whatsmyname)', 'Check the Wayback Machine and archive.today for removed pages', 'Use search operators: site:, inurl:, filetype:, "exact phrase"', 'Geolocate with signs, language, road markings, plates and sun angle', 'Pivot on emails/domains: WHOIS, crt.sh, DNS records', 'Check GitHub commits, gists and profile history', 'Confirm the answer matches the exact flag format asked'],
  web: ['Read the page source, comments and JS files', 'Check robots.txt, sitemap.xml, /.git/, backups (.bak, ~, .swp)', 'Inspect cookies, JWTs and response headers', 'Map every input: params, headers, cookies, JSON bodies, uploads', 'Test quotes and special chars for SQLi / SSTI / command injection', 'Try path traversal and PHP wrappers on file parameters', 'Look for IDOR by changing ids', 'Run ffuf/gobuster with a small wordlist on the target only', 'Check the source code if given; grep for dangerous functions', 'Keep every working payload in the notes'],
  forensics: ['Open the pcap: Statistics → Protocol Hierarchy and Conversations', 'Export Objects (HTTP, SMB, FTP, TFTP, IMF)', 'Follow TCP/HTTP streams of interesting conversations', 'Look for credentials in cleartext protocols (FTP, Telnet, HTTP auth)', 'Check DNS and ICMP for exfiltration patterns', 'USB captures: decode HID keystrokes from usb.capdata', 'Decrypt TLS if a key log or private key is provided', 'Use strings / grep for the flag format across the capture', 'Build a timeline of suspicious events (IOCs)', 'Record filters that worked in the notes'],
  misc: ['Identify what the data is: file, encoding, cipher or puzzle', 'Try CyberChef Magic and the Crypto auto-decode', 'Check for esoteric languages (brainfuck, ook, whitespace, piet)', 'If it is a service: connect with nc and script it with pwntools', 'Look for QR/barcodes and decode them', 'Re-read the title and description for wordplay hints', 'Search the knowledge base for distinctive strings', 'Write each attempted transform in the notes'],
  crypto: ['Identify the cipher/encoding from the alphabet and length', 'Try classical ciphers (Caesar, Vigenère, Atbash, substitution)', 'RSA: check e, n size, factordb, common attacks (RsaCtfTool)', 'XOR: try single-byte and known-plaintext with the flag prefix', 'Hashes: identify the type, then hashcat/john with rockyou', 'Read the provided source for weak randomness or reused keys', 'Write intermediate values to the clipboard'],
  rev: ['file / checksec / strings on the binary', 'Run it with ltrace/strace to see comparisons', 'Open in Ghidra; find main and the flag check', 'Look for packers (UPX) and unpack', '.NET → dnSpy/ILSpy, APK → jadx, Python exe → pyinstxtractor', 'Patch or script the check (angr / z3) if it is math', 'Note addresses and keys in the notes'],
  pwn: ['checksec and file on the binary', 'Find the input function and buffer size', 'Get the crash offset with a cyclic pattern', 'Check for win functions, ret2libc, format strings', 'Build the exploit from the pwn template', 'Test locally, then remotely'],
}

const LABELS = { stego: 'Steganography', osint: 'OSINT', web: 'Web', forensics: 'Network forensics', misc: 'Misc', crypto: 'Crypto', rev: 'Reverse engineering', pwn: 'Pwn' }
const FILE_KEYS = { osint: 'osint', stego: 'stego', web: 'web', netforensics: 'forensics', 'sop-misc': 'misc', 'sop-crypto': 'crypto', 'sop-rev': 'rev' }

/** Defaults: built-in lists, replaced by the researched kb/notes/<area>/sop*.json when present. */
function defaultSops() {
  const out = {}
  for (const [k, items] of Object.entries(FALLBACK)) out[k] = { label: LABELS[k] || k, items }
  const notes = path.join(KB_DIR, 'notes')
  try {
    for (const area of fs.readdirSync(notes)) {
      const dir = path.join(notes, area)
      if (!fs.statSync(dir).isDirectory()) continue
      for (const f of fs.readdirSync(dir).filter((x) => /^sop.*\.json$/i.test(x))) {
        const key = FILE_KEYS[f.replace(/\.json$/i, '')] || FILE_KEYS[area]
        if (!key) continue
        try {
          const items = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
          if (Array.isArray(items) && items.length) out[key] = { label: LABELS[key] || key, items: items.map((x) => String(typeof x === 'string' ? x : x.step || x.text || JSON.stringify(x))) }
        } catch (e) { console.warn(`[sop] ${f}: ${e.message}`) }
      }
    }
  } catch {}
  return out
}

export function allSops() {
  return { ...defaultSops(), ...getJSONSetting('sops', {}) }
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Which SOP a CTF category maps to: team alias first, then keyword guess, else null. */
export function sopForCategory(category) {
  const aliases = getJSONSetting('sop_aliases', {})
  const c = norm(category)
  if (aliases[c]) return aliases[c]
  const sops = allSops()
  for (const k of Object.keys(sops)) if (norm(k) === c || norm(sops[k].label) === c) return k
  const guess = [[/steg/, 'stego'], [/osint|recon|intel/, 'osint'], [/web/, 'web'], [/forens|network|pcap|packet|dfir|incident/, 'forensics'],
    [/crypt|cipher/, 'crypto'], [/rev|reverse/, 'rev'], [/pwn|binary|exploit/, 'pwn'], [/misc|other|general|warm|trivia/, 'misc']]
  for (const [re, k] of guess) if (re.test(c) && sops[k]) return k
  return null
}

export function sopState(challengeId) {
  const chal = getChal(challengeId)
  if (!chal) return null
  const override = get('SELECT sop_key FROM chal_sop WHERE challenge_id = ?', chal.id)?.sop_key
  const key = override || sopForCategory(chal.category)
  const sops = allSops()
  const sop = key ? sops[key] : null
  const checks = key ? all('SELECT idx, done_by, done_at FROM sop_checks WHERE challenge_id = ? AND sop_key = ?', chal.id, key) : []
  return { challenge_id: chal.id, key, override: !!override, matched: !!sop, label: sop?.label || null, items: sop?.items || [], checks }
}

export const sopRouter = express.Router()

sopRouter.get('/', (req, res) => res.json({ sops: allSops(), aliases: getJSONSetting('sop_aliases', {}), defaults: Object.keys(defaultSops()) }))

/** Create or edit an SOP. Body: { key, label, items: [..] }. */
sopRouter.put('/:key', (req, res) => {
  const key = norm(req.params.key).replace(/ /g, '-').slice(0, 40)
  if (!key) return res.status(400).json({ error: 'bad key' })
  const items = (Array.isArray(req.body?.items) ? req.body.items : String(req.body?.items || '').split(/\r?\n/))
    .map((s) => String(s).trim()).filter(Boolean).slice(0, 80)
  const custom = getJSONSetting('sops', {})
  custom[key] = { label: String(req.body?.label || key).slice(0, 60), items }
  setJSONSetting('sops', custom)
  emit('sops', null)
  res.json(allSops()[key])
})

/** Reset an SOP to its default (or delete a custom one). */
sopRouter.delete('/:key', (req, res) => {
  const custom = getJSONSetting('sops', {})
  delete custom[req.params.key]
  setJSONSetting('sops', custom)
  emit('sops', null)
  res.json({ ok: true })
})

/** Map a CTF category name to an SOP for every challenge in it. Body: { category, key } (key null removes). */
sopRouter.post('/alias', (req, res) => {
  const aliases = getJSONSetting('sop_aliases', {})
  const c = norm(req.body?.category)
  if (!c) return res.status(400).json({ error: 'category required' })
  if (req.body?.key) aliases[c] = String(req.body.key)
  else delete aliases[c]
  setJSONSetting('sop_aliases', aliases)
  emit('sops', null)
  res.json(aliases)
})

sopRouter.get('/challenge/:id', (req, res) => {
  const s = sopState(Number(req.params.id))
  if (!s) return res.status(404).json({ error: 'not found' })
  res.json(s)
})

/** Pick an SOP for one challenge. Body: { key } (null = back to the category default). */
sopRouter.post('/challenge/:id/assign', (req, res) => {
  const id = Number(req.params.id)
  if (!getChal(id)) return res.status(404).json({ error: 'not found' })
  if (req.body?.key) run('INSERT INTO chal_sop(challenge_id, sop_key) VALUES(?, ?) ON CONFLICT(challenge_id) DO UPDATE SET sop_key = excluded.sop_key', id, String(req.body.key))
  else run('DELETE FROM chal_sop WHERE challenge_id = ?', id)
  const s = sopState(id)
  emit('sop', s)
  res.json(s)
})

/** Tick or untick one step. Body: { idx, done }. */
sopRouter.post('/challenge/:id/check', (req, res) => {
  const id = Number(req.params.id)
  const s = sopState(id)
  if (!s?.key) return res.status(400).json({ error: 'no SOP for this challenge' })
  const idx = Number(req.body?.idx)
  if (req.body?.done) run('INSERT OR REPLACE INTO sop_checks(challenge_id, sop_key, idx, done_by, done_at) VALUES(?,?,?,?,?)', id, s.key, idx, req.user, now())
  else run('DELETE FROM sop_checks WHERE challenge_id = ? AND sop_key = ? AND idx = ?', id, s.key, idx)
  const next = sopState(id)
  emit('sop', next)
  res.json(next)
})
