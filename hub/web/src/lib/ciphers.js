// In-browser classical ciphers and encodings. "Byte strings" are JS strings where each char code is 0-255.

export const toBytes = (s) => new TextEncoder().encode(s)
export const bytesToBin = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return s }
export const utf8ToBin = (s) => bytesToBin(toBytes(s))
export const binToU8 = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff)

/** Byte string -> readable text (UTF-8 when valid, otherwise latin1 with \x escapes for control bytes). */
export function binToText(s) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(binToU8(s)) } catch {}
  return s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\xff]/g, (c) => '\\x' + c.charCodeAt(0).toString(16).padStart(2, '0'))
}

export function printableRatio(s) {
  if (!s.length) return 0
  let ok = 0
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    if ((c >= 32 && c < 127) || c === 9 || c === 10 || c === 13) ok++
  }
  return ok / s.length
}

// ---------- classical ----------

export function caesar(text, shift) {
  const k = ((shift % 26) + 26) % 26
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode(((c.charCodeAt(0) - base + k) % 26) + base)
  })
}
export const rot13 = (t) => caesar(t, 13)
export const rot47 = (t) => t.replace(/[!-~]/g, (c) => String.fromCharCode(33 + ((c.charCodeAt(0) - 33 + 47) % 94)))
export const rot18 = (t) => rot13(t).replace(/[0-9]/g, (d) => String((Number(d) + 5) % 10))
export const atbash = (t) => t.replace(/[a-z]/gi, (c) => {
  const base = c <= 'Z' ? 65 : 97
  return String.fromCharCode(25 - (c.charCodeAt(0) - base) + base)
})

export function vigenere(text, key, decrypt = false) {
  const k = key.toLowerCase().replace(/[^a-z]/g, '')
  if (!k) return text
  let j = 0
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    const s = k.charCodeAt(j++ % k.length) - 97
    return String.fromCharCode(((c.charCodeAt(0) - base + (decrypt ? 26 - s : s)) % 26) + base)
  })
}

function modInverse(a, m) {
  a = ((a % m) + m) % m
  for (let x = 1; x < m; x++) if ((a * x) % m === 1) return x
  return null
}
export function affine(text, a, b, decrypt = true) {
  const inv = modInverse(a, 26)
  if (decrypt && inv == null) throw new Error('a must be coprime with 26')
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    const x = c.charCodeAt(0) - base
    const y = decrypt ? (inv * (x - b + 26 * 26)) % 26 : (a * x + b) % 26
    return String.fromCharCode(y + base)
  })
}

export function railFence(text, rails, decrypt = false) {
  if (rails < 2) return text
  const n = text.length
  const pattern = []
  let r = 0, dir = 1
  for (let i = 0; i < n; i++) {
    pattern.push(r)
    if (r === 0) dir = 1
    else if (r === rails - 1) dir = -1
    r += dir
  }
  const order = [...pattern.keys()].sort((a, b) => pattern[a] - pattern[b] || a - b)
  if (!decrypt) return order.map((i) => text[i]).join('')
  const out = new Array(n)
  order.forEach((pos, i) => { out[pos] = text[i] })
  return out.join('')
}

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
  N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...',
  ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-', '"': '.-..-.', $: '...-..-', '@': '.--.-.',
  '{': '-.--.', '}': '-.--.-',
}
const UNMORSE = Object.fromEntries(Object.entries(MORSE).filter(([k]) => k !== '{' && k !== '}').map(([k, v]) => [v, k]))
export const morseEncode = (t) => t.toUpperCase().split('').map((c) => (c === ' ' ? '/' : MORSE[c] || '')).filter(Boolean).join(' ')
export function morseDecode(t) {
  const norm = t.trim().replace(/[_−–—]/g, '-').replace(/[·•]/g, '.')
  if (!/^[.\-\s/|]+$/.test(norm)) return null
  return norm.split(/\s*[/|]\s*|\s{3,}/).map((w) => w.split(/\s+/).map((c) => UNMORSE[c] ?? '?').join('')).join(' ')
}

export function bacon(text) {
  const t = text.replace(/[^abAB]/g, '').toUpperCase()
  let out = ''
  for (let i = 0; i + 5 <= t.length; i += 5) {
    const v = parseInt(t.slice(i, i + 5).replace(/A/g, '0').replace(/B/g, '1'), 2)
    out += v < 26 ? String.fromCharCode(65 + v) : '?'
  }
  return out
}

