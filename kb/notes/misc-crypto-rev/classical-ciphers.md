---
title: Classical ciphers - identification and breaking (Caesar, Vigenere, substitution, transposition, symbol ciphers)
category: crypto
tags: [classical, cipher-identifier, frequency-analysis, index-of-coincidence, kasiski, friedman, caesar, rot, vigenere, beaufort, autokey, gronsfeld, atbash, affine, substitution, quipqiup, playfair, polybius, adfgvx, bifid, rail-fence, columnar, scytale, bacon, morse, tap-code, a1z26, t9, multitap, keyboard-shift, qwerty, dvorak, braille, semaphore, pigpen, dancing-men, hill, dcode, cryptii, cyberchef, cryptool]
sources: [https://www.dcode.fr/cipher-identifier, https://quipqiup.com/, https://www.guballa.de/vigenere-solver, https://www.cryptool.org/en/ct2/, https://github.com/Merricx/blasto, https://pypi.org/project/cipher-solver, https://sites.math.rutgers.edu/~sdmiller/348-Spring-2011/, https://github.com/zernanvash/cheatsheet, https://blog.csdn.net/f1agccc/article/details/147709479]
---
# Classical ciphers

Classical ciphers only touch letters (sometimes digits). Clue sources: challenge title ("Julius", "Caesar", "Vigenere", "Blaise", "Playfair", "fence", "bacon", "pigpen", "Sherlock" = dancing men, "Polybius", "tap", "prison" = tap code, "old phone" = T9/multitap). Flag braces/underscores often survive encryption, so `xxxx{...}` gives a crib for the prefix.

## Cipher identification workflow (frequency + IC + alphabet)
**When you see:** ciphertext with no hint.
**Try:**
1. Alphabet: only A-Z -> classical; A-Z without J (25 letters) or only 5x5 coordinates -> Polybius/Playfair/Bifid; only A,D,F,G,X(,V) -> ADFGX/ADFGVX; only A/B or two symbols in groups of 5 -> Bacon; 1-26 numbers -> A1Z26; digit pairs 11-55 -> Polybius/tap code; 2-9 repeated digits -> T9/multitap.
2. Frequency: if the letter histogram has the same shape as English but shifted -> Caesar; same shape permuted -> monoalphabetic substitution; letter frequencies identical to English (E,T,A,O,I,N most common) but words scrambled -> transposition (rail fence/columnar).
3. Index of coincidence (IC): English about 0.066, random uniform 0.0385, Vigenere text in between (about 0.04-0.05). IC near 0.066 -> mono-alphabetic or transposition; IC low -> polyalphabetic (Vigenere family) or random.
4. Paste into dCode "Cipher Identifier" (offline alternative: the dcode reference pages mirrored in zernanvash/cheatsheet `references/dcode-cryptography/`).
```python
from collections import Counter
s=''.join(c for c in open('ct.txt').read().upper() if c.isalpha())
n=len(s); ic=sum(v*(v-1) for v in Counter(s).values())/(n*(n-1))
print('len',n,'IC',round(ic,4)); print(Counter(s).most_common(10))
```
**Pitfalls:** IC is unreliable under ~100 letters. Short CTF ciphertexts: just brute-force Caesar, Atbash, ROT47, affine and look.
**Sources:** https://www.dcode.fr/cipher-identifier , https://sites.math.rutgers.edu/~sdmiller/348-Spring-2011/

## Caesar / ROT-N / ROT47 / Atbash / Affine brute force
**When you see:** letters-only gibberish with English word shapes (`synt{...}`), or a title like "rotten", "Julius", "shift".
**Try:** brute all 26 shifts; affine has only 12x26 = 312 keys; Atbash is a fixed mirror; ROT47 rotates all printable 33-126; ROT18 = ROT13 letters + ROT5 digits.
```python
import string
ct="synt{uryyb}"
L=string.ascii_lowercase
for k in range(26):
    print(k, ''.join(L[(L.index(c.lower())-k)%26] if c.isalpha() else c for c in ct))
# affine: E(x)=(a*x+b) mod 26, a in {1,3,5,7,9,11,15,17,19,21,23,25}
for a in [1,3,5,7,9,11,15,17,19,21,23,25]:
    ai=pow(a,-1,26)
    for b in range(26):
        pt=''.join(L[(ai*(L.index(c)-b))%26] if c in L else c for c in ct.lower())
        if pt.startswith('flag'): print(a,b,pt)
rot47=lambda s:''.join(chr(33+(ord(c)+14)%94) if 33<=ord(c)<=126 else c for c in s)
```
CLI: `echo synt | tr 'A-Za-z' 'N-ZA-Mn-za-m'`; Atbash `tr 'A-Za-z' 'ZYXWVUTSRQPONMLKJIHGFEDCBAzyxwvutsrqponmlkjihgfedcba'`.
**Pitfalls:** "Progressive Caesar" shifts by +1 per letter; "ASCII shift" shifts the byte value (not just letters) - try `chr(ord(c)-k)` for k in 0..255. Known prefix makes affine solvable from 2 letters.
**Sources:** https://www.dcode.fr/cipher-identifier , https://github.com/zernanvash/cheatsheet (rot-cipher.html workbench)

## Vigenere (and Beaufort, Gronsfeld, Autokey) - key length then per-column Caesar
**When you see:** letters only, flat frequency histogram, IC about 0.04-0.05, title mentions "Blaise", "Vigenere", "key", or a keyword is given in the description/image. Gronsfeld = numeric key. Beaufort = `K - C`. Variant Beaufort = decrypt-as-encrypt.
**Try:** (1) known key -> CyberChef "Vigenere Decode"; (2) known plaintext (flag prefix) -> key = C - P for those letters; (3) unknown -> Kasiski (distances between repeated trigrams) or Friedman/IC per key length, then chi-squared per column. Offline script (tested):
```python
import sys
EN=[.082,.015,.028,.043,.127,.022,.020,.061,.070,.0015,.0077,.040,.024,.067,.075,.019,.00095,.060,.063,.091,.028,.0098,.024,.0015,.020,.00074]
def ic(s):
    n=len(s); return sum(s.count(c)*(s.count(c)-1) for c in set(s))/(n*(n-1)) if n>1 else 0
def best_shift(col):
    def chi(k):
        d=[(ord(c)-65-k)%26 for c in col]; n=len(d)
        return sum((d.count(i)-n*EN[i])**2/(n*EN[i]) for i in range(26))
    return min(range(26), key=chi)
ct=open(sys.argv[1]).read().upper(); L=''.join(c for c in ct if c.isalpha())
avg=lambda k: sum(ic(L[i::k]) for i in range(k))/k
for k in range(1,21): print(k, round(avg(k),4))
k=int(sys.argv[2]) if len(sys.argv)>2 else next((k for k in range(1,21) if avg(k)>0.055), max(range(1,21), key=avg))
key=''.join(chr(65+best_shift(L[i::k])) for i in range(k)); print('key', key)
out=[];j=0
for c in ct:
    if c.isalpha(): out.append(chr((ord(c)-65-(ord(key[j%k])-65))%26+65)); j+=1
    else: out.append(c)
print(''.join(out))
```
Known-plaintext key recovery: `''.join(chr((ord(c)-ord(p))%26+65) for c,p in zip('MXV','HMV'))` -> `FLA...`.
Beaufort: plaintext = key - cipher (mod 26), and it is its own inverse. Autokey: key = primer + plaintext; brute the short primer and score.
**Pitfalls:** decide whether non-letters consume key positions (tools differ). Custom alphabets (keyed Vigenere / Quagmire) break the standard tool: HackMyVM 035 used a custom alphabet recovered from known plaintext. Very short ciphertexts: guess key from challenge text (event name, "FLAG", "KEY", author name).
**Sources:** https://www.guballa.de/vigenere-solver , https://blog.csdn.net/f1agccc/article/details/147709479 , https://sites.math.rutgers.edu/~sdmiller/348-Spring-2011/

## Monoalphabetic substitution (cryptograms, Pigpen/Dancing Men after transcription)
**When you see:** IC about 0.066 but not a Caesar shift; word spaces preserved; or symbol ciphers transcribed to letters.
**Try:** quipqiup (online, very fast); offline: hill climbing with quadgram scores (Blasto, `pip install cipher-solver`, CrypTool 2 "Analysis -> Substitution"). Use cribs: flag prefix, `THE`, `AND`, double letters, apostrophes. Patterns help: a 1-letter word is A or I.
```bash
pip install cipher-solver           # Jakobsen fast substitution solver (offline)
cipher-solver ct.txt                 # check --help for flags
```
```python
# manual mapping helper
ct=open('ct.txt').read()
m=str.maketrans('QWERTY','etaoin')   # update as you learn letters
print(ct.translate(m))
```
**Pitfalls:** Homophonic substitution (many symbols per letter, e.g. Zodiac-style) needs AZdecrypt/specialized tools. Keyword ciphers: alphabet starts with a keyword then remaining letters.
**Sources:** https://quipqiup.com/ , https://github.com/Merricx/blasto , https://pypi.org/project/cipher-solver

## Transposition: rail fence, columnar, scytale, route/spiral, reverse
**When you see:** English letter frequencies (IC about 0.066) but scrambled order; flag characters present but out of order (e.g. `f{lg...a}`); title "fence", "zigzag", "rails", "columns", "Sparta".
**Try:** brute rails 2..20 with offset; brute columnar key lengths and permutations (<=8 columns brute force is 40320 perms); try reversing the string; try reading in columns.
```python
def rail_decrypt(ct, rails, offset=0):
    n=len(ct); pattern=[]; r, step = 0, 1
    for i in range(n+offset):
        pattern.append(r)
        if rails>1:
            if r==0: step=1
            elif r==rails-1: step=-1
            r+=step
    pattern=pattern[offset:]
    idx=sorted(range(n), key=lambda i:(pattern[i], i))
    out=['']*n
    for c,i in zip(ct, idx): out[i]=c
    return ''.join(out)
ct=open('ct.txt').read().strip()
for r in range(2,15):
    for off in range(0, 2*r-2 or 1):
        p=rail_decrypt(ct,r,off)
        if 'flag' in p.lower() or '{' in p[:12]: print(r,off,p)
```
```python
import itertools
def col_decrypt(ct, order):            # order = column read order, e.g. key "ZEBRA" -> argsort
    k=len(order); rows=-(-len(ct)//k); short=k*rows-len(ct)
    lens=[rows-(1 if c>=k-short else 0) for c in range(k)]
    cols={}; i=0
    for c in order: cols[c]=ct[i:i+lens[c]]; i+=lens[c]
    return ''.join(cols[c][r] for r in range(rows) for c in range(k) if r<len(cols[c]))
for k in range(2,8):
    for perm in itertools.permutations(range(k)):
        p=col_decrypt(ct,list(perm))
        if p.lower().startswith('flag'): print(k,perm,p)
```
**Pitfalls:** columnar with padding characters (X) vs irregular last row changes column lengths; double transposition = apply twice. Rail fence offset matters for some tools (dCode has an offset option).
**Sources:** https://www.dcode.fr/cipher-identifier , https://blog.csdn.net/f1agccc/article/details/147709479 (HackMyVM 066: rail fence 7 after Chinese-numeral hex)

## Grid ciphers: Polybius, tap code, Playfair, Bifid, ADFGVX, Nihilist
**When you see:** digit pairs in 1-5 (`23 15 31 31 34`) -> Polybius; dots/knocks in groups (`.. ...`) -> tap code (C=K, 5x5); letters in pairs, no doubled pair, no J, even length -> Playfair; only ADFGX/ADFGVX letters -> ADFGVX (needs key square + transposition key); two-digit numbers 22-110 -> Nihilist (Polybius + additive key).
**Try:**
```python
sq='ABCDEFGHIKLMNOPQRSTUVWXYZ'          # 5x5, I/J merged (tap code uses C/K merged)
pairs='23 15 31 31 34'.split()
print(''.join(sq[(int(p[0])-1)*5+int(p[1])-1] for p in pairs))   # HELLO
```
Playfair/Bifid with known key: CyberChef "Playfair Decode", "Bifid Cipher Decode"; unknown key: CrypTool 2 or dCode solvers (hill climbing). Keyed Polybius: square starts with keyword.
**Pitfalls:** row/column order may be swapped (try both); some grids are 6x6 with digits (A-Z0-9).
**Sources:** https://www.dcode.fr/cipher-identifier , https://www.cryptool.org/en/ct2/

## Bacon, A1Z26, binary-looking letter case, Morse, fractionated Morse
**When you see:** only two symbols in groups of 5 (A/B, 0/1, two fonts, upper/lowercase pattern in a normal sentence) -> Bacon; numbers 1-26 -> A1Z26; dots/dashes/slashes -> Morse; Morse-like text with `x` separators and only letters -> fractionated Morse.
**Try:**
```python
# Bacon (26-letter variant). For 24-letter classic: I=J, U=V
s='AABBB AABAA ABABB ABABB ABBBA'.split()
print(''.join(chr(65+int(g.replace('A','0').replace('B','1'),2)) for g in s))
# Upper/lowercase steganographic Bacon: 'heLLo WorlD...' -> A=lower, B=upper
txt='heLLoWorLd'; bits=''.join('B' if c.isupper() else 'A' for c in txt if c.isalpha())
MORSE={'.-':'A','-...':'B','-.-.':'C','-..':'D','.':'E','..-.':'F','--.':'G','....':'H','..':'I','.---':'J','-.-':'K','.-..':'L','--':'M','-.':'N','---':'O','.--.':'P','--.-':'Q','.-.':'R','...':'S','-':'T','..-':'U','...-':'V','.--':'W','-..-':'X','-.--':'Y','--..':'Z','-----':'0','.----':'1','..---':'2','...--':'3','....-':'4','.....':'5','-....':'6','--...':'7','---..':'8','----.':'9','..--.-':'_','-.--.':'(','-.--.-':')','.-.-.-':'.','--..--':','}
print(''.join(MORSE.get(w,'?') for w in '..-. .-.. .- --.'.split()))
```
Morse variants: `0/1`, `./-` replaced by any two symbols (e.g. `di dah`, emoji, blink lengths, beeps in WAV - open in Audacity/Sonic Visualiser and transcribe, or use morse-audio-decoder). Whitespace-only files can be Morse or binary (space/tab).
**Pitfalls:** Bacon 24 vs 26 letter alphabets give slightly different output; Morse lacks braces, so the flag often needs manual `{}` and lowercase.
**Sources:** https://www.dcode.fr/cipher-identifier , https://blog.csdn.net/f1agccc/article/details/147709479 (HackMyVM 081 whitespace + Morse)

## Phone and keyboard ciphers: T9, multitap, keyboard shift, QWERTY<->Dvorak, keyboard coordinates
**When you see:** digits 2-9 repeated (`44 33 555 555 666` -> HELLO, multitap); digit strings with one digit per letter (`43556` T9, needs a dictionary); letters that are one key to the left/right of real words (`gr;;p` = hello shifted right); text typed on wrong layout (QWERTY vs Dvorak/AZERTY); number pairs like row/column of a keyboard.
**Try:**
```python
mt={'2':'ABC','3':'DEF','4':'GHI','5':'JKL','6':'MNO','7':'PQRS','8':'TUV','9':'WXYZ'}
print(''.join(mt[g[0]][len(g)-1] for g in '44 33 555 555 666'.split()))
row='`1234567890-=qwertyuiop[]\\asdfghjkl;\'zxcvbnm,./'
shift_left=lambda s:''.join(row[row.index(c)-1] if c in row else c for c in s.lower())
print(shift_left('gr;;p'))
qw="-=qwertyuiop[]asdfghjkl;'zxcvbnm,./_+QWERTYUIOP{}ASDFGHJKL:\"ZXCVBNM<>?"
dv="[]',.pyfgcrl/=aoeuidhtns-;qjkxbmwvz{}\"<>PYFGCRL?+AOEUIDHTNS_:QJKXBMWVZ"
print('typed on dvorak, read as qwerty:', 'xxx'.translate(str.maketrans(qw,dv)))
```
**Pitfalls:** keyboard shift could be left or right and per-row; T9 is ambiguous (try a wordlist). DTMF tones in audio = phone keypad digits (decode with `multimon-ng -a DTMF` or dtmf-decoder).
**Sources:** https://www.dcode.fr/cipher-identifier

## Symbol ciphers: Pigpen, Dancing Men, Braille, Semaphore, Templar, Wingdings, Standard Galactic, Futurama
**When you see:** an image of symbols. Pigpen = tic-tac-toe/X fragments with dots; Dancing Men = stick figures with flags (Sherlock Holmes); Braille = 2x3 dot cells; Semaphore = person holding two flags at angles; Maritime flags = colored rectangles; Wingdings = icons from a font; Standard Galactic Alphabet = Minecraft enchanting table; Al Bhed, Hylian, Daedric, Aurebesh = game/movie fonts.
**Try:** transcribe each symbol to a letter placeholder (A, B, C...) then solve as substitution, or use the dCode symbol pages (mirrored offline in zernanvash/cheatsheet `references/dcode-cryptography/*.md` and its `cryptography-reference.html`). Braille Unicode (U+2800-U+28FF, e.g. `⠋⠇⠁⠛`) can be decoded directly: CyberChef "From Braille".
```python
# Unicode braille -> letters (grade 1)
B={'⠁':'a','⠃':'b','⠉':'c','⠙':'d','⠑':'e','⠋':'f','⠛':'g','⠓':'h','⠊':'i','⠚':'j','⠅':'k','⠇':'l','⠍':'m','⠝':'n','⠕':'o','⠏':'p','⠟':'q','⠗':'r','⠎':'s','⠞':'t','⠥':'u','⠧':'v','⠺':'w','⠭':'x','⠽':'y','⠵':'z'}
print(''.join(B.get(c,c) for c in '⠋⠇⠁⠛'))
```
**Pitfalls:** Dancing Men flags mark word ends; Pigpen has several variants (dot placement); Braille number sign `⠼` turns a-j into 1-0. Keep cell boundaries when transcribing (HackMyVM 017).
**Sources:** https://www.dcode.fr/cipher-identifier , https://github.com/zernanvash/cheatsheet , https://blog.csdn.net/f1agccc/article/details/147709479

## Hill cipher and other matrix/linear ciphers
**When you see:** "matrix", "Hill", a 2x2/3x3 key, letters-only ciphertext with even length; or ciphertext numbers from `A*x mod 26`.
**Try:** with known key invert the matrix mod 26; with known plaintext of n*n letters solve K = C * P^-1 mod 26 (SageMath or sympy).
```python
from sympy import Matrix
K=Matrix([[3,3],[2,5]]); Kinv=K.inv_mod(26)
ct='HIAT'; nums=[ord(c)-65 for c in ct]
pt=''
for i in range(0,len(nums),2):
    v=Kinv*Matrix(nums[i:i+2]); pt+=''.join(chr(int(x)%26+65) for x in v)
print(pt)
```
**Pitfalls:** key matrix must have determinant coprime with 26; row-vector vs column-vector convention changes the result (try transpose).
**Sources:** https://www.dcode.fr/cipher-identifier , https://www.cryptool.org/en/ct2/
