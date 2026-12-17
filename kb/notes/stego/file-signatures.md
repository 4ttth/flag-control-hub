---
title: File signatures (magic bytes), carving and header repair
category: stego
tags: [magic bytes, file signature, header, trailer, footer, hex, xxd, file command, binwalk, foremost, scalpel, bulk_extractor, carving, entropy, xor, reversed file, corrupted header, fix header, hexedit, imhex, dd]
sources: [https://en.wikipedia.org/wiki/List_of_file_signatures, https://github.com/ReFirmLabs/binwalk, https://github.com/korczis/foremost, https://github.com/sleuthkit/scalpel, https://wildwestcybersecurity.github.io/ctf-wiki-ENGLISH/misc/picture/png/, https://github.com/DominicBreuker/stego-toolkit]
---
# File signatures (magic bytes), carving and header repair

## Magic bytes table: images
**When you see:** `file` says `data`, or you need to spot an embedded file in a hex dump.
**Try:** Compare the first bytes (and trailers) with this table.
```text
PNG    89 50 4E 47 0D 0A 1A 0A  (".PNG....")   trailer IEND AE 42 60 82
JPEG   FF D8 FF (E0 JFIF / E1 Exif / DB / EE)    trailer FF D9
GIF    47 49 46 38 37 61 / 47 49 46 38 39 61 ("GIF87a"/"GIF89a")  trailer 00 3B
BMP    42 4D ("BM")
TIFF   49 49 2A 00 (II*.) / 4D 4D 00 2A (MM.*)
WEBP   52 49 46 46 xx xx xx xx 57 45 42 50 ("RIFF....WEBP")
ICO    00 00 01 00 ; PSD 38 42 50 53 ("8BPS") ; HEIC ....66 74 79 70 68 65 69 63 ("ftypheic")
SVG    3C 3F 78 6D 6C or 3C 73 76 67 ("<?xml"/"<svg")
```
**Pitfalls:** A JPEG beginning `FF D8 FF E1` is EXIF (camera); its embedded thumbnail contains a second `FF D8 ... FF D9`.
**Sources:** https://en.wikipedia.org/wiki/List_of_file_signatures

## Magic bytes table: audio/video
**When you see:** Media blob without extension.
**Try:**
```text
WAV    52 49 46 46 xx xx xx xx 57 41 56 45 ("RIFF....WAVE")   data chunk "data"
AVI    52 49 46 46 xx xx xx xx 41 56 49 20 ("RIFF....AVI ")
MP3    49 44 33 ("ID3") or FF FB / FF F3 / FF F2 (frame sync)
FLAC   66 4C 61 43 ("fLaC") ; OGG 4F 67 67 53 ("OggS") ; MIDI 4D 54 68 64 ("MThd")
MP4/MOV/M4A/3GP  xx xx xx xx 66 74 79 70 ("....ftyp" at offset 4: isom, mp42, M4A, qt)
MKV/WEBM 1A 45 DF A3 ; FLV 46 4C 56 ; AU 2E 73 6E 64 (".snd")
```
**Pitfalls:** RIFF size field (bytes 4-7, little-endian) can be wrong after tampering; players still play, but extra data after the declared size is a hiding place.
**Sources:** https://en.wikipedia.org/wiki/List_of_file_signatures

## Magic bytes table: archives, documents, executables
**When you see:** Container blobs.
**Try:**
```text
ZIP/DOCX/XLSX/PPTX/JAR/APK/ODT/EPUB  50 4B 03 04 ("PK..") ; empty 50 4B 05 06 ; spanned 50 4B 07 08
   central directory 50 4B 01 02 ; end of central dir 50 4B 05 06
RAR4   52 61 72 21 1A 07 00 ; RAR5 52 61 72 21 1A 07 01 00 ("Rar!")
7z     37 7A BC AF 27 1C ; GZIP 1F 8B 08 ; BZIP2 42 5A 68 ("BZh") ; XZ FD 37 7A 58 5A 00
TAR    "ustar" at offset 257 ; LZ4 04 22 4D 18 ; ZSTD 28 B5 2F FD ; CAB 4D 53 43 46 ("MSCF")
zlib   78 01 / 78 5E / 78 9C / 78 DA (no magic file type; just a stream)
PDF    25 50 44 46 2D ("%PDF-")  trailer 25 25 45 4F 46 ("%%EOF")
OLE2 (doc/xls/ppt/msg/encrypted docx)  D0 CF 11 E0 A1 B1 1A E1
RTF    7B 5C 72 74 66 ("{\rtf")
ELF    7F 45 4C 46 ; PE/EXE/DLL 4D 5A ("MZ") ; Mach-O CF FA ED FE ; Java class CA FE BA BE
PCAP   D4 C3 B2 A1 / A1 B2 C3 D4 ; PCAPNG 0A 0D 0D 0A ; SQLite "SQLite format 3\0"
KDBX   03 D9 A2 9A ; PGP armored "-----BEGIN PGP" ; OpenSSH key "-----BEGIN OPENSSH"
```
**Pitfalls:** `PK` inside another file = embedded zip; always try `unzip -l` on any file with `PK\x03\x04` in it.
**Sources:** https://en.wikipedia.org/wiki/List_of_file_signatures

## Fix a wrong or missing header
**When you see:** `file` says `data` but the body resembles a known format (e.g. `IHDR` at offset 12 but first bytes are zeros; `JFIF` at offset 6 but no `FF D8`).
**Try:** Overwrite the first bytes with the right magic without truncating.
```bash
printf '\x89PNG\r\n\x1a\n' | dd of=f bs=1 seek=0 conv=notrunc      # PNG
printf '\xff\xd8\xff\xe0' | dd of=f bs=1 seek=0 conv=notrunc        # JPEG JFIF
printf 'PK\x03\x04' | dd of=f bs=1 seek=0 conv=notrunc              # ZIP
printf '%%PDF-1.5' | dd of=f bs=1 seek=0 conv=notrunc               # PDF
# if bytes are MISSING (not overwritten), prepend instead:
( printf '\x89PNG\r\n\x1a\n'; cat f ) > fixed.png
hexedit f      # or ImHex / HxD / ghex / bless for manual edits
```
**Pitfalls:** Decide overwrite vs prepend by checking where the next structure starts (e.g. PNG IHDR length must be at offset 8).
**Sources:** https://wildwestcybersecurity.github.io/ctf-wiki-ENGLISH/misc/picture/png/

## Reversed, XORed, or byte-swapped files
**When you see:** Trailer-looking bytes at the start (`82 60 42 AE 44 4E 45 49` = reversed IEND; `D9 FF` at start), `GNP`, `KP`, or a file full of one repeated byte where zeros should be.
**Try:**
```bash
python3 -c "d=open('f','rb').read();open('rev','wb').write(d[::-1])"                  # reverse whole file
python3 -c "d=open('f','rb').read();print(bytes(a^b for a,b in zip(d[:8],b'\x89PNG\r\n\x1a\n')).hex())"  # derive XOR key from known magic
python3 -c "k=0x5a;d=open('f','rb').read();open('x','wb').write(bytes(b^k for b in d))"
xortool f -c 00                       # guess key length/key assuming most common byte is 0x00
dd if=f conv=swab of=swapped          # swap byte pairs (16-bit endianness)
python3 -c "d=open('f','rb').read();open('nib','wb').write(bytes(((b&15)<<4)|(b>>4) for b in d))"   # nibble swap
```
**Pitfalls:** Multi-byte XOR keys: XOR the first 8-16 bytes with the expected magic to read the key and its period. Also check per-line reversal of hex dumps (`xxd -r` of a reversed hex text).
**Sources:** https://en.wikipedia.org/wiki/List_of_file_signatures

## binwalk: scan, extract, entropy
**When you see:** Any binary blob; firmware; image bigger than it should be.
**Try:**
```bash
binwalk f                         # signature scan
binwalk -e f                      # extract known types into _f.extracted/
binwalk -Me f                     # recursive (matryoshka)
binwalk --dd='.*' f               # carve every hit raw
binwalk -E f                      # entropy graph: flat high = compressed/encrypted region
binwalk -R '\x89PNG' f            # raw byte search
```
**Pitfalls:** Many false positives inside compressed data; verify offsets with xxd. binwalk v3 (Rust) changed some flags; keep v2 docs handy. Extracted zlib streams appear as files named by hex offset with no extension.
**Sources:** https://github.com/ReFirmLabs/binwalk

## foremost, scalpel, bulk_extractor, photorec
**When you see:** binwalk extraction fails or you need header/footer carving across a disk image, memory dump, or pcap blob.
**Try:**
```bash
foremost -i f -o fm_out                     # default types: jpg gif png bmp avi exe mpg wav riff wmv mov pdf ole doc zip rar htm cpp
foremost -t png,jpg,zip,pdf -i f -o fm2
scalpel -c /etc/scalpel/scalpel.conf -o sc_out f      # uncomment types in scalpel.conf first
bulk_extractor -o be_out f                  # emails, URLs, zip parts, exif, ccn...
photorec /d out/ f                          # interactive, file-system independent recovery
```
**Pitfalls:** foremost refuses to write into an existing non-empty output dir. scalpel does nothing until you uncomment types in its config.
**Sources:** https://github.com/korczis/foremost , https://github.com/sleuthkit/scalpel

## Manual carving with dd / python by offset
**When you see:** You know the start offset (from `grep -abo`/binwalk) and length.
**Try:**
```bash
grep -abo $'\x89PNG' f | head ; grep -abo 'PK' f | head
dd if=f of=out.bin bs=1 skip=$((0x1A2B)) count=4096
tail -c +$((OFFSET+1)) f > rest.bin
python3 -c "d=open('f','rb').read();s=d.find(b'\x89PNG');e=d.find(b'IEND',s)+8;open('c.png','wb').write(d[s:e])"
```
**Pitfalls:** `grep -abo` prints decimal offsets; `binwalk` prints decimal and hex. `dd bs=1` is slow on big files; use `skip_bytes,count_bytes` iflags with a larger bs.
**Sources:** https://github.com/ReFirmLabs/binwalk

## Data encoded as text (hex dump, base64, binary) inside files
**When you see:** Text file of hex pairs, `xxd`-style dump, long base64 strings, 0/1 strings, decimal byte lists.
**Try:**
```bash
xxd -r -p hex.txt > out.bin          # plain hex
xxd -r dump.txt > out.bin            # xxd-formatted dump with offsets
base64 -d b64.txt > out.bin ; base32 -d b32.txt > out.bin
python3 -c "s=open('bits.txt').read().split();print(bytes(int(b,2) for b in s))"
file out.bin
```
**Pitfalls:** Base64 of a PNG starts `iVBORw0KGgo`, JPEG `/9j/`, ZIP `UEsDB`, PDF `JVBERi0`, GZIP `H4sI`, ELF `f0VMR`. Recognize these at a glance.
**Sources:** https://en.wikipedia.org/wiki/List_of_file_signatures
