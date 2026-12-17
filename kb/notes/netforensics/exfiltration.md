---
title: Covert channels and data exfiltration in pcaps (DNS, ICMP, TTL, ARP, HTTP)
category: forensics
tags: [exfiltration, covert channel, dns tunneling, iodine, dnscat2, icmp, ping, ttl, ip.id, arp, base32, base64, hex, tshark, scapy, pcap, network forensics]
sources: [https://s1lver-lining.github.io/sl/network/dns-exfiltration/, https://caseduncan.github.io/posts/dns-exfiltration, https://hackerdna.com/labs/dns-exfil/solution, https://metactf.com/?p=3670, https://ctftime.org/writeup/22713, https://shreethaar.github.io/ctf-writeups/writeups/2025/acectf/hidden-in-the-traffic, https://shreethaar.github.io/ctf-writeups/writeups/2024/PatriotCTF/simple-exfiltration, https://medium.com/@bouss3id.abdelkader/data-exfiltration-using-arp-request-mac-address-ctf-challenge-write-up-4d75a333dc87, https://github.com/iagox86/dnscat2, https://github.com/yarrick/iodine]
---
# Covert channels and data exfiltration in pcaps

## Spotting an exfiltration channel quickly
**When you see:** Protocol Hierarchy dominated by DNS or ICMP; many queries to one odd domain; long random-looking subdomains; pings with large or varying payloads; a single host talking to one external IP at a steady rhythm; challenge text like "data left the network", "leak", "tunnel", "beacon".
**Try:** Statistics > Protocol Hierarchy, then Statistics > Conversations (sort by bytes), then Statistics > Endpoints. Look for the protocol that should be tiny but is not. Compare query-name lengths and payload sizes.
```bash
tshark -r cap.pcap -qz io,phs                      # protocol hierarchy
tshark -r cap.pcap -qz conv,ip                     # who talked to whom, bytes
tshark -r cap.pcap -Y dns -T fields -e dns.qry.name | awk -F. '{print $(NF-1)"."$NF}' | sort | uniq -c | sort -rn | head   # top base domains
tshark -r cap.pcap -Y "dns.qry.name" -T fields -e dns.qry.name | awk '{print length($0)}' | sort -n | uniq -c | tail   # unusually long names
```
**Pitfalls:** The exfil domain is often one level deeper (e.g. `x.data.evil.com`); the top-domain counter above may need `$(NF-2)`. Benign CDN names can also be long; look for high entropy and sequence-like prefixes.
**Sources:** https://s1lver-lining.github.io/sl/network/dns-exfiltration/ , https://caseduncan.github.io/posts/dns-exfiltration

## DNS query-name (subdomain) exfiltration decoding
**When you see:** Queries like `4a6f686e.736d697468.exfil.example.com` or `MZXW6YTBOI.evil.com`; labels of hex (0-9a-f), base32 (A-Z2-7, often uppercase, `=` padding stripped), or base64/base64url (mixed case, `-` `_`).
**Try:** Extract only queries (not responses) in frame order, dedupe while keeping order, strip the base domain, join labels, decode. Identify the encoding from the alphabet. Check the output with `file`.
```bash
# 1. queries only (dns.flags.response==0), keep order, drop duplicates (retransmissions)
tshark -r cap.pcap -Y 'dns.flags.response==0 && dns.qry.name contains "evil.com"' \
  -T fields -e dns.qry.name | awk '!seen[$0]++' > q.txt
# 2. strip base domain and dots
sed 's/\.evil\.com$//' q.txt | tr -d '.\n' > blob.txt
# 3. decode depending on alphabet
xxd -r -p blob.txt > out.bin            # hex
base32 -d blob.txt > out.bin            # base32 (add '=' padding to multiple of 8 if needed)
base64 -d blob.txt > out.bin            # base64; for base64url: tr '_-' '/+' first
file out.bin
```
```python
# scapy version, ordered + dedup
from scapy.all import rdpcap, DNSQR, DNS
seen, parts = set(), []
for p in rdpcap("cap.pcap"):
    if p.haslayer(DNSQR) and p[DNS].qr == 0:
        q = p[DNSQR].qname.decode().rstrip(".")
        if q.endswith("evil.com") and q not in seen:
            seen.add(q); parts.append(q[:-len(".evil.com")].replace(".", ""))
open("out.bin","wb").write(bytes.fromhex("".join(parts)))
```
**Pitfalls:** Each query is often sent twice (A and AAAA, or retries), so dedupe. Some challenges number the chunks (`01-xxxx`, `02-xxxx`) out of order; sort by the counter. Hex needs an even length. Base32 is case-insensitive but `base32 -d` needs uppercase: `tr a-z A-Z`. Data can also be in the answers (TXT records: `-e dns.txt`, CNAME `-e dns.cname`, A record IPs `-e dns.a`), which is the "download" direction.
**Sources:** https://s1lver-lining.github.io/sl/network/dns-exfiltration/ , https://hackerdna.com/labs/dns-exfil/solution , https://metactf.com/?p=3670 , https://ctftime.org/writeup/5210

## DNS answer-side data (TXT / CNAME / A / AAAA records)
**When you see:** Responses with long TXT strings, A records whose octets look like ASCII (e.g. 102.108.97.103 = "flag"), AAAA records with ASCII-looking hex.
**Try:** Pull the answer fields and convert.
```bash
tshark -r cap.pcap -Y 'dns.flags.response==1' -T fields -e dns.txt | tr -d '\n' | base64 -d
tshark -r cap.pcap -Y 'dns.flags.response==1 && dns.a' -T fields -e dns.a | tr ',' '\n' | \
  awk -F. '{printf "%c%c%c%c",$1,$2,$3,$4}'
tshark -r cap.pcap -Y 'dns.aaaa' -T fields -e dns.aaaa | tr -d ':\n' | xxd -r -p
```
**Pitfalls:** AAAA compression drops zero groups (`::`); expand with Python `ipaddress.IPv6Address(x).exploded` before hex decoding.
**Sources:** https://caseduncan.github.io/posts/dns-exfiltration

## DNS tunneling tools: iodine and dnscat2 fingerprints
**When you see:** iodine: queries of type NULL/PRIVATE/TXT/SRV with very long base32/base64/base128 labels; handshake queries starting with characters like `v`, `l`, `y`, `z` followed by many encoded chars; a "topdomain" such as `t1.example.com`. dnscat2: hex-encoded labels (optionally with a `dnscat.` prefix), TXT/CNAME/MX record types, repeated small polls; the payload is a session protocol (SYN/MSG/FIN packets) and may be encrypted by default in newer versions.
**Try:** Extract the labels as in the previous section; for dnscat2 strip the `dnscat.` prefix, hex-decode, then skip the dnscat2 packet header (packet id 2 bytes, type 1 byte, session id 2 bytes, then seq/ack for MSG packets) and concatenate data in seq order. Message types: SYN 0x00, MSG 0x01, FIN 0x02, ENC 0x03, PING 0xFF. If you see ENC (0x03) packets the session used ECDH + Salsa20 encryption, which a passive capture cannot break; CTF versions usually run with `--no-encryption`, giving readable shell commands in MSG data. A/AAAA responses carry raw bytes with a 1-byte sequence number per answer.
```bash
tshark -r cap.pcap -Y 'dns.qry.type==10 || dns.qry.type==16' -T fields -e dns.qry.type -e dns.qry.name | head   # NULL / TXT
tshark -r cap.pcap -Y 'dns.flags.response==0' -T fields -e dns.qry.name | \
  sed -e 's/^dnscat\.//' -e 's/\.evil\.com$//' | tr -d '.' | awk '!s[$0]++' > hex.txt
python3 - <<'EOF'
import binascii
out=b""
for l in open("hex.txt"):
    b=binascii.unhexlify(l.strip())
    if len(b)>9 and b[2]==1:          # MSG packet type 0x01
        out+=b[9:]                     # 2 id + 1 type + 2 session + 2 seq + 2 ack
open("dnscat_stream.bin","wb").write(out)
EOF
strings dnscat_stream.bin | head; binwalk dnscat_stream.bin
```
**Pitfalls:** Client-to-server and server-to-client data are interleaved; separate queries (client data) from responses (server data). iodine downstream uses raw/base128 encodings with a non-standard alphabet; prefer documented decoders or search for the challenge-specific script. Header offsets above are a starting point; verify against the dnscat2 protocol doc.
**Sources:** https://github.com/iagox86/dnscat2/blob/master/doc/protocol.md , https://github.com/yarrick/iodine , https://s1lver-lining.github.io/sl/network/dns-exfiltration/

## ICMP payload exfiltration (ping tunnel, ptunnel, icmpsh)
**When you see:** Echo requests (type 8) with payloads other than the usual `abcdefghij...` (Windows) or incrementing bytes plus timestamp (Linux); varying frame lengths; magic bytes such as `89 50 4E 47` (PNG), `PK` (zip), `%PDF` inside ICMP data.
**Try:** Filter requests from the suspect host and dump `data.data` as hex, then reverse.
```bash
tshark -r cap.pcap -Y 'icmp.type==8' -T fields -e data.data | xxd -r -p > icmp.bin; file icmp.bin
tshark -r cap.pcap -Y 'icmp && ip.src==10.0.0.5' -T fields -e data.data | tr -d '\n' | xxd -r -p > out.bin
# Linux ping: the first 8-16 bytes are a timestamp; strip a fixed prefix per packet
tshark -r cap.pcap -Y 'icmp.type==8' -T fields -e data.data | cut -c17- | xxd -r -p > out.bin
# only one new byte per packet (last byte, or first byte)
tshark -r cap.pcap -Y 'icmp.type==8' -T fields -e data.data | awk '{printf "%s", substr($0,1,2)}' | xxd -r -p
```
**Pitfalls:** Replies (type 0) echo the same payload; take only requests or you will duplicate every chunk. Look at `icmp.seq` ordering. If `data.data` is empty the dissector may call it `icmp.data` or the payload may be in a sub-dissector; try `-e icmp.data` or Export Packet Bytes.
**Sources:** https://ctftime.org/writeup/22713 , https://shreethaar.github.io/ctf-writeups/writeups/2025/acectf/hidden-in-the-traffic , https://cristi075.github.io/TenableCTF-2022-Data-Exfil-(Forensics)

## Header-field covert channels (TTL, IP ID, TCP seq, ports, window, length)
**When you see:** Payload is empty or boring, but a header value varies in the printable range 32-126: `ip.ttl`, `ip.id`, `tcp.srcport`, `tcp.window_size_value`, `udp.length`, `icmp.seq`, `frame.len`, DNS transaction id `dns.id`, or TCP flags combinations.
**Try:** Dump the candidate field per packet and convert each value to a character; try both the value and value minus a base (e.g. length minus 42).
```bash
tshark -r cap.pcap -Y icmp -T fields -e ip.ttl | awk '{printf "%c",$1}'; echo
tshark -r cap.pcap -Y 'ip.src==10.0.0.5' -T fields -e ip.id | awk '{printf "%c", strtonum($1)}'
tshark -r cap.pcap -Y 'tcp.flags.syn==1 && tcp.flags.ack==0' -T fields -e tcp.dstport | awk '{printf "%c",$1}'   # port-knock / SYN-scan encoding
tshark -r cap.pcap -Y udp -T fields -e frame.len | awk '{printf "%c",$1-42}'
```
**Pitfalls:** `ip.id` and `dns.id` print as hex (`0x0041`) by default; gawk `strtonum` handles `0x`. Two bytes per field means high byte and low byte can each be a character. Timing channels (inter-packet delay) encode bits as short/long gaps: use `-e frame.time_delta_displayed`.
**Sources:** https://shreethaar.github.io/ctf-writeups/writeups/2024/PatriotCTF/simple-exfiltration , https://ctftime.org/writeup/33623

## ARP and Layer-2 exfiltration (MAC addresses, padding)
**When you see:** Floods of ARP requests with strange sender MACs, gratuitous ARPs, Ethernet trailer/padding bytes that are not zero.
**Try:** Extract MACs or trailer bytes and hex-decode.
```bash
tshark -r cap.pcap -Y arp -T fields -e arp.src.hw_mac | tr -d ':\n' | xxd -r -p
tshark -r cap.pcap -Y 'eth.trailer' -T fields -e eth.trailer | tr -d ':\n' | xxd -r -p
tshark -r cap.pcap -Y 'eth.padding' -T fields -e eth.padding
```
**Pitfalls:** The first 3 bytes of a MAC may be a fixed OUI; only the last 3 bytes may carry data.
**Sources:** https://medium.com/@bouss3id.abdelkader/data-exfiltration-using-arp-request-mac-address-ctf-challenge-write-up-4d75a333dc87

## HTTP / HTTPS exfiltration (POST bodies, cookies, headers, URL params)
**When you see:** Many POSTs to one path, base64 in `Cookie`, `User-Agent`, `X-*` headers, or query strings like `?d=...&i=3`.
**Try:** Dump the field across requests in order and decode; Export Objects > HTTP for full bodies.
```bash
tshark -r cap.pcap -Y 'http.request' -T fields -e frame.number -e http.request.method -e http.host -e http.request.uri -e http.user_agent -e http.cookie
tshark -r cap.pcap -Y 'http.request.method=="POST"' -T fields -e http.file_data | xxd -r -p   # body as hex in newer tshark
tshark -r cap.pcap -Y 'http.request' -T fields -e http.request.uri.query.parameter
tshark -r cap.pcap --export-objects http,outdir/
```
**Pitfalls:** In tshark 3.x+ `http.file_data` may print as hex or text depending on version; check before decoding. URL-decode (`python3 -c "import urllib.parse,sys;print(urllib.parse.unquote(sys.stdin.read()))"`) before base64.
**Sources:** https://www.wireshark.org/docs/man-pages/tshark.html

## Other UDP/TCP protocols as tunnels (NTP, SNMP, syslog, raw TCP)
**When you see:** NTP packets with odd payload lengths, SNMP set-requests with long OCTET STRINGs, syslog lines carrying base64, raw TCP on high ports with a text protocol.
**Try:** Follow UDP/TCP stream (Ctrl+Alt+Shift+U / T), switch "Show data as" to Raw, save. Or use tshark follow.
```bash
tshark -r cap.pcap -qz follow,tcp,raw,0 | tail -n +7 | head -n -1 | tr -d '\n\t' | xxd -r -p > s0.bin
tshark -r cap.pcap -qz follow,udp,ascii,3
tshark -r cap.pcap -Y snmp -T fields -e snmp.value.octets
```
**Pitfalls:** `follow,tcp,raw` output has header/footer lines and tab-indented server side; trim them before decoding.
**Sources:** https://www.wireshark.org/docs/man-pages/tshark.html
