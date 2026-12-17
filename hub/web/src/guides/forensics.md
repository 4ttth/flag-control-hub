# Forensics

## Network captures (pcap / pcapng)

Start with [Forensics](#/forensics) → **Analyze capture**. It shows protocol hierarchy, conversations, HTTP requests, DNS queries, credentials and exported objects. Then follow interesting streams.

```bash
tshark -r cap.pcap -qz io,phs                         # protocol hierarchy
tshark -r cap.pcap -qz conv,tcp                       # who talked to whom
tshark -r cap.pcap -Y http.request -T fields -e http.host -e http.request.uri
tshark -r cap.pcap --export-objects http,out/         # also smb, tftp, imf
tshark -r cap.pcap -Y dns -T fields -e dns.qry.name   # DNS exfiltration
tshark -r cap.pcap -qz follow,tcp,ascii,0             # stream 0
```

| Look for | Hint |
|---|---|
| Long, random-looking DNS subdomains | Data exfiltrated in DNS labels: concatenate and decode |
| ICMP with payloads | Data hidden in ping packets |
| USB (URB) packets | Keyboard (HID usage IDs) or mouse movements: decode `usb.capdata` |
| TLS you can't read | Look for an `SSLKEYLOGFILE` or private key in the challenge, and load it in Wireshark |
| FTP/Telnet/HTTP Basic | Cleartext credentials |
| SMB/Kerberos | NTLM hashes → `hashcat -m 5600` |

## Memory dumps (volatility3)

```bash
vol -f mem.raw windows.info
vol -f mem.raw windows.pslist / windows.pstree / windows.cmdline
vol -f mem.raw windows.filescan | grep -i flag
vol -f mem.raw windows.dumpfiles --virtaddr <addr>
vol -f mem.raw windows.hashdump            # NTLM → crack
vol -f mem.raw windows.netscan
vol -f mem.raw linux.bash                   # Linux: shell history
```

Also try `strings -el mem.raw | grep -i flag` (UTF-16) and `strings mem.raw | grep -i flag`.

## Disk images

```bash
mmls disk.img                       # partitions
fls -r -o <offset> disk.img         # list files (deleted ones are marked *)
icat -o <offset> disk.img <inode>   # extract a file
foremost -i disk.img -o out/        # carve by signature
testdisk / photorec                 # recover partitions and files
```

Check browser history (SQLite), `.bash_history`, the registry (`NTUSER.DAT`, `SAM`), event logs (`.evtx`), the recycle bin and alternate data streams.

## Documents and files

- **PDF**: `pdfinfo`, `pdftotext`, `qpdf --qdf --object-streams=disable in.pdf out.pdf` to inspect objects, and check for JavaScript, embedded files and incremental updates (older revisions).
- **Office**: it's a ZIP. Unzip it and read `word/document.xml`, `vbaProject.bin` (macros: `olevba`, from `pip install oletools`), and comments.
- **Archives**: password-protected → `zip2john` / `fcrackzip`. Encrypted with a known file inside → `bkcrack` known-plaintext attack.

## Logs

- grep for the attacker's IP, user agents, `../`, `UNION`, `base64`, unusual status codes.
- Timeline: sort by time and find the first suspicious event, then pivot on it.

## Tips

- Keep originals untouched and work on copies under `/ctf/<challenge>/work/`.
- Write the timeline in Live notes as you discover events. It often *is* the answer.
