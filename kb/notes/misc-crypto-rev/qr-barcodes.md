---
title: QR codes, barcodes, and 2D codes (decode, repair, reconstruct from data)
category: misc
tags: [qr, qrcode, zbarimg, zbar, zxing, pyzbar, qrazybox, strong-qr-decoder, reed-solomon, format-information, mask-pattern, finder-pattern, damaged-qr, partial-qr, inverted-qr, micro-qr, aztec, datamatrix, pdf417, maxicode, code128, code39, ean13, upc, barcode, binary-to-qr, 0-1-grid, gif-frames, base45, hc1]
sources: [https://github.com/mchehab/zbar, https://github.com/zxing/zxing, https://github.com/ctfwiki/qrazybox, https://github.com/waidotto/strong-qr-decoder, https://www.robertxiao.ca/hacking/ctf-writeup/mma2015-qrcode/, https://medium.com/@nteezy/how-to-decode-a-partially-visible-or-damaged-qr-code-a-ctf-writeup-for-stack-the-flags-2020-4ef0eb6a018f, https://emree-1.github.io/posts/newyearctf2025-broken-qrcode, https://www.thonky.com/qr-code-tutorial/, https://blog.csdn.net/f1agccc/article/details/147709479]
---
# QR codes and barcodes

## Decode a clean QR / barcode offline
**When you see:** a QR, Data Matrix, Aztec, PDF417, or 1D barcode image; screenshot of a code; code inside a PDF/video frame.
**Try:**
```bash
zbarimg --raw qr.png                      # QR, Code128, Code39, EAN/UPC, PDF417 (zbar >= 0.23 also some others)
zbarimg --raw -Sbinary qr.png > out.bin   # binary payloads (zip/png inside a QR)
java -cp javase.jar:core.jar com.google.zxing.client.j2se.CommandLineRunner --try_harder qr.png   # ZXing: Aztec, DataMatrix, MaxiCode too
python3 -c "from pyzbar.pyzbar import decode;from PIL import Image;print(decode(Image.open('qr.png')))"
# many codes / frames: split GIF or video then scan each
convert anim.gif frame_%03d.png && for f in frame_*.png; do zbarimg --raw -q "$f"; done
ffmpeg -i vid.mp4 -vf fps=5 f_%04d.png
```
Phone camera apps also work but avoid opening URLs blindly.
**Pitfalls:** zbar fails on inverted (white-on-black) codes - invert first (`convert qr.png -negate inv.png`); add a white quiet zone border (`convert qr.png -bordercolor white -border 40 b.png`); upscale tiny codes with nearest neighbour (`-filter point -resize 800%`).
**Sources:** https://github.com/mchehab/zbar , https://github.com/zxing/zxing

## Build a QR image from 0/1 text, hex, or pixel lists
**When you see:** a square number of bits (21x21=441, 25x25=625, 29x29=841, 33x33=1089 ... version v is 17+4v modules per side), lines of `#`/space or `1`/`0`, or a list of black-pixel coordinates.
**Try:**
```python
from PIL import Image
import math
bits=''.join(c for c in open('bits.txt').read() if c in '01')
n=int(math.isqrt(len(bits))); assert n*n==len(bits), len(bits)
scale=10; img=Image.new('1',(n*scale+80,n*scale+80),1)
for i,b in enumerate(bits):
    if b=='1':
        x,y=(i%n)*scale+40,(i//n)*scale+40
        for dx in range(scale):
            for dy in range(scale): img.putpixel((x+dx,y+dy),0)
img.save('qr.png')
```
Then `zbarimg --raw qr.png`; if it fails try inverted bits (1=white) and transposed order.
**Pitfalls:** length not a perfect square -> maybe it includes newlines, or it is a 1D barcode (Code128 widths) or ASCII art for something else.
**Sources:** https://www.thonky.com/qr-code-tutorial/

## Repair damaged or partial QR codes (QRazyBox, format info, masks)
**When you see:** a QR with missing corners/finder patterns, torn/burned/blurred parts, colors swapped, half a code, or a code that scanners reject.
**Try:**
1. Redraw finder patterns (three 7x7 squares) and timing patterns (alternating modules on row/column 6) if missing.
2. Read the 15-bit format information next to the top-left finder (also duplicated along bottom-left/top-right) and look up ECC level + mask pattern (0-7) in the format table; if destroyed, try all 32 combinations.
3. Load into QRazyBox (offline: clone `ctfwiki/qrazybox` and open index.html): draw/import the grid, set format info, use "Data Sequence Analysis" and "Reed-Solomon Decoder" with erasures marked for unknown modules.
4. `strong-qr-decoder` (sqrd) decodes from a text grid and reports per-block data even with errors.
5. Low/Medium/Quartile/High ECC recover about 7/15/25/30% of codewords; mark unknown modules as erasures (doubles recovery power).
```bash
git clone https://github.com/waidotto/strong-qr-decoder && cd strong-qr-decoder
python3 sqrd.py grid.txt        # grid.txt uses X/# for dark, _/. for light, ? for unknown (check README)
```
**Pitfalls:** a flag recovered from partially wrong data may have character slips (3/E, 0/O, 4/A); fix with the flag format. Version >= 7 codes also carry version info blocks.
**Sources:** https://github.com/ctfwiki/qrazybox , https://github.com/waidotto/strong-qr-decoder , https://www.robertxiao.ca/hacking/ctf-writeup/mma2015-qrcode/ , https://medium.com/@nteezy/how-to-decode-a-partially-visible-or-damaged-qr-code-a-ctf-writeup-for-stack-the-flags-2020-4ef0eb6a018f , https://emree-1.github.io/posts/newyearctf2025-broken-qrcode

## QR split across channels, layers, or pieces
**When you see:** an image that looks like noise; four quarter-QRs; several images to overlay; QR hidden in one RGB bit plane.
**Try:** stegsolve / `zsteg -a` / Python to extract each bit plane and colour channel; XOR/overlay pieces (see xor.md); stitch quarters with `convert a.png b.png +append top.png` and `-append`; rotate pieces (finder patterns go top-left, top-right, bottom-left).
```python
from PIL import Image
im=Image.open('x.png').convert('RGB')
for ch,idx in (('R',0),('G',1),('B',2)):
    for bit in range(8):
        Image.eval(im.split()[idx], lambda v,b=bit: 255 if (v>>b)&1 else 0).save(f'{ch}{bit}.png')
```
**Pitfalls:** many pieces could be in a GIF's frames or PNG chunks; check `exiftool`, `binwalk`, `identify -verbose` first.
**Sources:** https://github.com/ctfwiki/qrazybox

## 1D barcodes and other 2D symbologies
**When you see:** vertical bars (Code128, Code39, EAN-13, UPC-A, Interleaved 2 of 5, Codabar), stacked rows (PDF417 on IDs/boarding passes), bullseye in centre (Aztec, boarding passes/tickets), small square with L-shaped border (Data Matrix), hexagons with bullseye (MaxiCode, UPS).
**Try:** `zbarimg` (1D, QR, PDF417), ZXing CommandLineRunner with `--try_harder --possible_formats AZTEC,DATA_MATRIX,MAXICODE`; online fallback: zxing.org/w/decode.jspx. Bars given as widths/text: rebuild with python-barcode or decode manually with the Code128 width table.
**Pitfalls:** 1D scanners need enough horizontal resolution; crop and enlarge. Code39 may use full-ASCII mode (`+A` = lowercase a).
**Sources:** https://github.com/zxing/zxing , https://blog.csdn.net/f1agccc/article/details/147709479 (HackMyVM 062 Code 128)

## QR payload is itself encoded
**When you see:** decoded text like `HC1:...` (EU digital COVID certificate = Base45 + zlib + CBOR/COSE), `WIFI:T:WPA;S:ssid;P:pass;;`, `otpauth://totp/...?secret=BASE32` (TOTP seed - generate codes with `oathtool --totp -b SECRET`), `BEGIN:VCARD`, raw bytes (binary QR containing a zip/png), or another layer of base64.
**Try:**
```bash
zbarimg --raw qr.png | sed 's/^HC1://' > b45.txt      # then base45 decode -> zlib.decompress -> cbor2.loads
oathtool --totp -b 'JBSWY3DPEHPK3PXP'
zbarimg --raw -Sbinary qr.png > blob && file blob
```
**Pitfalls:** zbar may mangle binary data unless `-Sbinary` is used (zbar >= 0.23.1).
**Sources:** https://github.com/mchehab/zbar
