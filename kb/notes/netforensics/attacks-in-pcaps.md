---
title: Detecting attacks in pcaps (port scans, brute force, ARP spoofing, DoS, web attacks, reverse shells, C2 beacons, lateral movement) plus Zeek and Snort/Suricata
category: forensics
tags: [nmap, port scan, syn scan, connect scan, udp scan, xmas, null, fin, brute force, arp spoofing, mitm, dos, syn flood, sqlmap, sql injection, webshell, reverse shell, c2, beacon, cobalt strike, metasploit, meterpreter, jitter, ja3, rita, zeek, bro, conn.log, zeek-cut, snort, suricata, rules, eve.json, lateral movement, psexec, smb, winrm, dcsync]
sources: [https://nmap.org/book/scan-methods.html, https://nmap.org/book/man-port-scanning-techniques.html, https://leanpub.com/read/practical-wireshark/chapter-15-detecting-reconnaissance-and-port-scans, https://mooolight.github.io/Wireshark-Traffic-Analysis/, https://docs.zeek.org/en/current/quickstart, https://isc.sans.edu/diary/29530, https://docs.suricata.io/en/latest/rules/intro.html, https://www.activecountermeasures.com/?p=14859, https://thedfirreport.com/2022/01/24/cobalt-strike-a-defenders-guide-part-2/, https://github.com/activecm/rita, https://www.malware-traffic-analysis.net/]
---
# Detecting attacks in pcaps

## Port scan detection and scan-type identification (nmap)
**When you see:** One source hitting many destination ports in seconds; many RSTs; "what ports were open", "what scan type", "which IP scanned".
**Try:** Find scanner and targets, then classify. SYN scan (-sS): SYN, then RST from scanner after SYN/ACK (half-open), window often 1024, no options except MSS. Connect scan (-sT): full handshake then RST/ACK, normal OS window/options. UDP scan (-sU): empty UDP probes; closed ports answer ICMP type 3 code 3. NULL (flags 0x000), FIN (0x001), Xmas (FIN+PSH+URG 0x029), ACK scan (0x010 only). Open ports = SYN/ACK replies.
```bash
# scanner: who sent the most SYNs to distinct ports
tshark -r cap.pcap -Y 'tcp.flags.syn==1 && tcp.flags.ack==0' -T fields -e ip.src -e tcp.dstport | sort -u | cut -f1 | uniq -c | sort -rn | head
# open ports on target (SYN/ACK from target)
tshark -r cap.pcap -Y 'tcp.flags.syn==1 && tcp.flags.ack==1 && ip.src==10.0.0.20' -T fields -e tcp.srcport | sort -nu
# closed UDP ports
tshark -r cap.pcap -Y 'icmp.type==3 && icmp.code==3' -T fields -e ip.src -e udp.dstport | sort -u
```
Wireshark: `tcp.flags.syn==1 && tcp.flags.ack==0 && tcp.window_size<=1024` (SYN scan heuristic), `tcp.flags==0x000`, `tcp.flags==0x029`, `tcp.flags==0x001`, Statistics > Conversations > TCP (many 1-2 packet conversations).
**Pitfalls:** The window-size heuristic is not definitive; confirm with "RST from scanner right after SYN/ACK" (SYN scan) vs "ACK then RST/ACK" (connect scan). Version detection (-sV) creates full connections with probes like `GET / HTTP/1.0`, and nmap NSE uses User-Agent `Mozilla/5.0 (compatible; Nmap Scripting Engine...)`.
**Sources:** https://nmap.org/book/man-port-scanning-techniques.html , https://mooolight.github.io/Wireshark-Traffic-Analysis/ , https://leanpub.com/read/practical-wireshark/chapter-15-detecting-reconnaissance-and-port-scans

## Brute force and password spraying (SSH, FTP, HTTP login, RDP, SMB, Kerberos)
**When you see:** Many short sessions from one IP to 21/22/80/443/3389/445; repeated `530 Login incorrect`; many POSTs to `/login`; many Kerberos AS-REQ with error 24.
**Try:** Count attempts, find the successful one (different response), find the time window.
```bash
tshark -r cap.pcap -Y 'ftp.response.code==530' | wc -l
tshark -r cap.pcap -Y 'ftp.response.code==230' -T fields -e frame.time -e ip.dst      # success
tshark -r cap.pcap -Y 'http.request.method=="POST" && http.request.uri contains "login"' -T fields -e ip.src | sort | uniq -c
tshark -r cap.pcap -Y 'http.response' -T fields -e tcp.stream -e http.response.code -e http.content_length | sort -k3 -n | uniq -c -f2   # odd-size response = success
tshark -r cap.pcap -Y 'kerberos.error_code==24' -T fields -e kerberos.CNameString | sort | uniq -c   # wrong pre-auth password
tshark -r cap.pcap -Y 'smb2.nt_status==0xc000006d' | wc -l                                      # STATUS_LOGON_FAILURE
tshark -r cap.pcap -qz conv,tcp | awk '$3 ~ /:22$/' | wc -l
```
**Pitfalls:** Hydra/medusa user agents appear in HTTP (e.g. `Mozilla/5.0 (Hydra)`). With SSH you cannot see passwords; success is usually the long session with many more bytes.
**Sources:** https://www.wireshark.org/docs/dfref/

## ARP spoofing / MITM, DHCP rogue server, DNS spoofing
**When you see:** Two MACs claiming the same IP, gratuitous ARP replies flood, Wireshark expert "duplicate use of IP detected", traffic for the gateway flowing through a workstation MAC.
**Try:**
```bash
tshark -r cap.pcap -Y 'arp.duplicate-address-detected || arp.duplicate-address-frame'
tshark -r cap.pcap -Y 'arp.opcode==2' -T fields -e arp.src.proto_ipv4 -e arp.src.hw_mac | sort | uniq -c
tshark -r cap.pcap -Y 'dhcp.option.dhcp==2' -T fields -e ip.src -e eth.src -e dhcp.option.router     # DHCP offers: rogue server?
tshark -r cap.pcap -Y 'dns.flags.response==1' -T fields -e dns.id -e dns.qry.name -e dns.a | sort | uniq -c   # duplicate answers with different IPs
```
**Pitfalls:** The attacker MAC is the one that maps to multiple IPs (usually the gateway IP plus its own). Older field name `bootp` instead of `dhcp`.
**Sources:** https://www.wireshark.org/docs/dfref/a/arp.html

## Denial of service (SYN flood, UDP flood, ICMP flood, slowloris, amplification)
**When you see:** Huge packet counts in a short time; many SYNs without ACK from spoofed sources; DNS/NTP/memcached responses much bigger than requests.
**Try:**
```bash
tshark -r cap.pcap -qz io,stat,1,'COUNT(tcp.flags.syn)tcp.flags.syn==1&&tcp.flags.ack==0'
tshark -r cap.pcap -Y 'tcp.flags.syn==1 && tcp.flags.ack==0' -T fields -e ip.dst -e tcp.dstport | sort | uniq -c | sort -rn | head
tshark -r cap.pcap -Y 'dns.qry.type==255 || ntp.priv.reqcode==42' -T fields -e ip.src -e ip.dst | sort | uniq -c   # ANY / monlist amplification
```
**Pitfalls:** Victim = destination of flood; in reflection attacks the victim is the spoofed source of the small requests.
**Sources:** https://www.wireshark.org/docs/wsug_html_chunked/ChStatIOGraphs.html

## Web attacks in HTTP traffic (SQLi, XSS, LFI, command injection, upload, webshell, scanners)
**When you see:** URIs with `' OR 1=1`, `UNION SELECT`, `../../etc/passwd`, `<script>`, `;id`, `cmd=`, `.php` uploads; user agents `sqlmap`, `Nikto`, `gobuster`, `dirbuster`, `wfuzz`, `ffuf`, `Nmap Scripting Engine`.
**Try:**
```bash
tshark -r cap.pcap -Y http.request -T fields -e http.user_agent | sort | uniq -c | sort -rn
tshark -r cap.pcap -Y 'http.request' -T fields -e frame.time -e ip.src -e http.request.full_uri | grep -iE "union|select|sleep\(|%27|\.\./|<script|cmd=|exec|passwd|whoami"
tshark -r cap.pcap -Y 'http.request.method=="POST" && http.content_type contains "multipart"' -T fields -e http.request.uri -e mime_multipart.header.content-disposition
tshark -r cap.pcap -Y 'http.response.code==404' | wc -l        # directory brute force volume
# decode URL-encoded payloads
tshark -r cap.pcap -Y http.request -T fields -e http.request.uri | python3 -c "import sys,urllib.parse as u;[print(u.unquote_plus(l.strip())) for l in sys.stdin]"
```
**Pitfalls:** Blind SQLi (boolean/time) exfil: reconstruct the extracted data from the condition that returned "true" (different length) or delayed responses; sqlmap requests like `ASCII(SUBSTRING((SELECT ...),5,1))>64` let you rebuild each character by binary search: the final value per position is where `>N` flips. Webshell traffic: look for POSTs to a newly uploaded file with base64/encoded parameters (China Chopper `z0=`, Godzilla/Behinder encrypted bodies).
**Sources:** https://www.malware-traffic-analysis.net/

## Reverse shells and plaintext command-and-control sessions
**When you see:** Victim initiates a connection to a high port (4444, 1337, 9001, 8080) and the stream contains shell prompts, `whoami`, `id`, `uname -a`, PowerShell; or nc/socat sessions.
**Try:**
```bash
tshark -r cap.pcap -Y 'tcp.port in {4444 1337 9001 31337 5555 6666}' -qz conv,tcp
tshark -r cap.pcap -Y 'frame contains "whoami" || frame contains "/bin/sh" || frame contains "powershell"' -T fields -e tcp.stream | sort -u
tshark -r cap.pcap -qz follow,tcp,ascii,<stream>
# PowerShell -EncodedCommand is base64 UTF-16LE
echo 'SQBFAFgA...' | base64 -d | iconv -f utf-16le -t utf-8
```
**Pitfalls:** Meterpreter / Cobalt Strike payloads are encrypted; you answer with IP, port, timestamps, stager URI, or file hashes. A staged Meterpreter download over HTTP shows a large binary response after a short 4-char URI (checksum8 URIs).
**Sources:** https://thedfirreport.com/2022/01/24/cobalt-strike-a-defenders-guide-part-2/

## C2 beaconing detection (regular intervals, jitter, JA3, URIs)
**When you see:** One internal host contacting one external IP/domain at a near-constant interval, small similar-size requests, odd user agents, long-lived low-volume connections; DNS beacons (periodic TXT queries).
**Try:** Compute inter-arrival times per (src,dst) pair; low variance = beacon. Check URIs, User-Agent, JA3, certificate subject. Zeek + RITA scores beacons automatically.
```bash
tshark -r cap.pcap -Y 'ip.src==10.0.0.5 && ip.dst==203.0.113.9 && tcp.flags.syn==1 && tcp.flags.ack==0' -T fields -e frame.time_epoch | \
  awk 'NR>1{print $1-p} {p=$1}' | sort -n | uniq -c | sort -rn | head      # most common gaps
tshark -r cap.pcap -Y http.request -T fields -e ip.dst -e http.host -e http.request.uri -e http.user_agent | sort | uniq -c | sort -rn | head
zeek -C -r cap.pcap && rita import --logs . --database ctf && rita view ctf    # RITA v5 syntax; older: rita show-beacons
```
**Pitfalls:** Jitter (e.g. 20-30%) blurs intervals; look at the histogram, not exact equality. Default Cobalt Strike self-signed cert/JA3 values are well known but easily changed; malleable profiles mimic legit sites (e.g. jquery URIs). Mention IOC answers in the exact format asked (IP vs domain vs URL).
**Sources:** https://www.activecountermeasures.com/?p=14859 , https://github.com/activecm/rita , https://thedfirreport.com/2022/01/24/cobalt-strike-a-defenders-guide-part-2/

## Windows lateral movement and AD attacks on the wire (PsExec, WMI, WinRM, DCSync, RDP)
**When you see:** SMB to `ADMIN$`/`IPC$` with a `.exe` written and a service created via `svcctl` (PsExec); DCERPC `IWbemServices` (WMI); HTTP 5985/5986 `/wsman` (WinRM); DRSUAPI `DsGetNCChanges` (DCSync); `samr`/`lsarpc` enumeration.
**Try:**
```bash
tshark -r cap.pcap -Y 'smb2.tree contains "ADMIN$" || smb2.tree contains "C$"' -T fields -e ip.src -e ip.dst -e smb2.tree
tshark -r cap.pcap -Y 'smb2.filename' -T fields -e ip.src -e smb2.filename | sort -u
tshark -r cap.pcap -Y 'svcctl' -T fields -e svcctl.service_name -e svcctl.binary_path_name    # CreateServiceW
tshark -r cap.pcap -Y 'drsuapi.opnum==3'                                                    # DsGetNCChanges = DCSync
tshark -r cap.pcap -Y 'tcp.port==5985 && http.request' -T fields -e http.request.uri
```
**Pitfalls:** SMB3 encryption hides filenames; see tls-decryption notes. Field names vary across versions (`svcctl.*` may show as `dcerpc` with opnum 12 CreateServiceW).
**Sources:** https://www.wireshark.org/docs/dfref/s/svcctl.html , https://www.malware-traffic-analysis.net/

## Zeek (Bro) for fast pcap summarization
**When you see:** Big pcaps, need tables of connections, DNS, HTTP, files, SSL with timestamps.
**Try:** Run zeek offline, then slice logs with zeek-cut.
```bash
zeek -C -r cap.pcap                      # -C ignore checksum errors; writes conn.log dns.log http.log files.log ssl.log x509.log weird.log notice.log
zeek -C -r cap.pcap LogAscii::use_json=T
cat conn.log | zeek-cut -d ts id.orig_h id.resp_h id.resp_p proto service duration orig_bytes resp_bytes | sort -k9 -n | tail
cat dns.log | zeek-cut query qtype_name answers | sort | uniq -c | sort -rn | head
cat http.log | zeek-cut -d ts id.orig_h host uri user_agent status_code | less
cat files.log | zeek-cut mime_type filename md5 sha1 | sort -u
cat ssl.log | zeek-cut server_name ja3 subject | sort | uniq -c
zeek -C -r cap.pcap /opt/zeek/share/zeek/policy/frameworks/files/extract-all-files.zeek   # writes extract_files/
```
**Pitfalls:** Without `-C`, offloaded checksums (common in captures from the capturing host) make Zeek drop traffic. `uid` links rows across logs. Hashes in files.log need `policy/frameworks/files/hash-all-files` loaded (default in local.zeek).
**Sources:** https://docs.zeek.org/en/current/quickstart , https://isc.sans.edu/diary/29530

## Snort / Suricata rules: reading, writing, running against a pcap
**When you see:** Questions like "write a rule that detects X", "which rule fired", "what SID", or a provided rules file and pcap.
**Try:** Rule anatomy: `action proto src_ip src_port -> dst_ip dst_port (options;)`. Key options: `msg`, `content` (with `nocase`, `offset`, `depth`, `distance`, `within`), `pcre`, `flow:established,to_server`, `http.uri` / `http_uri`, `dns.query`, `threshold`, `sid`, `rev`, `classtype`.
```text
alert tcp any any -> any 4444 (msg:"Possible reverse shell port"; flow:established; sid:1000001; rev:1;)
alert http any any -> any any (msg:"sqlmap UA"; http.user_agent; content:"sqlmap"; nocase; sid:1000002; rev:1;)
alert dns any any -> any any (msg:"Long DNS query"; dns.query; pcre:"/^[a-z0-9]{40,}\./i"; sid:1000003; rev:1;)
alert icmp any any -> any any (msg:"Large ICMP"; dsize:>100; sid:1000004; rev:1;)
alert tcp any any -> any any (msg:"Flag in cleartext"; content:"flag{"; nocase; sid:1000005; rev:1;)
```
```bash
suricata -r cap.pcap -S my.rules -l out/ -k none && cat out/fast.log
jq -r 'select(.event_type=="alert") | [.timestamp,.src_ip,.dest_ip,.alert.signature_id,.alert.signature] | @tsv' out/eve.json
snort -c /etc/snort/snort.conf -r cap.pcap -A console -q        # Snort 2
snort -T -c snort.conf                                          # syntax test
snort -r cap.pcap -R my.rules -A alert_fast                    # Snort 3
```
**Pitfalls:** `-k none` disables checksum validation (otherwise many pcaps produce no alerts). Escape `;` `"` `\` inside content with backslash or use hex `|3b|`. Suricata uses sticky buffers (`http.uri; content:...`) while Snort 2 uses modifiers after content (`content:"x"; http_uri;`).
**Sources:** https://docs.suricata.io/en/latest/rules/intro.html , https://www.rapid7.com/fundamentals/snort-rules/
