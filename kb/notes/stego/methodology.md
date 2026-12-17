---
title: Stego & file forensics methodology (triage order)
category: stego
tags: [stego, steganography, methodology, triage, checklist, forensics, file, exiftool, strings, binwalk, zsteg, steghide, stegseek, aperisolve, ctf workflow, hackforgov, hack4gov]
sources: [https://raw.githubusercontent.com/zernanvash/cheatsheet/main/blueprints/Steganography%20Blueprint.md, https://raw.githubusercontent.com/zernanvash/cheatsheet/main/learning/Steganography%20And%20Cryptography%20Fundamentals.md, https://github.com/DominicBreuker/stego-toolkit, https://05t3.github.io/posts/CTF-BIBLE-STEG, https://github.com/Zeecka/AperiSolve]
---
# Stego & file forensics methodology (triage order)

## First 5 minutes: universal triage on any file
**When you see:** Any stego/forensics challenge file (image, audio, doc, archive, "unknown" blob, `.bin`, `.dat`, file with no extension).
**Try:** Work broad and non-destructive first, on a COPY. Identify the real type, read metadata, look for strings, then look for embedded/appended data. Only then move to format-specific tools.
```bash
cp challenge.x work.x && sha256sum challenge.x        # keep the original pristine
file work.x                                           # real type, ignore the extension
xxd work.x | head -20 ; xxd work.x | tail -20          # magic bytes + trailer (data after IEND/FFD9?)
exiftool work.x                                       # Comment, Artist, XPComment, GPS, Software, thumbnails
strings -n 6 work.x | less ; strings -el work.x       # ASCII and UTF-16LE strings
strings -n 6 work.x | grep -iE 'flag|ctf|h4g|hfg|pass|key|\{'
binwalk work.x                                        # embedded signatures
binwalk -e work.x   # or: binwalk --dd='.*' work.x     # extract
foremost -i work.x -o out_foremost                    # header/footer carving
```
**Pitfalls:** Extensions lie. `strings` defaults to 4 chars and ASCII only: also try `-el` (UTF-16LE, common in Windows docs/EXIF XP tags). binwalk reports many false positives (random "LZMA", "Copyright" hits inside compressed data); trust hits at believable offsets.
**Sources:** https://raw.githubusercontent.com/zernanvash/cheatsheet/main/learning/Steganography%20And%20Cryptography%20Fundamentals.md , https://github.com/DominicBreuker/stego-toolkit

## Questions to ask before reaching for tools
**When you see:** You are stuck or unsure which branch to take.
**Try:** Ask: Is the extension honest? Is there metadata (comments, author, GPS, software)? Are there embedded files or data after the end marker? Does it look/sound odd (noise, static, beeps, weird colors, blank areas)? Is there a password hint in the challenge title, description, filename, metadata, or a companion file? Challenge titles are very often the password or the technique name (e.g. "snow" -> stegsnow, "seek" -> stegseek/steghide, "deep" -> DeepSound, "outguess", "LSB", "pixels", "spectrum").
**Pitfalls:** Do not skip the description: authors hide the passphrase in plain sight (flavor text, character names, the event name like `hackforgov`, `dict`, `region3`).
**Sources:** https://raw.githubusercontent.com/zernanvash/cheatsheet/main/blueprints/Steganography%20Blueprint.md

## Decision tree by file type
**When you see:** `file` output tells you the carrier.
**Try:**
- PNG/BMP -> `pngcheck -vtp`, zsteg -a, stegsolve bit planes, IHDR CRC/dimension check, data after IEND, zlib in extra chunks.
- JPEG -> exiftool (thumbnail!), data after FFD9, steghide/stegseek, outguess, jsteg, jphide, stegdetect, F5.
- GIF/APNG -> split frames (`convert x.gif frame_%03d.png`), check frame delays, palette tricks.
- WAV/MP3/FLAC -> spectrogram (Sonic Visualiser/Audacity/sox), listen (morse, DTMF, SSTV), LSB (WavSteg), steghide (WAV/AU), DeepSound, MP3Stego.
- Text/HTML/source -> whitespace (stegsnow), zero-width Unicode, homoglyphs, trailing spaces/tabs, `cat -A`.
- PDF/DOCX/XLSX/PPTX -> unzip OOXML, `pdf-parser`, `qpdf --qdf`, hidden layers/white text, embedded files, macros (`olevba`).
- ZIP/RAR/7z -> `zipinfo`, `7z l -slt`, comments, ZipCrypto vs AES, bkcrack/john/hashcat, fake-encryption flag.
- Unknown blob -> magic bytes table, `binwalk -E` entropy, XOR/reversed bytes, base64 blob.
**Pitfalls:** Many challenges are layered (image -> zip -> audio -> text). After every extraction, restart triage on the new file.
**Sources:** https://github.com/DominicBreuker/stego-toolkit , https://github.com/Zeecka/AperiSolve

## One-shot screening tools (run early)
**When you see:** An image and no obvious lead.
**Try:** Run aggregate analyzers, they run many tools at once.
```bash
# AperiSolve self-hosted (works offline once images are pulled): zsteg, steghide, outguess, binwalk, foremost, exiftool, pngcheck, bit planes
git clone https://github.com/Zeecka/AperiSolve.git && cd AperiSolve && cp .env.example .env && docker compose up -d   # http://localhost:5000
stegoveritas image.png -out sv_out        # transforms, bit planes, LSB brute, metadata, trailing data
zsteg -a image.png                        # PNG/BMP only
# stego-toolkit Docker has check_jpg.sh / check_png.sh / brute_jpg.sh / brute_png.sh
docker run -it --rm -v "$(pwd)/data:/data" dominicbreuker/stego-toolkit /bin/bash
```
**Pitfalls:** Pull Docker images BEFORE the competition (offline). aperisolve.com is online only; do not upload sensitive files. zsteg on JPEG does nothing useful.
**Sources:** https://github.com/Zeecka/AperiSolve , https://github.com/bannsec/stegoVeritas , https://github.com/DominicBreuker/stego-toolkit

## Password-protected stego: where passwords come from
**When you see:** steghide says "could not extract any data with that passphrase", DeepSound/OpenStego/outguess needs a key, zip asks for a password.
**Try:** In order: empty password; challenge name/title words; words from description; metadata (exif Comment/Artist/Title); strings output; filename; flag-format prefix; then wordlists (rockyou). Build a custom wordlist from clues:
```bash
exiftool -s -s -s -Comment -Artist -Title -Description file.jpg
cewl https://challenge-site/ -w custom.txt          # if a web page accompanies the challenge
stegseek file.jpg /usr/share/wordlists/rockyou.txt  # steghide JPG/BMP/WAV/AU
```
**Pitfalls:** rockyou.txt is gzipped on Kali (`gunzip /usr/share/wordlists/rockyou.txt.gz`). Keep a local copy offline.
**Sources:** https://raw.githubusercontent.com/zernanvash/cheatsheet/main/blueprints/Steganography%20Blueprint.md , https://github.com/RickdeJager/stegseek

## Recognize the encoded output
**When you see:** Extracted data that is not readable.
**Try:** Run `file` on it; check for base64 (`A-Za-z0-9+/=`), base32 (`A-Z2-7=`), hex, binary 0/1 strings, morse `.-`, ROT13/Caesar, brainfuck `+-<>[].`, zlib (`78 9C`/`78 DA`), gzip (`1F 8B`). Use CyberChef offline (download the standalone HTML) with "Magic" operation.
```bash
base64 -d blob > out ; file out
python3 -c "import zlib,sys;print(zlib.decompress(open('blob','rb').read()))"
```
**Pitfalls:** "Magic" in CyberChef is a heuristic, not AI; allowed. Save CyberChef locally since internet may be restricted.
**Sources:** https://raw.githubusercontent.com/zernanvash/cheatsheet/main/blueprints/Steganography%20Blueprint.md
