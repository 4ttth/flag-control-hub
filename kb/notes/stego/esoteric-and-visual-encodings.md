---
title: Esoteric languages and visual/symbol encodings in stego challenges
category: stego
tags: [piet, npiet, brainfuck, ook, malbolge, whitespace language, jsfuck, befunge, chef, rockstar, braille, semaphore, pigpen, dancing men, hexahue, color code, tap code, morse, baconian, keyboard cipher, t9, base64, base32, base58, base85, cyberchef, dcode, esolang]
sources: [https://ctftime.org/writeup/34780, https://esolangs.org/wiki/Piet, https://bertnase.de/npiet, https://github.com/HarveyHunt/ctfs/blob/master/2016/hackthevote/forensics/trump_likes_colours/colours.md, https://mindcrafters-webpage.pages.dev/writeups/nahamcon-ctf-2025-misc-i-want-pie, https://github.com/gchq/CyberChef]
---
# Esoteric languages and visual/symbol encodings in stego challenges

## Piet: images that are programs
**When you see:** Image made of blocky regions in ~20 bright colors (red/yellow/green/cyan/blue/magenta in light/normal/dark + black/white), looks like a Mondrian painting; hints "pie", "Mondrian", "art", "painter", "colours".
**Try:** Run with npiet (C interpreter). npiet reads PPM/PNG/GIF depending on build; convert to PPM when in doubt. Use trace to follow stack ops for password-checking programs.
```bash
convert img.png img.ppm
npiet img.ppm                 # run (stdin for input)
npiet -t img.ppm              # trace each instruction + stack
npiet -cs 10 img.ppm          # codel size if image is upscaled (each "pixel" is 10x10)
npiet -tpic img.ppm           # write trace picture (needs gd support)
docker run --rm -v "$PWD:/w" esolang/piet piet /w/img.png   # alternative docker image
```
**Pitfalls:** Upscaled images need the right codel size or the program misbehaves. Colors that are slightly off (JPEG artifacts) break execution: quantize to the 20 Piet colors. Output may have deliberate typos (Hack the Vote 2016). Program may loop waiting for input; derive the expected input from the trace (UIUCTF 2022 "Pierated Art").
**Sources:** https://ctftime.org/writeup/34780 , https://esolangs.org/wiki/Piet , https://bertnase.de/npiet , https://github.com/HarveyHunt/ctfs/blob/master/2016/hackthevote/forensics/trump_likes_colours/colours.md , https://mindcrafters-webpage.pages.dev/writeups/nahamcon-ctf-2025-misc-i-want-pie

## Text esolangs: Brainfuck, Ook!, JSFuck, Malbolge, Whitespace, Befunge
**When you see:** `++++++++[>++++<-]>.` (Brainfuck), `Ook. Ook? Ook!` (Ook!), only `[]()!+` (JSFuck), gibberish of `(=<\`#9]~6ZY32Vx` (Malbolge), only spaces/tabs/newlines (Whitespace), grid of `v>^<@` (Befunge), recipe text (Chef), song lyrics-like code (Rockstar).
**Try:** Identify by character set and run an offline interpreter.
```bash
python3 - <<'EOF'
code=open('bf.txt').read(); t=[0]*30000; p=i=0; out=''; st=[]; jm={}
for j,c in enumerate(code):
    if c=='[': st.append(j)
    elif c==']': k=st.pop(); jm[k]=j; jm[j]=k
while i<len(code):
    c=code[i]
    if c=='>':p+=1
    elif c=='<':p-=1
    elif c=='+':t[p]=(t[p]+1)%256
    elif c=='-':t[p]=(t[p]-1)%256
    elif c=='.':out+=chr(t[p])
    elif c=='[' and t[p]==0:i=jm[i]
    elif c==']' and t[p]!=0:i=jm[i]
    i+=1
print(out)
EOF
node -e "console.log(eval(require('fs').readFileSync('jsfuck.txt','utf8')))"   # JSFuck (sandbox/VM only!)
```
Ook!: map `Ook. Ook?`=`>`, `Ook? Ook.`=`<`, `Ook. Ook.`=`+`, `Ook! Ook!`=`-`, `Ook! Ook.`=`.`, `Ook. Ook!`=`,`, `Ook! Ook?`=`[`, `Ook? Ook!`=`]` then run as Brainfuck. Offline: dcode-like tools are online only, so keep interpreters (e.g. `pip install brainfuck-interpreter` alternatives, or the script above).
**Pitfalls:** Never eval JSFuck/JS outside a sandbox; prefer printing the decoded string by replacing the final `()` call. Brainfuck can be hidden in image pixels or comments.
**Sources:** https://esolangs.org/wiki/Piet

## Visual symbol ciphers (pictures of symbols)
**When you see:** An image of dots, flags, stick figures, colored squares, or grid shapes instead of letters.
**Try:** Match the family, then transcribe:
- Braille: 2x3 dot cells.
- Semaphore: figures holding two flags at angles.
- Pigpen/Freemason: tic-tac-toe and X shapes with/without dots.
- Dancing Men (Sherlock Holmes): stick figures; flag in hand = word end.
- Hexahue: 2x3 blocks of colored squares (red/green/blue/yellow/cyan/magenta + black/white/gray for punctuation/digits).
- Color codes: resistor bands, hex colors to ASCII (`#464C41` -> "FLA").
- Tap code / Polybius: pairs of knocks or dot groups (5x5 grid, C=K).
- Morse in visuals: long/short bars, blinking.
- Wingdings / Webdings / Zodiac-like fonts: text rendered in symbol fonts (check PDF/DOCX font names).
- Maritime signal flags, NATO alphabet, Navajo code, Elder Futhark runes, Standard Galactic Alphabet (Minecraft enchanting table).
CyberChef and dCode cover most; save CyberChef offline (single HTML from GitHub releases).
**Pitfalls:** Count symbols per character (Hexahue = 6 squares). Watch reading direction and mirroring.
**Sources:** https://github.com/gchq/CyberChef

## Base encodings and number systems at a glance
**When you see:** Extracted strings that are not readable.
**Try:** Recognize by alphabet and padding:
```text
Base64   A-Z a-z 0-9 + /  pad =        (url-safe: - _)   length % 4 == 0
Base32   A-Z 2-7          pad =        often all caps with ======
Base58   no 0 O I l, no +/ (bitcoin)   Base62: alnum only
Base85/Ascii85  <~ ... ~>  printable soup with ! " # $ % & ' ( ) * + etc
Base91, Base92, Base65536 (CJK/emoji soup), Base100 (emoji)
Hex      0-9 a-f even length ; Octal 0-7 groups of 3 ; Decimal groups <=255
Binary   0/1 groups of 7 or 8 ; Uuencode lines start with 'M' ; XXencode starts with 'h'
Quoted-printable =3D=20 ; URL %66%6C ; HTML &#102; ; Unicode escapes f
```
```bash
echo 'ZmxhZ3t0ZXN0fQ==' | base64 -d ; echo 'MZWGCZ33' | base32 -d
python3 -c "import base64;print(base64.a85decode(b'<~...~>',adobe=True))"
python3 -c "import base64;print(base64.b85decode(b'...'))"
```
**Pitfalls:** Multiple layers are common (base64 -> hex -> rot13). CyberChef "Magic" with depth 3+ helps; it is a heuristic, not AI.
**Sources:** https://github.com/gchq/CyberChef

## Classical cipher layer after extraction
**When you see:** Extracted text is letters only but scrambled, keeps flag shape like `synt{...}` (ROT13 of flag{...}) or `iodj{...}` (Caesar 3).
**Try:** ROT13/ROT47/Caesar brute, Atbash, Vigenere with key from challenge, rail fence, XOR with single byte. Flag-format shape gives you known plaintext: the first 4 letters map to your flag prefix, revealing shift or Vigenere key.
```bash
echo 'synt{grfg}' | tr 'A-Za-z' 'N-ZA-Mn-za-m'
for i in $(seq 1 25); do echo 'iodj{whvw}' | python3 -c "import sys;s=sys.stdin.read();print($i,''.join(chr((ord(c)-97-$i)%26+97) if c.islower() else c for c in s),end='')"; done
```
**Pitfalls:** Keep `{}` and `_` untouched; most tools pass them through. Keyboard-shift ciphers (each letter shifted one key right) and T9 multi-tap (`44 444` = "hi") also appear.
**Sources:** https://github.com/gchq/CyberChef
