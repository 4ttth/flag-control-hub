# Reverse engineering

## Triage

```bash
file ./chal; strings -n 5 ./chal | grep -iE 'flag|correct|wrong|key'
ltrace ./chal            # library calls: strcmp/memcmp often reveal the expected input
strace ./chal            # syscalls: files opened, ptrace anti-debug
```

`ltrace` showing `strcmp("your_input", "the_flag")` is the classic one-minute solve.

## Static analysis

- **Ghidra** (free) or **IDA Free / Binary Ninja**, on your own laptop: read `main`, rename variables, follow the check function.
- In the toolbox: `r2 -A ./chal` → `afl` (functions), `pdf @ main`, `s sym.check; pdg` (decompile with r2dec/r2ghidra if installed).
- [Pwn → Disassembly](#/pwn) shows objdump or r2 output for a function.

## Typical check patterns

| Pattern | Solve |
|---|---|
| Input compared to a constant string | Read the constant (maybe XOR-decoded at runtime) |
| Per-character transform then compare | Invert the transform, or brute-force one character at a time |
| Many arithmetic constraints | **z3**: model the input as BitVecs and add the constraints |
| Checks one character at a time with early exit | Side channel: count instructions or time per guess |
| Packed (UPX) | `upx -d` (install it), or dump from memory in gdb |
| Anti-debug (`ptrace(PTRACE_TRACEME)`) | Patch the call / jump, or `set $rax=0` in gdb |

```python
from z3 import *
flag = [BitVec(f'f{i}', 8) for i in range(32)]
s = Solver()
for c in flag: s.add(c >= 0x20, c < 0x7f)
# s.add(...) one line per constraint from the decompiler
if s.check() == sat:
    m = s.model(); print(bytes(m[c].as_long() for c in flag))
```

## Dynamic analysis

```bash
gdb -q ./chal
b *0x401234        # at the compare
r <<< 'AAAA'
x/s $rdi           # inspect the arguments of strcmp/memcmp
```

Patch a jump instead of solving it: in r2 run `oo+` then `wa jmp 0x...`.

## Other formats

| Target | Tool |
|---|---|
| Python `.pyc` / PyInstaller exe | `pyinstxtractor` → `pycdc` / `uncompyle6` (check the Python version) |
| .NET exe | dnSpy / ILSpy |
| Java `.jar` / `.class` | jadx, JD-GUI, CFR |
| Android `.apk` | jadx-gui, apktool |
| JavaScript (minified or obfuscated) | Browser devtools pretty-print, de4js, run pieces in node |
| Go / Rust binaries | Ghidra with Go/Rust plugins; strings are not null-terminated |
| WebAssembly `.wasm` | `wasm2wat` / `wasm-decompile` (wabt), Ghidra wasm plugin |
| Custom VM / bytecode | Write a disassembler for the opcode table, then reason on the trace |

## Tips

- Rename and retype as you go in the decompiler. The challenge gets easier with every label.
- When the math is opaque, **run it**: instrument with gdb scripts or reimplement it in Python and fuzz.
- Keep a list in notes of each function, what it does and what is confirmed.
