# Steganography

Upload the file on [Stego & Files](#/stego) first. It runs `file`, exiftool, binwalk, foremost, pngcheck, zsteg, steghide (empty password), strings, and bit-plane / colour-channel extraction in one go.

## Images

| Format | Try |
|---|---|
| PNG / BMP | `zsteg -a file.png` (LSB in every channel and order), bit planes, `pngcheck -v` (CRC errors → wrong width or height), data after `IEND` |
| JPEG | `steghide extract -sf file.jpg` (empty password, then `stegseek file.jpg $ROCKYOU`), outguess, data after `FFD9`, EXIF thumbnail |
| GIF | Split frames (`convert in.gif out_%03d.png`), check frame delays and the palette |
| Any | Appended archives (`binwalk -e`), comments in metadata, a very large file for its dimensions |

- **Wrong dimensions**: a PNG whose IHDR CRC fails was resized. Brute-force the height and width until the CRC matches, then fix the header.
- **Visual tricks**: invert the colours, stretch the levels, look at single bit planes (the hub shows these) or diff two similar images.
- **QR codes or barcodes** in the picture: `zbarimg file.png` (install `zbar-tools`) or your phone.

```bash
stegseek secret.jpg $ROCKYOU          # cracks steghide passwords very quickly
zsteg -a img.png | grep -iE 'flag|ctf'
exiftool -a -u -g1 img.jpg
convert img.png -channel R -separate r.png
```

## Audio

- **Spectrogram**: `sox in.wav -n spectrogram -o spec.png`. Text and images are often drawn in the spectrum. Audacity's spectrogram view does the same interactively.
- **Morse / DTMF / SSTV / modem tones**: listen first. Decode DTMF with `multimon-ng`, and SSTV with QSSTV or RX-SSTV.
- **LSB in WAV samples**: extract the low bits of each sample with Python's `wave` module.
- **Reversed or slowed** audio: `sox in.wav out.wav reverse` / `speed 0.5`.

## Text and other formats

- **Whitespace**: tabs and spaces at line ends (SNOW, or whitespace-language programs).
- **Zero-width Unicode** (`U+200B`, `U+200C`, `U+200D`, `U+FEFF`): view the hex dump of "plain" text.
- **Homoglyphs**: Cyrillic or Greek look-alike letters encode bits.
- **Acrostics**: read the first letter of each line, word or paragraph.
- **PDF / Office**: hidden layers, white text, text under images, and metadata.

## Tips

- Expect **decoy flags**. If a flag looks too easy, keep digging.
- A password may be in the challenge description, file name, metadata or another challenge.
- Note every tool you ran in Live notes so teammates don't repeat the sweep.
