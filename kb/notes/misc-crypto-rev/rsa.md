---
title: RSA attacks for CTFs (RsaCtfTool, factoring, small e, Hastad, common modulus, Wiener, Fermat, shared primes, oracles)
category: crypto
tags: [rsa, rsactftool, factordb, yafu, sympy, gmpy2, sage, pycryptodome, small-e, cube-root, hastad, broadcast, common-modulus, wiener, boneh-durfee, fermat, close-primes, shared-prime, gcd, batch-gcd, multi-prime, dp-leak, dq-leak, crt, lsb-oracle, parity-oracle, chosen-ciphertext, e-phi-not-coprime, coppersmith, stereotyped-message, partial-key, pem, openssl, ssh-rsa]
sources: [https://github.com/RsaCtfTool/RsaCtfTool, https://github.com/ashutosh1206/Crypton, https://github.com/orisano/owiener, https://factordb.com/, https://github.com/bbuhrow/yafu, https://cryptohack.org/, https://github.com/zernanvash/cheatsheet, https://en.wikipedia.org/wiki/Coppersmith%27s_attack]
---
# RSA attacks

Model: `n = p*q`, `phi = (p-1)(q-1)`, `d = e^-1 mod phi`, `c = m^e mod n`, `m = c^d mod n`. Almost every CTF RSA bug is in key generation or parameter choice; read `gen.py`/`chall.py` first, list what you are given (n, e, c, p, q, dp, leak, several n, oracle), then pick the matching attack.

## Triage: parse keys and pick an attack
**When you see:** `public.pem`, `key.pub`, `id_rsa.pub`, `-----BEGIN PUBLIC KEY-----`, or plain `n = ... e = ... c = ...` in output.txt.
**Try:**
```bash
openssl rsa -pubin -in key.pub -text -noout          # modulus + exponent
openssl rsa -pubin -in key.pub -modulus -noout
python3 -c "from Crypto.PublicKey import RSA;k=RSA.import_key(open('key.pub').read());print(k.n,k.e,k.n.bit_length())"
ssh-keygen -f id_rsa.pub -e -m PEM > key.pem           # OpenSSH -> PEM
```
Decision list:
| Evidence | Attack |
|---|---|
| n < ~ 256-320 bits or factordb knows it | factor (factordb, yafu, sympy, cado-nfs) |
| e = 3 (or small) and m short / no padding | integer e-th root of c |
| same m, same small e, e different n | Hastad broadcast (CRT + root) |
| same n, two different e, same m | common modulus (extended gcd) |
| huge e (close to n) | Wiener / Boneh-Durfee (small d) |
| p and q close (generated with nextprime(p)) | Fermat |
| many n given | pairwise / batch gcd for a shared prime |
| n is prime, or n = p^k, or many small primes | phi of that structure |
| dp or dq leaked | recover p from dp |
| decryption oracle that refuses c | blinding: decrypt `c * 2^e` then divide by 2 |
| oracle returns parity/LSB | LSB oracle binary search |
| known high bits of p or known message prefix | Coppersmith (Sage, RsaCtfTool `partial_p`, `stereotyped_message`) |
| gcd(e, phi) != 1 | nth-root-mod / AMM, or reduce e |
**Pitfalls:** c may be given as hex, decimal, base64 or raw bytes - convert to int before math. long_to_bytes output with junk usually means wrong padding assumption or wrong key.
**Sources:** https://github.com/RsaCtfTool/RsaCtfTool , https://github.com/zernanvash/cheatsheet (RsaCtfTool Guide)

## RsaCtfTool (automatic, run this first)
**When you see:** any RSA challenge with n/e/c or PEM files.
**Try:**
```bash
git clone https://github.com/RsaCtfTool/RsaCtfTool && cd RsaCtfTool && python3 -m venv venv && . venv/bin/activate && pip install -e .
RsaCtfTool --publickey key.pub --private                       # recover private key (all attacks)
RsaCtfTool --publickey key.pub --decryptfile flag.enc          # decrypt raw ciphertext file
RsaCtfTool -n $N -e $E --decrypt $C                            # integers directly (C decimal)
RsaCtfTool -n $N -e $E --private --attack fermat,wiener,factordb --timeout 120
RsaCtfTool --publickey "keys/*.pub" --private                  # multi-key: shared primes, common factors
RsaCtfTool --createpub -n $N -e $E > key.pub
RsaCtfTool --dumpkey --key private.pem                         # show n,e,d,p,q
RsaCtfTool --publickey key.pub --attack partial_p --p-high 0x1234... --p-unknown-bits 212 --private
RsaCtfTool --publickey key.pub --decryptfile c.bin --attack stereotyped_message --sm-prefix "flag{" --sm-len 16
RsaCtfTool -n $N -e $E --dp $DP --private                     # dp leak
RsaCtfTool --isroca --publickey key.pub
docker run --rm -it -v "$PWD:/data" rsactftool/rsactftool --publickey /data/key.pub --private
```
**Pitfalls:** factordb needs internet (offline competitions: skip it). Some attacks need SageMath. "No attack succeeded" does not mean the key is safe - re-read the source for the intended bug. Run `RsaCtfTool --help` because attack names change between releases.
**Sources:** https://github.com/RsaCtfTool/RsaCtfTool

## Decrypt once you have p and q (template, also multi-prime)
**When you see:** factors recovered or given.
**Try:**
```python
from Crypto.Util.number import long_to_bytes, inverse
from math import prod
n=...; e=65537; c=...
primes=[p,q]                     # or [p]*k for n=p^k, or a list of many small primes
phi=1
for pr in set(primes):
    k=primes.count(pr); phi*= pr**(k-1)*(pr-1)
d=inverse(e,phi); print(long_to_bytes(pow(c,d,n)))
# n prime:  phi = n-1
# PKCS#1 OAEP: from Crypto.Cipher import PKCS1_OAEP; from Crypto.PublicKey import RSA
#   key=RSA.construct((n,e,d,p,q)); print(PKCS1_OAEP.new(key).decrypt(ct_bytes))
```
Build a PEM private key for openssl: `RSA.construct((n,e,d,p,q)).export_key()` then `openssl pkeyutl -decrypt -inkey priv.pem -in flag.enc`.
**Pitfalls:** multi-prime RSA ("n has 3+ factors", or n factors instantly into many 32-bit primes) - use the general phi above. Python 3.8+: `pow(e,-1,phi)` works without pycryptodome.
**Sources:** https://cryptohack.org/

## Factoring n: factordb, sympy, yafu, ECM, Pollard p-1
**When you see:** n under ~100 digits (fast), or one prime is small (ECM), or p-1 is smooth (Pollard p-1).
**Try:**
```bash
curl -s "http://factordb.com/api?query=$N" | python3 -m json.tool      # status FF = fully factored
pip install factordb-pycli && factordb $N
yafu "factor($N)"                       # SIQS/NFS, excellent up to ~100 digits on a laptop
```
```python
from sympy import factorint; print(factorint(n))            # small/medium n
from sympy.ntheory import pollard_pm1, pollard_rho
print(pollard_pm1(n, B=10**6))
# Sage: factor(n); ecm.factor(n)
```
**Pitfalls:** factordb sometimes holds factors of CTF moduli from earlier events; offline it is unavailable. RSA-512 (155 digits) needs CADO-NFS and hours; challenges rarely require that.
**Sources:** https://factordb.com/ , https://github.com/bbuhrow/yafu

## Small e: cube root (no padding) and Hastad broadcast
**When you see:** e = 3 (or 5, 17) and a short message; or the same message sent to e different recipients (e pairs of n_i, c_i).
**Try:**
```python
import gmpy2
from Crypto.Util.number import long_to_bytes
m,exact=gmpy2.iroot(c,e)
if exact: print(long_to_bytes(m))
# if m^e only slightly > n: try c + k*n for small k
for k in range(100000):
    m,ok=gmpy2.iroot(c+k*n,e)
    if ok: print(k,long_to_bytes(m)); break
# Hastad: same m, same e, coprime n_i
from sympy.ntheory.modular import crt
N=[n1,n2,n3]; C=[c1,c2,c3]
x,_=crt(N,C); m,ok=gmpy2.iroot(int(x),3); print(ok,long_to_bytes(m))
```
**Pitfalls:** Hastad needs at least e ciphertexts; if the message is padded with a known linear function per recipient, use Coppersmith-based Hastad (RsaCtfTool `hastads`).
**Sources:** https://github.com/ashutosh1206/Crypton , https://en.wikipedia.org/wiki/Coppersmith%27s_attack

## Common modulus (same n, two exponents, same message)
**When you see:** one n, `e1`, `e2` (gcd 1), `c1`, `c2` of the same flag.
**Try:**
```python
from Crypto.Util.number import long_to_bytes
def egcd(a,b):
    if b==0: return a,1,0
    g,x,y=egcd(b,a%b); return g,y,x-(a//b)*y
g,a,b=egcd(e1,e2)          # a*e1 + b*e2 = 1
m=(pow(c1,a,n)*pow(c2,b,n))%n   # Python 3.8+ handles negative exponents with pow(x,-k,n)
print(long_to_bytes(m))
```
**Pitfalls:** if gcd(e1,e2)=g>1 you get m^g; take the integer g-th root if small.
**Sources:** https://github.com/ashutosh1206/Crypton

## Wiener / Boneh-Durfee (huge e, small d)
**When you see:** e almost as large as n (e.g. 1000+ bits), or the generator picks d first and small.
**Try:**
```bash
pip install owiener
python3 -c "import owiener;print(owiener.attack($E,$N))"
RsaCtfTool -n $N -e $E --attack wiener,boneh_durfee --private
```
Wiener works for d < n^0.25 / 3; Boneh-Durfee (Sage, lattice) extends to d < n^0.292.
**Pitfalls:** big e alone is not proof; if Wiener fails, check for e being phi-related or "same n huge e".
**Sources:** https://github.com/orisano/owiener , https://github.com/RsaCtfTool/RsaCtfTool

## Fermat factorization (p and q close)
**When you see:** generator like `q = nextprime(p)`, `q = p + small`, or `p, q` from the same random with a small offset; sqrt(n) close to p.
**Try:**
```python
import gmpy2
def fermat(n):
    a=gmpy2.isqrt(n)
    if a*a<n: a+=1
    while True:
        b2=a*a-n
        b=gmpy2.isqrt(b2)
        if b*b==b2: return int(a-b), int(a+b)
        a+=1
p,q=fermat(n)
```
**Pitfalls:** loops forever if primes are not close - add an iteration cap. Related variants: `q = next_prime(p*k)` -> try Fermat on `n*k`.
**Sources:** https://github.com/ashutosh1206/Crypton

## Shared primes across many moduli (gcd / batch gcd)
**When you see:** multiple public keys (key1.pub ... key100.pub), poor RNG, "the server generates a new key every connection".
**Try:**
```python
from math import gcd
from itertools import combinations
for (i,a),(j,b) in combinations(enumerate(ns),2):
    g=gcd(a,b)
    if 1<g<a: print(i,j,g)        # p = g, q = a//g
```
For hundreds of keys use product-tree batch GCD; RsaCtfTool with `--publickey "*.pub"` does this.
**Pitfalls:** collect fresh keys from the server in a loop if only one is shown per connection.
**Sources:** https://github.com/RsaCtfTool/RsaCtfTool

## Leaked dp / dq / d / phi / p+q
**When you see:** `dp = d mod (p-1)` printed, or `phi`, `d`, or `p+q` leaked.
**Try:**
```python
from math import gcd
# dp leak: e*dp = 1 + k*(p-1), k < e
for k in range(1,e):
    if (e*dp-1)%k==0:
        p=(e*dp-1)//k+1
        if n%p==0: q=n//p; break
# d known -> factor n (probabilistic):
import random
def factor_with_d(n,e,d):
    k=e*d-1
    while True:
        g=random.randrange(2,n-1); t=k
        while t%2==0:
            t//=2; x=pow(g,t,n)
            if x>1 and gcd(x-1,n)>1: p=gcd(x-1,n); return p,n//p
# p+q = s known: p,q roots of x^2 - s x + n
import gmpy2; s=...; D=gmpy2.isqrt(s*s-4*n); p=(s+D)//2; q=(s-D)//2
```
**Pitfalls:** dp leak with unknown e small enough to brute k; if e is 65537 that loop is still fast.
**Sources:** https://github.com/RsaCtfTool/RsaCtfTool , https://cryptohack.org/

## Oracle attacks: decryption oracle blinding, LSB/parity oracle
**When you see:** a server that decrypts any ciphertext except the flag one; or one that only says "even/odd" or "last bit" of the decryption.
**Try:**
```python
# blinding: RSA is multiplicatively homomorphic
c2=(c*pow(2,e,n))%n; m2=oracle_decrypt(c2); m=(m2*pow(2,-1,n))%n
# LSB (parity) oracle: each query halves the interval
from fractions import Fraction
lo,hi=Fraction(0),Fraction(n); cc=c; two=pow(2,e,n)
for _ in range(n.bit_length()):
    cc=(cc*two)%n
    if oracle_parity(cc)==0: hi=(lo+hi)/2     # 2m mod n even -> no wrap
    else: lo=(lo+hi)/2
print(long_to_bytes(int(hi)))
```
Use pwntools to talk to the oracle (see scripting-automation.md).
**Pitfalls:** off-by-one at the end - check `int(hi)` and neighbours. Bleichenbacher (PKCS#1 v1.5 padding oracle) is a longer attack; reuse a public implementation.
**Sources:** https://github.com/ashutosh1206/Crypton , https://cryptohack.org/

## e and phi not coprime, e = 1, e = 2 (Rabin), m > n tricks
**When you see:** `inverse(e,phi)` raises an error; e = 2; e = 1 (c = m); or c smaller than n with e=65537 and tiny m.
**Try:**
- e = 1: `long_to_bytes(c)`.
- gcd(e, phi) = g: compute `d = inverse(e//g, phi)`; `m^g = c^d mod n`; take integer g-th root, or roots mod p and q separately (Sage `Zmod(p)(c).nth_root(e, all=True)`) and combine with CRT, keep the printable candidate.
- e = 2 (Rabin): square roots mod p and q (`p % 4 == 3` -> `pow(c,(p+1)//4,p)`), combine with CRT, 4 candidates.
- Message larger than n: flag was truncated mod n; brute `m + k*n` with known prefix, or use multiple ciphertexts.
**Pitfalls:** the nth-root-mod approach yields many candidates; filter by `b'flag{' in long_to_bytes(m)`.
**Sources:** https://cryptohack.org/ , https://github.com/RsaCtfTool/RsaCtfTool

## Coppersmith family (partial knowledge) with SageMath
**When you see:** half of p's bits leaked (`p >> 256` printed), known message prefix with small e ("The flag is: " + secret), related messages `m` and `m+1` encrypted with e=3.
**Try:** RsaCtfTool attacks `partial_p`, `stereotyped_message`, `short_pad`, `partial_d`; or Sage:
```python
# Sage: known high bits of p
N=...; p_high=...; unknown=256
PR.<x>=PolynomialRing(Zmod(N))
f=p_high*2^unknown + x
r=f.monic().small_roots(X=2^unknown, beta=0.4, epsilon=0.02)
p=int(p_high*2^unknown + r[0]); assert N%p==0
```
**Pitfalls:** tune beta/epsilon; unknown bits must be below about half of p's size. Franklin-Reiter related message: gcd of two polynomials over Zmod(n).
**Sources:** https://github.com/RsaCtfTool/RsaCtfTool , https://en.wikipedia.org/wiki/Coppersmith%27s_attack
