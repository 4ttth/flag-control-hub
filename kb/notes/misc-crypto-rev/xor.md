---
title: XOR attacks (single-byte, repeating key, known plaintext, many-time pad, image XOR)
category: crypto
tags: [xor, single-byte-xor, repeating-key-xor, vigenere-xor, hamming-distance, known-plaintext, crib-dragging, many-time-pad, otp-reuse, keystream-reuse, xortool, cyberchef, xor-brute-force, image-xor, stegsolve, rolling-xor, cisco-type-7]
sources: [https://github.com/hellman/xortool, https://blog.didierstevens.com/2016/01/01/xor-known-plaintext-attack/, https://blog.nviso.eu/2023/10/12/xor-known-plaintext-attacks/, https://cryptopals.com/sets/1, https://github.com/SpiderLabs/cribdrag, https://ctftime.org/writeup/38094, https://github.com/zernanvash/cheatsheet]
---
# XOR attacks

Core facts: `a ^ b ^ b = a`; `C = P ^ K` so `K = C ^ P` (known plaintext leaks the key); two messages with the same key: `C1 ^ C2 = P1 ^ P2`. Flag prefixes (`flag{`, `CTF{`, `H4G{`, `HFG{`) are the usual crib.

## Single-byte XOR brute force
**When you see:** hex or raw bytes, source with `^ key` where key is one byte, `xor` in the title, output mostly non-printable.
**Try:** all 256 keys, score by printable ratio / English letters, or check for the flag prefix.
```python
ct=bytes.fromhex(open('ct.hex').read().strip())
score=lambda b: sum(c in b' etaoinshrdluETAOINSHRDLU' for c in b)
for k in sorted(range(256), key=lambda k:-score(bytes(c^k for c in ct)))[:5]:
    print(k, bytes(c^k for c in ct))
```
CyberChef: "XOR Brute Force" (key length 1, crib `flag`).
**Pitfalls:** if the key byte is applied to an encoded form (e.g. base64 text), decode first. If nothing is printable, maybe it is XOR with an index (`c ^ i`), with `key+i`, or add/sub instead of XOR.
**Sources:** https://cryptopals.com/sets/1

## Known-plaintext key recovery (flag prefix, file headers)
**When you see:** repeating-key XOR with a known plaintext start: flag format, or a file whose magic bytes are known (PNG `89 50 4E 47 0D 0A 1A 0A`, ZIP `50 4B 03 04`, PDF `25 50 44 46 2D`, ELF `7F 45 4C 46`, JPEG `FF D8 FF`, GIF `47 49 46 38`), file named `flag.png.enc`.
**Try:** XOR the known bytes with ciphertext to reveal the key (it will visibly repeat), then XOR the whole thing.
```python
from itertools import cycle
ct=open('flag.png.enc','rb').read()
known=bytes.fromhex('89504e470d0a1a0a0000000d49484452')   # PNG sig + IHDR chunk header
ks=bytes(a^b for a,b in zip(ct,known)); print(ks)          # look for the repeat period
key=ks[:8]                                                 # adjust to observed period
open('flag.png','wb').write(bytes(a^b for a,b in zip(ct,cycle(key))))
```
```bash
xortool-xor -f flag.png.enc -s "$(printf 'KEY')" > out.bin   # xortool helper
```
**Pitfalls:** key longer than the crib: you only get part of the key; guess the rest from context (key often is a word) or use more known structure (PNG IHDR, zero padding, `\x00` runs in files reveal the key directly because `0 ^ k = k`).
**Sources:** https://blog.didierstevens.com/2016/01/01/xor-known-plaintext-attack/ , https://blog.nviso.eu/2023/10/12/xor-known-plaintext-attacks/

## Repeating-key XOR with unknown key (Hamming distance, xortool)
**When you see:** longer ciphertext, key length unknown, plaintext likely English or a known file type.
**Try:** xortool first; or compute normalized Hamming distance for key sizes 2-40, then solve each column as single-byte XOR.
```bash
pip install xortool
xortool ct.bin                 # guesses key lengths
xortool -l 7 -c 20 ct.bin      # key length 7, most frequent char is space (0x20) for text
xortool -l 7 -c 00 ct.bin      # most frequent byte 0x00 for binaries
xortool -b -p "flag{" ct.bin   # brute force with known plaintext
xortool -x ct.hex              # input is hex
# results in xortool_out/
```
```python
from itertools import combinations
def ham(a,b): return sum(bin(x^y).count('1') for x,y in zip(a,b))
ct=open('ct.bin','rb').read()
def norm(k):
    bl=[ct[i:i+k] for i in range(0,k*8,k)]
    return sum(ham(a,b) for a,b in combinations(bl,2))/(k*28)
sizes=sorted(range(2,41), key=norm)[:3]; print(sizes)
def solve_col(col):
    return max(range(256), key=lambda k: sum(chr(c^k) in ' etaoinshrdlu' for c in col))
for k in sizes:
    key=bytes(solve_col(ct[i::k]) for i in range(k))
    print(k, key, bytes(c^key[i%k] for i,c in enumerate(ct))[:80])
```
**Pitfalls:** multiples of the true key length also score well (xortool notes "can be 5*n"); short ciphertexts give poor statistics - lean on the crib.
**Sources:** https://github.com/hellman/xortool , https://cryptopals.com/sets/1

## Many-time pad / keystream reuse (OTP reuse, CTR/stream nonce reuse) - crib dragging
**When you see:** several ciphertexts encrypted with the same OTP/stream key (same nonce in AES-CTR, ChaCha, RC4 with fixed key), challenge says "one-time pad used twice".
**Try:** `C1 ^ C2 = P1 ^ P2`; drag a crib (`flag{`, ` the `) across, readable text in the other message confirms position. With many ciphertexts, solve column-wise like repeating-key XOR (each column is single-byte XOR against the shared keystream byte).
```python
cts=[bytes.fromhex(l) for l in open('cts.txt').read().split()]
x=bytes(a^b for a,b in zip(cts[0],cts[1]))
crib=b'flag{'
for i in range(len(x)-len(crib)+1):
    seg=bytes(a^b for a,b in zip(x[i:],crib))
    if all(32<=c<127 for c in seg): print(i, seg)
# column-wise attack across many cts
L=min(map(len,cts))
ks=bytes(max(range(256), key=lambda k: sum(chr(c[i]^k).isalpha() or c[i]^k==32 for c in cts)) for i in range(L))
for c in cts: print(bytes(a^b for a,b in zip(c,ks)))
```
Tool: `cribdrag.py` (SpiderLabs) interactive crib dragging.
**Pitfalls:** if you know one full plaintext (e.g. the server encrypts your input), keystream = C ^ P_known, then decrypt everything else directly.
**Sources:** https://github.com/SpiderLabs/cribdrag , https://ctftime.org/writeup/38094

## XOR of two images / files (visual XOR, stegsolve image combiner)
**When you see:** two similar-looking noisy images, `a.png` and `b.png`, "combine", "overlay", "difference"; or two files of equal size.
**Try:** pixel-wise XOR (also try ADD, SUB, AND, OR) - Stegsolve "Image Combiner", or Python:
```python
from PIL import Image, ImageChops
a=Image.open('a.png').convert('RGB'); b=Image.open('b.png').convert('RGB')
ImageChops.logical_xor(a.convert('1'), b.convert('1')).save('xor_bw.png')
ImageChops.difference(a,b).save('diff.png')
import numpy as np
Image.fromarray(np.bitwise_xor(np.array(a),np.array(b))).save('xor.png')
```
Files: `python3 -c "import sys;a,b=(open(f,'rb').read() for f in sys.argv[1:3]);sys.stdout.buffer.write(bytes(x^y for x,y in zip(a,b)))" f1 f2 > out`
**Pitfalls:** convert both to the same mode and size first; JPEG noise ruins exact XOR (use difference + threshold).
**Sources:** https://github.com/zernanvash/cheatsheet (Steganography Blueprint)

## XOR inside binaries/scripts (rev crossover)
**When you see:** in a decompiler `buf[i] ^ 0x37`, `buf[i] ^ key[i % 4]`, `^ (i * 3 + 7)`, string arrays that are unreadable in `strings`, malware config blobs.
**Try:** copy the byte array from Ghidra (right-click -> Copy Special -> Python byte string) and replay the transform in Python; check for rolling keys (key changes per byte: `k = (k*mul+add) & 0xff`), position-based XOR, and chained XOR (`out[i] = in[i] ^ in[i-1]` -> invert by iterating forward with the previous ciphertext byte). FLOSS extracts stack strings and simple XOR-decoded strings automatically.
```python
enc=[0x51,0x5b,0x56,0x50]          # from Ghidra
key=b'\x37'
print(bytes(b ^ key[i%len(key)] for i,b in enumerate(enc)))
# chained: c[i]=p[i]^c[i-1]  -> p[i]=c[i]^c[i-1]
p=bytes([enc[0]^0x00]+[enc[i]^enc[i-1] for i in range(1,len(enc))])
```
`floss.exe sample.exe` (Mandiant FLOSS) for obfuscated strings in PE files.
**Pitfalls:** endianness: a 32-bit XOR key `0xf07ec6a4` applied to a byte stream may be big-endian `f0 7e c6 a4` or little-endian `a4 c6 7e f0` - try both (this exact bug blocked the CorpSyncAudit solve in reverse-engineering-vault).
**Sources:** https://github.com/zernanvash/reverse-engineering-vault , https://blog.nviso.eu/2023/10/12/xor-known-plaintext-attacks/
