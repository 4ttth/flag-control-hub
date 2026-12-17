---
title: Hash identification and cracking (hashcat modes, john, *2john, rockyou, rules, masks, length extension)
category: crypto
tags: [hash, md5, sha1, sha256, sha512, ntlm, lm, bcrypt, md5crypt, sha512crypt, shadow, hashid, name-that-hash, haiti, hashcat, john, john-the-ripper, rockyou, best64, onerule, mask-attack, zip2john, rar2john, 7z2john, office2john, pdf2john, keepass2john, ssh2john, gpg2john, jwt, length-extension, hash_extender, hashpump, crc32, crackstation, cisco-type-5, netntlmv2, kerberoast]
sources: [https://hashcat.net/wiki/doku.php?id=example_hashes, https://hashcat.net/wiki/doku.php?id=mask_attack, https://github.com/openwall/john, https://github.com/HashPals/Name-That-Hash, https://github.com/psypanda/hashID, https://github.com/stealthsploit/OneRuleToRuleThemAll, https://github.com/iagox86/hash_extender, https://crackstation.net/, https://github.com/zernanvash/cheatsheet]
---
# Hash identification and cracking

Hashes are one-way: you recover the input by guessing (wordlist, rules, masks) or by lookup tables. Identify the type, pick the hashcat mode / john format, start with rockyou plus rules, then context wordlists (CeWL from the challenge site, names, dates, Filipino words, team/event names).

## Identify the hash type
**When you see:** fixed-length hex, `$id$salt$hash`, base64 blob in a database dump, `/etc/shadow` line, `user:rid:LM:NT:::` (SAM/secretsdump).
**Try:** length and prefix lookup, then confirm with tools.
| Shape | Likely | hashcat -m |
|---|---|---|
| 32 hex | MD5 (also NTLM, MD4, LM halves) | 0 (MD5), 1000 (NTLM), 900 (MD4) |
| 40 hex | SHA1 (also RIPEMD-160, MySQL5 with `*`) | 100, 6000, 300 |
| 56 hex | SHA224 / SHA3-224 | 1300, 17300 |
| 64 hex | SHA256 (also SHA3-256, Keccak-256, BLAKE2s) | 1400, 17400, 17800 |
| 96 hex | SHA384 | 10800 |
| 128 hex | SHA512 / SHA3-512 / Whirlpool | 1700, 17600, 6100 |
| 8 hex | CRC32 / Adler32 | 11500 (CRC32) |
| `$1$salt$...` | md5crypt (Linux, Cisco type 5) | 500 |
| `$5$` / `$6$` | sha256crypt / sha512crypt (shadow) | 7400 / 1800 |
| `$2a$` `$2b$` `$2y$` | bcrypt | 3200 |
| `$y$` | yescrypt (modern Debian/Kali shadow) | john `--format=crypt` |
| `$argon2id$` | Argon2 | john / hashcat 34000 (newer releases) |
| `$P$` / `$H$` | phpass (WordPress, phpBB) | 400 |
| `$S$` | Drupal 7 | 7900 |
| `$apr1$` | Apache htpasswd MD5 | 1600 |
| `{SHA}base64` | htpasswd SHA1 | 101 |
| `pbkdf2_sha256$` | Django | 10000 |
| `sha1$salt$hash` | old Django | 124 |
| `$krb5tgs$23$` | Kerberoast | 13100 |
| `$krb5asrep$23$` | AS-REP roast | 18200 |
| `user::DOMAIN:chal:ntproofstr:blob` | NetNTLMv2 | 5600 |
| `$8$` / `$9$` (Cisco) | Cisco type 8 (PBKDF2) / type 9 (scrypt) | 9200 / 9300 |
| `eyJ...eyJ...sig` | JWT HS256 secret | 16500 |
| `$zip2$`, `$pkzip$` | WinZip AES / PKZIP | 13600 / 17200-17225 |
| `$rar5$`, `$RAR3$` | RAR | 13000 / 12500 |
| `$7z$` | 7-Zip | 11600 |
| `$office$` | MS Office 2007/2010/2013 | 9400 / 9500 / 9600 |
| `$pdf$` | PDF | 10400-10700 |
| `$keepass$` | KeePass | 13400 |
| `$sshng$` | SSH private key passphrase | 22911/22921/22931/22941 |
| `$bitcoin$` | wallet.dat | 11300 |
| `WPA*02*` | WPA2 handshake/PMKID (hcxpcapngtool) | 22000 |
```bash
hashid -m 'HASH'                 # -m prints hashcat mode, -j john format
nth --text 'HASH'                # name-that-hash (pip install name-that-hash)
haiti 'HASH'                     # gem install haiti-hash
hashcat --example-hashes | less  # or: hashcat -hh ; hashcat --identify hash.txt (v6.2+)
```
**Pitfalls:** 32 hex is ambiguous (MD5 vs NTLM vs md5(md5())). Salted variants: `md5($pass.$salt)` = 10, `md5($salt.$pass)` = 20, `sha256($pass.$salt)` = 1410, `sha256($salt.$pass)` = 1420; hash file format `hash:salt`.
**Sources:** https://hashcat.net/wiki/doku.php?id=example_hashes , https://github.com/HashPals/Name-That-Hash , https://github.com/psypanda/hashID

## hashcat: wordlist, rules, masks, hybrid
**When you see:** an identified hash and a GPU/CPU available.
**Try:**
```bash
hashcat -m 0 -a 0 hash.txt /usr/share/wordlists/rockyou.txt                       # straight
hashcat -m 0 -a 0 hash.txt rockyou.txt -r /usr/share/hashcat/rules/best64.rule     # rules
hashcat -m 0 -a 0 hash.txt rockyou.txt -r OneRuleToRuleThemAll.rule
hashcat -m 0 -a 3 hash.txt 'flag{?l?l?l?l?d?d}'                                    # mask
hashcat -m 0 -a 3 hash.txt -1 ?l?d '?1?1?1?1?1?1' --increment                       # custom charset
hashcat -m 0 -a 6 hash.txt rockyou.txt '?d?d?d?d'                                  # word + 4 digits
hashcat -m 0 -a 7 hash.txt '?d?d' rockyou.txt                                      # 2 digits + word
hashcat -m 0 hash.txt --show                                                       # print cracked (potfile)
hashcat -m 1000 -a 0 ntlm.txt rockyou.txt --username                               # user:hash lines
hashcat -D 1 ... --force                                                           # CPU only (no GPU / VM)
```
Charsets: `?l` a-z, `?u` A-Z, `?d` 0-9, `?s` symbols, `?a` all printable, `?h` 0-9a-f, `?b` 0x00-0xff.
**Pitfalls:** hashcat refuses to run in some VMs without OpenCL; use `--force` with POCL or fall back to john. Already-cracked hashes do not reappear - use `--show`. Rockyou on Kali is gzipped (`gunzip /usr/share/wordlists/rockyou.txt.gz`).
**Sources:** https://hashcat.net/wiki/doku.php?id=mask_attack , https://github.com/stealthsploit/OneRuleToRuleThemAll

## John the Ripper and the *2john extractors (zip, rar, 7z, office, pdf, keepass, ssh, gpg)
**When you see:** a password-protected file: `flag.zip`, `secret.7z`, `.docx/.xlsx`, `.pdf`, `.kdbx`, encrypted `id_rsa` (`Proc-Type: 4,ENCRYPTED` or `aes256-ctr` in new format), `.gpg`/`.asc`, `.pfx/.p12`.
**Try:**
```bash
zip2john flag.zip > h.txt        # also: rar2john, 7z2john(.pl), office2john.py, pdf2john.pl, keepass2john, ssh2john.py, gpg2john, pfx2john.py, bitlocker2john, dmg2john
john h.txt --wordlist=/usr/share/wordlists/rockyou.txt
john h.txt --wordlist=rockyou.txt --rules=Jumbo
john h.txt --incremental=Digits --min-length=4 --max-length=8
john --show h.txt
john --list=formats | tr ',' '\n' | grep -i zip
unshadow passwd shadow > unsh.txt && john unsh.txt --wordlist=rockyou.txt
fcrackzip -u -D -p rockyou.txt flag.zip     # quick legacy ZipCrypto
```
Feed john output to hashcat by stripping the filename prefix (`cut -d: -f2`) and choosing the right mode.
**Pitfalls:** ZipCrypto (legacy) zips with a known file inside are vulnerable to bkcrack known-plaintext (no password needed): `bkcrack -C flag.zip -c known.png -p known_plain.bin`; works with 12+ known bytes (e.g. PNG header). AES zips are not.
**Sources:** https://github.com/openwall/john , https://github.com/zernanvash/cheatsheet (Password Attacks Playbook)

## Quick lookup and tiny-keyspace brute force
**When you see:** unsalted MD5/SHA1/NTLM of a common word; or hashes of single characters / short pieces of the flag (`md5(flag[i])` list); a 4-6 digit PIN; CRC32 of a short string.
**Try:** CrackStation (online, unsalted only); then brute force small keyspaces in Python.
```python
import hashlib, itertools, string, zlib
hashes=[l.strip() for l in open('hashes.txt')]
table={hashlib.md5(c.encode()).hexdigest():c for c in string.printable}
print(''.join(table.get(h,'?') for h in hashes))        # per-character hashes
# 2-char chunks
cs=string.ascii_letters+string.digits+'{}_'
table2={hashlib.sha256((a+b).encode()).hexdigest():a+b for a in cs for b in cs}
# CRC32 of 4-byte chunks: brute 256^4 is slow in Python, use 'crc32 reverse' math or restrict charset
for t in itertools.product(cs, repeat=4):
    s=''.join(t)
    if zlib.crc32(s.encode())==0xdeadbeef: print(s); break
```
**Pitfalls:** check whether the hash is over `flag[i]`, `flag[:i]` (prefix chaining -> extend one char at a time), or with a salt you can see in the source.
**Sources:** https://crackstation.net/

## Hash length extension (H(secret || msg) MACs)
**When you see:** a server signing `sig = md5(secret + data)` / `sha1(secret+data)` / `sha256(secret+data)` and accepting `data` + `sig`, wanting `admin=1` appended. Not HMAC.
**Try:**
```bash
git clone https://github.com/iagox86/hash_extender && cd hash_extender && make
./hash_extender --data 'user=guest' --secret 16 --append '&admin=1' --signature <hex> --format md5
# unknown secret length: loop --secret-min 1 --secret-max 64 and try each against the server
hashpump -s <sig> -d 'user=guest' -a '&admin=1' -k 16      # alternative tool
```
**Pitfalls:** the forged message contains raw padding bytes (`\x80\x00...`); send them URL-encoded or as raw bytes. SHA-3 and HMAC are not vulnerable.
**Sources:** https://github.com/iagox86/hash_extender

## Wordlist building for local/Filipino context
**When you see:** rockyou fails; challenge mentions a person, place, organization, or a website.
**Try:**
```bash
cewl -d 2 -m 4 -w words.txt https://target.example      # spider words from a site
cupp -i                                                   # interactive personal wordlist (name, birthday, pet)
hashcat --stdout words.txt -r best64.rule > mutated.txt
# combine words: hashcat -a 1 hash.txt left.txt right.txt
```
Add Filipino/Region 3 context words: city names (Angeles, San Fernando, Olongapo, Malolos, Tarlac, Balanga, Cabanatuan, Baler), common words (mahal, ganda, pogi, bayan, pilipinas), years (2024-2026), `123`, `!`.
**Pitfalls:** keep candidate lists small and targeted; hashing algorithm cost (bcrypt) limits you to thousands of guesses, not millions.
**Sources:** https://github.com/zernanvash/cheatsheet (Password Attacks Playbook)
