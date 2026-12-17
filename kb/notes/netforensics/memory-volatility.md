---
title: Memory forensics with Volatility 3 (and Volatility 2 fallbacks, strings, MemProcFS)
category: forensics
tags: [memory forensics, ram dump, volatility, volatility3, vol.py, windows.info, pslist, psscan, pstree, cmdline, consoles, cmdscan, netscan, filescan, dumpfiles, memmap, malfind, hashdump, lsadump, hivelist, printkey, envars, handles, linux.bash, mac, lime, raw, vmem, dmp, mspaint gimp, clipboard, notepad, browser history, MemProcFS, bulk_extractor]
sources: [https://volatility3.readthedocs.io/en/latest/volatility3.plugins.windows.html, https://github.com/volatilityfoundation/volatility3, https://vkkkv.github.io/ctf/volatility3, https://encient.github.io/cheatsheets/dfir/volatility, https://s1lver-lining.github.io/sl/forensics/memory-dump/, https://rootguard.gitbook.io/cyberops/dfir/memory-forensics/memory-forensics-volatility-3, https://0s1nt.medium.com/mastering-memory-forensics-your-ultimate-guide-to-volatility-3-ceb9e704d0a4, https://ctftime.org/writeup/23198, https://www.rootusers.com/google-ctf-2016-forensic-for1-write-up/, https://oviche.github.io/2023/09/MemLabs1, https://github.com/stuxnet999/MemLabs, https://newreleases.io/project/github/volatilityfoundation/volatility3/release/v2.11.0]
---
# Memory forensics with Volatility 3

## Identify the image and OS first
**When you see:** `.raw`, `.mem`, `.vmem` (+ `.vmss/.vmsn` VMware), `.dmp` (crash dump), `.lime`, `hiberfil.sys`, `pagefile.sys`; challenge "memory dump", "RAM".
**Try:**
```bash
vol -f mem.raw windows.info            # OS build, kernel base, system time (dump time)
vol -f mem.raw banners.Banners         # Linux kernel banner -> need matching symbol table (ISF)
vol -f mem.raw mac.bash 2>/dev/null    # macOS
strings -n 8 mem.raw | grep -iE 'flag\{|ctf\{|password' | head    # 10-second sanity check
strings -el -n 8 mem.raw | grep -i flag                               # UTF-16LE strings (Windows)
```
**Pitfalls:** Volatility 3 downloads Windows symbols (PDB) from Microsoft on first run; offline you must pre-populate `volatility3/symbols/` with the Windows symbol packs (windows.zip) from the Volatility Foundation. Linux needs an ISF built with dwarf2json for that exact kernel. If vol3 fails on an old XP/Win7 image, try Volatility 2 with `--profile` from `imageinfo`.
**Sources:** https://github.com/volatilityfoundation/volatility3 , https://vkkkv.github.io/ctf/volatility3

## Processes: pslist, psscan, pstree, cmdline, envars, getsids
**When you see:** "Which process is malicious", "PID of", "parent of", "command used to run".
**Try:**
```bash
vol -f mem.raw windows.pslist                 # active processes (EPROCESS list)
vol -f mem.raw windows.psscan                 # pool scan: hidden/terminated processes too
vol -f mem.raw windows.pstree                 # parent/child tree
vol -f mem.raw windows.cmdline                # full command lines (args often contain files/flags)
vol -f mem.raw windows.envars --pid 1234      # environment (SSLKEYLOGFILE, user, paths)
vol -f mem.raw windows.getsids --pid 1234     # owning user
vol -f mem.raw windows.handles --pid 1234 | grep -i -e File -e Key -e Mutant
vol -f mem.raw windows.dlllist --pid 1234
```
**Pitfalls:** Process in psscan but not pslist = unlinked (rootkit) or exited. Suspicious signs: misspelled names (`scvhost.exe`, `lsasss.exe`), `svchost.exe` not child of `services.exe`, processes running from `%TEMP%`/`AppData`, `cmd.exe`/`powershell.exe` children of Office/browsers/web servers.
**Sources:** https://volatility3.readthedocs.io/en/latest/volatility3.plugins.windows.html , https://0s1nt.medium.com/mastering-memory-forensics-your-ultimate-guide-to-volatility-3-ceb9e704d0a4

## Console history: what did the user type? (consoles, cmdscan, PowerShell history)
**When you see:** cmd.exe / conhost.exe / powershell.exe processes.
**Try:**
```bash
vol -f mem.raw windows.consoles                # Volatility 3 v2.11+ (screen buffers + history)
vol -f mem.raw windows.cmdscan                 # v2.11+ command history structures
vol2 -f mem.raw --profile=Win7SP1x64 consoles  # Volatility 2 fallback
vol -f mem.raw windows.memmap --pid <conhost_pid> --dump ; strings -el pid.*.dmp | less
vol -f mem.raw windows.filescan | grep -i ConsoleHost_history.txt     # PSReadLine history file
```
**Pitfalls:** If your vol3 is older than 2.11 these plugins do not exist; upgrade or use vol2. Console text is UTF-16; use `strings -el`.
**Sources:** https://newreleases.io/project/github/volatilityfoundation/volatility3/release/v2.11.0 , https://volatility3.readthedocs.io/en/latest/volatility3.plugins.windows.cmdscan.html

## Network connections in memory (netscan, netstat)
**When you see:** "What IP/port did the malware connect to", "C2 address".
**Try:**
```bash
vol -f mem.raw windows.netscan | grep -v -e '0.0.0.0' -e '::'       # TCP/UDP endpoints with owning PID
vol -f mem.raw windows.netstat
vol -f mem.raw windows.netscan | awk '$6=="ESTABLISHED"'
```
**Pitfalls:** Closed connections may still appear (CLOSED state, pool remnants); confirm with process context. Owner may show as a PID that no longer exists.
**Sources:** https://rootguard.gitbook.io/cyberops/dfir/memory-forensics/memory-forensics-volatility-3

## Finding and extracting files (filescan, dumpfiles), process memory (memmap, pslist --dump)
**When you see:** "Recover the document/image the user opened", "extract the malware", file names in cmdline.
**Try:**
```bash
vol -f mem.raw windows.filescan > files.txt; grep -iE 'flag|secret|\.zip|\.png|\.txt|\.kdbx|Desktop|Downloads' files.txt
vol -f mem.raw -o out/ windows.dumpfiles --virtaddr 0xfa8001234560    # use the offset from filescan
vol -f mem.raw -o out/ windows.dumpfiles --physaddr 0x3e8a1234
vol -f mem.raw -o out/ windows.dumpfiles --pid 1234                     # all mapped files of a process
vol -f mem.raw -o out/ windows.pslist --pid 1234 --dump                 # process executable (PE)
vol -f mem.raw -o out/ windows.memmap --pid 1234 --dump                 # all process memory pages
file out/*; strings out/pid.1234.dmp | grep -i flag
```
**Pitfalls:** Dumped files are named `file.<offset>.0x....dat` / `.img` / `.vacb`; `.dat` (DataSectionObject) is usually the real content; trailing zero padding is normal. Files may be partially paged out. In vol3 the `-o` flag goes before the plugin name.
**Sources:** https://vkkkv.github.io/ctf/volatility3 , https://s1lver-lining.github.io/sl/forensics/memory-dump/

## Credentials and registry from memory (hashdump, lsadump, cachedump, hivelist, printkey)
**When you see:** "User's password", "NTLM hash of user X", "what was in the Run key", "last logged user".
**Try:**
```bash
vol -f mem.raw windows.hashdump             # SAM NT hashes  -> crack with hashcat -m 1000 or crackstation-style lookup
vol -f mem.raw windows.lsadump              # LSA secrets (DefaultPassword autologon, service passwords)
vol -f mem.raw windows.cachedump            # domain cached creds (hashcat -m 2100)
vol -f mem.raw windows.registry.hivelist
vol -f mem.raw windows.registry.printkey --key 'Software\Microsoft\Windows\CurrentVersion\Run'
vol -f mem.raw windows.registry.printkey --key 'SAM\Domains\Account\Users\Names'
vol -f mem.raw windows.registry.userassist  # GUI program execution counts/times
vol -f mem.raw -o out/ windows.memmap --pid <lsass_pid> --dump ; pypykatz lsa minidump lsass.dmp   # if a real minidump is given
```
**Pitfalls:** `hashdump` output: `user:RID:LMhash:NThash`; empty LM is `aad3b435b51404eeaad3b435b51404ee`, empty NT is `31d6cfe0d16ae931b73c59d7e0c089c0`. pypykatz needs a proper minidump (e.g. procdump output), not a raw memmap dump; for full RAM images use `pypykatz` via the volatility3 plugin (`pypykatz` vol3 plugin) if installed.
**Sources:** https://volatility3.readthedocs.io/en/latest/volatility3.plugins.windows.html , https://github.com/skelsec/pypykatz

## Malware hunting: malfind, injected code, YARA, services, scheduled tasks
**When you see:** "Find the injected process", "malware family", "persistence".
**Try:**
```bash
vol -f mem.raw windows.malfind                       # PAGE_EXECUTE_READWRITE regions with MZ/shellcode
vol -f mem.raw -o out/ windows.malfind --dump
vol -f mem.raw windows.vadyarascan --yara-rules 'flag{' 
vol -f mem.raw yarascan.YaraScan --yara-file rules.yar
vol -f mem.raw windows.svcscan | grep -i -v microsoft
vol -f mem.raw windows.scheduled_tasks                # newer vol3
vol -f mem.raw windows.ldrmodules --pid 1234         # unlinked DLLs (False False False)
vol -f mem.raw windows.ssdt ; vol -f mem.raw windows.callbacks ; vol -f mem.raw windows.driverscan
sha256sum out/*.dmp                                   # hash for VirusTotal-style IOC answers
```
**Pitfalls:** malfind has false positives (JIT in browsers/.NET). Strong signal: MZ header in a private RWX region of a process that should not have one (e.g. explorer.exe, notepad.exe).
**Sources:** https://rootguard.gitbook.io/cyberops/dfir/memory-forensics/memory-forensics-volatility-3

## Recover screen/image content from process memory (mspaint, notepad, browser, GIMP raw trick)
**When you see:** mspaint.exe, notepad.exe, a browser, or an image viewer in pslist; "what did the user draw/write".
**Try:** Dump process memory, rename to `.data`, open in GIMP as "Raw image data", choose RGB Alpha (or RGB), then slide Offset and Width until an image appears; rotate/flip if mirrored. For notepad, search UTF-16 strings in the dump.
```bash
vol -f mem.raw -o out/ windows.memmap --pid 2424 --dump
mv out/pid.2424.dmp paint.data          # GIMP: File > Open > "Raw image data", width ~ screen width (e.g. 1024-1920)
strings -el out/pid.<notepad>.dmp | less
vol -f mem.raw windows.clipboard 2>/dev/null || vol2 -f mem.raw --profile=Win7SP1x64 clipboard   # clipboard (vol2)
vol2 -f mem.raw --profile=Win7SP1x64 screenshot -D shots/      # window outlines (vol2 only)
```
**Pitfalls:** Width is the key: try the screen resolution width, then fine-tune ±1 px until lines straighten. Images are often stored bottom-up (flip vertically).
**Sources:** https://ctftime.org/writeup/23198 , https://www.rootusers.com/google-ctf-2016-forensic-for1-write-up/ , https://oviche.github.io/2023/09/MemLabs1 , https://github.com/stuxnet999/MemLabs

## Browser, KeePass, and application artifacts in RAM
**When you see:** chrome.exe/firefox.exe/msedge.exe, KeePass.exe, Discord/Telegram, mail clients.
**Try:**
```bash
vol -f mem.raw windows.filescan | grep -iE 'History|places.sqlite|Login Data|Cookies|\.kdbx'
vol -f mem.raw -o out/ windows.dumpfiles --virtaddr <History offset>; sqlite3 out/file*.dat 'select url,title,datetime(last_visit_time/1000000-11644473600,"unixepoch") from urls order by last_visit_time;'
strings -n 8 out/pid.<chrome>.dmp | grep -oE 'https?://[^ "]+' | sort | uniq -c | sort -rn | head
# KeePass 2.x < 2.54 master password leak (CVE-2023-32784): keepass-password-dumper on a process dump
```
**Pitfalls:** SQLite files dumped from memory may be incomplete or have a WAL; copy the -wal too if present.
**Sources:** https://s1lver-lining.github.io/sl/forensics/memory-dump/

## Linux memory (linux.* plugins) and Volatility 2 cheat sheet
**When you see:** LiME dump or a raw Linux RAM image.
**Try:**
```bash
vol -f mem.lime linux.pslist ; vol -f mem.lime linux.pstree ; vol -f mem.lime linux.psaux
vol -f mem.lime linux.bash                        # bash history from memory
vol -f mem.lime linux.sockstat ; vol -f mem.lime linux.lsof --pid 1234
vol -f mem.lime linux.check_syscall ; vol -f mem.lime linux.malfind
vol -f mem.lime linux.pagecache.Files ; vol -f mem.lime -o out/ linux.pagecache.InodePages --inode <addr> --dump   # newer vol3
# Volatility 2 equivalents
vol2 -f mem.raw imageinfo ; vol2 -f mem.raw --profile=Win7SP1x64 pslist|pstree|cmdline|consoles|netscan|filescan|hashdump|clipboard|notepad|iehistory|screenshot
vol2 -f mem.raw --profile=Win7SP1x64 dumpfiles -Q 0x000000003e8a1234 -D out/
```
**Pitfalls:** Linux symbol tables must match the exact kernel build (banner string); find prebuilt ISFs or build with dwarf2json from the matching debug kernel.
**Sources:** https://volatility3.readthedocs.io/en/latest/ , https://encient.github.io/cheatsheets/dfir/volatility

## Alternatives when Volatility struggles: MemProcFS, bulk_extractor, strings/grep
**When you see:** Symbol errors, unknown OS build, need fast triage.
**Try:**
```bash
memprocfs -device mem.raw -mount /mnt/mem       # browse processes/files/registry as a filesystem (Windows: M:\)
bulk_extractor -o be_out mem.raw                # emails, URLs, domains, IPs, ccn, pcap carving (net.pcap)
grep -a -oE '[a-zA-Z0-9_]{2,10}\{[^}]{4,80}\}' mem.raw | sort -u | head    # generic flag pattern
```
**Pitfalls:** bulk_extractor `packets.pcap` from memory can contain network packets you can open in Wireshark, a handy bridge to network questions.
**Sources:** https://github.com/ufrisk/MemProcFS , https://github.com/simsong/bulk_extractor
