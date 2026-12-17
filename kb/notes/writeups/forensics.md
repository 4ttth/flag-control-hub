---
title: Writeups: Network Forensics & Security (plus disk/memory DFIR)
category: writeups
tags: [forensics, network-forensics, pcap, wireshark, tshark, volatility, memory-dump, dfir, usb-hid, icmp-exfil, smb, ntlm, tls-keylog, wifi, aircrack-ng, autopsy, mft, ad1, e01, powershell, macro, rdp-cache, sstv]
sources: [https://warlocksmurf.github.io/, https://github.com/warlocksmurf/warlocksmurf.github.io]
---
# Writeups: Network Forensics & Security

Index of past CTF writeups for PCAP analysis, network protocols, and host/memory DFIR.
Search tip: grep the **Technique keywords** line for a protocol (ICMP, SMB, DNS, USB), a tool (tshark, Volatility) or a file type (pcap, E01, AD1).

## Wargames.MY 2024 — I Cant Manipulate People (forensics)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2024
**Technique keywords:** pcap, ICMP, ping data field, tshark, python, data exfiltration, byte-per-packet
**Key trick (own words, 2-4 lines):** Challenge name spells ICMP. Each echo request carries one flag character in its payload. Pull the data field with tshark (`-T fields -e data`) and hex-decode in order. If the title hints at a protocol, filter on that protocol first.

## Wargames.MY 2024 — Oh Man (forensics)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2024
**Technique keywords:** pcap, SMB2/SMB3 encrypted, NTLMSSP, NTLMv2 hash, hashcat, session key, random session key, LSASS minidump, Wireshark NTLMSSP password preference
**Key trick (own words, 2-4 lines):** The SMB3 traffic is encrypted, but the NTLM auth exchange is in the clear. Build the NTLMv2 hash from the challenge/response fields and crack it. Then compute the session key (or give Wireshark the NT password) so it can decrypt SMB and export the files.

## Wargames.MY 2024 — Tricky Malware (forensics)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2024
**Technique keywords:** memory dump, pcap, Volatility 3, procdump, PyInstaller, pyinstxtractor, pycdc, Pastebin
**Key trick (own words, 2-4 lines):** Volatility shows a dropped exe that turns out to be a PyInstaller bundle. Extract it, decompile the .pyc, and the source points to a paste URL. When one exe has several instances, check each.

## Wargames.MY 2024 — Unwanted Meow (forensics)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2024
**Technique keywords:** JPEG repair, junk bytes, hex editor, python byte replace, file carving
**Key trick (own words, 2-4 lines):** The string "meow" has been repeatedly inserted into a JPEG and corrupts it. Strip every occurrence (sometimes more than one pass is needed) and the image renders. Look for a repeated ASCII token sitting in the middle of binary data.

## Wargames.MY 2023 — Compromised (forensics)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2023
**Technique keywords:** Windows triage artifacts, magic bytes, file signature mismatch, password-protected ZIP, RDP bitmap cache, bmc-tools
**Key trick (own words, 2-4 lines):** The "image" on the Desktop is really a ZIP, which its magic bytes give away. Its password is visible in RDP bitmap cache tiles that you rebuild with bmc-tools. Always run `file` on suspicious artifacts.

## Wargames.MY 2023 — See You (forensics)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2023
**Technique keywords:** pcap, UDP, port-number covert channel, destination port encoding, tshark, python, exfiltration to internal host
**Key trick (own words, 2-4 lines):** Find the internal host that sends the most packets. Its UDP packets carry no useful payload. The data is in the destination port numbers: subtract a constant offset (30000) and read the results as characters. When payloads are empty, check ports, TTL, IP ID and lengths.

## GOH CTF 2023 — The realm of Eerie Area (forensics)
**Link:** https://warlocksmurf.github.io/posts/gohctf2023
**Technique keywords:** pcap, HTTP GET, Base58, URL decoding, file-hosting link, Wireshark export objects
**Key trick (own words, 2-4 lines):** A strange GET path in the HTTP traffic is Base58. Decoded, it gives a link to a file-sharing site holding the next stage. When CyberChef's Base64 fails on alphanumeric-only junk, try Base58 or Base62.

## rENTAS CTF 2024 — Last Hope (networking)
**Link:** https://warlocksmurf.github.io/posts/rentasctf2024
**Technique keywords:** 802.11, WPA handshake, EAPOL, aircrack-ng, rockyou, wireless pcap
**Key trick (own words, 2-4 lines):** The capture holds WPA EAPOL frames, and the flag is the Wi-Fi passphrase. Run aircrack-ng with rockyou against the BSSID. Beacon/EAPOL frames in a pcap should make you think of a handshake crack right away.

## rENTAS CTF 2024 Finals — I Hope You Have The Software (networking)
**Link:** https://warlocksmurf.github.io/posts/rentasctf2024final
**Technique keywords:** Cisco Packet Tracer, .pkt file, server config, overlapping devices, HTTP service index.html
**Key trick (own words, 2-4 lines):** Open the .pkt in Packet Tracer. Several servers are stacked on top of each other in the topology. Check each server's services tab and one of them has a web page holding the flag. Expect CCNA-style files in PH/SEA networking categories.

## rENTAS CTF 2024 Finals — Hidden zombie (forensics)
**Link:** https://warlocksmurf.github.io/posts/rentasctf2024final
**Technique keywords:** PNG, IHDR CRC error, pngcheck, width/height fix, 010 Editor, zlib
**Key trick (own words, 2-4 lines):** pngcheck reports a CRC mismatch on IHDR, so the dimensions were changed. Brute-force the width/height that matches the stored CRC to get the full image back.

## IBOH CTF 2024 — New Hire (forensics)
**Link:** https://warlocksmurf.github.io/posts/ibohctf2024
**Technique keywords:** Active Directory, BloodHound JSON, Groups.xml, GPP cpassword, gpp-decrypt, base64
**Key trick (own words, 2-4 lines):** Output from an AD enumeration tool hides one part as base64 in a user's description field. Another sits in GPP Groups.xml as a cpassword, which decrypts with the published Microsoft AES key (gpp-decrypt).

## IBOH CTF 2024 — SCP 6.0 (forensics)
**Link:** https://warlocksmurf.github.io/posts/ibohctf2024
**Technique keywords:** pcap, SSLKEYLOGFILE, TLS decryption, RDP, RDP replay, pyrdp, Wireshark (Pre)-Master-Secret log
**Key trick (own words, 2-4 lines):** Load the supplied key log into Wireshark (TLS settings) to decrypt the traffic and expose an RDP session. Convert it with pyrdp so you can replay it and watch what was typed or shown. A key log file plus a pcap means: decrypt first.

## IBOH CTF 2024 — Fallout (forensics)
**Link:** https://warlocksmurf.github.io/posts/ibohctf2024
**Technique keywords:** E01, Linux disk image, persistence, systemd service, cron, wiped bash_history, openssl exfil script
**Key trick (own words, 2-4 lines):** The bash history was cleared, so look at Linux persistence spots instead: systemd units, cron, rc scripts and profile files. A planted script shows the exfil method and the encryption key.

## IBOH CTF 2024 — Malmon (forensics)
**Link:** https://warlocksmurf.github.io/posts/ibohctf2024
**Technique keywords:** memory dump, Volatility, PowerShell ransomware, procdump, strings, encrypted files, key recovery
**Key trick (own words, 2-4 lines):** Dump the process that launched PowerShell and run strings on it. That recovers the encryption script and its key, which then decrypts the supplied files.

## CYDES 2025 ICS Cyber Siege — Initial vector / PrivEsc / Persistent (forensics)
**Link:** https://warlocksmurf.github.io/posts/cydesctf2025
**Technique keywords:** Linux disk image, WordPress, auth.log brute force, PHP reverse shell, DirtyPipe CVE-2022-0847, gcc, webshell in theme.php, Pastebin
**Key trick (own words, 2-4 lines):** Build the timeline from /var/log/auth.log: a brute force, then a hidden PHP reverse shell. Nearby commands show gcc being used to compile DirtyPipe. Persistence is a webshell planted in a WordPress theme file. Check wp-content/themes for modified PHP.

## IrisCTF 2024 — Where's skat? (networking)
**Link:** https://warlocksmurf.github.io/posts/irisctf2024
**Technique keywords:** wireless pcap, SSID, probe requests, BSSID geolocation, WiGLE, metro station
**Key trick (own words, 2-4 lines):** Nearby SSIDs and BSSIDs in 802.11 frames place the device geographically. Look up the BSSIDs on WiGLE to find the metro station. This is OSINT carried out inside a pcap.

## IrisCTF 2024 — Not Just Media (forensics)
**Link:** https://warlocksmurf.github.io/posts/irisctf2024
**Technique keywords:** MKV, mkvinfo, mkvextract, subtitle track, embedded font attachment, TTF glyphs
**Key trick (own words, 2-4 lines):** MKV containers can carry attachments. A custom font maps the subtitle text to different glyphs, so extract the font and render the subtitles with it to read the hidden message.

## IrisCTF 2025 — deldeldel (forensics)
**Link:** https://warlocksmurf.github.io/posts/irisctf2025
**Technique keywords:** USB pcap, USB HID keyboard, Leftover Capture Data, usbhid.data, keystroke decode, backspace handling
**Key trick (own words, 2-4 lines):** The 8-byte leftover-data reports are keyboard keystrokes. Map the HID usage IDs to characters and apply the shift and delete keys the way the challenge name hints. tshark `-e usbhid.data` plus a keymap script handles it.

## IrisCTF 2025 — Tracem 1 & 2 (forensics)
**Link:** https://warlocksmurf.github.io/posts/irisctf2025
**Technique keywords:** JSON logs, jq, DNS logs, DHCP leases, RADIUS, SSO, MAC-to-user correlation
**Key trick (own words, 2-4 lines):** Find the illicit domain in the DNS logs, then match its source IP to a DHCP lease (MAC), and the MAC to a RADIUS/SSO login to name the user. jq filters on timestamps keep the pivoting manageable.

## WolvCTF 2024 — Eternally Pwned: Infiltration (forensics)
**Link:** https://warlocksmurf.github.io/posts/wolvctf2024
**Technique keywords:** pcap, SMB, EternalBlue MS17-010, base64 in packet padding
**Key trick (own words, 2-4 lines):** The capture shows an EternalBlue exploit. Base64 fragments sit at the tail of the SMB packets. Decode them in sequence.

## WolvCTF 2024 — Log Analysis (forensics)
**Link:** https://warlocksmurf.github.io/posts/wolvctf2024
**Technique keywords:** proxy/web log, domain hunting, Cloud Run URL, grep
**Key trick (own words, 2-4 lines):** The log contains a lookalike subdomain of the target organisation (a Cloud Run app URL). Visiting it gives the flag. Grep the log for the org name and list the unique hosts.

## picoCTF 2024 — Dear Diary (forensics)
**Link:** https://warlocksmurf.github.io/posts/picoctf2024
**Technique keywords:** disk image, Autopsy, ext4, shredded file, inode, journal, grep raw image, sleuthkit
**Key trick (own words, 2-4 lines):** The deleted file can't be recovered in Autopsy, but its name fragments still sit in old directory blocks and the journal. Grep the raw image for the filename and read the nearby bytes in order.

## picoCTF 2024 — endianness-v2 (forensics)
**Link:** https://warlocksmurf.github.io/posts/picoctf2024
**Technique keywords:** byte swap, 4-byte endianness, xxd, objcopy --reverse-bytes, JPEG magic
**Key trick (own words, 2-4 lines):** The header reads like a reversed JPEG (E0FFD8FF). Swap every 32-bit word, for example with objcopy --reverse-bytes=4 or a Python struct loop, to restore it.

## HTB Cyber Apocalypse 2024 — Fake Boost (forensics)
**Link:** https://warlocksmurf.github.io/posts/htbcyberctf2024
**Technique keywords:** pcap, HTTP export objects, PowerShell, reversed base64, AES key, Discord token stealer
**Key trick (own words, 2-4 lines):** Export the HTTP objects to get a PowerShell stealer whose payload is reversed base64. It contains the AES key that decrypts the exfiltrated POST body.

## HTB Cyber Apocalypse 2024 — Data Siege (forensics)
**Link:** https://warlocksmurf.github.io/posts/htbcyberctf2024
**Technique keywords:** pcap, .NET RAT, dnSpy/ILSpy, AES Rfc2898DeriveBytes, C2 traffic decrypt, scheduled task
**Key trick (own words, 2-4 lines):** Pull the RAT exe from HTTP and decompile it as .NET. Reuse its hardcoded password/salt to decrypt the base64 C2 commands in the TCP streams. The flag is split across the C2 output and the persistence command.

## HTB Cyber Apocalypse 2024 — Phreaky (forensics)
**Link:** https://warlocksmurf.github.io/posts/htbcyberctf2024
**Technique keywords:** pcap, SMTP, email attachments, multipart ZIP, password in mail body, file reassembly
**Key trick (own words, 2-4 lines):** Each email carries one password-protected ZIP part, with its password in the message body. Extract all of them in order, unzip, and join the PDF parts back together.

## HTB Cyber Apocalypse 2024 — Pursue The Tracks (forensics)
**Link:** https://warlocksmurf.github.io/posts/htbcyberctf2024
**Technique keywords:** $MFT, MFTECmd, Timeline Explorer, analyzeMFT, file timestamps, deleted entries, resident data
**Key trick (own words, 2-4 lines):** Parse the raw $MFT to CSV with MFTECmd and answer the questions from the record flags (deleted, hidden), timestamps and sizes. Small files keep their contents resident inside the MFT record.

## SwampCTF 2024 — pingpong (forensics)
**Link:** https://warlocksmurf.github.io/posts/swampctf2024
**Technique keywords:** pcap, ICMP no reply, base64 payload, tshark data extract
**Key trick (own words, 2-4 lines):** Echo requests that get no replies but carry base64 payloads. Concatenate the payloads and decode them, and the result is a file.

## SwampCTF 2024 — Notoriously Tricky Login Mess (forensics)
**Link:** https://warlocksmurf.github.io/posts/swampctf2024
**Technique keywords:** NTLMSSP, HTTP NTLM auth, NetNTLMv2 hash, hashcat mode 5600, ntlmrawunhide, SPNEGO
**Key trick (own words, 2-4 lines):** Filter on `ntlmssp` to get the username/domain. Then assemble user::domain:challenge:NTProofStr:blob and crack it with hashcat -m 5600. Tools like NTLMRawUnHide automate building the hash.

## HackTheOn Sejong 2024 — Rumor 1-5 (forensics)
**Link:** https://warlocksmurf.github.io/posts/hacktheonsejongctf2024
**Technique keywords:** Sysmon evtx, Event ID 1/3, SMTP mail server IP, netcat reverse shell, base64 payload, ping sweep, curl exfiltration, timeline
**Key trick (own words, 2-4 lines):** A single Sysmon log is enough for the whole story. Event ID 3 (network) gives the mail server and the nc connection, and Event ID 1 (process) shows the ping sweep, the encoded reverse shell and the curl exfil. Sort by time and go through it in order.

## HackTheOn Sejong 2024 — Tracker 1-3 (forensics)
**Link:** https://warlocksmurf.github.io/posts/hacktheonsejongctf2024
**Technique keywords:** AD1, Session messenger artifacts, Chrome extension wallet, LevelDB, IndexedDB, Ethereum address, transaction hash
**Key trick (own words, 2-4 lines):** The seller's ID comes from the Session messenger database. The wallet address comes from a crypto-wallet browser extension's LevelDB storage, which needs a LevelDB dumper. The same pattern applies to MetaMask artifacts.

## BYUCTF 2024 — Stardust Whispers (forensics)
**Link:** https://warlocksmurf.github.io/posts/byuctf2024
**Technique keywords:** pcap, ICMP covert channel, Exploit-DB 18581, HTTP export objects, docx hint
**Key trick (own words, 2-4 lines):** A number hint in the docx maps to an Exploit-DB entry describing an ICMP covert channel. Extract the ICMP payloads in sequence to rebuild the hidden file.

## BYUCTF 2024 — The Worst Challenge Ever (forensics)
**Link:** https://warlocksmurf.github.io/posts/byuctf2024
**Technique keywords:** hidden 0x00/0x01 bytes, run-length encoding, hexdump, python split
**Key trick (own words, 2-4 lines):** Invisible null bytes sit between the words, with 0x01 separators. The length of each run of nulls is an ASCII code. Split on 0x01 and count.

## BYUCTF 2024 — Did Nobody See? (forensics)
**Link:** https://warlocksmurf.github.io/posts/byuctf2024
**Technique keywords:** Windows registry SYSTEM hive, Tcpip Parameters Interfaces, DNS servers, VPN, Registry Explorer, firewall evtx
**Key trick (own words, 2-4 lines):** The VPN's DNS servers are stored per interface under SYSTEM\CurrentControlSet\Services\Tcpip\Parameters\Interfaces. The event logs only name the VPN.

## KnightCTF 2024 — Networking series (Vicker IP / Vulnerable Service / BackDoor) (networking)
**Link:** https://warlocksmurf.github.io/posts/knightctf2024
**Technique keywords:** pcap, Nikto user-agent, vsFTPd 2.3.4 backdoor, CVE-2011-2523, port 6200, Metasploit, PHP webshell upload
**Key trick (own words, 2-4 lines):** A classic SOC pcap. Spot the scanner from its user-agent and the exploited service from its FTP banner, then map the banner to its CVE and backdoor port. The webshell shows up in an FTP or HTTP upload.

## KnightCTF 2024 — Memory Scenario (OS / Password / Execution) (forensics)
**Link:** https://warlocksmurf.github.io/posts/knightctf2024
**Technique keywords:** Windows crash dump, WinDbg !analyze -v, Volatility 2, hashdump, consoles, cmdscan, autoruns plugin
**Key trick (own words, 2-4 lines):** A .dmp crash dump opens in WinDbg as well as Volatility. hashdump gives user hashes, consoles/cmdscan give the command history, and the autoruns plugin finds persistence.

## Akasec CTF 2024 — Sussy (forensics)
**Link:** https://warlocksmurf.github.io/posts/akasecctf2024
**Technique keywords:** pcap, DNS tunneling, subdomain exfiltration, hex/base32 labels, 7z, zip2john/7z2john, pdf2john, john, rockyou
**Key trick (own words, 2-4 lines):** Odd subdomains of the CTF's own domain carry hex chunks. Joined together they form a password-protected 7z, which holds a password-protected PDF. Crack both with john. Long or random DNS query names are the signature of a tunnel.

## Akasec CTF 2024 — Snooz (forensics)
**Link:** https://warlocksmurf.github.io/posts/akasecctf2024
**Technique keywords:** memory dump, pcap, HTTP file transfer, .NET malware, dnSpy, AES-ECB hardcoded key, TCP port 1337, stegseek
**Key trick (own words, 2-4 lines):** Take the malware from HTTP and decompile it in dnSpy to find a hardcoded AES-ECB key and a listener port. Decrypt the small payloads on that port. Later stages hide data in an image (stegseek).

## L3akCTF 2024 — Pixelated (raw process memory in GIMP) (forensics)
**Link:** https://warlocksmurf.github.io/posts/l3akctf2024
**Technique keywords:** memory dump, mspaint.exe, Volatility memmap/procdump, .data raw image, GIMP raw import, width/offset tuning
**Key trick (own words, 2-4 lines):** Dump the memory of a running Paint or Notepad process, rename it to .data, and open it in GIMP as raw RGB(A). Adjust width and offset until the canvas appears. This works whenever a drawing or text window was open at capture time.

## Akasec CTF 2024 — saveme (forensics)
**Link:** https://warlocksmurf.github.io/posts/akasecctf2024
**Technique keywords:** docm, oletools, olevba, hidden text, shellcode/exe in document, AnyRun, .NET ransomware, 3DES, dnSpy
**Key trick (own words, 2-4 lines):** No macro, but hidden document text decodes to a dropper exe. Its .NET ransomware uses 3DES with recoverable key material, so you can write a decryptor for the images.

## Wani CTF 2024 — Surveillance_of_sus (forensics)
**Link:** https://warlocksmurf.github.io/posts/wanictf2024
**Technique keywords:** RDP bitmap cache, bcache24.bmc, RDP8bmp header, bmc-tools, RdpCacheStitcher
**Key trick (own words, 2-4 lines):** A file starting with RDP8bmp is an RDP bitmap cache. Extract the tiles with bmc-tools and arrange them in RdpCacheStitcher to read the screen contents.

## Wani CTF 2024 — I_wanna_be_a_streamer (forensics)
**Link:** https://warlocksmurf.github.io/posts/wanictf2024
**Technique keywords:** pcap, RTSP, RTP, H.264, Decode As RTP, h264extractor Lua plugin, ffmpeg
**Key trick (own words, 2-4 lines):** RTSP sets up an RTP video stream. Use Decode-As RTP and an H.264 extractor plugin to export the raw stream, then play it with ffmpeg/ffplay to watch the flag.

## Wani CTF 2024 — mem_search (forensics)
**Link:** https://warlocksmurf.github.io/posts/wanictf2024
**Technique keywords:** memory dump, Volatility 3 filescan, LNK file, PowerShell download cradle, base64
**Key trick (own words, 2-4 lines):** The "unknown file" is a malicious LNK on the Desktop. Dump it and read its target arguments, which hold an encoded PowerShell command.

## Nexus CTF 2024 — Echos Parody (forensics)
**Link:** https://warlocksmurf.github.io/posts/nexusctf2024
**Technique keywords:** pcap, ICMP, base64 payload, tshark
**Key trick (own words, 2-4 lines):** "Echo" in the name points at ICMP. Join the ICMP payload fragments and base64-decode them.

## CTF@CIT 2024 — Sniff Sniff (forensics)
**Link:** https://warlocksmurf.github.io/posts/ctf@cit2024
**Technique keywords:** pcap, HTTP, encoded password, base64, Wireshark follow HTTP stream
**Key trick (own words, 2-4 lines):** Read the HTTP pages exchanged in cleartext. An encoded password sits in a user-info response, and decoding it gives the flag.

## VishwaCTF 2024 — Router |port| (forensics)
**Link:** https://warlocksmurf.github.io/posts/vishwactf2024
**Technique keywords:** pcap, daytime protocol port 13, encoded chat, Vigenere/XOR, protocol port trivia
**Key trick (own words, 2-4 lines):** The hint names the daytime service (port 13). Filter on tcp.port==13 to find the encoded conversation and decode it step by step. Protocol trivia in a hint usually means "filter by this port".

## VishwaCTF 2024 — Repo Riddles (forensics)
**Link:** https://warlocksmurf.github.io/posts/vishwactf2024
**Technique keywords:** .git directory, GitTools extractor, dangling objects, git log, git cat-file
**Key trick (own words, 2-4 lines):** Use GitTools Extractor to rebuild every commit (dangling ones too) from the .git objects, then diff them for removed secrets.

## JerseyCTF 2024 — secret-tunnels (forensics)
**Link:** https://warlocksmurf.github.io/posts/jerseyctf2024
**Technique keywords:** pcap, DNS tunneling, subdomain base64, PKZIP, zip2john, john
**Key trick (own words, 2-4 lines):** The subdomain names concatenate into base64 for a ZIP file. Crack its password with john to read the flag. This is the same DNS-exfil pattern that shows up in many beginner network-forensics tasks.

## JerseyCTF 2024 — locked-out (forensics)
**Link:** https://warlocksmurf.github.io/posts/jerseyctf2024
**Technique keywords:** ZipCrypto, stored (no compression), known-plaintext attack, bkcrack, SVG header plaintext
**Key trick (own words, 2-4 lines):** The encrypted ZIP uses ZipCrypto with the Store method, so bkcrack works given 12+ known bytes. The twist is that this SVG starts with `<svg version=` and not `<?xml`. Guess the plaintext header carefully.

## JerseyCTF 2024 — insecure-creds (forensics)
**Link:** https://warlocksmurf.github.io/posts/jerseyctf2024
**Technique keywords:** LSASS minidump, .dmp, pypykatz lsa minidump, mimikatz sekurlsa::minidump, NT hash
**Key trick (own words, 2-4 lines):** A minidump of lsass parses directly with pypykatz and gives the logon credentials and hashes. Any crash dump whose question is about "creds" points to pypykatz.

## JerseyCTF 2024 — sticky-situation / open-notes / living-on-the-edge (forensics)
**Link:** https://warlocksmurf.github.io/posts/jerseyctf2024
**Technique keywords:** AD1, FTK Imager, Sticky Notes plum.sqlite, memory dump notepad.exe/msedge.exe procdump, strings, GIMP raw
**Key trick (own words, 2-4 lines):** Windows Sticky Notes are stored in plum.sqlite under the MicrosoftStickyNotes package folder. In the memory tasks, dump the process the title hints at (notepad, Edge) and grep it for the flag.

## JerseyCTF 2024 — vibrations (forensics)
**Link:** https://warlocksmurf.github.io/posts/jerseyctf2024
**Technique keywords:** pcap, Modbus/TCP, ICS, follow TCP stream, reorder fragments
**Key trick (own words, 2-4 lines):** The flag pieces are split across Modbus register writes. Follow the stream and slot the missing letters in by their numbering. Expect ICS protocols (Modbus, DNP3, S7) in "industrial" themed pcaps.

## TexSAW CTF 2024 — MFMFT (forensics)
**Link:** https://warlocksmurf.github.io/posts/texsawctf2024
**Technique keywords:** $MFT, MFTECmd, Timeline Explorer, entry number indexing, off-by-one
**Key trick (own words, 2-4 lines):** A list of MFT entry numbers selects filenames whose letters spell the flag. Watch for off-by-one: Timeline Explorer rows start at 1, entry numbers at 0.

## TexSAW CTF 2024 — Lightning (forensics)
**Link:** https://warlocksmurf.github.io/posts/texsawctf2024
**Technique keywords:** EXIF GPS, exiftool, image fragments, location names, Creator metadata hint
**Key trick (own words, 2-4 lines):** Each image fragment has GPS coordinates pointing at a race track. Put the place names in the order the fragments go. The Creator tag says how many words each name should be trimmed to.

## TexSAW CTF 2024 — The Forked Cave (forensics)
**Link:** https://warlocksmurf.github.io/posts/texsawctf2024
**Technique keywords:** hidden .git folder, GitTools extractor, commit history
**Key trick (own words, 2-4 lines):** A ZIP containing a hidden .git directory means you should rebuild the commits. The flag was in an earlier revision.

## L3akCTF 2024 — HoldOnTight (forensics)
**Link:** https://warlocksmurf.github.io/posts/l3akctf2024
**Technique keywords:** Linux /etc artifacts, persistence, /etc/crontab, /etc/systemd/system, init.d scripts, MOTD/update-motd, profile.d, base64, 8 mini flags
**Key trick (own words, 2-4 lines):** Given only /etc, walk the persistence locations one by one: crontab, systemd units, init.d, and login scripts. Each holds a mini-flag. This works as a reusable Linux persistence checklist.

## L3akCTF 2024 — Impostor (forensics)
**Link:** https://warlocksmurf.github.io/posts/l3akctf2024
**Technique keywords:** pcap, auth.log, Jenkins CLI, CVE-2024-23897 arbitrary file read (@file args), WebSocket, master.key, credentials.xml, jenkins credential decrypt
**Key trick (own words, 2-4 lines):** The attacker abused jenkins-cli's "@file" argument expansion to read files over WebSocket. Collect master.key, hudson.util.Secret and credentials.xml from the stream and decrypt the stored credentials.

## L3akCTF 2024 — AiR (forensics)
**Link:** https://warlocksmurf.github.io/posts/l3akctf2024
**Technique keywords:** Windows Wi-Fi profiles, Wlansvc Profiles XML, keyMaterial, DPAPI, SYSTEM masterkey, DPAPI-NG, mimikatz dpapi, dpapick
**Key trick (own words, 2-4 lines):** Saved Wi-Fi passwords are DPAPI blobs in ProgramData\Microsoft\Wlansvc\Profiles. Decrypt them with the SYSTEM DPAPI master keys and the LSA secret (DPAPI_SYSTEM) from the SYSTEM/SECURITY hives.

## L3akCTF 2024 — The Spy (forensics)
**Link:** https://warlocksmurf.github.io/posts/l3akctf2024
**Technique keywords:** memory dump, LibreOffice, filescan .doc, oledump macro, Python keylogger, pynput, exfil URL
**Key trick (own words, 2-4 lines):** An office process near the end of the process tree points to a macro document. Dump it with oledump to find a downloader for a Python keylogger. Its output or exfil target holds the flag.

## BITSCTF 2024 — DFIR scenario (Access Granted / I'm wired in / Bypassing Transport Layer) (forensics)
**Link:** https://warlocksmurf.github.io/posts/bitsctf2024
**Technique keywords:** memory dump, AD1, pcapng, Volatility hashdump, NTLM crack, USB HID keylog, SSLKEYLOGFILE, HTTP2 export, WinRAR CVE-2023-38831, SpamMimic
**Key trick (own words, 2-4 lines):** A chained scenario. hashdump gives the password, and a USB keylog pcap on the Desktop decodes to keystrokes. PowerShell history shows SSLKEYLOGFILE being set, so the key file decrypts the TLS. A spammy email body is SpamMimic encoding.

## BITSCTF 2024 — Lottery (forensics)
**Link:** https://warlocksmurf.github.io/posts/bitsctf2024
**Technique keywords:** PyInstaller, pyinstxtractor, uncompyle6, AES, key in temp file, .enc decryption
**Key trick (own words, 2-4 lines):** The fake lottery exe is a PyInstaller bundle. Decompile it and you find AES with a randomly generated key written out to a file. Recover that key file from the disk image and decrypt secret.png.enc.

## bi0sCTF 2024 — verboten 1-9 (forensics)
**Link:** https://warlocksmurf.github.io/posts/bi0sctf2024
**Technique keywords:** Windows disk image, USB device history, USBSTOR registry, Chrome history, AnyDesk logs, clipboard, Slack, Google Drive cache
**Key trick (own words, 2-4 lines):** A guided insider-threat DFIR series. USB serials come from the SYSTEM hive, plus remote-access tool logs and browser and cloud-sync caches. A good drill for Windows artifact locations.

## BYUCTF 2024 — BitLockered / Not Sure I'll Recover From This (forensics)
**Link:** https://warlocksmurf.github.io/posts/byuctf2024
**Technique keywords:** BitLocker, memory dump, FVEK extraction, Volatility 2 bitlocker plugin, SAM hive security questions, NirSoft SecurityQuestionsView
**Key trick (own words, 2-4 lines):** A memory dump taken while BitLocker is unlocked holds the FVEK, and a community Volatility 2 plugin scans for it (slowly). For the second part, Windows security-question answers are stored in the SAM hive and can be read with a NirSoft viewer.

## San Diego CTF 2024 — Watch the Waves 1/2 (forensics)
**Link:** https://warlocksmurf.github.io/posts/sdctf2024
**Technique keywords:** PNG encoding WAV samples, image-to-audio, SSTV, QSSTV, RX-SSTV, noisy speech
**Key trick (own words, 2-4 lines):** The PNG's pixels are raw audio samples. Convert the image back to WAV. Part 2's audio is SSTV, so decode it to an image.

## ShunyaCTF 2024 — Infant/Baby/Teenage Mem (forensics)
**Link:** https://warlocksmurf.github.io/posts/shunyactf2024
**Technique keywords:** Volatility 2 imageinfo, printkey ComputerName, Volatility 3 pslist/cmdline/filescan/dumpfiles, md5
**Key trick (own words, 2-4 lines):** The computer name lives in the SYSTEM hive (ControlSet001\Control\ComputerName). Hash the suspicious exe after dumping it with dumpfiles. A standard memory triage order.

## osu!gaming CTF 2024 — volatile-map (forensics)
**Link:** https://warlocksmurf.github.io/posts/osu!gamingctf2024
**Technique keywords:** memory dump, Volatility cmdline, pstree parent-child anomaly, notepad spawned by game, environment variables
**Key trick (own words, 2-4 lines):** An odd parent-child pair (a game launching notepad) marks the target process. Its command line, or the environment variables, hold the encoded flag.

## UTCTF 2024 — A Very Professional Website (forensics)
**Link:** https://warlocksmurf.github.io/posts/utctf2024
**Technique keywords:** gobuster, exposed /.git, git-dumper, GitTools, object extraction, web forensics
**Key trick (own words, 2-4 lines):** Directory brute-forcing finds a public .git folder. Dump it and pull the old objects, and the flag is in the history. Always try /.git/HEAD on CTF web targets.

## UTCTF 2024 — Contracts (forensics)
**Link:** https://warlocksmurf.github.io/posts/utctf2024
**Technique keywords:** PDF layers, signature images, pdftohtml, pdfimages, hidden objects
**Key trick (own words, 2-4 lines):** Objects layered under the signature images hide text. Converting the PDF to HTML (or extracting all images) exposes them.

## RITSEC CTF 2024 — Ransom Note (forensics)
**Link:** https://warlocksmurf.github.io/posts/ritsecctf2024
**Technique keywords:** bitcoin address, blockchain explorer, transaction OP_RETURN/message, cryptocurrency OSINT
**Key trick (own words, 2-4 lines):** Look up the ransom note's bitcoin address on a block explorer. The first transaction carries the flag. Wallet addresses are OSINT pivots.

## RITSEC CTF 2024 — Wacky Flags (forensics)
**Link:** https://warlocksmurf.github.io/posts/ritsecctf2024
**Technique keywords:** pcap, TCP reserved bits, header flag covert channel, scapy, bit extraction
**Key trick (own words, 2-4 lines):** The hint about "reserved" bits points to the unused TCP header bits. Read those bits from every packet and join them into bytes.

## Space Heroes CTF 2024 — A Window into Space (forensics)
**Link:** https://warlocksmurf.github.io/posts/spacectf2024
**Technique keywords:** pcap, duplicate SYN packets, TCP window size covert channel, port 135, tshark tcp.window_size
**Key trick (own words, 2-4 lines):** Near-identical SYN packets differ in one header field, the window size. Each value is a character code. Compare duplicate packets field by field.

## Space Heroes CTF 2024 — Petey the Panther's Guide to the Galaxy (forensics)
**Link:** https://warlocksmurf.github.io/posts/spacectf2024
**Technique keywords:** binwalk extraction, image fragments, PIL montage, QR code reassembly, zbarimg
**Key trick (own words, 2-4 lines):** binwalk pulls out dozens of image tiles. Stitch them into a grid with PIL to get a QR code, then scan it.

## N0PSctf 2024 — HID (forensics)
**Link:** https://warlocksmurf.github.io/posts/n0psctf2024
**Technique keywords:** USB pcap, HID mouse, URB_INTERRUPT, relative X/Y movement, button state, plot drawing, python turtle/PIL
**Key trick (own words, 2-4 lines):** The device descriptor says it's a mouse. Parse the X/Y deltas from the interrupt packets, sum them, and plot points while the button is held. The flag is drawn on screen.

## picoCTF 2025 — Ph4nt0m 1ntrud3r (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2025/Forensics/Ph4nt0m_1ntrud3r.md
**Technique keywords:** pcap, base64 TCP payload fragments, packet timestamp ordering, tshark -T fields -e tcp.payload
**Key trick (own words, 2-4 lines):** Each packet carries a small base64 chunk, and the packets are not in capture order. Sort by the frame timestamp before joining and decoding. Check sort order whenever decoded text comes out scrambled.

## picoCTF 2023 — FindAndOpen (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2023/Forensics/FindAndOpen.md
**Technique keywords:** pcap, raw Ethernet frames, odd ethertype, base64 hint, password-protected zip
**Key trick (own words, 2-4 lines):** Some broadcast frames carry readable text and one base64 string that decodes to part of the flag. That partial flag is also the ZIP password.

## picoCTF 2023 — PcapPoisoning (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2023/Forensics/PcapPoisoning.md
**Technique keywords:** Wireshark display filter, tcp.payload contains, frame contains, string search
**Key trick (own words, 2-4 lines):** The first thing to try on any easy pcap:  or Find Packet > String.

## picoCTF 2022 — Packets Primer (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2022/Forensics/Packets_Primer.md
**Technique keywords:** Wireshark Follow TCP Stream, tshark, spaced-out flag text
**Key trick (own words, 2-4 lines):** The flag is in a TCP payload with spaces between characters, so a plain grep misses it. Follow the stream instead.

## picoCTF 2022 — Sleuthkit Intro / Apprentice (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2022/Forensics/Sleuthkit_Apprentice.md
**Technique keywords:** disk image, mmls partition table, fls -r, icat inode, fsstat, mount -o loop,offset, FTK Imager
**Key trick (own words, 2-4 lines):** mmls gives the partition offsets. fls -o OFFSET -r lists files (deleted ones too) and icat extracts by inode. A must-know Sleuthkit flow for disk images.

## picoCTF 2022 — Redaction gone wrong (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2022/Forensics/Redaction_gone_wrong.md
**Technique keywords:** PDF black box redaction, select all copy, pdftotext
**Key trick (own words, 2-4 lines):** Redaction boxes drawn on top leave the text in the PDF. Ctrl+A copy or pdftotext reveals it.

## picoCTF 2022 — File types (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2022/Forensics/File_types.md
**Technique keywords:** shell archive shar, uudecode/sharutils, ar, cpio, bzip2, gzip, lzip, lz4, lzma, lzop, xz, nested compression, file command loop
**Key trick (own words, 2-4 lines):** A "PDF" is really a shell archive wrapping a dozen nested compression formats. Loop: run , decompress with the matching tool, repeat. Install the less common ones (lzip, lzop, sharutils) beforehand.

## picoCTF 2021 — Trivial Flag Transfer Protocol (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Forensics/Trivial_Flag_Transfer_Protocol.md
**Technique keywords:** TFTP, Export Objects TFTP, ROT13 instructions, .deb program, steghide with passphrase, BMP
**Key trick (own words, 2-4 lines):** Export the TFTP files. The ROT13 notes say a program was used, and the .deb is steghide. The passphrase is in the notes, and one of the BMPs holds the flag.

## picoCTF 2021 — Wireshark doo dooo do doo / twoo twooo two twoo (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Forensics/Wireshark_twoo_twooo_two_twoo.md
**Technique keywords:** Protocol Hierarchy, HTTP decoy flags, DNS exfiltration subdomains base64, ROT13 HTTP response
**Key trick (own words, 2-4 lines):** Part 1: the flag is ROT13 in an HTTP response. Part 2: many fake flags over HTTP are decoys. The real data is in DNS queries to one resolver, as base64 subdomains.

## picoCTF 2021 — Disk, disk, sleuth! I/II (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Forensics/Disk_disk_sleuth_II.md
**Technique keywords:** srch_strings, Sleuthkit fls, icat, down-at-the-bottom.txt, QEMU boot image
**Key trick (own words, 2-4 lines):** Part I: strings on the image. Part II: fls -r to find the named file, then icat it, or boot the image in QEMU.

## picoCTF 2021 — MacroHard WeakEdge (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Forensics/MacroHard_WeakEdge.md
**Technique keywords:** .pptm, olevba red herring, OOXML is ZIP, unzip, hidden file ppt/slideMasters/hidden, base64 with spaces
**Key trick (own words, 2-4 lines):** The macro is a decoy. Office files are ZIPs, so unzip and list everything. A file named "hidden" holds spaced base64.

## picoMini by CMU-Africa — Flag in Flame / Riddle Registry / Corrupted file (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoMini_by_CMU-Africa/Forensics/Flag_in_Flame.md
**Technique keywords:** base64 log to PNG, OCR tesseract, hex text in image, PDF Author metadata, JPEG magic bytes fix FF D8
**Key trick (own words, 2-4 lines):** A "log" decodes to a PNG showing hex text, which OCR reads. The PDF Author field is base64. A corrupted JPEG just needs its magic bytes fixed to FF D8 FF E0.

## picoCTF Library — DISKO 1-3 (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/Challenge_Library_Exclusive/Forensics/DISKO_3.md
**Technique keywords:** FAT32 disk image, strings | grep, mmls, dd partition carve, fls/icat, deleted file, gzip log
**Key trick (own words, 2-4 lines):** A difficulty ladder: strings works on 1. Part 2 needs the right partition (Linux vs decoy) carved with dd. Part 3 needs fls/icat on the filesystem to pull a gzipped log.

## picoCTF Library — WPA-ing Out (forensics)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/Challenge_Library_Exclusive/Forensics/WPA-ing_Out.md
**Technique keywords:** 802.11 pcap, EAPOL 4-way handshake, SSID identification, aircrack-ng -w rockyou, wlan.fc.type_subtype
**Key trick (own words, 2-4 lines):** List the SSIDs and handshakes first, then crack the targeted BSSID with aircrack-ng and rockyou. The password is the flag.
