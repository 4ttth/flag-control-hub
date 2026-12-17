---
title: Password-protected archives and documents (zip, rar, 7z, pdf, office)
category: stego
tags: [zip password, rar password, 7z, bkcrack, pkcrack, known plaintext, zipcrypto, aes zip, zip2john, rar2john, 7z2john, office2john, pdf2john, john, hashcat, fcrackzip, 17200, 17210, 13600, 13000, 11600, 10500, 9600, fake encryption, pseudo encryption, nested zip, zip bomb, wordlist, rockyou]
sources: [https://github.com/kimci86/bkcrack, https://github.com/kimci86/bkcrack/blob/master/example/tutorial.md, https://ctftime.org/writeup/39498, https://hamcodes.gitbook.io/hackersnotes/tools/password-cracking/cracking-the-hashes, https://hashcat.net/forum/thread-10573.html, https://sourceforge.net/p/sevenzip/bugs/1467/, https://github.com/openwall/john]
---
# Password-protected archives and documents (zip, rar, 7z, pdf, office)

## Inspect the archive before cracking
**When you see:** `unzip` asks "password:", 7z says "Wrong password", archive with a padlock/`*` in listing.
**Try:** Determine format, encryption method (ZipCrypto vs AES), compression (Store vs Deflate), file names, sizes, CRCs, and comments. This decides the attack.
```bash
zipinfo -v a.zip | less                     # "file security status: encrypted", compression method, CRC
7z l -slt a.zip | grep -E 'Path|Method|Encrypted|Size|CRC'   # Method: "ZipCrypto Store" / "ZipCrypto Deflate" / "AES-256 Deflate"
bkcrack -L a.zip                            # lists ZipCrypto entries (vulnerable) vs AES
unzip -z a.zip                              # archive comment (often the hint/password)
python3 -c "import zipfile;z=zipfile.ZipFile('a.zip');[print(i.filename,i.flag_bits,i.compress_type,i.CRC,i.file_size) for i in z.infolist()]"
```
**Pitfalls:** Filenames and sizes are visible even when encrypted: a known file name (e.g. `LICENSE`, `logo.png`, `.git/HEAD`) suggests known-plaintext. Small files with known CRC can be brute-forced by CRC (see below).
**Sources:** https://github.com/kimci86/bkcrack

## Dictionary attack with John the Ripper (zip/rar/7z/pdf/office)
**When you see:** Any encrypted container and no known plaintext.
**Try:** Convert to a hash with the matching *2john tool, then crack.
```bash
zip2john a.zip > h.txt          # rar2john a.rar ; 7z2john a.7z ; pdf2john a.pdf ; office2john a.docx ; keepass2john db.kdbx
john --wordlist=/usr/share/wordlists/rockyou.txt h.txt
john --show h.txt
john --wordlist=rockyou.txt --rules=Jumbo h.txt               # mangling rules
john --incremental=Digits --min-length=4 --max-length=8 h.txt # PINs/dates
```
`7z2john` needs perl `Compress::Raw::Lzma` (`sudo apt install libcompress-raw-lzma-perl`). On Kali tools are at `/usr/share/john/*.py` or `*2john` in PATH.
**Pitfalls:** For multi-file zips, zip2john prints one hash per file; john cracks them all (same password usually). `john --show` after a run, since cracked hashes are stored in `~/.john/john.pot` and re-runs print nothing.
**Sources:** https://github.com/openwall/john

## Hashcat modes for archives/docs
**When you see:** You want GPU speed or masks.
**Try:** Strip the filename prefix from the *2john output (keep from `$pkzip$`/`$zip2$`/`$rar5$`...) and use the right mode.
```text
17200  PKZIP (compressed)          $pkzip2$ ... (or $pkzip$)
17210  PKZIP (uncompressed/store)
17220  PKZIP compressed multi-file ; 17225 mixed multi-file ; 17230 multi-file checksum-only
13600  WinZip AES                  $zip2$
12500  RAR3-hp (encrypted headers) $RAR3$*0*
23700  RAR3-p (uncompressed)       $RAR3$*1*
13000  RAR5                        $rar5$
11600  7-Zip                       $7z$
10400/10500/10600/10700  PDF 1.1-1.3 / 1.4-1.6 / 1.7 L3 / 1.7 L8
9400/9500/9600  MS Office 2007/2010/2013+ ; 9700/9800 Office <=2003
13400  KeePass
```
```bash
hashcat -m 13000 hash.txt rockyou.txt
hashcat -m 17200 hash.txt -a 3 'flag?d?d?d?d'
hashcat -m 11600 hash.txt rockyou.txt -r rules/best64.rule
```
**Pitfalls:** "Hash contains unsupported compression type for current mode" = wrong PKZIP sub-mode; try 17210/17220/17225. Some long zip2john hashes are not accepted by hashcat; fall back to john.
**Sources:** https://hamcodes.gitbook.io/hackersnotes/tools/password-cracking/cracking-the-hashes , https://hashcat.net/forum/thread-10573.html

## bkcrack: known-plaintext attack on ZipCrypto (no password needed)
**When you see:** `7z l -slt` shows `ZipCrypto Store` or `ZipCrypto Deflate`; you know >= 12 bytes of one encrypted file (file header like PNG/ZIP/PDF/XML, or the same file exists unencrypted elsewhere, e.g. a public image/LICENSE).
**Try:** Write the known bytes to a file (or point to an unencrypted zip containing the same file), recover the 3 internal keys, then decrypt or strip the password.
```bash
bkcrack -L secret.zip
# PNG header known plaintext (16 bytes: signature + IHDR length/type)
printf '\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR' > png_hdr.bin
bkcrack -C secret.zip -c flag.png -p png_hdr.bin
# plaintext taken from another (unencrypted) zip that holds the same file
bkcrack -C secret.zip -c logo.png -P plain.zip -p logo.png
# known bytes not at file start: -o offset ; extra sparse bytes with -x <offset> <hex>
bkcrack -C secret.zip -c doc.xml -p known.txt -o 30 -x 0 504b0304
# use keys
bkcrack -C secret.zip -k c4490e28 b414a23d 91404b31 -D nopass.zip           # remove password
bkcrack -C secret.zip -k c4490e28 b414a23d 91404b31 -U newpass.zip easy     # set new password
bkcrack -C secret.zip -c flag.txt -k <k0> <k1> <k2> -d flag.deflate && python3 tools/inflate.py < flag.deflate > flag.txt
# recover the original password from keys
bkcrack -k <k0> <k1> <k2> -r 1..12 ?p
bkcrack -k <k0> <k1> <k2> --bruteforce ?a --length 12
```
Requirements: >= 12 known bytes, >= 8 contiguous. For Deflate entries, known plaintext must be of the COMPRESSED stream, so header guessing works best with `Store` entries (PNG/JPG/ZIP inside zip are usually stored because they are already compressed).
**Pitfalls:** Does not work on AES (WinZip AES-128/256). pkcrack needs 13 bytes. Download the prebuilt release binary before the event.
**Sources:** https://github.com/kimci86/bkcrack , https://github.com/kimci86/bkcrack/blob/master/example/tutorial.md , https://ctftime.org/writeup/39498

## Useful known-plaintext headers for bkcrack
**When you see:** An encrypted entry whose extension you know.
**Try:** Use these first bytes:
```text
PNG   89 50 4E 47 0D 0A 1A 0A 00 00 00 0D 49 48 44 52  (16 bytes, always)
ZIP   50 4B 03 04 14 00 00 00 (often) ; also "mimetype" for ODT/EPUB at offset 30
PDF   25 50 44 46 2D 31 2E  ("%PDF-1.") + version + 0A 25
XML/SVG  <?xml version="1.0" encoding="UTF-8"?>
DOCX/XLSX inner zip: [Content_Types].xml filename at offset 30
ELF   7F 45 4C 46 02 01 01 00 00 00 00 00 00 00 00 00
BMP   42 4D + size... ; GIF 47 49 46 38 39 61 ; JPEG FF D8 FF E0 00 10 4A 46 49 46 00 01
.git/HEAD  "ref: refs/heads/master\n" or "main"
```
**Pitfalls:** JPEG JFIF header is only 11 constant bytes; add `-x` extra bytes (e.g. `FF DB` at offset 20) to reach 12.
**Sources:** https://github.com/kimci86/bkcrack

## fcrackzip (old but quick) and brute-force masks
**When you see:** Old-style ZipCrypto zip and short password hints ("4-digit PIN", "lowercase 5 letters").
**Try:**
```bash
fcrackzip -u -D -p rockyou.txt a.zip         # -u verifies by unzipping (removes false positives)
fcrackzip -u -b -c 1 -l 4-6 a.zip            # brute: -c a=lower A=upper 1=digits !=symbols
john --mask='?d?d?d?d' h.txt
```
**Pitfalls:** fcrackzip does not support AES zips. Without `-u` it prints many false positives.
**Sources:** https://github.com/openwall/john

## Fake (pseudo) encryption in ZIP headers
**When you see:** Zip asks for a password but john cannot crack it, or `7z`/`binwalk -e` extracts it fine, or the challenge says "it's not really locked".
**Try:** The general purpose bit flag bit 0 marks encryption. In the local header (`50 4B 03 04`, flag at offset +6) and central directory (`50 4B 01 02`, flag at offset +8) set it to even (e.g. `09 00` -> `08 00`, `01 00` -> `00 00`).
```python
d = bytearray(open('a.zip','rb').read())
for sig, off in ((b'PK\x03\x04', 6), (b'PK\x01\x02', 8)):
    i = d.find(sig)
    while i != -1:
        d[i+off] &= 0xFE; i = d.find(sig, i+4)
open('fixed.zip','wb').write(d)
```
Then `unzip fixed.zip`. Alternatively `7z x a.zip` sometimes ignores the bit.
**Pitfalls:** Only clear bit 0 when the data really is unencrypted (true encryption adds a 12-byte header and garbage output).
**Sources:** https://sourceforge.net/p/sevenzip/bugs/1467/

## CRC32 brute force for tiny encrypted files
**When you see:** Encrypted zip with files of 1-6 bytes each (e.g. 30 files of 4 bytes) and AES or unknown password.
**Try:** CRC32 of each file is in the header; brute-force all printable strings of that length to find matching content, then concatenate.
```python
import zipfile, zlib, itertools, string
z = zipfile.ZipFile('a.zip'); cs = string.printable[:95]
for i in z.infolist():
    for p in itertools.product(cs, repeat=i.file_size):
        s = ''.join(p).encode()
        if zlib.crc32(s) == i.CRC: print(i.filename, s); break
```
**Pitfalls:** Feasible up to ~5 bytes in Python; use multiple candidates for 6+ (collisions possible).
**Sources:** https://github.com/kimci86/bkcrack

## Nested archives (zip in zip in zip...)
**When you see:** `1000.zip` containing `999.zip`..., or mixed gz/bz2/xz/tar layers; password = next filename.
**Try:** Loop with `file` detection.
```bash
f=start.bin; while true; do t=$(file -b "$f"); echo "$t"; case "$t" in
 Zip*) mkdir -p x && unzip -o -q "$f" -d x && f=$(ls -t x/* | head -1);;
 gzip*) mv "$f" t.gz && gunzip -f t.gz && f=t;; bzip2*) mv "$f" t.bz2 && bunzip2 -f t.bz2 && f=t;;
 XZ*) mv "$f" t.xz && unxz -f t.xz && f=t;; POSIX\ tar*) tar xf "$f" && f=$(tar tf "$f" | head -1);;
 *) break;; esac; done; cat "$f"
```
Python with `zipfile`, `tarfile`, `gzip`, `bz2`, `lzma` is more robust; try password = inner filename or comment.
**Pitfalls:** Watch out for zip bombs (`unzip -l` sizes first). Each layer may also be base64 or reversed.
**Sources:** https://github.com/kimci86/bkcrack

## RAR and 7z specifics
**When you see:** RAR (`52 61 72 21 1A 07 00` v4, `52 61 72 21 1A 07 01 00` v5), 7z (`37 7A BC AF 27 1C`).
**Try:**
```bash
unrar lt a.rar ; 7z l -slt a.7z
rar2john a.rar > h ; john --wordlist=rockyou.txt h ; hashcat -m 13000 h rockyou.txt
7z2john a.7z > h ; hashcat -m 11600 h rockyou.txt
```
RAR comments (`unrar l` shows them), RAR "recovery record", and NTFS alternate data streams (RAR can store ADS: `unrar x -os` on Windows) can hide data.
**Pitfalls:** RAR with encrypted headers (`-hp`) hides file names too (12500/13000). 7z with header encryption likewise.
**Sources:** https://hamcodes.gitbook.io/hackersnotes/tools/password-cracking/cracking-the-hashes

## Encrypted PDF and Office documents
**When you see:** PDF asks for open password, DOCX/XLSX "password to open" (file is actually OLE CFB `D0 CF 11 E0`), or only an edit/permissions password.
**Try:**
```bash
pdf2john a.pdf > h ; john --wordlist=rockyou.txt h
qpdf --decrypt --password='' a.pdf out.pdf        # owner-password-only PDFs open with empty user password
office2john a.docx > h ; john --wordlist=rockyou.txt h
msoffcrypto-tool -p password a.docx out.docx       # decrypt after cracking (pip install msoffcrypto-tool)
```
Sheet/workbook protection (not open-password) in XLSX: unzip and delete `<sheetProtection .../>` from `xl/worksheets/sheet1.xml`, re-zip.
**Pitfalls:** Encrypted OOXML is not a zip (it's OLE), so `unzip` fails: that is the tell for real encryption.
**Sources:** https://github.com/openwall/john
