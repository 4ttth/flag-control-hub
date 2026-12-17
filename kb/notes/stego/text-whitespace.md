---
title: Text, whitespace and Unicode steganography
category: stego
tags: [text stego, whitespace, stegsnow, snow, stegsnow_brute, trailing spaces, tabs, zero width, zwsp, zwnj, zwj, u+200b, u+feff, unicode tags, variation selectors, emoji smuggling, homoglyph, stegcloak, whitespace language, bacon cipher, spammimic, invisible characters, cat -A]
sources: [https://manpages.debian.org/testing/stegsnow/stegsnow.1.en.html, https://github.com/zernanvash/stegsnow_brute, https://cpurcell31.github.io/2021/09/02/YauzaCTF-2021.html, https://github.com/KuroLabs/stegcloak, https://lance-kenji.gitbook.io/me/nullcon-hackim-ctf-goa-2026-writeups/misc/emoji, https://embracethered.com/blog/posts/2024/hiding-and-finding-text-with-unicode-tags, https://no-sudo-for-you.github.io/projects/ctf-dawgctf-evanesco.html, https://github.com/ridpath/ZeroWidthStego]
---
# Text, whitespace and Unicode steganography

## Reveal invisible characters first
**When you see:** A .txt/.html/.md/source file, a poem or lorem ipsum, text that is "longer than it looks", lines with ragged right ends, copy-paste text from a challenge page.
**Try:** Show tabs, trailing spaces, CRLF, and non-ASCII bytes.
```bash
cat -A file.txt | head            # tabs = ^I, line end = $, non-ASCII as M- sequences
grep -nP '[ \t]+$' file.txt | head # lines with trailing whitespace
grep -nP '[^\x00-\x7F]' file.txt   # any non-ASCII (zero-width, homoglyphs)
xxd file.txt | grep -E 'e2 80 8[b-f]|ef bb bf|f3 a0'   # UTF-8 of U+200B-200F, U+FEFF, U+E00xx tags
python3 -c "import sys,unicodedata as u;t=open('file.txt',encoding='utf-8').read();print({hex(ord(c)):u.name(c,'?') for c in t if ord(c)>127 or c in '\t'})"
vim file.txt                       # :set list ; zero-width chars show as <200b>
```
**Pitfalls:** Copying from a browser/Discord/chat may strip or normalize characters; download the raw file or view page source. Editors may trim trailing whitespace on save.
**Sources:** https://cpurcell31.github.io/2021/09/02/YauzaCTF-2021.html

## stegsnow (SNOW): trailing spaces and tabs
**When you see:** Lines ending with mixes of spaces and tabs (`cat -A` shows `^I` before `$`); challenge says "snow", "winter", "cold", "whitespace", "ice" (SNOW encrypts with the ICE cipher).
**Try:**
```bash
sudo apt install stegsnow
stegsnow -C file.txt                 # extract, uncompress, no password
stegsnow -C -p 'password' file.txt   # with password (ICE encryption)
stegsnow file.txt                    # without -C if hidden without compression
stegsnow -S file.txt                 # capacity estimate (sanity check it is SNOW-like)
```
**Pitfalls:** Wrong password or missing `-C` prints garbage, not an error, so try all four combinations (with/without -C, with/without -p). SNOW data starts after the first tab at a line end.
**Sources:** https://manpages.debian.org/testing/stegsnow/stegsnow.1.en.html

## stegsnow password brute force (stegsnow_brute and bash loop)
**When you see:** stegsnow output is garbage and no password is in the challenge.
**Try:** zernanvash/stegsnow_brute (C, calls stegsnow per word) or a bash loop that greps for the flag prefix.
```bash
git clone https://github.com/zernanvash/stegsnow_brute && cd stegsnow_brute
gcc -O3 -o snow_brute snow_brute.c          # needs stegsnow in $PATH
./snow_brute secret.txt /usr/share/wordlists/rockyou.txt --flag "flag{"   # case-insensitive prefix match
./snow_brute secret.txt words.txt -o all_attempts.txt                       # dump every attempt
# pure bash fallback
while IFS= read -r p; do o=$(stegsnow -C -p "$p" secret.txt 2>/dev/null); echo "$o" | grep -qi 'flag{' && { echo "PASS=$p"; echo "$o"; break; }; done < words.txt
```
**Pitfalls:** Use the event flag prefix (check the rules page) as the `--flag` value. rockyou is slow via process spawning; start with a small custom list built from the challenge text.
**Sources:** https://github.com/zernanvash/stegsnow_brute

## Zero-width character stego (ZWSP/ZWNJ/ZWJ/BOM)
**When you see:** Text whose byte size is much larger than its visible length; `e2 80 8b`/`e2 80 8c`/`e2 80 8d`/`ef bb bf` in hex; vim shows `<200b>`; "read between the lines", "invisible", "nothing here".
**Try:** Collect the zero-width chars. Count distinct ones: 2 distinct -> binary, 3-4 -> base 3/4, more -> a specific tool's alphabet. Map them to digits, group (8 for binary, 4 for base-4 of a byte... check), convert to ASCII. Try both mappings.
```python
t = open('file.txt', encoding='utf-8').read()
zw = [c for c in t if c in '​‌‍‎‏⁠⁢⁣⁤﻿‪‬‭᠎']
alphabet = sorted(set(zw)); print([hex(ord(c)) for c in alphabet], len(zw))
# binary example (swap mapping if garbage)
m = {alphabet[0]: '0', alphabet[1]: '1'}
s = ''.join(m[c] for c in zw)
print(bytes(int(s[i:i+8], 2) for i in range(0, len(s) - 7, 8)))
```
YauzaCTF 2021 example: 4 chars (U+200C=0, U+200D=1, U+202C=2, U+FEFF=3), 8 base-4 digits per char. Offline decoders: `pip install zwsp-steg-py`, `npm i -g stegcloak` (`stegcloak reveal -f file.txt`, prompts for password), or save the 330k "Unicode Steganography with Zero-Width Characters" page for offline use.
**Pitfalls:** StegCloak payloads are AES-256-CTR encrypted by default and need the password; it uses its own 6-char zero-width alphabet, so manual binary decoding fails. Unicode normalization (NFKC) or chat apps can strip characters.
**Sources:** https://cpurcell31.github.io/2021/09/02/YauzaCTF-2021.html , https://github.com/KuroLabs/stegcloak , https://github.com/ridpath/ZeroWidthStego

## Unicode tag characters and emoji variation-selector smuggling
**When you see:** A single emoji or short string that is suspiciously many bytes; hex shows `f3 a0 80 xx` / `f3 a0 84 xx` (U+E00xx/U+E01xx) or many `ef b8 8x` (U+FE0x); "emoji", "invisible", "ASCII smuggling".
**Try:** Print code points. Tag block U+E0020-U+E007E maps to ASCII by subtracting 0xE0000. Variation selectors carry bytes: U+FE00-FE0F -> 0-15, U+E0100-E01EF -> 16-255 (byte = cp - 0xE0100 + 16). If neither works, derive the offset from the known flag prefix (first hidden char minus ord('F')).
```python
s = open('msg.txt', encoding='utf-8').read()
print([hex(ord(c)) for c in s][:40])
out = []
for c in s:
    o = ord(c)
    if 0xE0000 <= o <= 0xE007F: out.append(o - 0xE0000)            # tags
    elif 0xFE00 <= o <= 0xFE0F: out.append(o - 0xFE00)              # VS1-16
    elif 0xE0100 <= o <= 0xE01EF: out.append(o - 0xE0100 + 16)      # VS17-256
print(bytes(out))
```
Nullcon HackIM 2026 "emoji": hidden chars after 💯 decoded with offset 0xE00F0 (same as the variation-selector formula) to `ENO{...}`. DawgCTF 2025 "Evanesco" used tag characters.
**Pitfalls:** Many terminals/fonts render nothing, so always work on code points. ASCII Smuggler (embracethered) is a web tool; prefer the Python above offline.
**Sources:** https://lance-kenji.gitbook.io/me/nullcon-hackim-ctf-goa-2026-writeups/misc/emoji , https://embracethered.com/blog/posts/2024/hiding-and-finding-text-with-unicode-tags , https://no-sudo-for-you.github.io/projects/ctf-dawgctf-evanesco.html

## Homoglyph / lookalike character stego
**When you see:** Text that looks normal but some letters are Cyrillic/Greek lookalikes (а vs a, е vs e, о vs o, ѕ vs s), or full-width chars; `grep -P '[^\x00-\x7F]'` hits single letters inside words.
**Try:** Mark each character as ASCII (0) or lookalike (1), join bits, decode 8-bit chunks. Or the positions/letters of lookalikes spell the flag directly.
```python
t = open('file.txt', encoding='utf-8').read()
letters = [c for c in t if c.isalpha()]
bits = ''.join('1' if ord(c) > 127 else '0' for c in letters)
print(bytes(int(bits[i:i+8], 2) for i in range(0, len(bits) - 7, 8)))
print(''.join(c for c in t if ord(c) > 127))     # the odd characters themselves
```
**Pitfalls:** Also check spaces: U+00A0 (NBSP), U+2002-U+200A (en/em/thin spaces) vs normal U+0020 can be the 0/1 carrier.
**Sources:** https://github.com/ridpath/ZeroWidthStego

## Whitespace-only files and the Whitespace esolang
**When you see:** File that looks empty but has size; only spaces, tabs, newlines.
**Try:** Either (a) binary: space = 0, tab = 1 per line or per char; or (b) it is a program in the Whitespace language (space/tab/LF instructions) - run with an interpreter.
```bash
cat -A file.txt | head
tr ' \t' '01' < file.txt | tr -d '\n' | python3 -c "import sys;s=sys.stdin.read();print(bytes(int(s[i:i+8],2) for i in range(0,len(s)-7,8)))"
pip install whitespace ; python3 -m whitespace file.ws      # or use an offline interpreter (e.g. 'wspace')
```
**Pitfalls:** Try swapping the mapping (tab=0). Line-based schemes: one line = one byte with 8 whitespace chars.
**Sources:** https://manpages.debian.org/testing/stegsnow/stegsnow.1.en.html

## Formatting-based text stego (Bacon, case, fonts, spam)
**When you see:** Random upper/lower case letters, two fonts or bold/italic mixed oddly, text that reads like spam email, "Francis", "bacon", "two typefaces".
**Try:** Baconian cipher: map uppercase/bold = B and lowercase/normal = A in groups of 5 (AAAAA = A). Spam-like text: spammimic.com encoding (decode on spammimic "decode"). First letters of each line/word (acrostic), every Nth word, line lengths as ASCII, word lengths as digits.
```python
t = open('file.txt').read()
ab = ''.join('B' if c.isupper() else 'A' for c in t if c.isalpha())
print(ab)   # paste into CyberChef "Bacon Cipher Decode" (both 24/26-letter variants)
print(''.join(l[0] for l in t.splitlines() if l))    # acrostic
```
**Pitfalls:** Bacon has two alphabets (I/J and U/V merged or not); try both. HTML/CSS can hide text with white-on-white color, `display:none`, font-size 0, or comments; view source.
**Sources:** https://05t3.github.io/posts/CTF-BIBLE-STEG
