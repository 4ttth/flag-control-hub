---
title: Wireshark display filters and GUI workflow for CTF pcaps
category: forensics
tags: [wireshark, display filter, capture filter, bpf, follow stream, export objects, statistics, conversations, protocol hierarchy, expert info, decode as, pcap, pcapng, frame contains, matches]
sources: [https://www.wireshark.org/docs/man-pages/wireshark-filter.html, https://www.wireshark.org/docs/wsug_html_chunked/ChWorkBuildDisplayFilterSection.html, https://www.wireshark.org/docs/wsug_html_chunked/ChIOExportSection.html, https://wiki.wireshark.org/DisplayFilters, https://www.wireshark.org/docs/dfref/, https://unit42.paloaltonetworks.com/using-wireshark-display-filter-expressions/, https://www.stationx.net/wireshark-cheat-sheet/]
---
# Wireshark display filters and GUI workflow for CTF pcaps

## First five minutes in Wireshark (triage)
**When you see:** Any .pcap/.pcapng/.cap file.
**Try:** 1) Statistics > Capture File Properties (time span, packet count, comments: flags hide in pcapng comments). 2) Statistics > Protocol Hierarchy. 3) Statistics > Conversations (IPv4/TCP/UDP tabs, sort by Bytes). 4) Statistics > Endpoints. 5) Analyze > Expert Information. 6) File > Export Objects (HTTP, SMB, FTP-DATA, TFTP, IMF, DICOM). 7) Edit > Find Packet (Ctrl+F) > String, "Packet bytes", search `flag`, `CTF`, `{`, the competition prefix.
```text
frame contains "flag"                 # case-sensitive byte search
frame matches "(?i)flag\{"            # regex, case-insensitive
frame contains 66:6c:61:67            # hex bytes "flag"
pkt_comment || frame.comment          # pcapng packet comments (field name depends on version)
```
**Pitfalls:** `contains` is case-sensitive; use `matches "(?i)..."`. Flags may be base64 (`ZmxhZw` = "flag"), hex, or reversed; search those too: `frame contains "ZmxhZ"`.
**Sources:** https://www.wireshark.org/docs/man-pages/wireshark-filter.html , https://wiki.wireshark.org/DisplayFilters

