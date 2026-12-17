---
title: tshark, capinfos, editcap and command-line pcap one-liners
category: forensics
tags: [tshark, capinfos, editcap, mergecap, tcpdump, ngrep, tcpflow, field extraction, -T fields, -qz, statistics, follow stream, export objects, credentials, scapy, pyshark]
sources: [https://www.wireshark.org/docs/man-pages/tshark.html, https://www.wireshark.org/docs/wsug_html_chunked/AppToolstshark.html, https://web.cecs.pdx.edu/~dmcgrath/courses/Su26/netsec/tshark.html, https://xbpt.gitlab.io/ctf/wireshark-tshark-cheatsheet.html, https://hackertarget.com/tshark-tutorial-and-filter-examples, https://sharkfest.wireshark.org/retrospective/sfasia/presentations18/11.pdf, https://burmat.gitbook.io/security/hacking/tools-and-services/tshark]
---
# tshark, capinfos, editcap and command-line pcap one-liners

## File overview: capinfos, protocol hierarchy, conversations
**When you see:** A fresh pcap; questions about capture duration, first/last packet time, packet count, hashes of the pcap.
**Try:**
```bash
capinfos cap.pcap                     # type, packets, first/last time, duration, SHA256
tshark -r cap.pcap -qz io,phs         # protocol hierarchy
tshark -r cap.pcap -qz conv,tcp       # TCP conversations (bytes, duration)
tshark -r cap.pcap -qz conv,ip -qz endpoints,ip
tshark -r cap.pcap -qz http,tree      # HTTP status/methods
tshark -r cap.pcap -qz http_req,tree  # requests by host/URI
tshark -r cap.pcap -qz http_srv,tree
tshark -r cap.pcap -qz dns,tree
tshark -r cap.pcap -qz expert         # expert info summary
tshark -r cap.pcap -qz io,stat,60     # packets per 60s interval (beacon/burst spotting)
tshark -r cap.pcap -qz credentials    # plaintext creds seen (Wireshark 3.x+)
```
**Pitfalls:** `-q` suppresses per-packet output; without it the stats print after thousands of lines. `-z credentials` only knows some protocols (FTP, HTTP basic, POP/IMAP, etc.).
**Sources:** https://www.wireshark.org/docs/man-pages/tshark.html , https://sharkfest.wireshark.org/retrospective/sfasia/presentations18/11.pdf

## Field extraction with -T fields / -e / -E
**When you see:** You need a column of values (IPs, URIs, query names, payloads) to sort, count or decode.
**Try:**
```bash
tshark -r cap.pcap -Y 'http.request' -T fields -e frame.number -e frame.time_epoch -e ip.src -e http.host -e http.request.uri
tshark -r cap.pcap -T fields -E header=y -E separator=, -E quote=d -e ip.src -e ip.dst -e tcp.dstport > out.csv
tshark -r cap.pcap -T fields -E occurrence=f -e ip.src            # first occurrence only (tunnels/ICMP errors)
tshark -r cap.pcap -T fields -E aggregator=' ' -e dns.a           # multi-value join
tshark -r cap.pcap -Y 'tcp.len>0' -T fields -e tcp.payload        # raw TCP payload hex
tshark -r cap.pcap -Y 'udp' -T fields -e udp.payload               # raw UDP payload hex (newer versions)
tshark -r cap.pcap -T fields -e ip.src | sort | uniq -c | sort -rn | head
tshark -r cap.pcap -Y 'tcp.flags.syn==1&&tcp.flags.ack==0' -T fields -e ip.dst -e tcp.dstport | sort -u
tshark -r cap.pcap -T json  -Y 'frame.number==42'                  # full dissection as JSON
tshark -r cap.pcap -V -Y 'frame.number==42'                        # verbose tree
tshark -r cap.pcap -x -Y 'frame.number==42'                        # hex + ASCII dump
tshark -G fields | grep -i 'usbhid'                               # discover field names
```
**Pitfalls:** `-Y` is the display filter (single pass); `-2 -R` is the read filter for two-pass analysis (needed for some reassembly-dependent fields). Use `-n` to disable name resolution for speed and accuracy. Hex fields may print with or without colons depending on version: normalize with `tr -d ':'`.
**Sources:** https://web.cecs.pdx.edu/~dmcgrath/courses/Su26/netsec/tshark.html , https://www.wireshark.org/docs/man-pages/tshark.html

## Following streams and dumping every stream
**When you see:** Many TCP sessions (shells, custom protocols) you want to read or carve.
**Try:**
```bash
tshark -r cap.pcap -qz follow,tcp,ascii,0          # stream 0 as ASCII
tshark -r cap.pcap -qz follow,tcp,hex,5
tshark -r cap.pcap -qz follow,udp,ascii,1
tshark -r cap.pcap -qz follow,http,ascii,3         # decoded HTTP
tshark -r cap.pcap -qz follow,tls,ascii,2 -o tls.keylog_file:keys.log
# loop all TCP streams into files
for s in $(tshark -r cap.pcap -T fields -e tcp.stream | sort -nu); do
  tshark -r cap.pcap -qz follow,tcp,ascii,$s > stream_$s.txt; done
grep -il 'flag\|password' stream_*.txt
# tcpflow: one file per direction, good for carving
tcpflow -r cap.pcap -o flows/ && file flows/*
```
**Pitfalls:** `follow` output has a header and `====` footer; server-to-client lines are tab-indented in ascii mode. For binary carving use `raw` and `xxd -r -p` or tcpflow.
**Sources:** https://www.wireshark.org/docs/man-pages/tshark.html

## Exporting files from the command line
**When you see:** HTTP downloads, SMB copies, TFTP, email.
**Try:**
```bash
tshark -r cap.pcap -q --export-objects http,out/http
tshark -r cap.pcap -q --export-objects smb,out/smb
tshark -r cap.pcap -q --export-objects imf,out/imf
tshark -r cap.pcap -q --export-objects tftp,out/tftp
tshark -r cap.pcap -q --export-objects dicom,out/dicom
ls -la out/*; file out/*/*; md5sum out/*/*; exiftool out/*/* | grep -i -e author -e comment
foremost -i cap.pcap -o carved/        # brute-force carve the whole pcap (last resort)
binwalk -e cap.pcap
```
**Pitfalls:** Exported names may be URL-encoded or `%5c` path chunks; rename before opening. Carving the raw pcap finds files split by packet headers poorly; prefer tcpflow/stream export first.
**Sources:** https://www.wireshark.org/docs/wsug_html_chunked/AppToolstshark.html

## Slicing, merging, converting and fixing captures
**When you see:** Huge pcap, multiple pcaps, pcapng not opening in a tool, or need a time window.
**Try:**
```bash
editcap -F pcap in.pcapng out.pcap                 # pcapng -> pcap (for older tools / scapy)
editcap -c 100000 big.pcap part.pcap               # split by packet count
editcap -A '2024-06-01 10:00:00' -B '2024-06-01 10:30:00' big.pcap window.pcap
editcap -D 5 in.pcap dedup.pcap                    # remove duplicate packets
editcap -r in.pcap out.pcap 100-200                # keep packet range
mergecap -w merged.pcap a.pcap b.pcap
tshark -r big.pcap -Y 'ip.addr==10.0.0.5' -w host.pcap
reordercap in.pcap sorted.pcap                     # sort by timestamp
text2pcap -l 1 hexdump.txt out.pcap                # hexdump back to pcap
```
**Pitfalls:** For corrupted files see disk-forensics / pcap repair notes (pcapfix). `editcap -F pcap` drops pcapng comments; read comments first with `capinfos -K` or `tshark -r x -T fields -e frame.comment`.
**Sources:** https://www.wireshark.org/docs/man-pages/editcap.html

## tcpdump / ngrep quick greps
**When you see:** No GUI, or you want quick ASCII grep across payloads.
**Try:**
```bash
tcpdump -nn -r cap.pcap -A | grep -i -A3 -B3 'pass\|user\|flag'
ngrep -q -I cap.pcap -i 'flag|password' 
ngrep -q -I cap.pcap -W byline 'GET|POST' tcp port 80
strings -n 6 cap.pcap | grep -iE 'flag|ctf|\{.*\}'
```
**Pitfalls:** `strings` misses data split across packets and compressed/encoded bodies; still a valid 10-second first check.
**Sources:** https://www.tcpdump.org/manpages/tcpdump.1.html

## Scripting with scapy / pyshark for custom decoding
**When you see:** Custom protocol, need per-packet logic (ordering by a header counter, XOR keys, reassembly).
**Try:**
```python
from scapy.all import rdpcap, TCP, UDP, IP, Raw
pk = rdpcap("cap.pcap")
data = b"".join(p[Raw].load for p in pk if p.haslayer(TCP) and p[TCP].dport == 4444 and p.haslayer(Raw))
open("c2.bin","wb").write(data)
# XOR-decode with a single-byte key guess
for k in range(256):
    d = bytes(b ^ k for b in data[:64])
    if b"flag" in d.lower() or d[:2] == b"MZ": print(k, d)
```
```python
import pyshark   # uses tshark dissectors, slower but has all field names
for p in pyshark.FileCapture("cap.pcap", display_filter="dns.flags.response==0"):
    print(p.dns.qry_name)
```
**Pitfalls:** scapy `rdpcap` loads everything in RAM; use `PcapReader` for big files. scapy does not reassemble TCP; segments with retransmissions will duplicate data (dedupe by `seq`).
**Sources:** https://scapy.readthedocs.io/en/latest/usage.html , https://github.com/KimiNewt/pyshark
