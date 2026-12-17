---
title: Scripting and automation for misc challenges (pwntools remote loops, socket math, nc games, requests, parsing)
category: misc
tags: [pwntools, remote, netcat, nc, socket, recvuntil, sendlineafter, math-challenge, speed-challenge, timeout, 100-rounds, regex, ast, safe-eval, z3, sympy, requests, session, cookies, captcha, base-conversion, ppc, programming, brute-force, multiprocessing, binary-search, guessing-game]
sources: [https://docs.pwntools.com/en/stable/, https://docs.pwntools.com/en/stable/tubes.html, https://github.com/Z3Prover/z3, https://requests.readthedocs.io/, https://github.com/zernanvash/cheatsheet]
---
# Scripting and automation

"PPC"/programming misc: a server asks many questions fast (math, base conversion, decode this, guess the number). Humans are too slow; script it with pwntools. Always print what you receive while developing (`context.log_level='debug'`).

## pwntools remote loop template (answer N questions)
**When you see:** `nc host port` that says "Solve 100 problems in 30 seconds", "What is 1234 * 5678?", "Round 1/500".
**Try:**
```python
from pwn import *
import re
context.log_level='info'            # 'debug' to see raw traffic
r=remote('host',1337)               # or process(['python3','chall.py']) for local testing
while True:
    line=r.recvline(timeout=5)
    if not line: break
    s=line.decode(errors='ignore').strip(); print(s)
    if 'flag' in s.lower() or '{' in s: break
    m=re.search(r'(-?\d+)\s*([-+*/%^]|\*\*)\s*(-?\d+)', s)
    if m and '?' in s:
        a,op,b=int(m[1]),m[2],int(m[3])
        ans={'+':a+b,'-':a-b,'*':a*b,'/':a//b,'%':a%b,'**':a**b,'^':a^b}[op]
        r.sendline(str(ans).encode())
r.interactive()
```
Useful tube calls: `recvuntil(b'> ')`, `sendlineafter(b'Answer: ', b'42')`, `recvline_contains(b'flag')`, `recvall(timeout=2)`, `clean()`.
**Pitfalls:** the prompt may not end with newline (use `recvuntil` on the prompt, not `recvline`); division may want float or floor; `^` may mean power in the question text. Do not `eval()` raw server text without sanitizing (server-controlled input can run code on your machine).
**Sources:** https://docs.pwntools.com/en/stable/tubes.html

## Safe arithmetic expression evaluation
**When you see:** full expressions like `(12 + 7) * 3 - 5 =`, with parentheses and precedence.
**Try:** parse with `ast` and allow only numbers and operators.
```python
import ast, operator as o
OPS={ast.Add:o.add,ast.Sub:o.sub,ast.Mult:o.mul,ast.Div:o.truediv,ast.FloorDiv:o.floordiv,ast.Mod:o.mod,ast.Pow:o.pow,ast.USub:o.neg,ast.BitXor:o.xor}
def ev(n):
    if isinstance(n,ast.Constant) and isinstance(n.value,(int,float)): return n.value
    if isinstance(n,ast.BinOp): return OPS[type(n.op)](ev(n.left),ev(n.right))
    if isinstance(n,ast.UnaryOp): return OPS[type(n.op)](ev(n.operand))
    raise ValueError(ast.dump(n))
calc=lambda s: ev(ast.parse(s.replace('^','**').replace('x','*').replace('=','').strip(),mode='eval').body)
print(calc('(12 + 7) * 3 - 5 ='))
```
**Pitfalls:** words for numbers ("seven plus two") need a mapping (`word2number` package); roman numerals, hex/binary operands - convert first.
**Sources:** https://docs.pwntools.com/en/stable/

## Base conversion / decode-this speed rounds
**When you see:** "Convert 0x1f3 to decimal", "decode this base64", "what is this in binary", random encoding per round.
**Try:**
```python
import base64, codecs
def answer(q, data):
    if 'hex' in q: return str(int(data,16))
    if 'binary' in q: return str(int(data,2))
    if 'octal' in q: return str(int(data,8))
    if 'base64' in q: return base64.b64decode(data).decode()
    if 'base32' in q: return base64.b32decode(data).decode()
    if 'rot13' in q: return codecs.encode(data,'rot13')
    if 'morse' in q: ...
    return data[::-1] if 'reverse' in q else data
```
Detect the encoding by alphabet when the question does not say (see encodings-recognition.md).
**Pitfalls:** answers may need uppercase hex, no `0x`, or leading zeros; read one failure message carefully.
**Sources:** https://docs.pwntools.com/en/stable/

## Guessing games: binary search, oracle leaks, seeded RNG
**When you see:** "Guess my number between 1 and 10^18, you have 64 tries, I'll say higher/lower"; or rock-paper-scissors / coin flips you must win 100 times.
**Try:**
```python
lo,hi=1,10**18
while lo<=hi:
    mid=(lo+hi)//2
    r.sendlineafter(b'guess: ',str(mid).encode()); res=r.recvline()
    if b'higher' in res.lower(): lo=mid+1
    elif b'lower' in res.lower(): hi=mid-1
    else: print(res, r.recvall(timeout=2)); break
```
Unwinnable random games: look for predictable seeds (time, PID) and replay the PRNG (see symmetric-crypto.md, "Weak randomness"); or reconnect until lucky if the odds are reasonable.
**Pitfalls:** off-by-one at the bounds; servers may lie occasionally (then use ternary/majority voting).
**Sources:** https://docs.pwntools.com/en/stable/

## Constraint puzzles: z3 / sympy for "find x such that"
**When you see:** sudoku, nonograms, "find a 16-char key where sum of chars = ... and xor = ...", systems of equations, keygens in misc.
**Try:**
```python
from z3 import *
x=[BitVec(f'x{i}',8) for i in range(8)]
s=Solver()
for c in x: s.add(c>=0x20, c<=0x7e)
s.add(Sum([ZeroExt(8,c) for c in x])==700, x[0]^x[1]==0x10)
if s.check()==sat: m=s.model(); print(bytes(m[c].as_long() for c in x))
# sympy for linear/polynomial systems
from sympy import symbols, solve
a,b=symbols('a b'); print(solve([a+b-10, a-b-2],[a,b]))
```
**Pitfalls:** use BitVec when the original wraps around (uint8/uint32), Int when it does not. ZeroExt before summing 8-bit values or the sum overflows.
**Sources:** https://github.com/Z3Prover/z3

## Web automation for misc (cookies, many requests, scraping)
**When you see:** a web "click 1000 times", "visit /next 500 times following redirects", or a captcha that is just text/maths in HTML.
**Try:**
```python
import requests, re
s=requests.Session()
url='http://host/'
r=s.get(url)
for i in range(1000):
    q=re.search(r'What is (\d+) \+ (\d+)', r.text)
    r=s.post(url, data={'answer': int(q[1])+int(q[2])}) if q else s.get(url)
    if 'flag{' in r.text: print(re.search(r'flag\{.*?\}', r.text)[0]); break
print(s.cookies.get_dict())
```
`curl -c jar -b jar` for quick shell loops; `allow_redirects=False` to read each Location header (flags hidden in redirect chains).
**Pitfalls:** server-side session counters need the same cookie jar; rate limiting may require `time.sleep`.
**Sources:** https://requests.readthedocs.io/

## Speed and brute force helpers (multiprocessing, itertools, hashlib)
**When you see:** proof-of-work prompts (`sha256(prefix + X) starts with 000000`), or keyspace in the millions.
**Try:**
```python
import hashlib, itertools, string
def pow_solve(prefix, zeros=6):
    for n in itertools.count():
        s=str(n).encode()
        if hashlib.sha256(prefix+s).hexdigest().startswith('0'*zeros): return s
# parallel brute force
from multiprocessing import Pool
def check(word):
    return word if hashlib.md5(word).hexdigest()==TARGET else None
with Pool() as p:
    for res in p.imap_unordered(check, (w.strip() for w in open('rockyou.txt','rb')), chunksize=10000):
        if res: print(res); p.terminate(); break
```
**Pitfalls:** PoW may be on hex digest bits vs bytes; read the exact statement. Python is about 1-3 M hashes/s per core; use hashcat for bigger spaces.
**Sources:** https://docs.pwntools.com/en/stable/
