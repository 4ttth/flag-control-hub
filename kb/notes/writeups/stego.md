---
title: Writeups: Steganography
category: writeups
tags: [steganography, stego, steghide, stegseek, zsteg, stegsolve, exiftool, binwalk, lsb, spectrogram, audacity, sonic-visualiser, deepsound, sstv, morse, zero-width, snow, whitespace, png-crc, jpeg-dimensions, qr]
sources: [https://warlocksmurf.github.io/, https://github.com/warlocksmurf/warlocksmurf.github.io]
---
# Writeups: Steganography

Index of image, audio, text and file-format stego writeups.
Search tip: grep for the carrier (PNG, JPG, WAV, MP3, GIF, PDF, text) or a tool (steghide, zsteg, DeepSound, SSTV).

## Nexus CTF 2024 — You Can't See Me (stego)
**Link:** https://warlocksmurf.github.io/posts/nexusctf2024
**Technique keywords:** JPG, exiftool metadata, Comment field, steghide passphrase
**Key trick (own words, 2-4 lines):** The steghide passphrase is in the image's EXIF Comment. With a JPG, run exiftool first, then steghide with any odd strings you found (or stegseek with rockyou).

## Nexus CTF 2024 — Zero Hidden Knight in Space (stego)
**Link:** https://warlocksmurf.github.io/posts/nexusctf2024
**Technique keywords:** zero-width characters, ZWSP, U+200B/U+200C/U+200D, unicode steganography decoder, dcode cipher identifier
**Key trick (own words, 2-4 lines):** Text that is longer than it looks, or that the cursor stalls on, hides zero-width characters. Paste it into a zero-width decoder (several encodings exist, so try more than one) or check codepoints in a hex view.

## Nexus CTF 2024 — Blind (stego)
**Link:** https://warlocksmurf.github.io/posts/nexusctf2024
**Technique keywords:** JPEG SOF0 FFC0 marker, height field edit, hex editor, cropped screenshot
**Key trick (own words, 2-4 lines):** The flag is cut off at the bottom of the screenshot. Increase the height bytes after the FF C0 (SOF0) marker so the hidden rows render. JPEG has no CRC, so no checksum needs fixing.

## Nexus CTF 2024 — The C.S Dictionary (stego)
**Link:** https://warlocksmurf.github.io/posts/nexusctf2024
**Technique keywords:** whitespace steganography, SNOW, stegsnow, trailing spaces/tabs, Whitespace language
**Key trick (own words, 2-4 lines):** Odd spacing suggests SNOW or the Whitespace language. Here the data turned out to be elsewhere in the spacing, so try both stegsnow and a Whitespace interpreter, and also read the space/tab patterns as binary.

## Nexus CTF 2024 — Insignificant? (stego)
**Link:** https://warlocksmurf.github.io/posts/nexusctf2024
**Technique keywords:** WAV LSB, no file extension, Audacity, spectrogram clean, stegolsb/WavSteg, least significant bit audio
**Key trick (own words, 2-4 lines):** If the spectrogram and waveform look normal, check the audio LSBs (the title hints at "least significant"). Tools like stego-lsb wavsteg recover the embedded file.

## Nexus CTF 2024 — Deep... Deep... Deeper (stego)
**Link:** https://warlocksmurf.github.io/posts/nexusctf2024
**Technique keywords:** DeepSound, WAV, password-protected, deepsound2john, john, audio container
**Key trick (own words, 2-4 lines):** "Deep" in the name hints at DeepSound. If it asks for a password, extract the hash with deepsound2john.py and crack it with john, then open the file in DeepSound (Windows).

## Nexus CTF 2024 — Arecibo message (stego)
**Link:** https://warlocksmurf.github.io/posts/nexusctf2024
**Technique keywords:** SSTV, slow-scan TV, QSSTV, RX-SSTV, Robot36, Martin, space-themed audio
**Key trick (own words, 2-4 lines):** Chirpy, tonal "space" audio is usually SSTV. Play it into RX-SSTV/QSSTV (or use a python sstv decoder) to get an image.

## KnightCTF 2024 — Oceanic (stego)
**Link:** https://warlocksmurf.github.io/posts/knightctf2024
**Technique keywords:** image metadata hint, WAV, DeepSound, password from metadata
**Key trick (own words, 2-4 lines):** An image paired with a WAV: the encoded metadata in the image is the key for DeepSound on the audio. Metadata in one file often unlocks another.

## KnightCTF 2024 — Flag Hunt! (stego)
**Link:** https://warlocksmurf.github.io/posts/knightctf2024
**Technique keywords:** zip2john, john, odd-one-out file, audio morse, steghide
**Key trick (own words, 2-4 lines):** Crack the ZIP, then find the one file that differs from the decoys (size or type). An audio clue (morse) gives the passphrase for the odd image.

## CTF@CIT 2024 — Drop me a chug jug! (stego)
**Link:** https://warlocksmurf.github.io/posts/ctf@cit2024
**Technique keywords:** WAV spectrogram, Audacity spectrogram view, Sonic Visualiser
**Key trick (own words, 2-4 lines):** The flag is drawn in the spectrogram. Switch Audacity to Spectrogram view and widen the frequency range.

## CTF@CIT 2024 — I LOVE PRIME! / The Art of the Beast (stego)
**Link:** https://warlocksmurf.github.io/posts/ctf@cit2024
**Technique keywords:** exiftool, fake flag decoy, wrong extension (PNG that is JPG), steghide extract, embedded ELF
**Key trick (own words, 2-4 lines):** The flag drawn in the image is fake, and the real one is in the metadata. In the other task the "PNG" is really a JPG, so steghide works once you treat it as one. The extracted payload is a small binary that needs strings or reversing.

## CTF@CIT 2024 — Intern (stego)
**Link:** https://warlocksmurf.github.io/posts/ctf@cit2024
**Technique keywords:** stegsolve, bit planes, color channel, PNG
**Key trick (own words, 2-4 lines):** Step through stegsolve's planes. The flag shows in one bit plane. For PNG/BMP, run zsteg -a and stegsolve before anything fancier.

## CTF@CIT 2024 — Secret Square (stego)
**Link:** https://warlocksmurf.github.io/posts/ctf@cit2024
**Technique keywords:** PNG pixel values, RGB to ASCII, PIL getpixel, block of colors
**Key trick (own words, 2-4 lines):** A solid-looking block of pixels has slightly different RGB values. Read each pixel's channels as ASCII codes (sums or single channels).

## CTF@CIT 2024 — Beep Boop (stego)
**Link:** https://warlocksmurf.github.io/posts/ctf@cit2024
**Technique keywords:** WAV morse code, morse decoder, Base32
**Key trick (own words, 2-4 lines):** Beeps decode as morse to a Base32 string, which decodes to the flag. Expect layered encodings after audio decoding.

## CTF@CIT 2024 — Invoice (stego)
**Link:** https://warlocksmurf.github.io/posts/ctf@cit2024
**Technique keywords:** PDF redaction bypass, black box overlay, pdftotext, pdftohtml, copy-paste
**Key trick (own words, 2-4 lines):** Black rectangles drawn over PDF text don't remove it. pdftotext or a select-all copy recovers the "redacted" text.

## BroncoCTF 2024 — Wario Party (stego)
**Link:** https://warlocksmurf.github.io/posts/broncoctf2024
**Technique keywords:** LSB red channel bit 2, stegonline, Aperi'Solve, plane selection from description
**Key trick (own words, 2-4 lines):** The hints (Mario = red, two brothers = 2) select red channel bit plane 2. Extract that plane in StegOnline.

## BroncoCTF 2024 — Mystery Sound (stego)
**Link:** https://warlocksmurf.github.io/posts/broncoctf2024
**Technique keywords:** spectrogram binary, digital square waves, manual bit reading
**Key trick (own words, 2-4 lines):** The spectrogram shows on/off blocks. Read them as bits and convert 8 at a time to ASCII.

## ShunyaCTF 2024 — The Vanishing of Dr. Kumar / The Hunt of Dr. Kumar (stego)
**Link:** https://warlocksmurf.github.io/posts/shunyactf2024
**Technique keywords:** MP4, ffmpeg extract audio, spectrogram, exiftool video metadata
**Key trick (own words, 2-4 lines):** Split the audio from the video with ffmpeg and check its spectrogram. If that's empty, read the video container metadata with exiftool.

## ShunyaCTF 2024 — Check Research and Check again (stego)
**Link:** https://warlocksmurf.github.io/posts/shunyactf2024
**Technique keywords:** corrupted PNG, CRC fix, 010 Editor PNG template, interlace method byte, IHDR
**Key trick (own words, 2-4 lines):** Fix the CRC errors first, then check the IHDR fields. An invalid interlace byte (it must be 0 or 1) also stops rendering. 010 Editor's PNG template highlights each field.

## Wani CTF 2024 — tiny_10px (stego)
**Link:** https://warlocksmurf.github.io/posts/wanictf2024
**Technique keywords:** JPEG dimensions edit, SOF0, enlarge width and height, hex editor
**Key trick (own words, 2-4 lines):** A tiny 10x10 JPG holds more data than its size suggests. Enlarge both dimensions in SOF0 and adjust until the hidden picture lines up.

## Wani CTF 2024 — codebreaker (stego)
**Link:** https://warlocksmurf.github.io/posts/wanictf2024
**Technique keywords:** damaged QR code, contrast adjustment, QR structure, finder patterns, QRazyBox, error correction
**Key trick (own words, 2-4 lines):** Remove scribbles with brightness/contrast. Rebuild the finder and timing patterns (QRazyBox helps) and let error correction fill in the rest.

## VishwaCTF 2024 — Mysterious Old Case (stego)
**Link:** https://warlocksmurf.github.io/posts/vishwactf2024
**Technique keywords:** MP3, ID3 metadata, reversed audio, Audacity reverse, speech-to-text
**Key trick (own words, 2-4 lines):** Hidden voice messages are reversed. Use Effect > Reverse in Audacity and transcribe them. Read the ID3 tags as well.

## VishwaCTF 2024 — Secret Code (stego)
**Link:** https://warlocksmurf.github.io/posts/vishwactf2024
**Technique keywords:** JPG with appended ZIP, binwalk, zip2john, coordinate list, draw pixels PIL
**Key trick (own words, 2-4 lines):** The JPG has a ZIP appended, which holds a cracked-password ZIP and a list of coordinates. Plot the coordinates as white pixels to draw the flag.

## Space Heroes CTF 2024 — Space Frisbee (stego)
**Link:** https://warlocksmurf.github.io/posts/spacectf2024
**Technique keywords:** WAV waveform binary, amplitude levels, Audacity zoom
**Key trick (own words, 2-4 lines):** When the spectrogram is clean, zoom into the waveform itself. High and low amplitude levels encode bits.

## RITSEC CTF 2024 — Curiosity Helped the Cat (stego)
**Link:** https://warlocksmurf.github.io/posts/ritsecctf2024
**Technique keywords:** zsteg, zsteg -a / --all, extra channel orders, key string reuse, Vigenere
**Key trick (own words, 2-4 lines):** The first zsteg hit was a key, not the flag. Running zsteg with all bit orders and channels finds the real payload, which the key then decodes.

## San Diego CTF 2024 — Watch the Waves (stego)
**Link:** https://warlocksmurf.github.io/posts/sdctf2024
**Technique keywords:** PNG to WAV, audio as image pixels, raw samples, spoken flag with noise
**Key trick (own words, 2-4 lines):** A noisy greyscale PNG can be audio samples. Convert the pixels back to WAV and listen.

## UTCTF 2024 — Study Music (stego)
**Link:** https://warlocksmurf.github.io/posts/utctf2024
**Technique keywords:** YouTube audio, yt-dlp, Audacity, spike in waveform, morse code, spectrogram
**Key trick (own words, 2-4 lines):** In a long video, look for a visible spike in the waveform. That short segment is morse.

## JerseyCTF 2024 — All-Along-the-Watchtower (stego)
**Link:** https://warlocksmurf.github.io/posts/jerseyctf2024
**Technique keywords:** JPG that is ZIP, binwalk, password list, 7z2john, john, Base65536
**Key trick (own words, 2-4 lines):** The corrupted JPG is a ZIP containing a wordlist and a second ZIP. Dictionary-attack the second ZIP. The final text is Base65536 (CJK-looking characters), so try the Base65536/Base2048 decoders.

## JerseyCTF 2024 — groovy (stego)
**Link:** https://warlocksmurf.github.io/posts/jerseyctf2024
**Technique keywords:** WAV spectrogram
**Key trick (own words, 2-4 lines):** The quickest audio check, and it works: open the spectrogram view.

## Wargames.MY 2024 — Christmas GIFt / Invisible Ink (stego)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2024
**Technique keywords:** GIF frames, last frame, stegsolve frame browser, ImageMagick convert -coalesce, transparency palette
**Key trick (own words, 2-4 lines):** Split the GIF into frames (stegsolve frame browser or ImageMagick). The flag is in the final frame, or in transparent palette entries you only see after changing the palette.

## Wargames.MY 2024 — The DCM Meta (stego)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2024
**Technique keywords:** DICOM .dcm, medical image metadata, pydicom, index array reorder
**Key trick (own words, 2-4 lines):** The characters in the DICOM raw data must be reordered using the index array given in the description. A decoy order is easy to fall for.

## IrisCTF 2024 — Not Just Media (stego)
**Link:** https://warlocksmurf.github.io/posts/irisctf2024
**Technique keywords:** MKV attachments, mkvextract, custom font, ASS subtitles
**Key trick (own words, 2-4 lines):** The subtitle font is the carrier. Text rendered with the attached font differs from its codepoints.

## osu!gaming CTF 2024 — nathan-on-osu (stego)
**Link:** https://warlocksmurf.github.io/posts/osu!gamingctf2024
**Technique keywords:** aCropalypse CVE-2023-21036, cropped screenshot recovery, Pixel/Windows Snipping Tool, trailing data after IEND
**Key trick (own words, 2-4 lines):** A cropped PNG with extra data after IEND matches aCropalypse. Recover the original with an Acropalypse tool, and try candidate resolutions until it renders.

## picoCTF 2024 — CanYouSee / Secret of the Polyglot (stego)
**Link:** https://warlocksmurf.github.io/posts/picoctf2024
**Technique keywords:** exiftool attribution URL base64, PDF/PNG polyglot, file command, rename extension
**Key trick (own words, 2-4 lines):** Encoded metadata hides the flag. The polyglot is both a PNG and a PDF, so open it in both viewers and each shows half.
