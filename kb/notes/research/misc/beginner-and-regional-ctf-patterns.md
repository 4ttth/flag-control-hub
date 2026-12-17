---
title: Misc: beginner and regional (PH / student) CTF patterns
category: misc
tags: misc beginner warmup sanity check trivia flag format wrapper baybayin filipino tagalog jejemon leetspeak keyboard cipher t9 phone keypad morse audio discord rules page source robots hidden text white text zero width ctrl+a hackforgov hack4gov dict ncert
sources: https://ctf101.org/, https://github.com/JohnHammond/ctf-katana, https://www.dcode.fr/en, https://en.wikipedia.org/wiki/Baybayin, https://unicode.org/charts/PDF/U1700.pdf, https://picoctf.org/resources
author: researcher
---

# Misc: beginner and regional (PH / student) CTF patterns

## Sanity / warm-up flags
**When you see:** a 1–10 point "Welcome", "Sanity check", "Read the rules".
**Try:** the flag is usually in the rules page, the platform's announcement, the challenge description itself (select-all to reveal white/hidden text), the page source (`Ctrl+U`), an image's alt text, or the event's social post. Check `robots.txt` and HTML comments of the CTF platform's own static pages only if the challenge says so (stay inside the competition environment).
**Pitfalls:** copy the exact wrapper and case from the rules (e.g. `HFG{...}`, `DICT{...}`): wrong wrapper = wrong flag.

## The flag is "almost" there: wrapper fixes
- Raw value given (e.g. `s0m3_t3xt`): wrap it in the event's format.
- Spaces → underscores, all lowercase unless stated.
- Leetspeak expected or not? Submit exactly what the decoder outputs first, then try variants; the extension warns if a teammate already tried a variant.
- Hash-format answers ("submit the MD5 of the IP"): `echo -n '10.0.0.5' | md5sum` (no trailing newline!).

## Trivia / "answer the question" challenges
**When you see:** questions about a CVE, a protocol port, a malware family, a law (e.g. Philippine Data Privacy Act RA 10173, Cybercrime Prevention Act RA 10175), a tool's default value.
**Try:** search the KB first (offline), then official sources. Typical answers: port numbers, CVE IDs (`CVE-YYYY-NNNNN`), MITRE ATT&CK IDs (`T1059.001`), hash of a file, RA numbers.
**Pitfalls:** exact formatting matters; read the description for "format: XXXX".

## Filipino-flavoured encodings
- **Baybayin** (pre-colonial script, Unicode block U+1700–U+171F): map each syllable glyph to Latin (`ᜊ` = ba, `ᜃ` = ka); the kudlit mark above/below changes the vowel to e/i or o/u; the virama `᜔` (U+1714) kills the vowel. Use a Baybayin transliterator or the Unicode chart.
- **Tagalog/Filipino text** after a Caesar/Vigenère: frequency analysis differs from English (lots of `a`, `n`, `g`, `ng`, `ang`, `mga`, `sa`). Look for `ang`/`mga` as cribs.
- **Jejemon / leet** spellings and keyboard-shift ciphers: try dcode's keyboard-shift and leet decoders.
- Local references in OSINT: jeepney routes, barangay names, PSGC codes, landmarks (see the OSINT Philippines note).

## Phone keypad, Morse, tap code and other "looks like numbers" cases
- `44 33 555 555 666` → multi-tap T9 (HELLO). `4 3 5 5 6` with no repeats → T9 predictive.
- Dots/dashes, or two tones in audio → Morse; long/short beeps in a WAV → open the spectrogram.
- Pairs `1-5` only → Polybius/tap code; `A`/`B` groups of 5 → Bacon.
- Many base64 layers → CyberChef "Magic" or the hub's Crypto auto-decode.

## Archives within archives, password from the description
- Nested zips (`zip_999.zip`): loop with `while unzip -o *.zip; do ...; done` or a Python loop that also tries the inner filename as the password.
- Password hints: challenge title, author name, date, "rockyou" → `zip2john f.zip > h; john h --wordlist=rockyou.txt`.

## Netcat "game" services
Connect with `nc host port`, read the banner fully, then automate with the pwntools loop template (Scripting note). Common: answer 100 math questions, decode N base64 strings in time, guess a number (binary search).
