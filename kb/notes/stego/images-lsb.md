---
title: Image LSB and bit-plane steganography
category: stego
tags: [lsb, least significant bit, bit plane, zsteg, stegsolve, stegoveritas, aperisolve, stegonline, stegano, stepic, cloackedpixel, lsbsteg, openstego, png, bmp, alpha channel, pixel, rgb, color channel, data extract]
sources: [https://github.com/zed-0xff/zsteg, https://github.com/bannsec/stegoVeritas, https://github.com/Zeecka/AperiSolve, https://wildwestcybersecurity.github.io/ctf-wiki-ENGLISH/misc/picture/png/, https://github.com/DominicBreuker/stego-toolkit, https://dev.to/rudycandy/audacity-ctf-audio-forensics-2ko6]
---
# Image LSB and bit-plane steganography

## zsteg: automatic LSB detection for PNG/BMP
**When you see:** A PNG or BMP that looks normal; challenge mentions "bits", "LSB", "pixels", "least", "hidden in plain sight".
**Try:** Run all methods, read the hits (lines showing `text:` or `file:`), then extract the matching payload by its specifier.
```bash
gem install zsteg
zsteg image.png                     # default quick set
zsteg -a image.png                  # all methods (bits 1-8, all channel orders, lsb/msb, xy/yx...)
zsteg -a image.png | grep -iE 'flag|ctf|text|file'
zsteg -E 'b1,rgb,lsb,xy' image.png > payload.bin && file payload.bin
zsteg -E 'b1,a,lsb,xy'  image.png   # alpha channel only
zsteg image.png 2b,b,lsb,xy -v      # specific: 2 bits, blue, lsb-first, row order
zsteg --prime image.png             # only prime-indexed pixels
zsteg -l 0 -a image.png             # no 256-byte limit when scanning
```
Specifier format: `b<bits>,<channels>,<lsb|msb>,<order>`, e.g. `b1,rgb,lsb,xy`, `b2,r,msb,yx`, `b1,bgr,lsb,xy`. Orders: `xy` (rows), `yx` (columns), `XY`/`Xy`/`xY` (reversed directions).
**Pitfalls:** zsteg only supports PNG and BMP (convert JPEG? No: JPEG LSB does not survive; use JPEG tools). Output line `b1,rgb,lsb,xy .. text: "..."` with gibberish is often a false positive; look for readable text, `file:` hits (zip, PNG, etc.), or `OpenStego`/`Camouflage` detections. Data hidden with `msb` or with `bgr` order needs the exact specifier.
**Sources:** https://github.com/zed-0xff/zsteg

## Stegsolve: manual bit-plane and channel viewer
**When you see:** Text/QR visible only in one color plane; image with faint shapes; "look closer"; zsteg finds nothing textual.
**Try:** Open in Stegsolve, use arrows to cycle "Red plane 0..7, Green plane 0..7, Blue plane 0..7, Alpha plane", "Random colour map", "XOR/inverted". Use Analyse -> Data Extract to pick bits per channel (e.g. R0 G0 B0), row/column order, LSB/MSB first, then "Preview" and "Save Bin". Analyse -> Image Combiner XORs/subtracts two images. Analyse -> Stereogram Solver for magic-eye images. Analyse -> Frame Browser for GIF frames.
```bash
wget http://www.caesum.com/handbook/Stegsolve.jar -O stegsolve.jar   # get before the event
java -jar stegsolve.jar
```
**Pitfalls:** Requires Java. Save Bin output often starts with a magic header (PK = zip, 89 50 4E 47 = png). In HCTF 2016 the LSB data was a ZIP containing an ELF.
**Sources:** https://wildwestcybersecurity.github.io/ctf-wiki-ENGLISH/misc/picture/png/

## stegoVeritas: transforms + LSB brute + metadata in one run
**When you see:** Any image (gif, jpeg, png, tiff, bmp) and you want everything dumped to a folder.
**Try:**
```bash
pip3 install stegoveritas && stegoveritas_install_deps
stegoveritas image.png                         # default actions -> ./results
stegoveritas image.png -out res -imageTransform -bruteLSB -meta -trailing
stegoveritas image.png -extractLSB -red 0 -green 0 -blue 0      # pick bit indices per channel
stegoveritas anim.gif -extract_frames
stegoveritas image.jpg -steghide -wordlist rockyou.txt
```
Then browse `results/` images (bit planes, color maps, inverted, enhanced edges) and `results/keepers/` (carved files).
**Pitfalls:** Output folder gets large; open thumbnails in a file browser. `-bruteLSB` is slow on big images.
**Sources:** https://github.com/bannsec/stegoVeritas

## Python LSB extraction (custom order, single channel, reversed bits)
**When you see:** Tools fail; challenge hints at unusual order (column-first, only red, every Nth pixel, bits MSB-first, 2 LSBs).
**Try:** Write a short Pillow script, vary channel, bit, order, and bit endianness.
```python
from PIL import Image
im = Image.open('image.png').convert('RGBA'); w, h = im.size; px = im.load()
bits = []
for y in range(h):              # swap loops for column order
    for x in range(w):
        r, g, b, a = px[x, y]
        for c in (r, g, b):     # try (r,), (b,g,r), (a,), etc.
            bits.append(c & 1)  # (c >> 1) & 1 for bit 1
out = bytearray()
for i in range(0, len(bits) - 7, 8):
    byte = 0
    for bit in bits[i:i+8]:     # use reversed(bits[i:i+8]) for LSB-first bytes
        byte = (byte << 1) | bit
    out.append(byte)
open('lsb.bin', 'wb').write(out); print(out[:100])
```
**Pitfalls:** Use `.convert('RGB')` for palette ("P" mode) images only if the hiding was in RGB; palette-index LSB needs `im.getdata()` on the raw indices. If output is "near-readable", try reversed bit order or an offset of a few bits (zsteg `--shift`).
**Sources:** https://raw.githubusercontent.com/zernanvash/cheatsheet/main/blueprints/Steganography%20Blueprint.md

## Alpha channel / transparency hiding
**When you see:** RGBA PNG where the image looks fully opaque, or alpha values of 254/255; text visible when background removed.
**Try:** Look at Stegsolve "Alpha plane" views, zsteg `b1,a,lsb,xy`, or print distinct alpha values; alpha values themselves may be ASCII codes.
```python
from PIL import Image
im = Image.open('x.png'); a = im.getchannel('A')
print(sorted(set(a.getdata())))
print(bytes(v for v in a.getdata() if v != 255))   # alpha bytes as chars
im.convert('RGB').save('no_alpha.png')               # reveal RGB under fully transparent pixels
```
**Pitfalls:** Fully transparent pixels (alpha 0) can still hold RGB data that viewers hide.
**Sources:** https://raw.githubusercontent.com/zernanvash/cheatsheet/main/blueprints/Steganography%20Blueprint.md

## Pixel values as data (not LSB)
**When you see:** Image is tiny (e.g. 1 px tall, 30x1), grayscale noise row, or pixel colors look like random but limited values.
**Try:** Dump raw pixel values and interpret as ASCII, or one channel as characters; check if colors map to hex string (#666c61 = "fla").
```python
from PIL import Image
im = Image.open('x.png').convert('RGB')
print(bytes(c for p in im.getdata() for c in p))          # all channels
print(''.join('%02x%02x%02x' % p for p in im.getdata()))  # hex colors
```
**Pitfalls:** Also check Piet (esoteric language) when image is blocks of a 20-color palette; see `esoteric-and-misc-encodings.md`.
**Sources:** https://github.com/Zeecka/AperiSolve

## Image diff / XOR two images
**When you see:** Two near-identical images, or an image plus its "original" found online (reverse image search), or image with duplicated frames.
**Try:**
```bash
compare a.png b.png -compose src diff.png          # ImageMagick, highlights differing pixels
python3 - <<'EOF'
from PIL import Image, ImageChops
a=Image.open('a.png').convert('RGB'); b=Image.open('b.png').convert('RGB')
d=ImageChops.difference(a,b); d.save('diff.png'); print(d.getbbox())
x=ImageChops.logical_xor(a.convert('1'), b.convert('1')); x.save('xor.png')
EOF
```
Stegsolve: Analyse -> Image Combiner (XOR, SUB, ADD).
**Pitfalls:** Resize/format conversions create noise everywhere; compare lossless originals only. Differences can encode bits (changed=1).
**Sources:** https://raw.githubusercontent.com/zernanvash/cheatsheet/main/blueprints/Steganography%20Blueprint.md

## Tool-specific LSB hiders (identify by signature)
**When you see:** zsteg reports `OpenStego`, `Camouflage`; or the challenge names a tool.
**Try:** Use the matching extractor:
```bash
openstego extract -sf stego.png -p password -xf out.txt          # OpenStego (PNG), Java
stegano-lsb reveal -i stego.png -e UTF-8 -o out.txt               # Stegano (python)
python3 -c "import stepic;from PIL import Image;print(stepic.decode(Image.open('s.png')))"   # stepic
cloackedpixel extract stego.png out.txt password                  # cloacked-pixel (AES + LSB)
LSBSteg decode -i stego.png -o out.txt                            # LSBSteg (uncompressed PNG/BMP)
stegolsb steglsb -r -i stego.png -o out.bin -n 2                  # stego-lsb, -n = number of LSBs
stegpy stego.png                                                   # stegpy (PNG/GIF/BMP/WebP/WAV)
```
**Pitfalls:** OpenStego brute force: no built-in wordlist mode in CLI older versions; loop it in bash. Stegano also supports "sets" (`stegano-lsb-set` with generators like eratosthenes/fibonacci).
**Sources:** https://github.com/DominicBreuker/stego-toolkit , https://github.com/zed-0xff/zsteg

## Visual tricks: brightness, color levels, palettes
**When you see:** Image looks blank/solid color/all-black, or "dark" text barely visible.
**Try:** Stretch levels, equalize, or randomize palette.
```bash
convert in.png -normalize -equalize out.png
convert in.png -level 0%,2% out.png                  # crushes near-black to reveal 1-2 value differences
convert in.png -fill white -opaque '#000000' out.png  # replace exact color
python3 -c "from PIL import Image,ImageOps;ImageOps.equalize(Image.open('in.png').convert('RGB')).save('eq.png')"
```
For palette (indexed) PNG/GIF: change palette in GIMP (Colors -> Map -> Rearrange/Set Colormap) or AperiSolve's random palette remaps.
**Pitfalls:** Two palette entries can share almost identical colors (e.g. #000000 and #000001); text drawn with the second is invisible until the palette changes.
**Sources:** https://github.com/Zeecka/AperiSolve
