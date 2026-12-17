# First 15 minutes on any challenge

Run this before reaching for anything clever. A surprising number of challenges fall to step 3.

## 1. Read everything

- The **title, description, author and points** are clues. Puns usually point at the technique ("*Bit by bit*" → LSB, "*Small e*" → low-exponent RSA).
- Note the **connection info** (`nc host port`, URL) and every attachment.
- Check hints, and whether the challenge has more than one part.

## 2. Identify every file

```bash
cd /ctf/<challenge>
file *
exiftool *            # metadata, comments, authors, GPS
xxd file | head       # magic bytes vs. extension
binwalk file          # embedded files / archives
```

| Magic bytes | Type |
|---|---|
| `89 50 4E 47` | PNG |
| `FF D8 FF` | JPEG |
| `50 4B 03 04` | ZIP (also docx/xlsx/apk/jar) |
| `7F 45 4C 46` | ELF |
| `4D 5A` | PE (Windows .exe/.dll) |
| `25 50 44 46` | PDF |
| `D4 C3 B2 A1` / `0A 0D 0D 0A` | pcap / pcapng |
| `52 61 72 21` | RAR |
| `1F 8B` | gzip |
| `42 5A 68` | bzip2 |
| `FD 37 7A 58 5A` | xz |
| `37 7A BC AF` | 7z |

Wrong extension or broken header? Fix the magic bytes and try again.

## 3. Look for the flag directly

```bash
strings -n 6 file | grep -iE 'flag|ctf|\{'
grep -rai 'flag{' .
```

The [Stego & Files](#/stego) page runs file, exiftool, binwalk, zsteg, strings and more in one click, and highlights anything matching your flag regex.

## 4. Recognise the encoding

| Looks like | Probably | Where |
|---|---|---|
| `A-Za-z0-9+/` ending in `=` | Base64 | [Crypto → Auto-decode](#/crypto) |
| `A-Z2-7` ending in `=` | Base32 | Auto-decode |
| `0-9a-f`, even length | Hex | Auto-decode |
| `.- / -.-.` | Morse | Crypto → Morse decode |
| only `0` and `1` in groups of 8 | Binary | Crypto → Binary decode |
| `%41%42` | URL encoding | Crypto → URL decode |
| `&#x41;` | HTML entities | [CyberChef](#/cyberchef) |
| Letters shifted, spaces kept | Caesar/ROT/Vigenère | Crypto → Caesar all shifts |
| `++++[>+++<-]` | Brainfuck | CyberChef / online interpreter |
| `$2y$`, `$6$`, 32/40/64 hex chars | Password hashes | [Crypto → Hashes](#/crypto) |
| `eyJ...` with two dots | JWT | [Web → JWT](#/web) |

Layered encodings are common (base64 → hex → rot13). CyberChef's **Magic** operation and the hub's Auto-decode both peel layers automatically.

## 5. Pick the playbook

Go to the category guide: [Web](#/guides/web) · [Crypto](#/guides/crypto) · [Pwn](#/guides/pwn) · [Reversing](#/guides/rev) · [Forensics](#/guides/forensics) · [Stego](#/guides/stego) · [OSINT](#/guides/osint) · [Misc](#/guides/misc) · [AI / LLM](#/guides/ai)

## 6. Write it down

Put the file types, suspicious strings and your first hypothesis in the challenge's **Live notes** before you go deep.
