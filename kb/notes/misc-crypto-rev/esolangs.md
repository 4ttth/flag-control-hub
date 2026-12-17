---
title: Esoteric languages and JavaScript obfuscation (Brainfuck, Ook, Whitespace, Malbolge, Piet, JSFuck, aaencode, jjencode)
category: misc
tags: [esolang, brainfuck, bf, ook, short-ook, blub, whitespace, malbolge, piet, befunge, cow, moo, chef, shakespeare, lolcode, rockstar, deadfish, unary, pikalang, jsfuck, aaencode, jjencode, jjencode, javascript-obfuscation, packer, eval, dcode, esolang-box, npiet, tio]
sources: [https://esolangs.org/wiki/Main_Page, https://www.dcode.fr/brainfuck-language, https://www.dcode.fr/ook-language, https://github.com/hakatashi/esolang-box, https://github.com/TryItOnline/tryitonline, https://www.bertnase.de/npiet/, https://en.wikipedia.org/wiki/Esoteric_programming_language, https://ctftime.org/writeup/16244, https://cs.lmu.edu/~ray/notes/esolangs/]
---
# Esoteric languages and JS obfuscation

The flag is usually the program's output. Identify the language by its character set, run it in an interpreter, and if the output looks encoded, continue with encodings-recognition.md. For offline use, mirror `hakatashi/esolang-box` (Docker images with 100+ esolang interpreters) or self-host TIO (`TryItOnline/tryitonline`).

## Identification table by character set
**When you see:** a file or text with a strange but limited alphabet.
**Try:** match against this list.

| Looks like | Language | Run with |
|---|---|---|
| only `+ - < > [ ] . ,` | Brainfuck | python snippet below, `beef`, dCode |
| `Ook. Ook? Ook!` triples | Ook! (BF mapping) | snippet below, dCode "Ook" |
| only `. ? !` | Short Ook! | prefix each char with `Ook` then decode |
| `Blub. Blub? Blub!` | Blub (Ook clone) | replace Blub -> Ook |
| `MoO moO MOo mOO OOM` | COW | esolang-box `cow` |
| `pi pika pikachu` | Pikalang (BF clone) | map words to BF |
| only spaces, tabs, newlines | Whitespace (or binary/Morse stego) | `whitespace` interpreter, esolang-box; also try space=0 tab=1 |
| `D'`, `(=<`, `` ` `` mixed punctuation, looks random, starts like `(=<\`#9]~6ZY32V...` | Malbolge | esolang-box `malbolge`, online "Malbolge interpreter" |
| colourful blocky PNG/GIF of solid colour regions | Piet | `npiet img.png`, PietDev |
| grid of `> v < ^ @ " : _ |` | Befunge-93 | esolang-box `befunge93` |
| recipe text "Ingredients. Method." | Chef | esolang-box `chef` |
| play script "Act I: Scene I", Romeo, Juliet | Shakespeare (SPL) | esolang-box `shakespeare` |
| `HAI 1.2 ... KTHXBYE` | LOLCODE | `lci` |
| song-lyrics style "Put ... into", "Shout" | Rockstar | `satriani` / esolang-box |
| `i d s o` only | Deadfish | trivial: i=+1 d=-1 s=square o=output |
| only `[]()!+` | JSFuck | see JS section |
| Japanese emoticons `ﾟωﾟﾉ= /｀ｍ´）ﾉ ~┻━┻` | aaencode | see JS section |
| `$=~[];$={___:++$,...` | jjencode | see JS section |
| `eval(function(p,a,c,k,e,d)` | Dean Edwards packer | replace eval with console.log |
| very long run of one char (`0000...`) | Unary (length encodes BF) | convert length to binary, 3 bits per BF op |
| musical score / MIDI | Velato / music cipher | esolangs.org |

**Pitfalls:** Whitespace-only files in Misc are also often binary (space=0, tab=1) or Morse; try both. Brainfuck output may be another esolang (layered).
**Sources:** https://esolangs.org/wiki/Main_Page , https://en.wikipedia.org/wiki/Esoteric_programming_language , https://cs.lmu.edu/~ray/notes/esolangs/

## Brainfuck and Ook! offline interpreter (tested)
**When you see:** `++++++++[>++++...` or `Ook. Ook? ...`.
**Try:** run this script: `python3 bf.py prog.txt`. Variants (Blub, Pikalang, ReverseFuck, Alphuck, Trollscript) are BF with renamed tokens - remap then run.
```python
import sys, re
def bf(code, inp=b''):
    code=[c for c in code if c in '+-<>[].,']; jump={}; st=[]
    for i,c in enumerate(code):
        if c=='[': st.append(i)
        elif c==']': j=st.pop(); jump[i]=j; jump[j]=i
    tape=[0]*30000; p=ip=0; out=bytearray(); inp=list(inp)
    while ip<len(code):
        c=code[ip]
        if c=='+': tape[p]=(tape[p]+1)%256
        elif c=='-': tape[p]=(tape[p]-1)%256
        elif c=='>': p+=1
        elif c=='<': p-=1
        elif c=='.': out.append(tape[p])
        elif c==',': tape[p]=inp.pop(0) if inp else 0
        elif c=='[' and tape[p]==0: ip=jump[ip]
        elif c==']' and tape[p]!=0: ip=jump[ip]
        ip+=1
    return bytes(out)
def ook(src):
    t=re.findall(r'Ook([.?!])', src)
    m={'.?':'>','?.':'<','..':'+','!!':'-','!.':'.','.!':',','!?':'[','?!':']'}
    return ''.join(m[t[i]+t[i+1]] for i in range(0,len(t)-1,2))
s=open(sys.argv[1],encoding='utf8').read()
if re.fullmatch(r'[.?!\s]+', s): s=' '.join('Ook'+c for c in s if c in '.?!')   # Short Ook
print(bf(ook(s) if 'Ook' in s else s))
```
**Pitfalls:** if the program prints nothing, it may never hit `.` - inspect the tape (`print(tape[:50])`) because the flag can be left in memory. Some programs expect input via `,`.
**Sources:** https://www.dcode.fr/brainfuck-language , https://www.dcode.fr/ook-language , https://ctftime.org/writeup/16244

## Whitespace language vs whitespace stego
**When you see:** a file that looks empty but has size; `cat -A` shows `^I` (tab) and `$` (newline) and spaces.
**Try:** (1) treat as binary: space=0 tab=1 (and the swap), 8 bits per char, newlines as separators; (2) run as Whitespace language; (3) trailing-whitespace stego in normal text = SNOW (`stegsnow -C file.txt`).
```bash
cat -A file.txt | head
python3 - <<'EOF'
s=open('file.txt').read()
for a,b in ((' ','\t'),('\t',' ')):
    bits=''.join('0' if c==a else '1' for c in s if c in ' \t')
    print(bytes(int(bits[i:i+8],2) for i in range(0,len(bits)-7,8))[:80])
EOF
stegsnow -C -p '' file.txt
```
Whitespace interpreters: esolang-box `whitespace`, `pip install whitespace` (check), or the original Haskell `wspace`.
**Pitfalls:** editors strip trailing whitespace - always work on the original bytes. Some files mix lines of binary and Morse regions (HackMyVM 081).
**Sources:** https://github.com/hakatashi/esolang-box , https://esolangs.org/wiki/Whitespace

## Malbolge
**When you see:** about 100-500 chars of dense punctuation and letters, often starting with `(=<` or `D'`, title "hell", "eighth circle", "Dante".
**Try:** run in a Malbolge interpreter (esolang-box `malbolge`, or any C `malbolge.c`). Output is often hex or base64 - continue decoding.
```bash
docker run --rm -i esolang/malbolge malbolge /dev/stdin < prog.mb    # esolang-box image naming: esolang/<lang>
```
**Pitfalls:** whitespace or newline changes break Malbolge (it is position-sensitive); copy exactly. "Malbolge Unshackled" is a different dialect.
**Sources:** https://github.com/hakatashi/esolang-box , https://esolangs.org/wiki/Malbolge

## Piet (image programs)
**When you see:** an image of solid colour blocks in the 18 Piet colours (red/yellow/green/cyan/blue/magenta in light/normal/dark) plus black and white, sometimes looking like abstract art (Mondrian). Codel size may be >1 pixel.
**Try:**
```bash
npiet -tpic prog.png            # -cs N sets codel size if blocks are NxN pixels; -t traces
npiet -cs 10 prog.png
```
Online: PietDev (gabriellesc), "Piet online IDE". Offline: npiet (C), `repiet` (Python compiler/interpreter).
**Pitfalls:** JPEG compression breaks colours; resample with nearest neighbour only. If output looks like nothing, try different codel sizes.
**Sources:** https://www.bertnase.de/npiet/ , https://esolangs.org/wiki/Piet

## JSFuck, aaencode, jjencode, packer, obfuscator.io - decode without executing the payload
**When you see:** JS made only of `[]()!+` (JSFuck), Japanese emoticon soup (aaencode, starts `ﾟωﾟﾉ= /｀ｍ´）ﾉ ~┻━┻ //*´∇｀*/ ['_'];`), `$=~[];$={___:++$,` (jjencode), `eval(function(p,a,c,k,e,d)` (packer), `_0x4a3b` style hex identifiers and string arrays (obfuscator.io).
**Try:** these encoders build a string of source code and then call it through `Function(...)()` / `eval`. Replace the final invocation with printing, and run inside an isolated Node/VM or browser devtools on a throwaway profile.
```bash
# Packer / generic eval: swap eval for console.log
sed 's/^eval(/console.log(/' packed.js > peek.js && node peek.js
# JSFuck: the outermost structure is  []["flat"]["constructor"]( <code-string> )()
# remove the trailing "()" so the Function object is returned, then print its source
node -e "const s=require('fs').readFileSync('jsf.js','utf8').trim().replace(/\(\)\s*;?$/,''); console.log(String(eval(s)))"
# jjencode ends with  $.$($.$( ... )())();  -> drop the final "()" and print
node -e "const s=require('fs').readFileSync('jj.js','utf8').trim().replace(/\(\);?\s*$/,''); console.log(String(eval(s)))"
# aaencode ends with  ...) ('_');  -> drop the final ('_') and print
node -e "const s=require('fs').readFileSync('aa.js','utf8').trim().replace(/\('_'\);?\s*$/,''); console.log(String(eval(s)))"
```
Online/offline helpers: de4js (offline HTML, handles eval/array/_Number/JSFuck/obfuscator.io/packer/aaencode/jjencode/URLencode), CyberChef "JavaScript Beautify", `js-beautify`, `synchrony` / `webcrack` for obfuscator.io bundles.
**Pitfalls:** never run unknown JS in your main browser session; the decoded code itself may still contain `alert(flag)` or be another layer. If the regex strip fails, beautify first and find the outermost `Function(...)`/`eval` call manually.
**Sources:** https://esolangs.org/wiki/JSFuck , https://en.wikipedia.org/wiki/Esoteric_programming_language

## Other "programming as encoding" misc patterns
**When you see:** source code in a weird language as the ciphertext (Chef, Shakespeare, LOLCODE, Rockstar, Emojicode, Brainfuck-like word lists), or a Minecraft command block, Scratch project (`.sb3` = zip of JSON), Excel formulas, Makefile/regex puzzle.
**Try:** run it (esolang-box), or read it as a program and reimplement in Python. `.sb3`: `unzip project.sb3` and read `project.json` (blocks are JSON). Regex puzzle: construct a string satisfying the anchored pattern (HackMyVM 080).
**Pitfalls:** interpreters differ in integer width and EOF behaviour; if output is off-by-something, try another implementation.
**Sources:** https://github.com/hakatashi/esolang-box , https://github.com/TryItOnline/tryitonline
