---
title: Windows artifacts (registry, prefetch, event logs, LNK, browser)
category: forensics
tags: windows registry regripper prefetch pecmd evtx evtxecmd chainsaw hayabusa lnk jumplist shellbags amcache shimcache srum recycle bin userassist runmru ntuser.dat sam system software dfir
sources: https://book.hacktricks.wiki/en/generic-methodologies-and-resources/basic-forensic-methodology/windows-forensics/index.html, https://ericzimmerman.github.io/, https://github.com/WithSecureLabs/chainsaw, https://github.com/Yamato-Security/hayabusa, https://www.sans.org/posters/windows-forensic-analysis/, https://learn.microsoft.com/en-us/windows/security/threat-protection/auditing/event-4624
author: researcher
---

# Windows artifacts (registry, prefetch, event logs, LNK, browser)

## Where things live (quick map)
**When you see:** a `C:` triage zip, a KAPE/`.vhdx` collection, an `.E01`/`.raw` disk image of a Windows box, or questions like "what did the user run / open / download, and when".
**Try:** extract these first, they answer most CTF questions.
```text
C:\Windows\System32\config\SAM | SYSTEM | SOFTWARE | SECURITY     registry hives (users, services, installed software, network)
C:\Users\<u>\NTUSER.DAT                                          per-user hive (RunMRU, RecentDocs, UserAssist, TypedPaths)
C:\Users\<u>\AppData\Local\Microsoft\Windows\UsrClass.dat         ShellBags (folders browsed)
C:\Windows\Prefetch\*.pf                                          program execution (name, run count, last 8 run times)
C:\Windows\appcompat\Programs\Amcache.hve                         executed binaries with SHA1
C:\Windows\System32\winevt\Logs\*.evtx                            event logs (Security, System, PowerShell, Sysmon)
C:\Users\<u>\AppData\Roaming\Microsoft\Windows\Recent\*.lnk       recently opened files (+ AutomaticDestinations jump lists)
C:\$Recycle.Bin\<SID>\$I*.* / $R*.*                               deleted files: $I = original path + time, $R = content
C:\Windows\System32\sru\SRUDB.dat                                 SRUM: per-app network bytes, run time
C:\Users\<u>\AppData\Roaming\Microsoft\Windows\PowerShell\PSReadLine\ConsoleHost_history.txt   typed PowerShell commands
```
**Pitfalls:** hives are often "dirty" (transaction logs `.LOG1/.LOG2` not replayed); Registry Explorer replays them, raw parsers may miss recent keys. Always note the timezone (`SYSTEM\CurrentControlSet\Control\TimeZoneInformation`).
**Sources:** HackTricks Windows forensics, SANS Windows Forensic Analysis poster.

## Registry: parse hives on Linux
**When you see:** `NTUSER.DAT`, `SYSTEM`, `SOFTWARE`, `SAM` files.
**Try:**
```bash
regripper -r NTUSER.DAT -p userassist        # rip.pl on some distros; -a runs all plugins
regripper -r SYSTEM -p compname              # computer name;  -p timezone, -p usbstor (USB devices), -p services
regripper -r SOFTWARE -p winver               # OS version / install date
python3 -m pip install python-registry; python3 -c "from Registry import Registry; r=Registry.Registry('NTUSER.DAT'); print([v.name() for v in r.open('Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RunMRU').values()])"
secretsdump.py -sam SAM -system SYSTEM LOCAL # local NTLM hashes (impacket) -> hashcat -m 1000
```
Useful keys: `...\Explorer\RunMRU` (Win+R history), `...\Explorer\TypedPaths`, `...\Explorer\RecentDocs`, `...\Run` / `RunOnce` (persistence), `SYSTEM\...\Enum\USBSTOR` (USB serials), `SOFTWARE\Microsoft\Windows NT\CurrentVersion\NetworkList\Profiles` (Wi-Fi names + first/last connect).
**Pitfalls:** UserAssist value names are ROT13-encoded (`Pnyphyngbe` = Calculator). Use `CurrentControlSet` = the `ControlSet00X` named in `SYSTEM\Select\Current`.

