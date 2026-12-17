---
title: Symmetric crypto and "broken by design" attacks (AES ECB/CBC/CTR/GCM, padding oracle, bit flipping, openssl enc, PRNG, DH/ECC basics)
category: crypto
tags: [aes, des, ecb, cbc, ctr, gcm, iv, nonce-reuse, ecb-byte-at-a-time, ecb-cut-and-paste, penguin, cbc-bit-flipping, padding-oracle, pkcs7, padbuster, padre, openssl-enc, salted, U2FsdGVkX1, pycryptodome, rc4, mersenne-twister, randcrack, lcg, time-seed, srand, diffie-hellman, discrete-log, pohlig-hellman, ecdsa-nonce-reuse, jwt, cyberchef]
sources: [https://cryptopals.com/, https://cryptohack.org/, https://github.com/AonCyberLabs/PadBuster, https://github.com/glebarez/padre, https://github.com/mwielgoszewski/python-paddingoracle, https://github.com/tna0y/Python-random-module-cracker, https://github.com/zernanvash/cheatsheet, https://github.com/ashutosh1206/Crypton]
---
# Symmetric crypto attacks

AES itself is never broken in CTFs; the mode, IV/nonce handling, key derivation, or an oracle is. Read the source, then find which of the patterns below it matches.

## Decrypt with a known/guessable key (pycryptodome, openssl, CyberChef)
**When you see:** key/IV printed in a file, hard-coded in a binary, derived from a short password, or `U2FsdGVkX1` (base64 of `Salted__`) = OpenSSL `enc` output.
**Try:**
```python
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad
import hashlib
key=bytes.fromhex('00112233445566778899aabbccddeeff'); iv=bytes(16)
ct=bytes.fromhex(open('ct.hex').read())
print(unpad(AES.new(key,AES.MODE_CBC,iv).decrypt(ct),16))
print(AES.new(key,AES.MODE_ECB).decrypt(ct))
# key = sha256(password) pattern
key=hashlib.sha256(b'password').digest()
```
```bash
openssl enc -d -aes-256-cbc -in flag.enc -out flag.txt -k 'password'             # old EVP_BytesToKey MD5
openssl enc -d -aes-256-cbc -md md5 -in flag.enc -k 'password'                    # if "bad decrypt" with new openssl
openssl enc -d -aes-256-cbc -pbkdf2 -iter 10000 -in flag.enc -k 'password'
openssl enc -d -aes-128-cbc -K 00112233445566778899aabbccddeeff -iv 00000000000000000000000000000000 -in ct.bin
# brute openssl password from rockyou
while read p; do openssl enc -d -aes-256-cbc -md md5 -in flag.enc -k "$p" 2>/dev/null | grep -a 'flag{' && echo "$p" && break; done < rockyou.txt
```
**Pitfalls:** OpenSSL changed default digest from MD5 to SHA-256 in 1.1.0 - try `-md md5` and `-md sha256`. Key may be the ASCII of a hex string rather than its bytes. IV may be prepended to the ciphertext (first 16 bytes).
**Sources:** https://github.com/zernanvash/cheatsheet (Cryptography Blueprint)

## ECB detection and the "ECB penguin"
**When you see:** repeated 16-byte blocks in ciphertext; an encrypted BMP/image where outlines are still visible; a service that encrypts your input under a fixed key.
**Try:**
```python
ct=open('ct.bin','rb').read()
blocks=[ct[i:i+16] for i in range(0,len(ct),16)]
print('ECB likely' if len(blocks)!=len(set(blocks)) else 'no repeats')
```
Encrypted image: copy the original header (BMP 54 bytes) over the encrypted file's start and view it - shapes remain visible under ECB.
```bash
head -c 54 any_same_size.bmp > hdr; tail -c +55 enc.bmp > body; cat hdr body > view.bmp
```
**Pitfalls:** block size could be 8 (DES/3DES/Blowfish) - check repeats at 8 too.
**Sources:** https://cryptopals.com/

## ECB byte-at-a-time (oracle appends secret to your input)
**When you see:** service computes `AES_ECB(key, your_input || FLAG)` and returns the ciphertext.
**Try:** pad your input so one unknown byte sits at the end of a block; build a dictionary of 256 guesses for that block.
```python
from pwn import remote
def enc(data: bytes) -> bytes:
    r.sendlineafter(b'> ', data.hex().encode()); return bytes.fromhex(r.recvline().strip().decode())
r=remote('host',1337); bs=16; known=b''
for i in range(64):
    pad=b'A'*(bs-1-(len(known)%bs)); blk=(len(known)//bs)*bs
    target=enc(pad)[blk:blk+bs]
    for g in range(256):
        if enc(pad+known+bytes([g]))[blk:blk+bs]==target:
            known+=bytes([g]); print(known); break
    else: break
```
With a random-length prefix: first find the prefix length by sending growing runs of `A` until two identical blocks appear.
**Pitfalls:** input may be sent as text rather than hex - adapt `enc()`. Rate limits: reduce guesses to printable bytes.
**Sources:** https://cryptopals.com/ , https://cryptohack.org/

## ECB cut-and-paste / block reordering
**When you see:** an encrypted cookie/token in ECB like `email=...&uid=10&role=user`, you control email.
**Try:** craft an email so `admin` + PKCS#7 padding lands alone in a block; take that block from one token and paste it as the last block of another token aligned to end with `role=`.
**Pitfalls:** count bytes exactly per 16-byte boundary; the server may URL-encode `&` and `=`.
**Sources:** https://cryptopals.com/

## CBC bit flipping (forge plaintext without the key)
**When you see:** CBC cookie/token, server checks `admin=1` or `;admin=true;` in decrypted data, no MAC; or you control the IV.
**Try:** flipping byte j of ciphertext block i XORs the same bit into byte j of plaintext block i+1 (block i becomes garbage). Flipping the IV changes block 0 cleanly.
```python
ct=bytearray(bytes.fromhex(token))
known=b'role=user;xxxxxx'      # plaintext of the block you want to change (block k)
want =b'role=admin;xxxxx'
off=(k-1)*16                    # modify previous ciphertext block (or IV if k==0)
for j in range(16): ct[off+j]^=known[j]^want[j]
print(ct.hex())
```
**Pitfalls:** if the target is block 0, modify the IV (often the first 16 bytes of the token). The garbage block may break parsing - put it in a field the server ignores.
**Sources:** https://cryptopals.com/ , https://cryptohack.org/

## CBC padding oracle (decrypt/encrypt anything byte-by-byte)
**When you see:** server decrypts your ciphertext and behaves differently for bad padding vs bad content (error text, HTTP 500 vs 200/403, timing). Tokens in cookies/URL params, often base64.
**Try:** tools first, then a custom script.
```bash
padbuster http://target/page?token=ENC ENC 16 -encoding 0            # PadBuster (perl); -encoding 0=b64,1=lowerhex,2=upperhex,3=.NET UrlToken,4=web-safe b64
padbuster http://target/ ENC 16 -cookies "auth=ENC" -plaintext "user=admin"   # forge
padre -u 'http://target/?token=$' -cookie 'auth=$' ENC                  # padre (Go), auto-detects encoding
```
```python
def oracle(iv_ct: bytes) -> bool: ...   # True if padding valid
def decrypt_block(prev, blk):
    inter=bytearray(16)
    for pos in range(15,-1,-1):
        padv=16-pos
        for g in range(256):
            fake=bytearray(16)
            for j in range(pos+1,16): fake[j]=inter[j]^padv
            fake[pos]=g
            if oracle(bytes(fake)+blk):
                if pos==15:      # rule out accidental \x02\x02 etc.
                    fake[14]^=1
                    if not oracle(bytes(fake)+blk): continue
                inter[pos]=g^padv; break
    return bytes(i^p for i,p in zip(inter,prev))
ct=iv+ciphertext
pt=b''.join(decrypt_block(ct[i-16:i], ct[i:i+16]) for i in range(16,len(ct),16))
```
**Pitfalls:** up to 256*16 requests per block - use a persistent session (`requests.Session`, pwntools). The last block decrypts to padding first; strip PKCS#7 at the end.
**Sources:** https://github.com/AonCyberLabs/PadBuster , https://github.com/glebarez/padre , https://github.com/mwielgoszewski/python-paddingoracle

## CTR / stream nonce reuse, GCM nonce reuse
**When you see:** AES-CTR/OFB/ChaCha20/RC4 with a fixed nonce or fixed key; the service encrypts your plaintext with the same nonce as the flag.
**Try:** `keystream = C_known ^ P_known`, then `flag = C_flag ^ keystream`. If you can send long known plaintext (e.g. 100 `A`s), you get enough keystream. For many ciphertexts without known plaintext, see xor.md (many-time pad).
```python
ks=bytes(a^b for a,b in zip(ct_mine, b'A'*len(ct_mine)))
print(bytes(a^b for a,b in zip(ct_flag, ks)))
```
GCM with repeated nonce: same keystream issue plus forbidden attack (recover auth key H, forge tags) - use an existing implementation (e.g. Sage polynomial over GF(2^128)).
**Pitfalls:** CTR counter may start at 0 or 1 and nonce may be part of the output; align offsets.
**Sources:** https://cryptohack.org/ , https://cryptopals.com/

## IV = key, static IV, key reuse quirks
**When you see:** `AES.new(key, AES.MODE_CBC, key)` (IV equals key) and a decryption oracle that returns plaintext/errors.
**Try:** send `C1 || 0^16 || C1`; decrypted `P1' xor P3'` = key. Static IV with ECB-like behaviour across messages leaks equality of first blocks.
**Pitfalls:** need the server to return the (possibly invalid) plaintext, e.g. in an error message.
**Sources:** https://cryptopals.com/

## Weak randomness: time seeds, Python random (MT19937), C rand(), LCG
**When you see:** `random.seed(int(time.time()))`, `srand(time(0))` in a binary, `random.getrandbits(32)` outputs shown, "lucky number" games, LCG `x = (a*x + c) % m`.
**Try:**
```python
# time seed brute force around the file mtime / server time
import random, time
for t in range(int(time.time())-3600, int(time.time())+60):
    random.seed(t)
    if random.randint(0,10**6)==observed: print('seed',t)
# glibc rand() replay from Python
from ctypes import CDLL; libc=CDLL('libc.so.6'); libc.srand(seed); print(libc.rand()%100)
# MT19937 state clone from 624 x 32-bit outputs
from randcrack import RandCrack          # pip install randcrack
rc=RandCrack()
for v in outs[:624]: rc.submit(v)
print(rc.predict_getrandbits(32))
# LCG with unknown params: modulus from gcd of determinants
from math import gcd
from functools import reduce
t=[b-a for a,b in zip(xs,xs[1:])]
m=reduce(gcd,[t2*t0-t1*t1 for t0,t1,t2 in zip(t,t[1:],t[2:])])
a=(xs[2]-xs[1])*pow(xs[1]-xs[0],-1,m)%m; c=(xs[1]-a*xs[0])%m
```
**Pitfalls:** Windows `rand()` (msvcrt) differs from glibc; use `CDLL('msvcrt')` on Windows. randcrack needs exactly 32-bit outputs in order; for `randint`/`random()` outputs use a tool that models those (e.g. `mt19937predictor`, or z3-based solvers).
**Sources:** https://github.com/tna0y/Python-random-module-cracker , https://github.com/zernanvash/cheatsheet (REV Python Toolkit: C rand/srand replay)

## Diffie-Hellman / discrete log and ECC quick wins
**When you see:** `g`, `p`, `A = g^a mod p`, `B`, encrypted message with shared secret; small or smooth p-1; ECC curve params with ECDSA signatures.
**Try:**
```python
from sympy.ntheory import discrete_log
a=discrete_log(p, A, g)          # works when p is small or p-1 is smooth (Pohlig-Hellman inside)
s=pow(B,a,p)
# Sage: discrete_log(Mod(A,p), Mod(g,p)); E=EllipticCurve(GF(p),[a,b]); P.discrete_log(Q) for weak curves
# ECDSA nonce reuse (same r in two signatures): k=(z1-z2)/(s1-s2) mod n ; d=(s1*k - z1)/r mod n
```
**Pitfalls:** check `factorint(p-1)` first; anomalous/singular curves have special attacks (Smart's attack, map to additive/multiplicative group) - recognise by `E.order() == p` or discriminant 0.
**Sources:** https://cryptohack.org/ , https://github.com/ashutosh1206/Crypton

## Custom "homebrew" ciphers in source code
**When you see:** `encrypt.py` with shuffles, rotations, additions mod 256, base conversions, `random.shuffle` with seed.
**Try:** invert each step in reverse order; if a step is not invertible analytically, brute force per byte (operations are usually byte-local) or model with z3.
```python
# per-byte brute force against an encryption function you can call locally
from encrypt import enc_byte
table={enc_byte(b):b for b in range(256)}
print(bytes(table[c] for c in ct))
```
```python
from z3 import BitVec, Solver, sat
x=[BitVec(f'x{i}',8) for i in range(len(ct))]
s=Solver()
for i in range(len(ct)): s.add(((x[i]*7+3) ^ x[(i+1)%len(ct)]) == ct[i])     # model the real transform
if s.check()==sat: print(bytes(s.model()[v].as_long() for v in x))
```
**Pitfalls:** Python `%` on negatives differs from C; integer widths (uint8/uint32 wrap) must match the original.
**Sources:** https://github.com/zernanvash/cheatsheet (Cryptography Blueprint: Custom Source Code branch)
