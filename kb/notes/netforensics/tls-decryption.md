---
title: Decrypting encrypted traffic in pcaps (TLS keylog, RSA private key, weak RSA certs, SMB3, Kerberos keytab, SSH/RDP limits)
category: forensics
tags: [tls, ssl, https, decryption, sslkeylogfile, keylog, client_random, tls.keylog_file, rsa private key, rsa_keys, pem, weak rsa, rsactftool, tls 1.3, quic, http2, smb3 decryption, ntlm session key, keytab, editcap inject-secrets, dsb]
sources: [https://wiki.wireshark.org/TLS, https://sharkfest.wireshark.org/retrospective/sfus/presentations24/02.pdf, https://www.lekensteyn.nl/files/wireshark-tls-debugging-sharkfest19eu.pdf, https://everything.curl.dev/usingcurl/tls/sslkeylogfile, https://datatracker.ietf.org/doc/html/draft-ietf-tls-keylogfile, https://medium.com/maverislabs/decrypting-smb3-traffic-with-just-a-pcap-absolutely-maybe-712ed23ff6a2, https://0xb0b.gitbook.io/writeups/tryhackme/2024/block, https://tkh4ck.github.io/ctf/2022/htb-business/forensics/rogue, https://wiki.samba.org/index.php/Wireshark_Keytab, https://github.com/RsaCtfTool/RsaCtfTool]
---
# Decrypting encrypted traffic in pcaps

## TLS with a key log file (SSLKEYLOGFILE / CLIENT_RANDOM)
**When you see:** HTTPS/TLS traffic plus a text file (often `keys.log`, `sslkeys.txt`, `premaster.txt`) with lines like `CLIENT_RANDOM <64 hex> <96 hex>` (TLS 1.2) or `CLIENT_HANDSHAKE_TRAFFIC_SECRET`, `SERVER_TRAFFIC_SECRET_0` (TLS 1.3); or a key log embedded in pcapng (Decryption Secrets Block). The key log may also hide inside the pcap itself (e.g. downloaded over HTTP/FTP) or in a memory dump/env var.
**Try:** Wireshark: Edit > Preferences > Protocols > TLS > (Pre)-Master-Secret log filename. Then filter `http` / `http2` and Export Objects > HTTP. tshark:
```bash
tshark -r cap.pcap -o tls.keylog_file:keys.log -Y http -T fields -e http.request.uri
tshark -r cap.pcap -o tls.keylog_file:keys.log -qz follow,tls,ascii,0
tshark -r cap.pcap -o tls.keylog_file:keys.log --export-objects http,out/
editcap --inject-secrets tls,keys.log cap.pcap cap-dsb.pcapng     # embed keys for teammates
tshark -r cap.pcapng -T fields -e tls.handshake.random -Y 'tls.handshake.type==1'   # which client randoms exist
grep -c CLIENT_RANDOM keys.log
```
**Pitfalls:** The capture must include the handshake (ClientHello random must match a log line). Turn on TCP "Reassemble out-of-order segments" if decryption is partial. HTTP/2 shows as `http2` not `http`; QUIC/HTTP3 also decrypts with the same key log. Older Wireshark uses `ssl.keylog_file` instead of `tls.keylog_file`.
**Sources:** https://wiki.wireshark.org/TLS , https://sharkfest.wireshark.org/retrospective/sfus/presentations24/02.pdf , https://everything.curl.dev/usingcurl/tls/sslkeylogfile

## TLS with the server RSA private key
**When you see:** A `.key`/`.pem` with `-----BEGIN PRIVATE KEY-----` or `BEGIN RSA PRIVATE KEY` given or exfiltrated in the pcap; ServerHello cipher suite `TLS_RSA_WITH_AES_*` (no DHE/ECDHE); TLS 1.0-1.2.
**Try:** Wireshark: Preferences > Protocols > TLS > RSA keys list (newer: Edit > Preferences > RSA Keys > Add new keyfile). tshark:
```bash
# Wireshark 3.x/4.x
tshark -r cap.pcap -o 'uat:rsa_keys:"/abs/path/server.key",""' -Y http
# Wireshark 2.x (old syntax)
tshark -r cap.pcap -o 'ssl.keys_list:0.0.0.0,443,http,/abs/path/server.key' -Y http
tshark -r cap.pcap -Y 'tls.handshake.type==2' -T fields -e tls.handshake.ciphersuite   # 0x002f/0x0035/0x009c = RSA kex ok
openssl rsa -in key.pem -check -noout ; openssl rsa -in key.pem -out key_nopass.pem   # remove passphrase
```
**Pitfalls:** Does not work for (EC)DHE suites, TLS 1.3, or resumed sessions; the key must match the server certificate (compare modulus: `openssl x509 -noout -modulus -in cert.pem | md5sum` vs `openssl rsa -noout -modulus -in key.pem | md5sum`). Wireshark wants PEM (or PKCS#12 with password).
**Sources:** https://wiki.wireshark.org/TLS , https://www.lekensteyn.nl/files/wireshark-tls-debugging-sharkfest19eu.pdf

## Weak RSA certificate in the pcap -> rebuild the private key -> decrypt
**When you see:** Only the pcap; RSA key exchange; the server certificate has a small or odd modulus (512-bit, close primes, shared factor with another cert).
**Try:** Export the certificate (select Certificate in packet details > right-click > Export Packet Bytes > `cert.der`), extract n/e, factor (factordb, RsaCtfTool), build PEM, then load as RSA key.
```bash
openssl x509 -inform der -in cert.der -noout -text | grep -A2 'Public-Key'
openssl x509 -inform der -in cert.der -pubkey -noout > pub.pem
python3 RsaCtfTool.py --publickey pub.pem --private > priv.pem     # tries fermat, wiener, factordb, etc.
tshark -r cap.pcap -o 'uat:rsa_keys:"priv.pem",""' -qz follow,tls,ascii,0
```
**Pitfalls:** factordb needs internet; RsaCtfTool's offline attacks (fermat, smallq, pollard p-1, wiener) work offline. Make sure the session cipher suite is RSA key exchange first.
**Sources:** https://github.com/RsaCtfTool/RsaCtfTool , https://wiki.wireshark.org/TLS

## Where else to find TLS secrets in CTFs
**When you see:** Encrypted traffic and no key file provided.
**Try:** Search other artifacts: the pcap itself (`strings cap.pcap | grep CLIENT_RANDOM`), an exported HTTP/FTP object, pcapng comments, a memory dump (`strings -n 64 mem.raw | grep -E '^(CLIENT_RANDOM|CLIENT_HANDSHAKE)'`), browser profile, environment variable SSLKEYLOGFILE in a process environment (`vol -f mem windows.envars | grep -i SSLKEY`), shell history, Docker images.
```bash
strings -n 20 * | grep -E 'CLIENT_RANDOM|SERVER_HANDSHAKE_TRAFFIC_SECRET|BEGIN (RSA )?PRIVATE KEY'
capinfos -K cap.pcapng ; tshark -r cap.pcapng -T fields -e frame.comment | sort -u
```
**Pitfalls:** If none exists and the cipher is ECDHE, the intended path is elsewhere (SNI, JA3, certificate fields, timing, sizes), not decryption.
**Sources:** https://datatracker.ietf.org/doc/html/draft-ietf-tls-keylogfile

## Metadata you can still read from encrypted TLS (SNI, certs, JA3)
**When you see:** Questions like "which domain did the malware contact", "what is the certificate issuer/serial", "JA3 hash of the client".
**Try:**
```bash
tshark -r cap.pcap -Y 'tls.handshake.type==1' -T fields -e ip.dst -e tls.handshake.extensions_server_name | sort -u
tshark -r cap.pcap -Y 'tls.handshake.type==11' -T fields -e x509sat.printableString -e x509sat.uTF8String -e x509af.serialNumber
tshark -r cap.pcap -Y 'tls.handshake.type==1' -T fields -e tls.handshake.ja3 -e tls.handshake.ja3_hash   # Wireshark 3.6+
tshark -r cap.pcap -Y 'tls.handshake.type==2' -T fields -e tls.handshake.ja3s_hash
```
**Pitfalls:** TLS 1.3 encrypts the server certificate; only SNI and ClientHello remain visible. Self-signed certificates with odd subject names (e.g. default Cobalt Strike, Metasploit, or random strings) are IOC answers.
**Sources:** https://www.wireshark.org/docs/dfref/t/tls.html

## SMB3 encrypted traffic (SMB2 Encrypted / Transform header) via NTLM session key
**When you see:** SMB2 packets shown as "Encrypted SMB3" / `smb2.transform` after an NTLMSSP session setup; you have the user's password or NT hash (cracked from the same pcap with mode 5600, or from a memory/LSASS dump).
**Try:** Compute the random session key: NT hash -> ResponseKeyNT = HMAC_MD5(NThash, UTF16LE(UPPER(user)+domain)); KeyExchangeKey = HMAC_MD5(ResponseKeyNT, NTProofStr); RandomSessionKey = RC4(KeyExchangeKey, EncryptedRandomSessionKey). Enter Session ID + key in Wireshark: Preferences > Protocols > SMB2 > Secret session keys for decryption.
```bash
tshark -r cap.pcap -Y 'ntlmssp.messagetype==0x00000003' -T fields -e smb2.sesid -e ntlmssp.auth.username -e ntlmssp.auth.domain -e ntlmssp.ntlmv2_response.ntproofstr -e ntlmssp.auth.sesskey
```
```python
# pip install pycryptodome
import hmac, hashlib, sys
from Crypto.Hash import MD4
from Crypto.Cipher import ARC4
user, domain, password = "alice", "WORKGROUP", "Password123"
ntproof = bytes.fromhex("...NTProofStr...")
enc_sk  = bytes.fromhex("...ntlmssp.auth.sesskey...")
nt = MD4.new(password.encode("utf-16le")).digest()          # or bytes.fromhex(NT hash)
rk = hmac.new(nt, (user.upper()+domain).encode("utf-16le"), hashlib.md5).digest()
kek = hmac.new(rk, ntproof, hashlib.md5).digest()
print("RandomSessionKey:", ARC4.new(kek).decrypt(enc_sk).hex())
```
```bash
# Session ID: use the bytes as shown in the packet (little-endian), e.g. 0x0000a00000000041 -> 410000000000a000
tshark -r cap.pcap -o 'uat:smb2_seskey_list:"410000000000a000","<RandomSessionKey hex>","",""' --export-objects smb,out/
```
**Pitfalls:** The session ID must be byte-reversed relative to the displayed 0x... value. Domain is used as it appears (case-sensitive), user is uppercased. If NEGOTIATE_KEY_EXCH flag is not set, the session key is the KeyExchangeKey itself. Python's hashlib MD4 may be missing with OpenSSL 3; use pycryptodome.
**Sources:** https://medium.com/maverislabs/decrypting-smb3-traffic-with-just-a-pcap-absolutely-maybe-712ed23ff6a2 , https://0xb0b.gitbook.io/writeups/tryhackme/2024/block , https://tkh4ck.github.io/ctf/2022/htb-business/forensics/rogue

## Kerberos-protected traffic (keytab) and other Windows protocols
**When you see:** Kerberos-authenticated SMB/LDAP/DCERPC with encrypted payloads and a provided `.keytab` (or a known password/NT hash for the service account).
**Try:** Wireshark: Preferences > Protocols > KRB5 > "Try to decrypt Kerberos blobs" + keytab file. Create a keytab from a password with `ktutil` (MIT) if needed.
```bash
tshark -r cap.pcap -o kerberos.decrypt:TRUE -o kerberos.file:/abs/path/service.keytab -Y 'kerberos'
```
**Pitfalls:** Wireshark must be built with Kerberos (MIT/Heimdal) support; check Help > About.
**Sources:** https://wiki.samba.org/index.php/Wireshark_Keytab

## SSH, RDP, VPN: usually not decryptable, analyze metadata instead
**When you see:** SSH (port 22), RDP (3389, TLS/CredSSP), WireGuard, OpenVPN, IPsec.
**Try:** Answer from metadata: SSH client/server banners (`ssh.protocol`), HASSH, key exchange algorithms, session duration, bytes per direction (interactive vs file copy), number of connection attempts (brute force = many short sessions). For RDP, the cookie `mstshash=USERNAME` in the X.224 Connection Request reveals the username; RDP with a provided server key or keylog can be decrypted as TLS.
```bash
tshark -r cap.pcap -Y ssh.protocol -T fields -e ip.src -e ssh.protocol
tshark -r cap.pcap -Y 'rdp' -T fields -e rdp.rt_cookie            # "Cookie: mstshash=user"
tshark -r cap.pcap -qz conv,tcp | grep ':22 '                       # count/duration of SSH sessions
```
**Pitfalls:** SSH session keys can sometimes be recovered from a memory dump of the ssh process (advanced; tools like `ssh-keys` scanners), but in most CTFs the question is about metadata.
**Sources:** https://www.wireshark.org/docs/dfref/s/ssh.html , https://www.wireshark.org/docs/dfref/r/rdp.html
