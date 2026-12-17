# Cryptography

## Classify first

| You see | Think | Tool |
|---|---|---|
| Readable letters, shifted | Caesar, ROT, Atbash, Affine | [Crypto → Ciphers](#/crypto) brute-force modes |
| Letters only, IoC ≈ 0.045 | Vigenère | Crypto → Vigenère, or quipqiup / dCode for unknown keys |
| Letter frequencies like English but scrambled | Substitution | quipqiup |
| Same length, transposed | Rail fence / columnar | Crypto → Rail fence 2..10 |
| `n`, `e`, `c` | RSA | [Crypto → RSA](#/crypto), `RsaCtfTool` |
| `p`, `g`, `A`, `B` | Diffie-Hellman / discrete log | Small p → Pohlig-Hellman, `sympy.discrete_log` |
| AES/DES with an oracle | Block-cipher mode attacks | See below |
| Hash + "crack it" | Hash cracking | [Crypto → Hashes](#/crypto), john / hashcat |
| XOR'd blob | Repeating-key XOR | Crypto → XOR single-byte brute; known plaintext `flag{` |
| Random-looking numbers + `seed` | Weak PRNG | `random` (MT19937) state recovery with 624 outputs |

## RSA checklist

Run the hub's **RSA** tab first. It tries the cheap attacks and factordb automatically. Then:

- [ ] **Small n** (< 256 bits): factor directly with `sympy.factorint` or factordb.
- [ ] **Small e, small m** (e = 3, no padding): `m = iroot(c, e)` with `gmpy2.iroot`.
- [ ] **Same n, different e, same m**: common-modulus attack (extended GCD).
- [ ] **Same m, e = 3, three different n**: Håstad broadcast (CRT + cube root).
- [ ] **Several n**: `gcd(n1, n2) > 1` gives a shared prime.
- [ ] **p and q close together**: Fermat factorization.
- [ ] **Large e or small d**: Wiener / Boneh-Durfee.
- [ ] **p − 1 smooth**: Pollard p − 1.
- [ ] **dp or dq leaked**: recover p from `gcd(pow(2, e*dp, n) - 2, n)`.
- [ ] **Partial p bits known**: Coppersmith (needs Sage, run on your laptop).
- [ ] **LSB / parity oracle**: binary search on the plaintext.

```bash
RsaCtfTool -n <n> -e <e> --decrypt <c> --attack all --timeout 120
RsaCtfTool --publickey key.pem --private
```

```python
from Crypto.Util.number import long_to_bytes, inverse
d = inverse(e, (p-1)*(q-1)); print(long_to_bytes(pow(c, d, n)))
```

## Block ciphers (AES/DES)

| Symptom | Attack |
|---|---|
| ECB: identical 16-byte blocks repeat | Byte-at-a-time decryption, cut-and-paste blocks |
| CBC with a padding error vs. success oracle | Padding oracle → decrypt everything |
| CBC where you control the IV or previous block | Bit-flipping (`admin=0` → `admin=1`) |
| CTR/GCM with a reused nonce | XOR two ciphertexts; GCM nonce reuse → forge tags |
| Key derived from time or a small space | Brute-force the key |

## Hashes

1. Identify: [Crypto → Hashes](#/crypto) (name-that-hash), or `nth -t '<hash>'`.
2. Crack:

```bash
john --format=raw-md5 --wordlist=$ROCKYOU hash.txt
hashcat -m 0 hash.txt $ROCKYOU            # md5; -m 100 sha1, 1400 sha256, 1800 sha512crypt, 3200 bcrypt
hashcat -m 0 -a 3 hash.txt 'flag{?l?l?l?l}'   # mask attack
```

3. Archives and documents: `zip2john`, `rar2john`, `office2john`, `pdf2john` → john. Or `fcrackzip -u -D -p $ROCKYOU file.zip`.
4. Search online first if allowed: CrackStation and hashes.com know common hashes.

## Useful Python

The toolbox venv already has `pycryptodome`, `gmpy2`, `sympy`, `z3-solver` and `pwntools`.

```python
from pwn import xor; xor(ct, b'flag{')          # recover a repeating XOR key from a known prefix
from z3 import *                                 # constraint solving for custom "crypto"
```

## Tips

- Custom crypto is usually broken on purpose. Look for the step that **loses information or leaks structure**.
- Check every parameter for being suspiciously small, reused or related.
- Sage isn't in the toolbox. Use your own laptop or SageMathCell online for lattice and Coppersmith work.
