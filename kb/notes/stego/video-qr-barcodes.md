---
title: Video forensics, QR codes and barcodes
category: stego
tags: [video, mp4, mkv, avi, ffmpeg, ffprobe, frames, subtitles, mkvextract, mkvtoolnix, attachments, fonts, audio track, qr code, qr repair, qrazybox, zbarimg, pyzbar, barcode, datamatrix, aztec, pdf417, finder pattern, format information, reed-solomon, tesseract ocr]
sources: [https://dev.to/rudycandy/ffmpeg-for-ctf-forensics-3hge, https://ctftime.org/writeup/5981, https://dev.to/rudycandy/zbarimg-in-ctf-qrbarcode-decoding-techniques-and-common-challenge-patterns-i4, https://github.com/ctfwiki/qrazybox, https://ctftime.org/writeup/39908, https://emree-1.github.io/posts/newyearctf2025-broken-qrcode, https://www.robertxiao.ca/hacking/ctf-writeup/mma2015-qrcode/, https://qr.koehr.ing/help/examples/basic-example.html]
---
# Video forensics, QR codes and barcodes

## Video triage: streams and metadata
**When you see:** .mp4/.mkv/.avi/.mov/.webm challenge.
**Try:** List ALL streams (video, audio, subtitle, attachment, data, cover art) and tags before watching.
```bash
ffprobe -v quiet -show_format -show_streams v.mkv | less
ffprobe -v error -show_entries stream=index,codec_type,codec_name:stream_tags=title,language -of compact v.mkv
exiftool -a -u v.mp4 | grep -iE 'comment|title|artist|description|encoder|gps'
mkvinfo v.mkv ; mkvmerge -i v.mkv          # mkvtoolnix: tracks + attachments (fonts!)
strings -n 8 v.mp4 | grep -iE 'flag|ctf' ; binwalk v.mp4
```
**Pitfalls:** A flag can be a still image attached as an "album art"/attached_pic stream that players never show. GPS in phone videos -> OSINT.
**Sources:** https://dev.to/rudycandy/ffmpeg-for-ctf-forensics-3hge

## Extract frames and find the odd one
**When you see:** Flag flashes for one frame, subliminal frame, "blink and you miss it", QR fragments across frames.
**Try:**
```bash
mkdir frames && ffmpeg -i v.mp4 frames/f_%05d.png               # every frame
ffmpeg -i v.mp4 -vf fps=1 frames/s_%04d.png                      # 1 per second (long videos)
ffmpeg -i v.mp4 -vf "select='gt(scene,0.3)'" -vsync vfr frames/scene_%03d.png   # scene changes only
ffmpeg -ss 00:01:23 -i v.mp4 -frames:v 1 one.png
ls -S frames | head        # outlier file sizes = different content
zbarimg frames/*.png 2>/dev/null | sort -u ; tesseract frames/f_00042.png - 
convert frames/*.png -evaluate-sequence max stacked.png    # merge moving pixels / split QR parts
```
**Pitfalls:** Duplicate-frame detection: `md5sum frames/* | sort | uniq -c -w32 | sort -n | head`. Frame timing (variable frame rate) can encode data; check `ffprobe -show_frames`.
**Sources:** https://dev.to/rudycandy/ffmpeg-for-ctf-forensics-3hge

## Extract audio, subtitle, attachment and data streams
**When you see:** MKV with multiple tracks, subtitles, fonts, or unknown data stream.
**Try:**
```bash
ffmpeg -i v.mp4 -vn audio.wav                         # then audio.md workflow (spectrogram, morse, DTMF)
ffmpeg -i v.mkv -map 0:a:1 track2.wav                 # second audio track
ffmpeg -i v.mkv -map 0:s:0 subs.srt                   # subtitle track
ffmpeg -i v.mkv -map 0:3 -c copy stream3.bin          # raw data stream by index
mkvextract tracks v.mkv 2:subs.ass 3:data.bin
mkvextract attachments v.mkv 1:font1.ttf 2:font2.ttf
ffmpeg -dump_attachment:t "" -i v.mkv                 # dump all attachments
```
Font trick: a subtitle rendered with a custom (attached) font shows different glyphs than the text says; replay with `mpv --sub-font=` or inspect glyphs in FontForge. Two near-identical audio tracks: subtract them (`sox -m a.wav -v -1 b.wav diff.wav`).
**Pitfalls:** ASS subtitles may have lines with zero duration or positioned off-screen; read the .ass text directly.
**Sources:** https://ctftime.org/writeup/5981 , https://dev.to/rudycandy/ffmpeg-for-ctf-forensics-3hge

## Speed, repair and broken containers
**When you see:** Video won't play, missing moov atom, sped-up/slow footage, upside-down video.
**Try:**
```bash
ffmpeg -i broken.mp4 -c copy fixed.mp4 ; ffmpeg -err_detect ignore_err -i broken.mp4 fixed.mp4
untrunc good_reference.mp4 broken.mp4          # rebuild missing moov using a similar healthy file
ffmpeg -i v.mp4 -filter:v "setpts=4.0*PTS" slow.mp4
ffmpeg -i v.mp4 -vf "vflip,hflip" rot.mp4 ; ffmpeg -i v.mp4 -vf reverse rev.mp4
```
**Pitfalls:** Check the `ftyp` magic at offset 4; a fixed header can make ffmpeg readable again.
**Sources:** https://dev.to/rudycandy/ffmpeg-for-ctf-forensics-3hge

## QR / barcode decoding (zbarimg)
**When you see:** QR, Data Matrix, Aztec, PDF417, EAN/Code128 barcodes; grids of black/white squares; images of 21x21, 25x25... modules.
**Try:**
```bash
zbarimg qr.png ; zbarimg --raw -q qr.png
convert qr.png -negate inv.png && zbarimg inv.png                      # white-on-black QR
convert qr.png -resize 400% -filter point big.png && zbarimg big.png   # tiny QR
convert qr.png -colorspace gray -threshold 50% bw.png                  # colored/noisy QR
convert qr.png -bordercolor white -border 40 bordered.png              # missing quiet zone
python3 -c "from pyzbar.pyzbar import decode;from PIL import Image;print(decode(Image.open('qr.png')))"
dmtxread dm.png                                                         # Data Matrix (libdmtx)
```
**Pitfalls:** zbar does not decode Data Matrix or Aztec (use libdmtx / zxing). QR data may be bytes (binary payload, e.g. a zip) - use `--raw` and redirect; or another QR/base64 layer.
**Sources:** https://dev.to/rudycandy/zbarimg-in-ctf-qrbarcode-decoding-techniques-and-common-challenge-patterns-i4

## Repair damaged/partial QR codes (QRazyBox)
**When you see:** QR missing a finder square, smudged, partially covered, only half visible, or decoder fails after preprocessing.
**Try:** Redraw the three 7x7 finder patterns (top-left, top-right, bottom-left), timing patterns (alternating modules on row 6 / column 6), and the alignment pattern (version >= 2, 5x5 near bottom-right). Then load into QRazyBox (self-host the static site from github.com/ctfwiki/qrazybox or merri/qrazybox): set version/size, paint modules, use "Tools -> Brute-force Format Info" and "Extract QR Information" / "Reed-Solomon Decoder" to recover data from partial codewords (mark unknown modules as gray = erasures).
**Pitfalls:** Format info (EC level + mask) is stored twice: around the top-left finder, and split between bottom-left and top-right; if one copy survives, copy it to the other. Up to ~30% recoverable at EC level H, fewer at L. The dark module at (4V+9, 8) is always black.
**Sources:** https://github.com/ctfwiki/qrazybox , https://ctftime.org/writeup/39908 , https://emree-1.github.io/posts/newyearctf2025-broken-qrcode , https://www.robertxiao.ca/hacking/ctf-writeup/mma2015-qrcode/ , https://qr.koehr.ing/help/examples/basic-example.html

## QR built from data (bits, text art, pixels)
**When you see:** A string of 441/625/841... 0s and 1s (perfect squares of 21+4k), or text art of `#`/space or emojis.
**Try:** Reshape into an NxN grid and render.
```python
from PIL import Image; import math
s = ''.join(c for c in open('bits.txt').read() if c in '01'); n = int(math.isqrt(len(s)))
im = Image.new('1', (n, n))
im.putdata([0 if c == '1' else 1 for c in s])
im.resize((n*10, n*10), Image.NEAREST).save('qr.png')
```
Then add a white border and zbarimg. Try inverted mapping if it fails.
**Pitfalls:** 21x21 = version 1. If length isn't a square, check for row separators or a different module encoding (2 chars per module).
**Sources:** https://dev.to/rudycandy/zbarimg-in-ctf-qrbarcode-decoding-techniques-and-common-challenge-patterns-i4
