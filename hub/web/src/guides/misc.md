# Misc

## Jails: Python and bash

**Python jail** (`eval`/`exec` with a blacklist):

```python
# builtins removed? climb back up from any object
().__class__.__base__.__subclasses__()          # find <class 'os._wrap_close'> or warnings.catch_warnings
[c for c in ().__class__.__base__.__subclasses__() if c.__name__ == '_wrap_close'][0].__init__.__globals__['system']('sh')
# characters filtered? alternatives
getattr(__builtins__, 'ev' + 'al')
eval(bytes([111,112,101,110]).decode())          # build strings from numbers
breakpoint()                                      # drops into pdb: import os; os.system('sh')
```

- Unicode normalisation: `ｅｖａｌ` (fullwidth) becomes `eval` after NFKC in Python identifiers.
- `help()` → `!sh` inside the pager, `license()` and other interactive builtins.

**Bash jail**: `$0`, `${PATH:0:1}` for `/`, `$'\x2f'`, globbing (`/???/??t /f*` → `/bin/cat /flag`), `echo $(<flag)`, and `while read l; do echo $l; done < flag` when `cat` is blocked.

## Programming / scripting challenges

The challenge is *nc host port → answer 500 math questions in 30 s* or similar.

```python
from pwn import *
p = remote('host', 1337)
while True:
    line = p.recvline().decode()
    if 'flag' in line.lower(): print(line); break
    if '=' in line or '?' in line:
        expr = line.split(':')[-1].strip().rstrip('=?')
        p.sendline(str(eval(expr)).encode())   # sanitise if the server is hostile!
```

Mazes and games: BFS or DFS. Sudoku and logic puzzles: z3.

## Esoteric languages

Recognise them by their alphabet: Brainfuck `+-<>[].,`, Ook! `Ook. Ook?`, Malbolge (random ASCII), Whitespace (only spaces, tabs and newlines), Piet (colourful blocks image), JSFuck `[]()!+`, Befunge (2D grid with `v<>^`). Run them in dCode's esoteric-language decoders or tio.run.

## Encodings and oddities

- **QR / barcodes**: rebuild damaged QR codes (finder patterns, format bits) with QRazyBox.
- **Keyboard ciphers**: shifted keys on QWERTY, phone keypads (T9 / multi-tap), keyboard-shape drawings.
- **Esoteric number systems**: base 3, balanced ternary, negabinary, Fibonacci, Roman numerals.
- **Images of text**: OCR with Google Lens or `tesseract`.
- **Git repositories**: `git log -p --all`, `git reflog`, `git fsck --lost-found`, stashes and dangling blobs.
- **Docker images**: inspect every layer (`docker save`, untar, look for deleted files).

## Sanity and feedback challenges

These are free points: the flag is in the rules, the Discord/Telegram announcement or the welcome page. Grab them first.
