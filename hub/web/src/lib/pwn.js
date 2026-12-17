// pwntools-compatible cyclic patterns (de Bruijn, alphabet a-z) and little-endian pack helpers.

export const CYCLIC_ALPHABET = 'abcdefghijklmnopqrstuvwxyz'

/** Same sequence as pwntools' de_bruijn(alphabet, n), truncated to `limit` chars. */
export function deBruijn(n = 4, limit = 10000, alphabet = CYCLIC_ALPHABET) {
  const k = alphabet.length
  const a = new Array(k * n).fill(0)
  const out = []
  let done = false
  function db(t, p) {
    if (done) return
    if (t > n) {
      if (n % p === 0) {
        for (let j = 1; j <= p; j++) {
          out.push(alphabet[a[j]])
          if (out.length >= limit) { done = true; return }
        }
      }
    } else {
      a[t] = a[t - p]
      db(t + 1, p)
      for (let j = a[t - p] + 1; j < k && !done; j++) {
        a[t] = j
        db(t + 1, t)
      }
    }
  }
  db(1, 1)
  return out.join('')
}

export const cyclic = (length, n = 4) => deBruijn(n, length)

/** Value can be "0x6161616c", a decimal number, or the raw substring ("laaa"). Returns the offset or -1. */
export function cyclicFind(value, n = 4, searchLen = 1_000_000) {
  let sub = String(value).trim()
  if (/^0x[0-9a-f]+$/i.test(sub) || /^\d+$/.test(sub)) {
    let v = BigInt(sub)
    let s = ''
    for (let i = 0; i < n; i++) { s += String.fromCharCode(Number(v & 0xffn)); v >>= 8n }
    sub = s
  }
  if (sub.length > n) sub = sub.slice(0, n)
  if (sub.length < n) return -1
  return deBruijn(n, searchLen).indexOf(sub)
}

/** p32/p64: integer -> little-endian bytes, shown as a \x escaped string. */
export function pack(value, bits = 64) {
  let v = BigInt.asUintN(bits, BigInt(String(value).trim()))
  const bytes = []
  for (let i = 0; i < bits / 8; i++) { bytes.push(Number(v & 0xffn)); v >>= 8n }
  return bytes
}

export const escapeBytes = (bytes) => bytes.map((b) => '\\x' + b.toString(16).padStart(2, '0')).join('')

/** Parse "\x41\x42", hex "4142", or raw text into bytes. */
export function parseBytes(s, mode = 'escaped') {
  if (mode === 'hex') {
    const t = s.replace(/0x|[\s,]/gi, '')
    if (t.length % 2 || /[^0-9a-f]/i.test(t)) throw new Error('bad hex')
    return Array.from({ length: t.length / 2 }, (_, i) => parseInt(t.slice(i * 2, i * 2 + 2), 16))
  }
  if (mode === 'escaped') {
    const out = []
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\\' && s[i + 1] === 'x' && /^[0-9a-f]{2}$/i.test(s.slice(i + 2, i + 4))) { out.push(parseInt(s.slice(i + 2, i + 4), 16)); i += 3 } else out.push(s.charCodeAt(i) & 0xff)
    }
    return out
  }
  return Array.from(new TextEncoder().encode(s))
}

/** u32/u64: little-endian bytes -> BigInt (pads with zeros). */
export function unpack(bytes, bits = 64) {
  let v = 0n
  for (let i = bits / 8 - 1; i >= 0; i--) v = (v << 8n) | BigInt(bytes[i] ?? 0)
  return v
}

export function parseConnection(conn = '') {
  const s = conn.trim()
  let m = s.match(/(?:nc|ncat|netcat)\s+(?:-\w+\s+)*([\w.-]+)\s+(\d+)/)
  if (m) return { host: m[1], port: m[2] }
  m = s.match(/^([\w.-]+):(\d+)$/)
  if (m) return { host: m[1], port: m[2] }
  return null
}

export function pwnTemplate({ binary = '', host = '', port = '', arch = 'amd64', libc = '' }) {
  return `#!/usr/bin/env python3
from pwn import *

exe = ${binary ? `context.binary = ELF(${JSON.stringify(binary)}, checksec=False)` : `None  # ELF('./chall')`}
${libc ? `libc = ELF(${JSON.stringify(libc)}, checksec=False)\n` : ''}context.arch = ${JSON.stringify(arch)}
context.log_level = 'info'
context.terminal = ['tmux', 'splitw', '-h']

HOST, PORT = ${JSON.stringify(host || 'localhost')}, ${Number(port) || 1337}

gdbscript = '''
break main
continue
'''

def start(argv=[], *a, **kw):
    if args.REMOTE:
        return remote(HOST, PORT)
    if args.GDB:
        return gdb.debug([exe.path] + argv, gdbscript=gdbscript, *a, **kw)
    return process([exe.path] + argv, *a, **kw)

io = start()

# offset = cyclic_find(0x6161616c)
offset = 0
payload = flat({
    offset: [
        # rop chain here
    ],
})

io.sendline(payload)
io.interactive()
`
}