## Display filter syntax essentials
**When you see:** Need to narrow thousands of packets.
**Try:** Operators `==`, `!=`, `>`, `<`, `&&`/`and`, `||`/`or`, `!`/`not`, `contains`, `matches` (PCRE), `in {..}`, slices `[0:4]`, functions `len()`, `lower()`, `upper()`, `count()`, `string()`.
```text
ip.addr == 10.0.0.5                       # either direction
ip.src == 10.0.0.5 && ip.dst == 8.8.8.8
ip.addr == 10.0.0.0/24
!(ip.addr == 10.0.0.5)                    # correct negation (not ip.addr != x)
tcp.port in {80 443 8080 8443}
tcp.port == 4444 || tcp.port == 1337      # common reverse-shell ports
udp && !dns && !mdns && !ssdp && !nbns && !llmnr   # remove broadcast noise
tcp.stream == 7                           # one TCP conversation
udp.stream == 2
frame.len > 1000
tcp.len > 0                               # only segments with payload
data.data                                 # undissected payload exists
eth.src == 00:0c:29:aa:bb:cc
lower(http.user_agent) contains "curl"
http.request.uri matches "\\.(php|aspx|jsp)$"
frame.time >= "2024-06-01 10:00:00" && frame.time <= "2024-06-01 10:05:00"
frame.time_delta_displayed > 1
```
**Pitfalls:** `ip.addr != X` matches packets where either side is not X (almost everything). Use `!(ip.addr == X)`. String comparisons are case-sensitive. Bad field names turn the filter bar red; use the Display Filter Reference (https://www.wireshark.org/docs/dfref/).
**Sources:** https://www.wireshark.org/docs/man-pages/wireshark-filter.html , https://www.wireshark.org/docs/dfref/

## Protocol filter cheat list (CTF-relevant)
**When you see:** You know which protocol is involved and want the interesting packets.
**Try:**
```text
# HTTP
http.request                      http.request.method == "POST"
http.response.code == 200         http.response.code >= 400
http.host contains "evil"         http.authorization          http.cookie
http.content_type contains "application/octet-stream"
http.file_data contains "flag"
# DNS
dns.flags.response == 0           dns.qry.name contains "evil"
dns.qry.type == 16 (TXT)  == 10 (NULL)  == 255 (ANY)  == 28 (AAAA)
dns.flags.rcode == 3 (NXDOMAIN)   len(dns.qry.name) > 50
# TCP behaviour
tcp.flags.syn==1 && tcp.flags.ack==0      # connection attempts / SYN scan
tcp.flags.reset==1                        # closed ports, aborted sessions
tcp.flags == 0x000 (NULL scan)  tcp.flags == 0x029 (Xmas: FIN+PSH+URG)  tcp.flags == 0x001 (FIN scan)
tcp.analysis.retransmission  tcp.analysis.flags
# Credentials / auth
ftp.request.command == "USER" || ftp.request.command == "PASS"
telnet.data      pop.request.command == "PASS"   imap.request contains "LOGIN"
smtp.req.command == "AUTH"       http.authbasic    ntlmssp.messagetype == 0x00000003
kerberos.msg_type == 10 (AS-REQ)  == 11 (AS-REP)  == 13 (TGS-REP)
mysql.passwd    pgsql.password   snmp.community  ldap.simple
# Files / transfers
ftp-data   tftp   smb2.cmd == 5 (Create)  smb2.cmd == 8 (Read)  smb2.cmd == 9 (Write)  smb2.filename
imf   smtp.data.fragment   nfs   http.request.uri contains ".exe"
# TLS
tls.handshake.type == 1 (ClientHello)   tls.handshake.extensions_server_name
tls.handshake.ja3   x509sat.uTF8String   tls.alert_message
# ICMP / ARP / wireless / USB
icmp.type == 8   icmp && data.len > 48   arp.duplicate-address-detected   arp.opcode == 2
wlan.fc.type_subtype == 0x08 (beacon)  eapol  wlan.fc.type_subtype == 0x0c (deauth)
usb.transfer_type == 0x01   usbhid.data   usb.capdata
# ICS / IoT
modbus  modbus.func_code == 6   mqtt.msgtype == 3 (PUBLISH)   mqtt.topic   dnp3   s7comm   bacnet  coap
# VoIP
sip  sip.Method == "INVITE"   rtp   rtpevent (DTMF)
```
**Pitfalls:** Some names changed across versions (`ssl.*` became `tls.*` in 3.0; `pkt_comment` became `frame.comment` in 4.x). If a field does not exist, start typing and let autocomplete show the current names.
**Sources:** https://www.wireshark.org/docs/dfref/ , https://unit42.paloaltonetworks.com/using-wireshark-display-filter-expressions/ , https://www.stationx.net/wireshark-cheat-sheet/

## Follow TCP / UDP / HTTP / TLS stream
**When you see:** A conversation you want to read as text (shell sessions, HTTP requests, FTP control, chat, custom protocols).
**Try:** Right-click > Follow > TCP Stream (Ctrl+Alt+Shift+T), UDP (Ctrl+Alt+Shift+U), TLS (after decryption), HTTP, HTTP/2, QUIC. Use the stream number box to step through streams. "Show data as": ASCII, Hex Dump, C Arrays, Raw, YAML. Pick one direction in the drop-down and "Save as..." Raw to save a transferred file. Use "Find" in the dialog.
```text
tcp.stream eq 12          # filter applied by Follow
```
**Pitfalls:** Raw save of both directions mixes request and response bytes; select only the direction carrying the file. HTTP chunked/gzip bodies are not decoded in the Follow TCP view; use Follow HTTP or Export Objects.
**Sources:** https://www.wireshark.org/docs/wsug_html_chunked/ChAdvFollowStreamSection.html

## Export Objects (HTTP, SMB, FTP-DATA, TFTP, IMF, DICOM)
**When you see:** Downloads/uploads, file shares, emails, TFTP transfers.
**Try:** File > Export Objects > HTTP / SMB / TFTP / IMF / DICOM / FTP-DATA (4.x); filter by content type or name, "Save All". Then `file *`, `exiftool`, `binwalk`, hash the files (`sha256sum`) for IOC questions.
```bash
tshark -r cap.pcap --export-objects http,out_http/
tshark -r cap.pcap --export-objects smb,out_smb/
tshark -r cap.pcap --export-objects tftp,out_tftp/
tshark -r cap.pcap --export-objects imf,out_mail/      # .eml files
tshark -r cap.pcap --export-objects ftp-data,out_ftp/  # Wireshark 4.x+
file out_*/*; sha256sum out_*/*
```
**Pitfalls:** SMB export needs full SMB2 Read/Write responses; partial captures give truncated files. FTP-DATA export only exists in newer versions; otherwise Follow TCP on the data connection (from the PASV/PORT reply) and save Raw. Encoded email attachments (base64 MIME) are inside .eml; extract with `munpack` or Python `email`.
**Sources:** https://www.wireshark.org/docs/wsug_html_chunked/ChIOExportSection.html

## Decode As, non-standard ports, and Heuristic dissectors
**When you see:** HTTP on port 1337 shown as `TCP` / `Data`, TLS on 8443 not decoded, a protocol on an unusual port.
**Try:** Right-click packet > Decode As... > set TCP port to HTTP/TLS/etc. Or enable heuristics in Analyze > Enabled Protocols (e.g. `http_tcp`, `rtp_udp`). tshark equivalent `-d`.
```bash
tshark -r cap.pcap -d tcp.port==1337,http -Y http.request
tshark -r cap.pcap -d udp.port==5004,rtp -Y rtp
tshark -r cap.pcap -o rtp.heuristic_rtp:TRUE -Y rtp
```
**Pitfalls:** RTP over random UDP ports is not decoded unless SIP/SDP is in the capture or heuristics are on.
**Sources:** https://www.wireshark.org/docs/wsug_html_chunked/ChCustProtocolDissectionSection.html

## Columns, coloring and time display for timelines
**When you see:** Questions like "when did the attacker first...", "how long", "what time (UTC)".
**Try:** View > Time Display Format > UTC Date and Time of Day, or "Seconds Since Previous Displayed Packet". Right-click any field > Apply as Column (e.g. `http.host`, `dns.qry.name`, `tcp.stream`). Statistics > HTTP > Requests, Statistics > DNS, Statistics > IO Graph for beaconing.
**Pitfalls:** Wireshark shows local time by default; answers usually expect UTC. Check whether the question wants epoch, UTC or a time zone (Philippines = UTC+8).
**Sources:** https://www.wireshark.org/docs/wsug_html_chunked/ChWorkTimeFormatsSection.html

## Capture filters (BPF) vs display filters
**When you see:** You need to capture live, or pre-filter a huge pcap with tcpdump.
**Try:** BPF syntax is different from display filter syntax.
```bash
tcpdump -r big.pcap -w small.pcap 'host 10.0.0.5 and (tcp port 80 or udp port 53)'
tcpdump -nn -r cap.pcap 'tcp[tcpflags] & (tcp-syn) != 0 and tcp[tcpflags] & tcp-ack == 0'
tcpdump -nn -A -r cap.pcap 'port 21'          # ASCII payload
editcap -A "2024-06-01 10:00:00" -B "2024-06-01 11:00:00" big.pcap slice.pcap
mergecap -w all.pcap a.pcap b.pcap
```
**Pitfalls:** `ip.addr==` is display syntax; `host` is BPF syntax. Mixing them gives errors.
**Sources:** https://www.tcpdump.org/manpages/pcap-filter.7.html
