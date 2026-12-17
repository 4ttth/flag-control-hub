---
title: Stego/forensics writeup patterns (recent CTFs, what actually got used)
category: stego
tags: [writeup, patterns, picoctf, tjctf, dawgctf, bluehens, udctf, nullcon, yauzactf, ctf@cit, insa, rgbctf, uiuctf, hackforgov, hack4gov, zsteg, bkcrack, spectrogram, sstv, deepsound, ihdr, appended zip, metadata poem, acrostic, rtp, voip, crdownload, rdp bitmap cache, mp4 audio track]
sources: [https://ctf.gg/blog/tjctf-2025/misc, https://yuri08-qa210.github.io/tjctf-2026/forensics/3-write-up/, https://hackmd.io/vTHhOUU2RB2DJxlmk4QJPw.md, https://dev.to/rudycandy/red-picoctf-writeup-2f27, https://no-sudo-for-you.github.io/projects/ctf-dawgctf-spectral.html, https://ret2future.ase.ro/docs/ctfs/bluehens2026/forensics/freakquency/, https://lance-kenji.gitbook.io/me/nullcon-hackim-ctf-goa-2026-writeups/misc/emoji, https://cpurcell31.github.io/2021/09/02/YauzaCTF-2021.html, https://ctftime.org/writeup/9638, https://ctftime.org/writeup/22354, https://ctftime.org/writeup/34780, https://github.com/flawwan/CTF-Writeups/blob/master/XMAS2018/Santas%20helper%20mechagnome/writeup.md, https://andrianllmm.github.io/achievements/hack4gov25]
---
# Stego/forensics writeup patterns (recent CTFs, what actually got used)

## Pattern: metadata hint -> LSB -> base64 (picoCTF "RED")
**When you see:** A normal-looking small PNG (128x128 RGBA) with a custom metadata field (e.g. "Poem").
**Try:** `exiftool` shows the poem; first letters spell CHECKLSB (acrostic hint). `zsteg red.png` finds base64 in `b1,rgba,lsb,xy`; decode it.
```bash
exiftool red.png ; zsteg red.png ; echo '<b64>' | base64 -d
```
**Pitfalls:** zsteg needs `ruby-dev` and sometimes `libmagickwand-dev` to install. Repeated string in output = reader running past the payload.
**Sources:** https://dev.to/rudycandy/red-picoctf-writeup-2f27

## Pattern: ZipCrypto Store + PNG inside -> bkcrack -> zsteg (TJCTF 2025)
**When you see:** Password zip, `7z l -slt` says `ZipCrypto Store`, contents are `.png`.
**Try:** 12-byte PNG header as known plaintext, decrypt, then LSB.
```bash
7z l -slt protected.zip
head -c 12 any.png > header.png
bkcrack -C protected.zip -c encoded.png -p header.png -d decoded.png
bkcrack -k <k0> <k1> <k2> --bruteforce ?b --length 0..9     # optional: real password ("princess")
zsteg decoded.png                                             # b1,rgb,lsb,xy held the flag
```
**Pitfalls:** Layered: cracking the zip is only stage one.
**Sources:** https://ctf.gg/blog/tjctf-2025/misc

## Pattern: one bit per file in a header field (TJCTF 2026 "check-the-fine-print")
**When you see:** PNG with zip after IEND containing hundreds of tiny PNGs; pixel stego tools find nothing.
**Try:** Compare header bytes across all files; a "must be zero" field (IHDR compression method, byte 26 of the file) carries 1 bit each. Sort files by name, collect bits, pack MSB-first.
```bash
binwalk -e chall.png ; for f in $(ls *.png | sort); do xxd -s 26 -l 1 -p "$f"; done | tr -d '\n'
```
**Pitfalls:** When many files are "identical", diff their bytes: `cmp -l a.png b.png`.
**Sources:** https://yuri08-qa210.github.io/tjctf-2026/forensics/3-write-up/

## Pattern: truncated download / broken zip (TJCTF 2026 "unfinished-file")
**When you see:** `.crdownload`/`.part` file; zip tools fail (no End of Central Directory).
**Try:** Strip any custom prefix, find `PK\x03\x04` local headers, parse fields manually (method @8, comp size @18, name len @26, extra len @28), extract stored data; then XOR with key derived from the flag prefix (first byte ^ 't').
```bash
grep -abo $'PK\x03\x04' file.crdownload ; zip -FF broken.zip --out fixed.zip ; 7z x broken.zip
```
**Pitfalls:** `jar xf`/`7z` sometimes extract from local headers when `unzip` refuses.
**Sources:** https://yuri08-qa210.github.io/tjctf-2026/forensics/3-write-up/

## Pattern: LSB inside network audio (TJCTF 2026 "voice-in-the-packet")
**When you see:** PCAP with RTP/VoIP; most payloads identical; decoy `flag{` strings.
**Try:** Extract RTP payloads (`tshark -r voip.pcap -T fields -e rtp.payload` or scapy), XOR each against a clean template; differences of 0x01 are bits; pack MSB-first; base64 decode. Also play the stream in Wireshark (Telephony -> RTP -> RTP Streams -> Analyze -> Play) to check for audio clues.
**Pitfalls:** Decoy flags: verify format and context.
**Sources:** https://yuri08-qa210.github.io/tjctf-2026/forensics/3-write-up/

## Pattern: header bytes swapped/reversed (CTF@CIT 2025 "sw0906", "We lost the flag")
**When you see:** `JFIF` string present but no `FF D8`; or JPEG markers appear in 4-byte reversed order (`E0 FF D8 FF`).
**Try:** Fix magic with a hex editor; if every 4-byte word is reversed, reverse each chunk.
```python
d=open('yoda','rb').read(); open('out.jpg','wb').write(b''.join(d[i:i+4][::-1] for i in range(0,len(d),4)))
```
**Pitfalls:** Check for 2-byte swaps (`dd conv=swab`) too.
**Sources:** https://hackmd.io/vTHhOUU2RB2DJxlmk4QJPw.md

## Pattern: extra audio track in video -> spectrogram (CTF@CIT 2025)
**When you see:** MP4 with two audio streams (e.g. 48 kHz and an odd 22 kHz); hint word "track".
**Try:**
```bash
ffmpeg -i lion.mp4                         # lists streams
ffmpeg -i lion.mp4 -map 0:2 -c copy hidden.aac && ffmpeg -i hidden.aac hidden.wav
sox hidden.wav -n spectrogram -o s.png     # or Audacity spectrogram view
```
**Pitfalls:** Default players play only the first audio track.
**Sources:** https://hackmd.io/vTHhOUU2RB2DJxlmk4QJPw.md

## Pattern: RDP bitmap cache, embedded GIF carving, DKIM in email (CTF@CIT 2025)
**When you see:** `Cache0000.bin`/`bcache*.bmc` with `RDP8bmp` header; zip with unzip warnings and binwalk-detected GIF it won't extract; `.eml` with odd DKIM-Signature.
**Try:**
```bash
python3 bmc-tools.py -s Cache0000.bin -d out -b          # ANSSI bmc-tools, -b makes a collage
dd if=baller.zip of=hidden.gif bs=1 skip=16631            # manual carve at binwalk offset
grep -A5 -i 'dkim-signature' mail.eml                     # duplicate b= tag carried base64 flag
```
**Pitfalls:** RDP cache tiles are 64x64 fragments; read the collage, not individual tiles.
**Sources:** https://hackmd.io/vTHhOUU2RB2DJxlmk4QJPw.md

## Pattern: spectrogram text with a decoy (DawgCTF 2025, BlueHens 2026)
**When you see:** Silent or noise audio; title with "spectral", "frequency".
**Try:** Audacity spectrogram (raise max freq) or sox/matplotlib full-band. In BlueHens "Freakquency" tones near 1.5 kHz looked like FSK but were a decoy; base64 text sat at 4-6 kHz.
**Pitfalls:** Transcription errors in base64 from images (l/1/I, 0/O, /). Validate by decoding to the flag prefix.
**Sources:** https://no-sudo-for-you.github.io/projects/ctf-dawgctf-spectral.html , https://ret2future.ase.ro/docs/ctfs/bluehens2026/forensics/freakquency/

## Pattern: two-part flag across techniques (INSA CTF audio + DeepSound)
**When you see:** First half of the flag shows easily (spectrogram), the rest is missing.
**Try:** Assume a second stego layer: DeepSound (WAV), steghide, appended data. Crack DeepSound with `deepsound2john.py` + john; password was a common word ("azerty").
**Pitfalls:** Partial flag means you are on the right file; do not move on to other files yet.
**Sources:** https://ctftime.org/writeup/9638

## Pattern: SSTV picture in WAV (rgbCTF 2020)
**When you see:** Long warbling WAV.
**Try:** `sstv -d a.wav -o out.png` or QSSTV via a PulseAudio null sink (`pactl load-module module-null-sink sink_name=virtual-cable` then `paplay -d virtual-cable a.wav`).
**Pitfalls:** Image may be slanted; still readable.
**Sources:** https://ctftime.org/writeup/22354

## Pattern: invisible Unicode in text or emoji (YauzaCTF 2021, Nullcon 2026)
**When you see:** lorem ipsum text with junk bytes between words; an emoji string that is too long.
**Try:** Base-4 zero-width mapping (U+200C/200D/202C/FEFF -> 0..3, 8 digits per char); emoji variation selectors/tags -> subtract offset (0xE00F0 in Nullcon).
**Pitfalls:** Offsets and mappings are author-chosen; derive from the known flag prefix.
**Sources:** https://cpurcell31.github.io/2021/09/02/YauzaCTF-2021.html , https://lance-kenji.gitbook.io/me/nullcon-hackim-ctf-goa-2026-writeups/misc/emoji

## Pattern: Piet password checker (UIUCTF 2022)
**When you see:** Colorful block image that asks for input when run.
**Try:** `convert x.png x.ppm; npiet -t x.ppm` and read stack operations to derive the expected characters.
**Pitfalls:** Automate with a script when many stages exist.
**Sources:** https://ctftime.org/writeup/34780

## Pattern: tiny image or odd line of pixels (CTF@CIT 2025 "Blank Image", "I AM Steve")
**When you see:** 8x17 px image; a thin black line on the top row.
**Try:** `strings` and `zsteg` first; a row of odd pixels often holds data in the LSBs or raw pixel values. Output may be a chess move list or other domain encoding (replay the moves).
**Pitfalls:** Don't zoom/screenshot; work on the original pixels.
**Sources:** https://hackmd.io/vTHhOUU2RB2DJxlmk4QJPw.md

## Note on mis-categorized references (XMAS 2018 "Santa's helper mechagnome")
**When you see:** A "chat bot" challenge with commands like `help`, `list`, `sendletter`, `restart`.
**Try:** This XMAS CTF 2018 writeup is NOT stego: it was command injection in a Discord bot parameter (`sendletter` message) to leak restart codes, then `restart <codes>` gave the flag. Enumerate every command, rule out ones without user input, fuzz the rest with OS command-injection payloads (`;id`, `$(id)`, `` `id` ``). File it under Web/Misc in this KB.
**Pitfalls:** Bot commands that take numbers only (like `add`) were not injectable; string parameters were.
**Sources:** https://github.com/flawwan/CTF-Writeups/blob/master/XMAS2018/Santas%20helper%20mechagnome/writeup.md

## HackForGov / Hack4Gov context
**When you see:** HackForGov (DICT Philippines / CERT-PH) regional and national CTFs.
**Try:** Public writeups are scarce; categories reported for Hack4Gov 2025 included Web Exploitation, Forensics, Network Security and OSINT; Region 3 2026 lists Steganography, OSINT, Web, Network Forensics & Security, Misc. Expect beginner-to-intermediate stego: exiftool/strings first, zsteg/steghide/stegseek, binwalk appended zips, spectrograms, corrupted headers, zip passwords. Passwords are often Filipino words, local places (Pampanga, Angeles, Clark, San Fernando, Tarlac, Bulacan, Nueva Ecija, Zambales, Bataan, Aurora), DICT/CERT-PH terms, or the event name; add them to a custom wordlist.
**Pitfalls:** Confirm the official flag format from the rules page before brute-force grep (`--flag` prefix in stegsnow_brute etc.).
**Sources:** https://andrianllmm.github.io/achievements/hack4gov25 , https://raw.githubusercontent.com/zernanvash/cheatsheet/main/H4G%20Training.md
