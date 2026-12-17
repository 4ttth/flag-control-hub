---
title: PNG, JPEG, GIF, BMP structure tricks and repair
category: stego
tags: [png, jpeg, jpg, gif, bmp, webp, ihdr, crc, idat, iend, tEXt, zTXt, pngcheck, pcrt, exif, thumbnail, appended data, ffd9, steghide, stegseek, outguess, jsteg, jphide, f5, stegdetect, corrupted header, width height, apng, frames, hex editor]
sources: [https://wildwestcybersecurity.github.io/ctf-wiki-ENGLISH/misc/picture/png/, https://dev.to/rudycandy/pngcheck-in-ctf-how-to-analyze-and-repair-png-files-84o, https://github.com/sherlly/PCRT, https://github.com/aljazmedic/png-tools, https://ctftime.org/writeup/23251, https://github.com/RickdeJager/stegseek, https://github.com/DominicBreuker/stego-toolkit, https://theromanxpl0it.github.io/ctf_backdoorctf17/2017/09/25/dead-png2.html]
---
# PNG, JPEG, GIF, BMP structure tricks and repair

## PNG anatomy cheat-sheet (know these bytes)
**When you see:** Any PNG task, a hex dump that "almost" looks like PNG.
**Try:** Signature `89 50 4E 47 0D 0A 1A 0A`. Then chunks: `[4-byte BE length][4-byte type][data][4-byte CRC over type+data]`. First chunk IHDR always `00 00 00 0D 49 48 44 52`, then width (4 bytes BE at offset 0x10), height (offset 0x14), bit depth, color type, compression, filter, interlace, CRC (offset 0x1D). Critical chunks: IHDR, PLTE, IDAT, IEND. IEND is always `00 00 00 00 49 45 4E 44 AE 42 60 82`. Ancillary chunks (lowercase first letter) like tEXt, zTXt, iTXt, tIME, pHYs, gAMA, or custom (`flAg`, `stEg`) can carry data.
```bash
pngcheck -vtp image.png        # list chunks, offsets, CRC status, print text chunks
pngcheck -c image.png          # colorized
xxd image.png | head -5
```
**Pitfalls:** Chunk type case matters (bit 5 of each letter = flags). "No errors detected" does not mean nothing is hidden: still read tEXt and look past IEND.
**Sources:** https://wildwestcybersecurity.github.io/ctf-wiki-ENGLISH/misc/picture/png/ , https://dev.to/rudycandy/pngcheck-in-ctf-how-to-analyze-and-repair-png-files-84o

## PNG with wrong height/width (IHDR CRC error)
**When you see:** `pngcheck` says `CRC error in chunk IHDR (computed xxxxxxxx, expected yyyyyyyy)`; image opens on Windows but not Linux; image looks cut off at the bottom; Kali viewer says "IHDR CRC error".
**Try:** The stored CRC was computed for the ORIGINAL dimensions, so brute-force width/height until CRC32(type+data) matches, then patch. Often just increasing height reveals the flag below.
```python
import zlib, struct
d = open('image.png','rb').read()
ihdr = d[12:29]; crc = struct.unpack('>I', d[29:33])[0]
for w in range(1, 4000):
    for h in range(1, 4000):
        test = b'IHDR' + struct.pack('>II', w, h) + ihdr[12:]
        if zlib.crc32(test) & 0xffffffff == crc:
            print('found', w, h)
            open('fixed.png','wb').write(d[:16] + struct.pack('>II', w, h) + d[24:])
            raise SystemExit
```
Tools: `python3 png-tools ... --brute-dim` (aljazmedic/png-tools), PCRT (`python2 PCRT.py -i in.png -o out.png`), or just edit height bytes at 0x14 in a hex editor (hexedit, ghex, bless, ImHex, HxD) and ignore CRC (most viewers tolerate it, or fix CRC with the script).
**Pitfalls:** `binascii.crc32` on Python 2 is signed: mask `& 0xffffffff`. Brute only height first (fast) when width looks right. A CRC match does not guarantee clean pixels if IDAT was also tampered.
**Sources:** https://ctftime.org/writeup/23251 , https://github.com/aljazmedic/png-tools , https://github.com/sherlly/PCRT , https://wildwestcybersecurity.github.io/ctf-wiki-ENGLISH/misc/picture/png/

## Corrupted PNG signature, chunk names, or line endings
**When you see:** `file` says `data`; first bytes like `69 50 4E 47`, `89 50 4E 47 0A 1A 0A` (missing 0D), chunk names misspelled (`IADT`, `INED`, `IHDr`), pngcheck "invalid chunk name", "CRLF-converted", "EOF while reading".
**Try:** Patch the 8-byte signature; fix chunk names; if file went through DOS/UNIX conversion (0D0A <-> 0A), PCRT can re-insert bytes; recompute CRCs.
```bash
printf '\x89PNG\r\n\x1a\n' | dd of=broken.png bs=1 seek=0 count=8 conv=notrunc
sed -i 's/IADT/IDAT/g; s/INED/IEND/g' broken.png      # risky on binary but used in writeups; prefer python replace
python2 PCRT.py -v -i broken.png -o fixed.png          # -v = safe recovery mode
pngcheck -vv fixed.png
```
**Pitfalls:** Never edit the original. If chunk lengths are wrong, recompute from where the next valid chunk type appears. picoCTF "c0rrupt" style tasks combine: bad magic + bad chunk name + bad IDAT length.
**Sources:** https://github.com/sherlly/PCRT , https://theromanxpl0it.github.io/ctf_backdoorctf17/2017/09/25/dead-png2.html

## Extra IDAT / data hidden in zlib streams
**When you see:** pngcheck shows a short IDAT that is not last; IDAT after IEND; a chunk with zlib header `78 9C`/`78 DA`/`78 01`.
**Try:** Extract the chunk data (skip 8-byte length+type, drop 4-byte CRC) and decompress.
```python
import zlib, struct
d = open('image.png','rb').read(); i = 8
while i < len(d):
    L = struct.unpack('>I', d[i:i+4])[0]; t = d[i+4:i+8]; data = d[i+8:i+8+L]
    print(i, t, L)
    if t not in (b'IHDR', b'IDAT', b'IEND', b'PLTE'): print('  ', data[:80])
    i += 12 + L
```
```bash
python3 -c "import zlib;print(zlib.decompress(open('chunk.bin','rb').read()))"
```
**Pitfalls:** Also check `zsteg` which reports zlib-compressed data. Normal full IDATs often share one size (8192 or 65524); an odd one out is suspicious.
**Sources:** https://wildwestcybersecurity.github.io/ctf-wiki-ENGLISH/misc/picture/png/

## Data appended after IEND / after JPEG FFD9
**When you see:** pngcheck "additional data after IEND chunk"; file size larger than expected; `binwalk` shows a Zip/RAR/PNG after the image; JPEG with bytes after `FF D9`.
**Try:**
```bash
binwalk image.png ; binwalk -e image.png
python3 -c "d=open('image.png','rb').read();i=d.find(b'IEND')+8;open('tail.bin','wb').write(d[i:])"
python3 -c "d=open('img.jpg','rb').read();i=d.rfind(b'\xff\xd9')+2;open('tail.bin','wb').write(d[i:])"
dd if=image.png of=tail.bin bs=1 skip=<offset>
file tail.bin ; xxd tail.bin | head
unzip -l image.png          # zip at end still unzips (zip reads central dir from end)
```
**Pitfalls:** The trailing data may be reversed (`tac`-style; check for `GNP`/`KP` reversed magic), XORed, or base64. JPEGs can contain `FF D9` inside the embedded thumbnail, so use the LAST occurrence (rfind) or parse.
**Sources:** https://dev.to/rudycandy/pngcheck-in-ctf-how-to-analyze-and-repair-png-files-84o

## JPEG structure, EXIF thumbnails, comments
**When you see:** JPEG with odd metadata, a thumbnail that differs from the main image, "preview", "small", "thumb".
**Try:** JPEG markers: SOI `FF D8`, APP0 JFIF `FF E0`, APP1 EXIF `FF E1`, COM comment `FF FE`, DQT `FF DB`, SOF0 `FF C0` (height then width), DHT `FF C4`, SOS `FF DA`, EOI `FF D9`.
```bash
exiftool -a -u -g1 img.jpg                           # all tags incl. unknown/duplicate
exiftool -b -ThumbnailImage img.jpg > thumb.jpg       # embedded thumbnail (may show original/flag)
exiftool -b -PreviewImage img.jpg > preview.jpg
exiftool -b -JpgFromRaw img.jpg > raw.jpg
exiftool -Comment -UserComment -XPComment -ImageDescription -Artist -Copyright img.jpg
jhead -v img.jpg ; identify -verbose img.jpg
exiftool -gpslatitude -gpslongitude -n img.jpg        # GPS -> OSINT location
```
Change JPEG height: edit the 2 bytes after `FF C0 00 11 08` (height, then width) to reveal cropped rows.
**Pitfalls:** EXIF UserComment/XP tags can be UTF-16; exiftool decodes them. Edited images often keep the ORIGINAL thumbnail (classic "cropped/redacted image" leak).
**Sources:** https://github.com/DominicBreuker/stego-toolkit

## steghide and stegseek (JPEG, BMP, WAV, AU)
**When you see:** JPEG/BMP/WAV/AU; no visible clue; challenge says "seek", "hide", "password".
**Try:**
```bash
steghide info img.jpg                                # asks passphrase; Enter = try empty
steghide extract -sf img.jpg -p ''                   # empty password
steghide extract -sf img.jpg -p 'guess' -xf out.txt
stegseek img.jpg /usr/share/wordlists/rockyou.txt    # cracks in seconds; writes img.jpg.out
stegseek --seed img.jpg                              # detect steghide even without password; recovers unencrypted payloads
stegseek img.jpg wordlist.txt -xf out.bin -f
docker run --rm -it -v "$(pwd):/steg" rickdejager/stegseek img.jpg rockyou.txt
```
**Pitfalls:** steghide does NOT support PNG ("the file format of "x.png" is not supported"). Error "could not extract any data with that passphrase!" = wrong pass or no steghide data. stegcracker is obsolete/slow; use stegseek. stegseek also tries empty password and filename automatically (skip with `-s`).
**Sources:** https://github.com/RickdeJager/stegseek , https://github.com/DominicBreuker/stego-toolkit

## Other JPEG stego tools: outguess, jsteg, jphide, F5, stegdetect
**When you see:** JPEG where steghide/stegseek fails; challenge mentions "guess", "outguess", "F5", "jsteg", "jphs".
**Try:**
```bash
stegdetect -tjopi -s 10.0 img.jpg          # tests: j=jsteg o=outguess p=jphide i=invisible secrets
stegbreak -t o -f wordlist.txt img.jpg      # brute outguess/jphide/jsteg
outguess -r img.jpg out.txt                 # no key
outguess -k 'password' -r img.jpg out.txt   # with key (also try outguess-0.13 for old files)
jsteg reveal img.jpg out.txt                # lukechampine/jsteg (Go)
jpseek img.jpg out.txt                      # JPHide/JPSeek (asks passphrase)
java -jar f5.jar x -p password -e out.txt img.jpg       # F5 extraction
```
**Pitfalls:** outguess always "extracts" something even with the wrong key, check `file out.txt`. stegdetect is old and has false positives/negatives. F5 default password in some builds is "abc123".
**Sources:** https://github.com/DominicBreuker/stego-toolkit

## GIF: frames, delays, palette, comments
**When you see:** Animated GIF, a frame that flashes too fast, GIF with odd timing, "blink", "frame".
**Try:**
```bash
identify -format '%s %T %wx%h\n' anim.gif          # frame index, delay (1/100s), size
convert anim.gif -coalesce frame_%03d.png          # split frames (coalesce fixes partial frames)
ffmpeg -i anim.gif frames/f_%04d.png
exiftool -a anim.gif | grep -i comment
gifsicle --info --color-info anim.gif               # per-frame info, palettes, comments
python3 -c "from PIL import Image;im=Image.open('anim.gif');print([ (im.seek(i), im.info.get('duration'))[1] for i in range(im.n_frames)])"
```
Frame delays can encode binary/morse (e.g. 10 vs 20 = 0/1). Stack frames: `convert frames*.png -evaluate-sequence max stacked.png`. Stegsolve Analyse -> Frame Browser.
**Pitfalls:** GIF is palette-based (max 256 colors); LSB in palette indices rather than RGB. APNG (animated PNG) frames: `apngdis anim.png` or `ffmpeg -i anim.png f_%03d.png`.
**Sources:** https://github.com/Zeecka/AperiSolve , https://github.com/bannsec/stegoVeritas

## BMP and raw pixel formats
**When you see:** BMP (`42 4D` = "BM"), strange width/height, image sheared or skewed diagonally.
**Try:** BMP header: file size at 0x02, pixel data offset at 0x0A, width at 0x12, height at 0x16 (little-endian, negative height = top-down), bpp at 0x1C. Skewed/diagonal image = wrong width; change width until it straightens. Raw pixels with no header: open in GIMP as "Raw image data" and slide width, or use Python `Image.frombytes('RGB',(w,h),data)`.
```bash
xxd -s 0x12 -l 8 -e image.bmp      # width/height little endian
zsteg -a image.bmp ; steghide extract -sf image.bmp
```
**Pitfalls:** BMP rows are padded to 4-byte multiples; padding bytes can hold data. Gap between header end and pixel offset (0x0A) can also hide data.
**Sources:** https://github.com/zed-0xff/zsteg