// ---------- encodings (byte string in/out; decoders return null when the input doesn't fit) ----------

export function b64decode(s) {
  let t = s.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  if (!t || !/^[A-Za-z0-9+/]+={0,2}$/.test(t)) return null
  t = t.replace(/=+$/, '')
  if (t.length % 4 === 1) return null
  t += '='.repeat((4 - (t.length % 4)) % 4)
  try { return atob(t) } catch { return null }
}
export const b64encode = (bin) => btoa(bin)

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function b32decode(s) {
  const t = s.replace(/\s+/g, '').toUpperCase().replace(/=+$/, '')
  if (!t || !/^[A-Z2-7]+$/.test(t)) return null
  let bits = 0, val = 0, out = ''
  for (const c of t) {
    val = (val << 5) | B32.indexOf(c)
    bits += 5
    if (bits >= 8) { out += String.fromCharCode((val >>> (bits - 8)) & 0xff); bits -= 8 }
  }
  return out
}
export function b32encode(bin) {
  let bits = 0, val = 0, out = ''
  for (let i = 0; i < bin.length; i++) {
    val = (val << 8) | bin.charCodeAt(i)
    bits += 8
    while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5 }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31]
  while (out.length % 8) out += '='
  return out
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
export function b58decode(s) {
  const t = s.trim()
  if (!t || !/^[1-9A-HJ-NP-Za-km-z]+$/.test(t)) return null
  let n = 0n
  for (const c of t) n = n * 58n + BigInt(B58.indexOf(c))
  let out = ''
  while (n > 0n) { out = String.fromCharCode(Number(n & 255n)) + out; n >>= 8n }
  for (const c of t) { if (c === '1') out = '\x00' + out; else break }
  return out
}
export function b58encode(bin) {
  let n = 0n
  for (let i = 0; i < bin.length; i++) n = (n << 8n) | BigInt(bin.charCodeAt(i))
  let out = ''
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n }
  for (let i = 0; i < bin.length && bin[i] === '\x00'; i++) out = '1' + out
  return out
}

