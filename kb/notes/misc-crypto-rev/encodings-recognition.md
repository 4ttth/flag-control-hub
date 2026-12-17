---
title: Encoding recognition and decoding (base-N, URL, HTML, QP, uu/xx, ROT, binary/octal/decimal)
category: misc
tags: [encoding, decode, base64, base32, base16, hex, base36, base45, base58, base62, base85, ascii85, z85, base91, base92, base100, base2048, base65536, url-encoding, percent-encoding, html-entities, quoted-printable, uuencode, xxencode, rot13, rot47, binary, octal, decimal, ascii, unicode, utf-16, cyberchef, magic, basecrack, magic-bytes, file-signature]
sources: [https://github.com/gchq/CyberChef, https://github.com/mufeedvh/basecrack, https://book.jorianwoltjer.com/cryptography/encodings, https://www.dcode.fr/cipher-identifier, https://github.com/zernanvash/cheatsheet, https://blog.csdn.net/f1agccc/article/details/147709479, https://dalctf.github.io/writeups/WWCTF2024_Misc_AllYourBasesAreBelongToUs]
---
# Encoding recognition and decoding

Encoding is not encryption: no key, fully reversible. Misc/crypto warm-ups are usually 1-6 layers of encodings. Rule of thumb: identify the alphabet, decode one layer, run `file` / look at the result, repeat. All samples below encode `flag{hello}` so you can compare by eye.

## Quick alphabet -> encoding lookup table
**When you see:** a blob of text and you do not know what it is.
**Try:** match the character set and length against this table (samples are `flag{hello}`).

| Looks like | Alphabet / tell | Sample | Decode |
|---|---|---|---|
| Hex / base16 | `0-9a-f` only, even length, many `6x`/`7x` pairs = lowercase ASCII | `666c61677b68656c6c6f7d` | `xxd -r -p` |
| Base32 | `A-Z2-7`, uppercase only, `=` padding to multiple of 8 | `MZWGCZ33NBSWY3DPPU======` | `base32 -d` |
| Base64 | `A-Za-z0-9+/`, `=` padding, length % 4 == 0 | `ZmxhZ3toZWxsb30=` | `base64 -d` |
| Base64url | `-` and `_` instead of `+` `/`, often no padding (JWT) | `eyJhbGciOiJIUzI1NiJ9` | `basenc --base64url -d` |
| Ascii85 (Adobe) | printable `!`..`u`, wrapped in `<~ ~>` | `<~Ao(mgHY?u,Ci=_~>` | `base64.a85decode(s, adobe=True)` |
| Base85 (RFC1924 / git) | `0-9A-Za-z!#$%&()*+-;<=>?@^_\`{|}~` | `W^7?+duU~BY;S!` | `base64.b85decode` |
| Z85 (ZeroMQ) | like b85 but alphabet has `.-:+=^!/*?&<>()[]{}@%$#` | - | CyberChef "From Base85" Z85 option |
| Base58 (bitcoin) | no `0 O I l`, no `+/=` | `SQ7JHXzKQdaJqfi` | `base58 -d` (pip `base58`) |
| Base62 | `0-9A-Za-z`, no symbols at all | `9z1Q17xRmGfEwSj` | CyberChef From Base62 |
| Base36 | `0-9a-z` single case, usually one big token | `fk3e8fkqyekg3vo8t` | `int(s,36)` then long_to_bytes |
| Base45 (RFC 9285, EU COVID QR) | `0-9A-Z $%*+-./:` incl. spaces | `U.C5EC2RF: C*VDZ2` | CyberChef From Base45 |
| Base91 | almost all printable ASCII except `-` `'` `\` and space; dense | - | pip `base91` / CyberChef |
| Base92 | printable ASCII, often ends with `~` for empty | - | basecrack / dcode |
| Base100 / emoji | only emoji | - | CyberChef / `base100` |
| Base2048 / Base65536 | long runs of CJK / exotic Unicode | - | pip `base2048`, `base65536` |
| Decimal ASCII | numbers 32-126 separated by spaces/commas | `102 108 97 103` | `bytes(map(int,s.split()))` |
| Octal | digits 0-7, groups of 3, often `1xx` | `146 154 141 147` | `int(x,8)` |
| Binary | 0/1 groups of 7 or 8 | `01100110 01101100` | `int(x,2)` |
| Big integer | one long decimal number | `123822245971685640191635325` | `long_to_bytes(n)` |
| URL / percent | `%XX` | `%66%6C%61%67` | `urllib.parse.unquote` |
| HTML entities | `&#102;`, `&#x66;`, `&amp;` | `&#102;&#108;` | `html.unescape` |
| Quoted-printable | `=XX` and soft line breaks `=` at EOL, mail bodies | `h=C3=A9llo` | `quopri.decodestring` |
| uuencode | `begin 644 name` header, first char = length, chars space..`_` | `+9FQA9WMH96QL;WT` | `uudecode` / `binascii.a2b_uu` |
| xxencode | `begin` header, alphabet `+-0-9A-Za-z` | - | `xxdecode` / CyberChef |
| ROT13 | English-shaped gibberish, braces kept | `synt{uryyb}` | `tr 'A-Za-z' 'N-ZA-Mn-za-m'` |
| ROT47 | punctuation-heavy, printable 33-126 | `7=28L96==@N` | CyberChef ROT47 |
| Atbash | reversed alphabet | `uozt{svool}` | `tr 'a-z' 'zyxwvutsrqponmlkjihgfedcba'` |

**Pitfalls:** base32 and base64 both accept pure uppercase+digit strings; base64 of short data can look like base62; base58 and base62 look alike (check for `0`, `O`, `I`, `l` – present means not base58). Decimal could also be A1Z26 (values 1-26) instead of ASCII (32-126).
**Sources:** https://book.jorianwoltjer.com/cryptography/encodings , https://github.com/gchq/CyberChef

## Recognizing Base64 by its prefix (known-plaintext in base64)
**When you see:** base64 that starts with a recognizable prefix.
**Try:** memorize the base64 of common flag prefixes and file magic bytes.
```text
ZmxhZ3s  -> flag{        SDRHew -> H4G{       SEZHew -> HFG{       Q1RGew -> CTF{
eyJ      -> {"  (JSON / JWT)        H4sI -> gzip     eJ / eN / eF -> zlib (78 9c / 78 da / 78 01)
iVBORw0K -> PNG   /9j/ -> JPEG    UEsDB -> ZIP/DOCX/APK/JAR   JVBERi0 -> PDF
f0VMRg   -> ELF   TVqQ / TVo -> PE/EXE (MZ)   N3q8rw -> 7z   UmFyIRo -> RAR   R0lGOD -> GIF
```
To grep a file for base64 of a known word, base64-encode the word and drop the last 1-2 characters (alignment changes the tail).
**Pitfalls:** after decoding, binary output (PNG, gzip, zip) must be written to a file, not printed. Run `file out.bin`.
**Sources:** https://book.jorianwoltjer.com/cryptography/encodings

## Layered/recursive encodings (CyberChef Magic, basecrack)
**When you see:** decoding one layer gives another encoded-looking string ("all your bases", "onion", "matryoshka").
**Try:** CyberChef `Magic` with depth 3-5 and "intensive mode"; basecrack for base-family chains; write a loop that tries decoders and keeps outputs that are more printable.
```bash
# CyberChef offline: download the release zip from GitHub and open CyberChef_vX.html in a browser
git clone https://github.com/mufeedvh/basecrack && cd basecrack && pip install -r requirements.txt
python3 basecrack.py -m -b 'MZWGCZ33NBSWY3DPPU======'     # -m = magic mode, recursive
python3 basecrack.py -f encoded.txt -m
```
```python
import base64, binascii, re, codecs, urllib.parse
def tries(s):
    s=s.strip()
    yield 'b64', lambda: base64.b64decode(s + '='*(-len(s)%4))
    yield 'b32', lambda: base64.b32decode(s + '='*(-len(s)%8))
    yield 'hex', lambda: bytes.fromhex(s)
    yield 'a85', lambda: base64.a85decode(s, adobe=s.startswith('<~'))
    yield 'b85', lambda: base64.b85decode(s)
    yield 'url', lambda: urllib.parse.unquote_to_bytes(s)
    yield 'rot13', lambda: codecs.encode(s,'rot13').encode()
def peel(s, depth=0):
    for name,f in tries(s):
        try: out=f()
        except Exception: continue
        if out and sum(32<=c<127 for c in out)/len(out) > .95 and out.decode() != s:
            print('  '*depth+name, out[:80])
            if b'{' in out and b'}' in out: print('FLAG?', out)
            peel(out.decode(), depth+1)
peel(open('enc.txt').read())
```
**Pitfalls:** Magic can stop on a false-positive branch; force each step manually when it stalls. A chain like Base32 -> Base58 -> Base62 -> Base64 -> Ascii85 breaks basecrack if the tool lacks Ascii85; finish by hand.
**Sources:** https://github.com/mufeedvh/basecrack , https://dalctf.github.io/writeups/WWCTF2024_Misc_AllYourBasesAreBelongToUs

## Command-line one-liners for every common encoding
**When you see:** any of the encodings above and you want a fast offline decode.
**Try:**
```bash
echo 'ZmxhZ3toZWxsb30=' | base64 -d
echo 'MZWGCZ33NBSWY3DPPU======' | base32 -d
echo '666c61677b68656c6c6f7d' | xxd -r -p
echo 'eyJhbGciOiJIUzI1NiJ9' | basenc --base64url -d      # coreutils >= 8.31
echo 'synt{uryyb}' | tr 'A-Za-z' 'N-ZA-Mn-za-m'
echo '01100110 01101100' | perl -lpe '$_=pack("B*",join("",split))'
echo '146 154 141 147' | awk '{for(i=1;i<=NF;i++) printf "%c", strtonum("0"$i)}'   # gawk
python3 -c "import sys,urllib.parse;print(urllib.parse.unquote(sys.argv[1]))" '%66%6C%61%67'
python3 -c "import html,sys;print(html.unescape(sys.argv[1]))" '&#102;&#x6c;&amp;'
python3 -c "import quopri,sys;print(quopri.decodestring(sys.argv[1]).decode())" 'h=C3=A9llo'
python3 -c "import base64,sys;print(base64.a85decode(sys.argv[1],adobe=True))" '<~Ao(mgHY?u,Ci=_~>'
python3 -c "from Crypto.Util.number import long_to_bytes as l;print(l(int('fk3e8fkqyekg3vo8t',36)))"
uudecode file.uu    # sharutils; xxdecode for xxencode
```
**Pitfalls:** `base64 -d` refuses missing padding; add `=` until length % 4 == 0. `echo` adds a newline (use `echo -n` when encoding). Windows PowerShell: `[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s))`.
**Sources:** https://github.com/zernanvash/cheatsheet (Cryptography Blueprint)

## Base58 / Base62 / Base36 / Base45 by hand in Python (no internet)
**When you see:** a symbol-free alphanumeric token (base62/58/36) or a QR payload with spaces and `$%*+-./:` (base45).
**Try:**
```python
import string
from Crypto.Util.number import long_to_bytes
ALPH = {
 'b58': '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',
 'b58ripple': 'rpshnaf39wBUDNEGHJKLM4PQRST7VWXYZ2bcdeCg65jkm8oFqi1tuvAxyz',
 'b62': string.digits + string.ascii_uppercase + string.ascii_lowercase,
 'b62inv': string.digits + string.ascii_lowercase + string.ascii_uppercase,
 'b36': string.digits + string.ascii_lowercase,
}
def dec(s, a):
    n = 0
    for ch in s: n = n*len(a) + a.index(ch)
    return long_to_bytes(n)
for k,a in ALPH.items():
    try: print(k, dec('SQ7JHXzKQdaJqfi', a))
    except ValueError: pass

def b45dec(s):
    A="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:"; out=b''
    for i in range(0,len(s),3):
        c=[A.index(x) for x in s[i:i+3]]
        v=sum(d*45**j for j,d in enumerate(c))
        out += v.to_bytes(2 if len(c)==3 else 1,'big')
    return out
print(b45dec('U.C5EC2RF: C*VDZ2'))
```
**Pitfalls:** Base58 keeps leading `1` characters as leading zero bytes; Base62 has two common alphabet orders (digits-upper-lower vs digits-lower-upper), try both. EU health-certificate QR (`HC1:` prefix) = Base45 -> zlib -> COSE/CBOR.
**Sources:** https://book.jorianwoltjer.com/cryptography/encodings , https://github.com/gchq/CyberChef

## Unicode-based encodings and homoglyph tricks
**When you see:** emojis only (Base100 / emoji cipher), runs of CJK characters (Base65536/Base32768/Base2048), zero-width characters (U+200B, U+200C, U+200D, U+FEFF), mirrored/upside-down text, look-alike Cyrillic letters.
**Try:**
```bash
pip install base2048 base65536
python3 -c "import base65536,sys;print(base65536.decode(open(sys.argv[1]).read().strip()))" f.txt
# reveal hidden zero-width chars
python3 -c "import sys;print([hex(ord(c)) for c in open(sys.argv[1],encoding='utf8').read() if ord(c)>127])" f.txt
cat -A f.txt | head          # shows M-bM-^@M-^K for zero-width bytes
```
Zero-width stego: map U+200B/U+200C to 0/1 (or use the "Unicode Steganography with Zero-Width Characters" tool by 330k). Upside-down text: flip back (dcode "upside down text") then continue (HackMyVM 007 was flipped base64).
**Pitfalls:** editors silently normalize Unicode; always read the raw bytes with `xxd`. Mixed UTF-8/UTF-16/UTF-32 segments may each hold part of the flag (HackMyVM 082).
**Sources:** https://blog.csdn.net/f1agccc/article/details/147709479 , https://github.com/zernanvash/cheatsheet (HackMyVM Crypto Reference)

## Other "looks encoded" formats worth recognizing
**When you see:** these specific shapes.
**Try:**
- `$1$`, `$5$`, `$6$`, `$2y$`, `$argon2` -> password hashes, not encodings (see hashes-cracking.md).
- `-----BEGIN ... -----` PEM -> base64 DER; `openssl asn1parse -in f.pem`.
- `0x...` hex with `\x41\x42` escapes -> `printf '%b'` or `bytes.fromhex`.
- `=?UTF-8?B?...?=` -> MIME encoded-word (base64), `=?UTF-8?Q?...?=` -> quoted-printable.
- `begin 644` -> uuencode; `(This file must be converted with BinHex` -> BinHex 4.0.
- `=ybegin` -> yEnc (Usenet).
- Cisco "type 7" password: even-length hex starting with two decimal digits (e.g. `022E296D...`) -> Vigenere-style XOR with fixed key table; decode with `ciscot7.py` or CyberChef "Cisco type 7".
- `bc1q...` -> Bitcoin bech32 address; `0x` + 40 hex -> Ethereum address; `T` + 33 chars -> Tron.
- Punycode `xn--` -> IDN domain (`'xn--...'.encode().decode('idna')`).
**Pitfalls:** Not everything with letters and digits is base-encoded; UUIDs, hashes (32/40/64 hex) and IDs are common red herrings.
**Sources:** https://blog.csdn.net/f1agccc/article/details/147709479 , https://github.com/gchq/CyberChef
