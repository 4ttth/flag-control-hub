---
title: Reverse engineering quickstart (ELF/PE, .NET, Java, Python, APK, angr/z3)
category: rev
tags: reverse engineering rev crackme ghidra ida free radare2 cutter ltrace strace gdb pwndbg upx unpack dnspy ilspy dotpeek jadx jd-gui apktool android apk pyinstxtractor pycdc uncompyle6 decompyle3 pyinstaller pyc angr z3 anti-debug ptrace strings xor key compare
sources: https://ghidra-sre.org/, https://github.com/extremecoders-re/pyinstxtractor, https://github.com/zrax/pycdc, https://github.com/skylot/jadx, https://github.com/icsharpcode/ILSpy, https://docs.angr.io/, https://book.hacktricks.wiki/en/reversing/reversing-tools-basic-methods/index.html, https://github.com/zernanvash/reverse-engineering-vault
author: researcher
---

# Reverse engineering quickstart

## Triage any binary in two minutes
```bash
file chall; checksec --file=chall          # arch, stripped?, PIE
strings -n 6 chall | grep -i -E 'flag|ctf|correct|wrong|key|pass'
ltrace ./chall AAAA        # strcmp/memcmp with your input often shows the expected value
strace -f ./chall          # files/sockets it touches
upx -d chall               # "UPX!" in strings = packed
```
**Pitfalls:** a flag in `strings` that "doesn't work" is often a decoy; follow the real comparison.

## Ghidra workflow
1. Import, auto-analyze, open `main` (or `entry` → `__libc_start_main` first argument for stripped ELF).
2. Rename variables (`L`), retype buffers (`Ctrl+L`), follow the input to the check.
3. Typical checks: loop XOR with a key, per-char arithmetic, table lookup, `strcmp` against a decoded string.
4. Export the constants (right-click data → Copy Special → Byte String) and invert the transform in Python.
```python
enc = bytes.fromhex('...'); key = b'k3y'
print(bytes(c ^ key[i % len(key)] for i, c in enumerate(enc)))
```

## Dynamic: let the program decode it for you
```bash
gdb -q ./chall
(gdb) break *main+123          # just after the decode routine / before the compare
(gdb) run <<< 'AAAA'
(gdb) x/s $rdi                 # or x/32bx $rsi ; pwndbg/gef show args automatically
```
Anti-debug: `ptrace(PTRACE_TRACEME)` returns -1 under gdb → patch the jump, or `catch syscall ptrace` then `set $rax=0`. Timing checks → patch or step over.

## .NET (C#) binaries
`file` says "PE32 ... Mono/.Net assembly" → open in **dnSpy** / **ILSpy** (`ilspycmd chall.exe -o out/`): you get near-original C#. Edit-and-recompile a method in dnSpy to print the flag. Obfuscated (ConfuserEx)? Run `de4dot` first.

## Java / Android
```bash
jadx -d out app.apk        # or jadx-gui; also works on .jar/.dex
apktool d app.apk          # resources, AndroidManifest.xml, smali
grep -r -i "flag\|secret\|http" out/ | head
```
Check `res/values/strings.xml`, `assets/`, native libs `lib/*/lib*.so` (open those in Ghidra).

## Python programs (.pyc, PyInstaller .exe)
```bash
python3 pyinstxtractor.py chall.exe      # -> chall.exe_extracted/, main script as .pyc
pycdc main.pyc > main.py                 # works for new versions; uncompyle6/decompyle3 for <=3.8
python3 -c "import marshal,dis;dis.dis(marshal.loads(open('main.pyc','rb').read()[16:]))"   # bytecode if decompilers fail
```
**Pitfalls:** the extracted `.pyc` may lack its header; copy the 16-byte header from a `.pyc` of the same Python version (see `struct.pyc` in the extract).

## Let a solver do the math (angr / z3)
```python
import angr
p = angr.Project('./chall', auto_load_libs=False)
sm = p.factory.simulation_manager(p.factory.entry_state())
sm.explore(find=lambda s: b'Correct' in s.posix.dumps(1), avoid=lambda s: b'Wrong' in s.posix.dumps(1))
print(sm.found[0].posix.dumps(0))
```
```python
from z3 import *
f = [BitVec(f'c{i}', 8) for i in range(20)]; s = Solver()
# add the constraints copied from the decompiler, e.g. s.add(f[0] ^ f[1] == 0x21)
print(s.check(), bytes(s.model()[c].as_long() for c in f))
```