export function a85decode(s) {
  let t = s.trim()
  if (t.startsWith('<~')) t = t.slice(2)
  if (t.endsWith('~>')) t = t.slice(0, -2)
  t = t.replace(/\s+/g, '')
  if (!t || !/^[!-uz]+$/.test(t)) return null
  t = t.replace(/z/g, '!!!!!')
  const pad = (5 - (t.length % 5)) % 5
  t += 'u'.repeat(pad)
  let out = ''
  for (let i = 0; i < t.length; i += 5) {
    let v = 0
    for (let j = 0; j < 5; j++) v = v * 85 + (t.charCodeAt(i + j) - 33)
    if (v > 0xffffffff) return null
    out += String.fromCharCode((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255)
  }
  return out.slice(0, out.length - pad)
}

export function hexdecode(s) {
  const t = s.replace(/0x|\\x|[\s:,-]/gi, '')
  if (!t || t.length % 2 || !/^[0-9a-f]+$/i.test(t)) return null
  let out = ''
  for (let i = 0; i < t.length; i += 2) out += String.fromCharCode(parseInt(t.slice(i, i + 2), 16))
  return out
}
export const hexencode = (bin) => Array.from(bin, (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')

export function bindecode(s) {
  const t = s.replace(/[\s,]+/g, '')
  if (!t || t.length % 8 || !/^[01]+$/.test(t)) return null
  let out = ''
  for (let i = 0; i < t.length; i += 8) out += String.fromCharCode(parseInt(t.slice(i, i + 8), 2))
  return out
}
export const binencode = (bin) => Array.from(bin, (c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ')

function numsDecode(s, re, radix, max = 255) {
  const t = s.trim()
  if (!re.test(t)) return null
  const parts = t.split(/[\s,;]+/).filter(Boolean)
  if (parts.length < 2) return null
  const vals = parts.map((p) => parseInt(p, radix))
  if (vals.some((v) => Number.isNaN(v) || v > max)) return null
  return String.fromCharCode(...vals)
}
export const decdecode = (s) => numsDecode(s, /^[\d\s,;]+$/, 10)
export const octdecode = (s) => numsDecode(s, /^[0-7\s,;]+$/, 8)
export const decencode = (bin) => Array.from(bin, (c) => c.charCodeAt(0)).join(' ')

export function urldecode(s) {
  if (!/%[0-9a-f]{2}/i.test(s)) return null
  try { return utf8ToBin(decodeURIComponent(s.replace(/\+/g, ' '))) } catch {}
  return s.replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
}

export function xorBytes(bin, keyBin) {
  if (!keyBin.length) return bin
  let out = ''
  for (let i = 0; i < bin.length; i++) out += String.fromCharCode(bin.charCodeAt(i) ^ keyBin.charCodeAt(i % keyBin.length))
  return out
}

export function xorBrute(bin) {
  const out = []
  for (let k = 1; k < 256; k++) {
    const r = xorBytes(bin, String.fromCharCode(k))
    out.push({ key: k, text: r, score: printableRatio(r) })
  }
  return out.sort((a, b) => b.score - a.score)
}

// ---------- operation table for the helper UI ----------

/** Each op: (input text, params) -> output text. Encodings treat text as UTF-8. */
export const OPS = [
  { id: 'caesar', label: 'Caesar / ROT-N', params: ['shift'], run: (t, p) => caesar(t, Number(p.shift) || 0) },
  { id: 'caesar-all', label: 'Caesar — all 25 shifts', run: (t) => Array.from({ length: 25 }, (_, i) => `ROT${String(i + 1).padStart(2)}: ${caesar(t, i + 1)}`).join('\n') },
  { id: 'rot13', label: 'ROT13', run: rot13 },
  { id: 'rot47', label: 'ROT47', run: rot47 },
  { id: 'rot18', label: 'ROT18 (letters+digits)', run: rot18 },
  { id: 'atbash', label: 'Atbash', run: atbash },
  { id: 'vig-d', label: 'Vigenère decrypt', params: ['key'], run: (t, p) => vigenere(t, p.key || '', true) },
  { id: 'vig-e', label: 'Vigenère encrypt', params: ['key'], run: (t, p) => vigenere(t, p.key || '') },
  { id: 'affine', label: 'Affine decrypt', params: ['a', 'b'], run: (t, p) => affine(t, Number(p.a) || 1, Number(p.b) || 0, true) },
  { id: 'affine-all', label: 'Affine — brute force', run: (t) => [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25].flatMap((a) => Array.from({ length: 26 }, (_, b) => `a=${a} b=${b}: ${affine(t, a, b, true)}`)).join('\n') },
  { id: 'rail-d', label: 'Rail fence decrypt', params: ['rails'], run: (t, p) => railFence(t, Number(p.rails) || 3, true) },
  { id: 'rail-all', label: 'Rail fence — rails 2..10', run: (t) => Array.from({ length: 9 }, (_, i) => `${i + 2}: ${railFence(t, i + 2, true)}`).join('\n') },
  { id: 'rail-e', label: 'Rail fence encrypt', params: ['rails'], run: (t, p) => railFence(t, Number(p.rails) || 3) },
  { id: 'bacon', label: 'Bacon decode (A/B)', run: bacon },
  { id: 'morse-d', label: 'Morse decode', run: (t) => morseDecode(t) ?? 'Not morse ( . - / only )' },
  { id: 'morse-e', label: 'Morse encode', run: morseEncode },
  { id: 'reverse', label: 'Reverse', run: (t) => [...t].reverse().join('') },
  { id: 'b64-d', label: 'Base64 decode', run: (t) => dec(b64decode(t)) },
  { id: 'b64-e', label: 'Base64 encode', run: (t) => b64encode(utf8ToBin(t)) },
  { id: 'b32-d', label: 'Base32 decode', run: (t) => dec(b32decode(t)) },
  { id: 'b32-e', label: 'Base32 encode', run: (t) => b32encode(utf8ToBin(t)) },
  { id: 'b58-d', label: 'Base58 decode', run: (t) => dec(b58decode(t)) },
  { id: 'b58-e', label: 'Base58 encode', run: (t) => b58encode(utf8ToBin(t)) },
  { id: 'a85-d', label: 'Ascii85 decode', run: (t) => dec(a85decode(t)) },
  { id: 'hex-d', label: 'Hex decode', run: (t) => dec(hexdecode(t)) },
  { id: 'hex-e', label: 'Hex encode', run: (t) => hexencode(utf8ToBin(t)) },
  { id: 'bin-d', label: 'Binary decode', run: (t) => dec(bindecode(t)) },
  { id: 'bin-e', label: 'Binary encode', run: (t) => binencode(utf8ToBin(t)) },
  { id: 'dec-d', label: 'Decimal bytes decode', run: (t) => dec(decdecode(t)) },
  { id: 'dec-e', label: 'Decimal bytes encode', run: (t) => decencode(utf8ToBin(t)) },
  { id: 'oct-d', label: 'Octal bytes decode', run: (t) => dec(octdecode(t)) },
  { id: 'url-d', label: 'URL decode', run: (t) => dec(urldecode(t) ?? utf8ToBin(t)) },
  { id: 'url-e', label: 'URL encode', run: (t) => encodeURIComponent(t) },
  { id: 'xor', label: 'XOR with key', params: ['key', 'input format', 'key format'], run: (t, p) => {
    const inp = p['input format'] === 'hex' ? hexdecode(t) : p['input format'] === 'base64' ? b64decode(t) : utf8ToBin(t)
    const key = p['key format'] === 'hex' ? hexdecode(p.key || '') : utf8ToBin(p.key || '')
    if (inp == null || key == null) return 'Bad hex/base64 input or key'
    const out = xorBytes(inp, key)
    return `${binToText(out)}\n\nhex: ${hexencode(out)}`
  } },
  { id: 'xor-brute', label: 'XOR — single-byte brute force', params: ['input format'], run: (t, p) => {
    const inp = p['input format'] === 'hex' ? hexdecode(t) : p['input format'] === 'base64' ? b64decode(t) : utf8ToBin(t)
    if (inp == null) return 'Bad hex/base64 input'
    return xorBrute(inp).slice(0, 40).map((r) => `0x${r.key.toString(16).padStart(2, '0')} (${Math.round(r.score * 100)}%): ${binToText(r.text)}`).join('\n')
  } },
]

const dec = (bin) => (bin == null ? '⚠ input is not valid for this decoder' : binToText(bin))

export const PARAM_CHOICES = { 'input format': ['text', 'hex', 'base64'], 'key format': ['text', 'hex'] }

// ---------- auto decode ----------

const DECODERS = [
  ['base64', b64decode], ['base32', b32decode], ['base58', b58decode], ['ascii85', a85decode], ['hex', hexdecode],
  ['binary', bindecode], ['decimal', decdecode], ['octal', octdecode], ['url', urldecode], ['morse', (s) => {
    const m = morseDecode(s)
    return m && m.length >= 2 && !m.includes('?') ? m : null
  }],
]
// Cheap terminal transforms tried at every node (only reported when they reveal the flag).
const FINISHERS = [
  ['reverse', (s) => [...s].reverse().join('')], ['rot47', rot47], ['atbash', atbash],
  ...Array.from({ length: 25 }, (_, i) => [`rot${i + 1}`, (s) => caesar(s, i + 1)]),
]

/**
 * Breadth-first search over decoder chains until the flag regex matches.
 * Returns { found: [{chain, text}], tree: [{chain, text}] } (tree = interesting intermediate nodes).
 */
export function autoDecode(input, flagRe, { maxDepth = 8, maxNodes = 4000 } = {}) {
  const re = new RegExp(flagRe.source)
  const seen = new Set([input])
  const found = []
  const tree = []
  let queue = [{ chain: [], data: input }]
  let nodes = 0
  const check = (chain, data) => {
    const text = binToText(data)
    if (re.test(text)) { found.push({ chain, text }); return true }
    return false
  }
  if (check([], input)) return { found, tree }
  for (const [name, fn] of FINISHERS) if (check([name], fn(input))) return { found, tree }

  for (let depth = 0; depth < maxDepth && queue.length && !found.length; depth++) {
    const next = []
    for (const node of queue) {
      for (const [name, fn] of DECODERS) {
        if (++nodes > maxNodes) break
        let out
        try { out = fn(node.data) } catch { out = null }
        if (out == null || out.length === 0 || seen.has(out)) continue
        seen.add(out)
        const chain = [...node.chain, name]
        if (check(chain, out)) break
        const pr = printableRatio(out)
        if (pr < 0.75) continue // binary garbage: dead end (decoders need text input)
        tree.push({ chain, text: binToText(out) })
        for (const [fname, f] of FINISHERS) if (check([...chain, fname], f(out))) break
        if (found.length) break
        next.push({ chain, data: out })
      }
      if (found.length || nodes > maxNodes) break
    }
    queue = next
  }
  return { found, tree: tree.slice(0, 60) }
}