## Prefetch, Amcache, Shimcache: proof of execution
**When you see:** "which program did the attacker run", "how many times", "first execution time".
**Try:**
```powershell
PECmd.exe -d C:\case\Prefetch --csv out          # Eric Zimmerman tool (Windows); run count + last run times
AmcacheParser.exe -f Amcache.hve --csv out       # path, SHA1, first-seen
AppCompatCacheParser.exe -f SYSTEM --csv out     # shimcache order of execution
```
On Linux: `python3 prefetch.py` (libscca / `sccainfo` from libyal) or `pip install windowsprefetch`.
**Pitfalls:** Prefetch is off on many servers/SSDs-tuned VMs; Shimcache presence ≠ execution on Win10+.

## Event logs (.evtx): hunt fast
**When you see:** `Security.evtx`, `Microsoft-Windows-Sysmon%4Operational.evtx`, `PowerShell` logs.
**Try:**
```bash
evtx_dump.py Security.evtx > sec.xml                     # python-evtx; then grep
chainsaw hunt ./Logs -s sigma/ --mapping mappings/sigma-event-logs-all.yml   # Sigma rules over all logs
chainsaw search "mimikatz" ./Logs                         # plain string search across evtx
hayabusa csv-timeline -d ./Logs -o timeline.csv           # timeline with severity
EvtxECmd.exe -d C:\Logs --csv out                         # Zimmerman, Windows
```
Key IDs: 4624 logon (type 2 interactive, 3 network, 10 RDP), 4625 failed logon (brute force), 4672 admin logon, 4688 process created (with command line if enabled), 4720 user created, 4732 added to group, 1102 log cleared, 7045 service installed, 4104 PowerShell script block (often contains decoded payload), Sysmon 1 process / 3 network / 11 file create / 22 DNS.
**Pitfalls:** 4104 splits long scripts across several events: join them by ScriptBlock ID. Encoded PowerShell `-enc` is UTF-16LE base64: `echo <b64> | base64 -d | iconv -f utf-16le`.

## LNK files and jump lists
**When you see:** `.lnk` files, `AutomaticDestinations-ms`, "what file did the user open from the USB".
**Try:**
```bash
exiftool file.lnk                     # target path, MAC times, volume serial, machine ID
lnkinfo file.lnk                      # liblnk
LECmd.exe -f file.lnk ; JLECmd.exe -d AutomaticDestinations --csv out
```
**Pitfalls:** LNK keeps the target's timestamps from when it was opened, even if the target is deleted: good for proving a file existed.

## Browser history and downloads
**When you see:** Chrome/Edge/Firefox profile folders.
**Try:**
```bash
sqlite3 "History" "select datetime(last_visit_time/1000000-11644473600,'unixepoch'),url,title from urls order by last_visit_time desc limit 50;"
sqlite3 "History" "select target_path, tab_url from downloads;"
sqlite3 places.sqlite "select datetime(last_visit_date/1000000,'unixepoch'),url from moz_places order by last_visit_date desc limit 50;"
```
Chrome passwords (`Login Data`) are DPAPI-encrypted: need the user's master key (mimikatz `dpapi::chrome` or `dpapick3`).
**Pitfalls:** Chrome time = microseconds since 1601-01-01 (WebKit epoch), Firefox = microseconds since 1970.

## Recycle Bin and deleted files
**When you see:** `$Recycle.Bin`, "what was deleted".
**Try:**
```bash
xxd '$IABC123.txt' | head        # bytes 0x08 size, 0x10 FILETIME deletion time, 0x18+ original path (UTF-16)
RBCmd.exe -d '$Recycle.Bin' --csv out
```
The matching `$R...` file holds the content.
