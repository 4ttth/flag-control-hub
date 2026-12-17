---
title: Audio steganography and forensics
category: stego
tags: [audio, wav, mp3, flac, spectrogram, sonic visualiser, audacity, sox, sstv, qsstv, robot36, martin, scottie, dtmf, multimon-ng, morse, wavsteg, stegolsb, lsb audio, deepsound, deepsound2john, mp3stego, steghide wav, minimodem, fsk, reverse audio, stereo invert, id3]
sources: [https://dev.to/rudycandy/audacity-ctf-audio-forensics-2ko6, https://ctftime.org/writeup/22354, https://ctftime.org/writeup/9638, https://ret2future.ase.ro/docs/ctfs/bluehens2026/forensics/freakquency/, https://github.com/colaclanth/sstv, https://github.com/ragibson/Steganography, https://github.com/EliasOenal/multimon-ng, https://man.archlinux.org/man/multimon-ng.1, https://github.com/DominicBreuker/stego-toolkit]
---
# Audio steganography and forensics

## Audio triage (do this first)
**When you see:** Any .wav/.mp3/.flac/.ogg/.m4a challenge.
**Try:** Get format facts, metadata, strings, and appended files before listening.
```bash
file a.wav ; soxi a.wav ; ffprobe -hide_banner a.wav    # channels, rate, bit depth, duration
exiftool a.mp3                                          # ID3 tags: Comment, Lyrics, Title, Picture (APIC cover art)
exiftool -b -Picture a.mp3 > cover.jpg                  # embedded album art -> image stego
strings -n 6 a.wav | tail ; binwalk a.wav               # appended zip/text after audio data
ffmpeg -v info -i a.mp3 -f null -                       # integrity errors = tampered frames
```
**Pitfalls:** A WAV header declares data size; bytes beyond it are ignored by players but carry payloads. Mono vs stereo matters: check each channel separately.
**Sources:** https://github.com/DominicBreuker/stego-toolkit , https://ret2future.ase.ro/docs/ctfs/bluehens2026/forensics/freakquency/

## Spectrogram: text/image drawn in frequencies
**When you see:** Noise, whistling, screeching, "look at the music", "frequency", "spectrum", "see the sound", weird high-pitched tones.
**Try:** View the spectrogram full-band (up to Nyquist, e.g. 22050 Hz) with good resolution. Log vs linear frequency scale can matter.
```bash
sox a.wav -n spectrogram -o spec.png                     # quick image
sox a.wav -n remix 1 spectrogram -x 3000 -y 1025 -z 120 -o spec_big.png   # channel 1, wider/taller, 120 dB range
sonic-visualiser a.wav     # Layer -> Add Spectrogram (Shift+G); set Window 4096, Scale dB, colour "White on Black"
audacity a.wav             # Track menu -> Spectrogram; Spectrogram Settings: window 2048-4096, max freq 20000+ Hz
```
```python
from scipy.io import wavfile; import matplotlib.pyplot as plt
sr, d = wavfile.read('a.wav'); d = d[:,0] if d.ndim > 1 else d
plt.figure(figsize=(16,6)); plt.specgram(d, Fs=sr, NFFT=2048, noverlap=1024, cmap='gray')
plt.ylim(0, sr/2); plt.savefig('spec.png', dpi=200)
```
**Pitfalls:** Audacity default max frequency is 8000 Hz and hides high-band text; raise it. Text may be mirrored/upside down. In BlueHens 2026 "Freakquency" the obvious 1.5 kHz tones were a decoy; the real text (base64) was at 4-6 kHz. Beware OCR-like misreads (l/1, O/0, /).
**Sources:** https://dev.to/rudycandy/audacity-ctf-audio-forensics-2ko6 , https://ret2future.ase.ro/docs/ctfs/bluehens2026/forensics/freakquency/

## Listening tricks: reverse, speed, pitch, stereo cancel
**When you see:** Garbled speech, chipmunk voice, backwards-sounding audio, a song with something faint underneath.
**Try:**
```bash
sox a.wav rev.wav reverse
sox a.wav slow.wav speed 0.5        # or tempo 0.5 to keep pitch
sox a.wav left.wav remix 1 ; sox a.wav right.wav remix 2
sox a.wav diff.wav remix 1,2v-1     # L minus R: cancels common music, keeps hidden side-channel
sox -m a.wav -v -1 original.wav residue.wav    # subtract known original track (phase-invert mix)
```
Audacity: Effect -> Reverse / Change Speed / Change Pitch; Track -> Split Stereo; duplicate + Effect -> Invert + Mix and Render.
**Pitfalls:** If you have the original song (find it online), invert-and-mix isolates the added message (used with morse in writeups).
**Sources:** https://dev.to/rudycandy/audacity-ctf-audio-forensics-2ko6

## Morse code in audio
**When you see:** Beeps of two lengths, a single tone turning on/off, "dits and dahs", "telegraph", "SOS", "radio".
**Try:** Read it from the waveform/spectrogram (short = dot, long = dash, long gaps = letter/word break), or decode automatically.
```bash
# morse decoders (offline): 'morse2ascii' (apt install morse2ascii), fldigi (GUI, CW mode), or python
morse2ascii a.wav
```
Then paste dots/dashes into CyberChef "From Morse Code".
**Pitfalls:** Morse can be hidden in a single channel or a narrow frequency band; filter first (`sox a.wav f.wav sinc 600-800`). Also seen as long/short frames in GIFs or blinking LEDs in video.
**Sources:** https://dev.to/rudycandy/audacity-ctf-audio-forensics-2ko6

## SSTV (slow-scan television) image in audio
**When you see:** Warbly, rhythmic, fax-like screeching lasting 30-120 s; "ISS", "ham radio", "space", "picture", "transmission"; a leading VIS tone burst (1900/1200 Hz).
**Try:** Decode with a CLI decoder or QSSTV via a virtual audio cable.
```bash
pip install git+https://github.com/colaclanth/sstv     # or clone + python setup.py install
sstv -d a.wav -o out.png                               # auto-detects Martin 1/2, Scottie 1/2/DX, Robot 36/72
# QSSTV route (Linux):
sudo apt install qsstv pavucontrol
pactl load-module module-null-sink sink_name=virtual-cable
qsstv &        # Options -> Configuration -> Sound -> PulseAudio; in pavucontrol Recording tab set QSSTV input = "Monitor of Null Output"
paplay -d virtual-cable a.wav
```
Windows: RX-SSTV or MMSSTV with "Stereo Mix"/VB-Cable as input. Phone: Robot36 app (play audio near mic).
**Pitfalls:** Resample odd rates first (`sox a.wav -r 44100 b.wav`). Slanted image = sample-rate slant; adjust or use auto-slant. SSTV can be a decoy with the flag in sample LSBs, so still run LSB checks.
**Sources:** https://ctftime.org/writeup/22354 , https://github.com/colaclanth/sstv

## DTMF phone keypad tones
**When you see:** Phone dialing beeps, "call", "dial", "phone", "touch tone"; dual tones visible as two horizontal bars on spectrogram.
**Try:**
```bash
multimon-ng -t wav -a DTMF a.wav
sox a.wav -t raw -r 22050 -e signed-integer -b 16 -c 1 - | multimon-ng -t raw -a DTMF -     # robust path
```
Manual table (low Hz row x high Hz column): 697: 1 2 3 A | 770: 4 5 6 B | 852: 7 8 9 C | 941: * 0 # D with columns 1209, 1336, 1477, 1633 Hz.
Decoded digits often need another layer: phone keypad multi-tap (T9: 44 = H, 444 = I), decimal/octal ASCII (`102 108 97 103`), or digits -> hex.
**Pitfalls:** multimon-ng can report duplicate or spurious digits; count tones by eye on the spectrogram to confirm repeats.
**Sources:** https://github.com/EliasOenal/multimon-ng , https://man.archlinux.org/man/multimon-ng.1

## Modem/FSK/other radio modes (minimodem, multimon-ng)
**When you see:** Dial-up modem screech, two alternating tones (FSK), "baud", "RTTY", "pager", "POCSAG", "APRS", "fax".
**Try:**
```bash
minimodem --rx -f a.wav 300          # Bell 103 (300 baud); try 1200, rtty, 'tdd'
minimodem --rx -f a.wav rtty
multimon-ng -t wav -a POCSAG512 -a POCSAG1200 -a POCSAG2400 -a AFSK1200 -a EAS -a MORSE_CW a.wav
```
Weather fax / NOAA APT: `noaa-apt` decoder; fax: `fldigi` WEFAX mode.
**Pitfalls:** Wrong baud = garbage; iterate common rates (45.45, 110, 300, 1200).
**Sources:** https://github.com/EliasOenal/multimon-ng

## LSB in WAV samples (WavSteg / stegolsb / custom)
**When you see:** WAV sounds clean, spectrogram empty, file is 16-bit PCM; "least significant", "bits", "quiet".
**Try:**
```bash
pip install stego-lsb
stegolsb wavsteg -r -i a.wav -o out.bin -n 1 -b 10000     # -n LSBs per sample (try 1,2), -b bytes to recover
stegolsb wavsteg -r -i a.wav -o out2.bin -n 2 -b 10000
```
```python
import wave
w = wave.open('a.wav'); f = bytearray(w.readframes(w.getnframes()))
bits = [b & 1 for b in f]                      # every byte; for 16-bit try f[0::2] (low bytes only)
out = bytes(int(''.join(map(str, bits[i:i+8])), 2) for i in range(0, len(bits) - 7, 8))
print(out[:200])
```
**Pitfalls:** WavSteg does not store length; `-b` too large gives trailing junk (fine). For 16-bit audio, LSB of each SAMPLE = low byte (little-endian) bit 0: using every byte gives garbage, so step 2. Try LSB-first byte assembly too.
**Sources:** https://github.com/ragibson/Steganography , https://dev.to/rudycandy/audacity-ctf-audio-forensics-2ko6

## steghide on WAV/AU
**When you see:** WAV/AU with nothing in spectrogram.
**Try:**
```bash
steghide info a.wav
steghide extract -sf a.wav -p ''
stegseek a.wav rockyou.txt
```
**Pitfalls:** steghide does not support MP3 or FLAC.
**Sources:** https://github.com/RickdeJager/stegseek

## DeepSound (Windows tool) and deepsound2john
**When you see:** WAV/FLAC with `DSCF` bytes or strings hinting "DeepSound"; challenge says "deep", "sound of secrets"; Windows-focused task; first part of flag in spectrogram and second "inside".
**Try:** Open in DeepSound (Windows GUI) -> Open carrier file -> Extract secret files. If password protected, crack with John:
```bash
python3 deepsound2john.py a.wav > ds.hash          # from john jumbo run/ directory
john --wordlist=/usr/share/wordlists/rockyou.txt ds.hash
john --show ds.hash
```
Then extract in DeepSound with the cracked password.
**Pitfalls:** DeepSound 2.0 also supports AES-256 encryption; only password-protected files make a crackable hash. Run DeepSound in a Windows VM (or Wine). INSA CTF example: password "azerty".
**Sources:** https://ctftime.org/writeup/9638 , https://github.com/DominicBreuker/stego-toolkit

## MP3 stego: MP3Stego, frame header bits
**When you see:** MP3 with nothing in spectrogram/metadata; challenge says "mp3stego", "encode", or gives a password.
**Try:**
```bash
decode -X -P password a.mp3          # MP3Stego (Windows exe / mp3stego-decode in stego-toolkit); writes a.mp3.txt
mp3stego-decode -X -P pass a.mp3 out.pcm out.txt
```
Frame-header trick: the `private`, `copyright`, or `original` bit of each MP3 frame header can carry 1 bit per frame; parse frames (sync `FF FB`/`FF FA`/`FF F3`) and collect the bit.
**Pitfalls:** MP3Stego needs the right password; try challenge words. Use `mp3val`/`ffprobe` to count frames.
**Sources:** https://github.com/DominicBreuker/stego-toolkit

## Other audio tools to remember
**When you see:** Specific tool named in the challenge.
**Try:** SilentEye (GUI, WAV/BMP/JPEG), OpenPuff (Windows, multi-carrier, up to 3 passwords), AudioStego `hideme a.mp3 -f`, spectrology (encode images into spectrograms), Coagula, stegpy (WAV support).
```bash
hideme stego.mp3 -f                # AudioStego recover
stegpy a.wav                       # stegpy recover
```
**Pitfalls:** OpenPuff passwords must differ from each other and each be at least 8 chars; brute force is impractical, look for the passwords in the challenge.
**Sources:** https://github.com/DominicBreuker/stego-toolkit , https://05t3.github.io/posts/CTF-BIBLE-STEG
