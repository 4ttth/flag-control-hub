---
title: Extracting credentials and hashes from pcaps (FTP, Telnet, HTTP, SMTP, NTLM, Kerberos, SNMP, databases)
category: forensics
tags: [credentials, password, cleartext, ftp, telnet, http basic auth, post login, smtp auth, pop3, imap, ntlm, ntlmssp, netntlmv2, hashcat 5600, hashcat 5500, kerberos, as-req, as-rep, tgs-rep, hashcat 7500, 18200, 13100, 19900, snmp community, mysql, ldap, networkminer, pcredz, bruteshark]
sources: [https://notes.benheater.com/books/active-directory/page/extracting-secrets-from-pcaps, https://netresec.com/?b=19B60AC, https://github.com/jalvarezz13/Krb5RoastParser, https://hashcat.net/wiki/doku.php?id=example_hashes, https://ctf-8.gitbook.io/vedved, https://0xb0b.gitbook.io/writeups/tryhackme/2024/block, https://github.com/lgandx/PCredz, https://github.com/odedshimon/BruteShark, https://github.com/mlgualtieri/NTLMRawUnHide, https://www.netresec.com/?page=NetworkMiner]
---
# Extracting credentials and hashes from pcaps

## One-shot credential sweep (NetworkMiner, PCredz, BruteShark, tshark -z credentials)
**When you see:** "What password did the attacker use?", "Which user logged in?", "Crack the captured hash".
**Try:** Run automated extractors first, then confirm manually in Wireshark. NetworkMiner (Credentials tab, right-click "Copy Password"), PCredz (FTP, POP, SMTP, IMAP, SNMP, HTTP, NTLMv1/v2, Kerberos, credit-card patterns), BruteShark (exports hashcat-ready NTLM/Kerberos hashes), Wireshark Tools > Credentials.
```bash
tshark -r cap.pcap -qz credentials
python3 Pcredz -f cap.pcap -t -v          # writes CredentialDump-Session.log + logs/ (hashes in hashcat format)
mono NetworkMiner.exe --noupdatecheck cap.pcap   # Linux; Windows: run NetworkMiner.exe
BruteSharkCli -i cap.pcap -m Credentials,NetworkMap,FileExtracting -o out/
```
**Pitfalls:** NetworkMiner free edition opens pcap only in older builds (newer versions also read pcapng). Tools miss protocols on non-standard ports; use Decode As in Wireshark if a login is on port 2121 etc.
**Sources:** https://notes.benheater.com/books/active-directory/page/extracting-secrets-from-pcaps , https://github.com/lgandx/PCredz , https://github.com/odedshimon/BruteShark

## FTP, Telnet, POP3, IMAP, SMTP cleartext logins
**When you see:** Ports 21, 23, 110, 143, 25/587. FTP `USER`/`PASS`; Telnet one character per packet; SMTP `AUTH LOGIN` (base64 username then base64 password) or `AUTH PLAIN` (base64 of `\0user\0pass`).
**Try:**
```bash
tshark -r cap.pcap -Y 'ftp.request.command in {"USER" "PASS"}' -T fields -e ip.src -e ftp.request.command -e ftp.request.arg
tshark -r cap.pcap -Y 'ftp.response.code==230'                       # successful login (530 = failed)
tshark -r cap.pcap -Y 'pop.request.command in {"USER" "PASS"}' -T fields -e pop.request.parameter
tshark -r cap.pcap -Y 'imap.request contains "LOGIN"' -T fields -e imap.request
tshark -r cap.pcap -Y 'smtp.req.command=="AUTH" || smtp.auth.username || smtp.auth.password' -T fields -e smtp.req.parameter -e smtp.auth.username -e smtp.auth.password
echo 'AHVzZXIAcGFzcw==' | base64 -d | xxd     # AUTH PLAIN -> \0user\0pass
# Telnet: follow the stream; client keystrokes are echoed by server, so read client->server direction only
tshark -r cap.pcap -qz follow,tcp,ascii,0
```
**Pitfalls:** Telnet passwords are not echoed back, so they appear only in the client-to-server direction; backspaces (0x08/0x7f) edit the text. Count FTP `530` replies for brute-force questions ("how many attempts").
**Sources:** https://www.wireshark.org/docs/dfref/f/ftp.html , https://www.wireshark.org/docs/dfref/s/smtp.html

## HTTP Basic/Digest auth, login forms, cookies and tokens
**When you see:** `Authorization: Basic ...`, `POST /login`, `username=...&password=...`, JWTs (`eyJ...`), session cookies, API keys in headers.
**Try:**
```bash
tshark -r cap.pcap -Y 'http.authorization' -T fields -e ip.src -e http.host -e http.authorization
tshark -r cap.pcap -Y 'http.authbasic' -T fields -e http.authbasic          # already decoded user:pass
tshark -r cap.pcap -Y 'http.request.method=="POST"' -T fields -e http.host -e http.request.uri -e http.file_data
tshark -r cap.pcap -Y 'urlencoded-form' -T fields -e urlencoded-form.key -e urlencoded-form.value
tshark -r cap.pcap -Y 'http.response.code==302 || http.response.code==200' -T fields -e tcp.stream -e http.response.code -e http.location
# JWT decode
echo 'eyJhbGciOi...payload...' | cut -d. -f2 | tr '_-' '/+' | base64 -d 2>/dev/null
```
**Pitfalls:** Brute-force challenges: the correct password is the attempt followed by a different response (302 redirect, Set-Cookie, larger response length). Compare `http.content_length` per attempt. Digest auth needs cracking (`hashcat -m 11400`).
**Sources:** https://xbpt.gitlab.io/ctf/wireshark-tshark-cheatsheet.html , https://hashcat.net/wiki/doku.php?id=example_hashes

## NTLMSSP / NetNTLMv2 from SMB, HTTP, LDAP, RDP -> hashcat 5600
**When you see:** `ntlmssp` packets: NEGOTIATE (type 1), CHALLENGE (type 2, contains 8-byte server challenge), AUTH (type 3, contains user, domain, NTLMv2 response). Common on SMB2 Session Setup, HTTP `WWW-Authenticate: NTLM`, MSSQL, WinRM.
**Try:** Build `USER::DOMAIN:ServerChallenge:NTProofStr:NTLMv2Response_without_first_16_bytes` and crack with mode 5600.
```bash
tshark -r cap.pcap -Y 'ntlmssp.messagetype==0x00000002' -T fields -e tcp.stream -e ntlmssp.ntlmserverchallenge
tshark -r cap.pcap -Y 'ntlmssp.messagetype==0x00000003' -T fields -e tcp.stream \
  -e ntlmssp.auth.username -e ntlmssp.auth.domain -e ntlmssp.ntlmv2_response.ntproofstr -e ntlmssp.ntlmv2_response
```
```python
# build hashcat lines: match challenge and auth by tcp.stream
import subprocess
def q(f, fields):
    o = subprocess.run(["tshark","-r","cap.pcap","-Y",f,"-T","fields"]+sum([["-e",x] for x in fields],[]),capture_output=True,text=True).stdout
    return [l.split("\t") for l in o.strip().splitlines() if l]
ch = {s:c for s,c in q("ntlmssp.messagetype==0x00000002",["tcp.stream","ntlmssp.ntlmserverchallenge"])}
for s,u,d,proof,resp in q("ntlmssp.messagetype==0x00000003",["tcp.stream","ntlmssp.auth.username","ntlmssp.auth.domain","ntlmssp.ntlmv2_response.ntproofstr","ntlmssp.ntlmv2_response"]):
    resp = resp.replace(":","")
    print(f"{u}::{d}:{ch.get(s,'?').replace(':','')}:{proof.replace(':','')}:{resp[32:]}")
```
```bash
hashcat -m 5600 ntlmv2.txt rockyou.txt
john --format=netntlmv2 ntlmv2.txt --wordlist=rockyou.txt
```
**Pitfalls:** The blob is the full NTLMv2 response minus its first 16 bytes (which are the NTProofStr). Match the challenge from the same TCP stream (multiple logins = multiple challenges). Anonymous/NULL sessions have empty user; skip them. NTLMv1 (24-byte response) is mode 5500: `user::domain:LMresp:NTresp:challenge`. Once cracked, the password can decrypt SMB3 encrypted traffic (needs session key; see tls-decryption notes).
**Sources:** https://ctf-8.gitbook.io/vedved , https://0xb0b.gitbook.io/writeups/tryhackme/2024/block , https://github.com/mlgualtieri/NTLMRawUnHide , https://hashcat.net/wiki/doku.php?id=example_hashes

## Kerberos hashes from pcaps (AS-REQ pre-auth, AS-REP roast, TGS-REP kerberoast)
**When you see:** Port 88 traffic; `kerberos.msg_type == 10` (AS-REQ with PA-ENC-TIMESTAMP), `== 11` (AS-REP), `== 13` (TGS-REP); etype 23 (RC4-HMAC), 17/18 (AES128/256).
**Try:** Use Krb5RoastParser or NetworkMiner/BruteShark to format; hashcat modes: AS-REQ etype 23 -> 7500, AS-REQ etype 17 -> 19800, etype 18 -> 19900; AS-REP etype 23 -> 18200; TGS-REP etype 23 -> 13100 (AES 17/18 -> 19600/19700).
```bash
python3 krb5_roast_parser.py cap.pcap as_req    # $krb5pa$18$user$REALM$cipher  -> hashcat -m 19900
python3 krb5_roast_parser.py cap.pcap as_rep    # $krb5asrep$23$user@REALM:chk$data -> -m 18200
python3 krb5_roast_parser.py cap.pcap tgs_rep   # $krb5tgs$23$*user$REALM$spn*$chk$data -> -m 13100
# manual field dump (Wireshark 4.x names; older versions use kerberos.cipher)
tshark -r cap.pcap -Y 'kerberos.msg_type==10' -T fields -e kerberos.CNameString -e kerberos.realm -e kerberos.etype -e kerberos.pA_ENC_TIMESTAMP_cipher
tshark -r cap.pcap -Y 'kerberos.msg_type==11' -T fields -e kerberos.CNameString -e kerberos.realm -e kerberos.encryptedKDCREPData_cipher
hashcat -m 18200 asrep.txt rockyou.txt
```
**Pitfalls:** For RC4 AS-REP / TGS-REP the first 32 hex chars of the cipher are the checksum: `...:` + cipher[:32] + `$` + cipher[32:]. For RC4 AS-REQ (7500) tools move the checksum; prefer a tool over hand formatting. AES modes salt with `REALMusername` (case-sensitive realm uppercase). Kerberos errors `KRB5KDC_ERR_PREAUTH_FAILED` (error code 24) indicate wrong password attempts (password spraying); `KDC_ERR_C_PRINCIPAL_UNKNOWN` (6) indicates user enumeration.
**Sources:** https://github.com/jalvarezz13/Krb5RoastParser , https://netresec.com/?b=19B60AC , https://notes.benheater.com/books/active-directory/page/extracting-kerberos-as-req-pre-auth-hashes-from-pcaps

## SNMP community strings, LDAP simple bind, databases, VNC, RDP
**When you see:** UDP 161/162 (SNMP), 389 (LDAP), 3306 (MySQL), 5432 (PostgreSQL), 1433 (MSSQL), 5900 (VNC), 6379 (Redis), 27017 (MongoDB).
**Try:**
```bash
tshark -r cap.pcap -Y snmp -T fields -e ip.src -e snmp.community | sort -u
tshark -r cap.pcap -Y 'ldap.simple' -T fields -e ldap.name -e ldap.simple
tshark -r cap.pcap -Y 'pgsql.password' -T fields -e pgsql.password      # cleartext or md5
tshark -r cap.pcap -Y 'mysql.login_request' -T fields -e mysql.user -e mysql.passwd -e mysql.salt
tshark -r cap.pcap -Y 'tds.login' -V | grep -i -A1 password              # MSSQL TDS7 login (obfuscated, XOR 0xA5 + nibble swap)
tshark -r cap.pcap -Y 'redis' -T fields -e redis.bulk_string | grep -i -A1 auth
tshark -r cap.pcap -Y 'mysql.query' -T fields -e mysql.query        # SQL queries (SQLi exfil questions)
```
**Pitfalls:** MySQL native password is a challenge-response (mode 11200 `$mysqlna$salt*hash`), not cleartext. VNC auth is DES challenge-response (crack with `vncpwd`/`john` vnc format). MSSQL TDS password (UTF-16LE): the client swapped nibbles then XORed 0xA5, so decode each byte with XOR 0xA5 then swap nibbles: `c=b^0xA5; c=((c<<4)&0xF0)|(c>>4)`.
**Sources:** https://www.wireshark.org/docs/dfref/ , https://hashcat.net/wiki/doku.php?id=example_hashes

## Cracking captured hashes efficiently
**When you see:** Any hash from the above.
**Try:** Identify the mode via the hashcat example hashes page, then wordlist first, rules second.
```bash
hashcat --example-hashes | grep -B2 -A6 -i 'netntlmv2'
hashcat -m 5600 h.txt /usr/share/wordlists/rockyou.txt
hashcat -m 5600 h.txt rockyou.txt -r /usr/share/hashcat/rules/best64.rule
hashcat -m 5600 h.txt --show
john h.txt --wordlist=rockyou.txt && john h.txt --show
```
**Pitfalls:** CTF passwords are almost always in rockyou or derived from challenge text (team name, event name, "hackforgov2026"); build a custom list with `cewl` from provided pages. Check that there is no trailing whitespace/CRLF in the hash file (`dos2unix`).
**Sources:** https://hashcat.net/wiki/doku.php?id=example_hashes
