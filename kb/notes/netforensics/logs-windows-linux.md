---
title: Log analysis for CTF forensics (Windows EVTX event IDs, Sysmon, PowerShell, Linux auth.log/wtmp/auditd, Apache/Nginx/IIS web logs)
category: forensics
tags: [logs, evtx, windows event log, event id, 4624, 4625, 4634, 4648, 4672, 4688, 4697, 4698, 4720, 4732, 4768, 4769, 4771, 4776, 5140, 5145, 7045, 1102, 104, 4104, 1149, sysmon, logon type, chainsaw, hayabusa, evtxecmd, python-evtx, auth.log, secure, wtmp, btmp, last, lastb, auditd, ausearch, journalctl, bash_history, apache access log, nginx, iis, user agent, web shell]
sources: [https://rootguard.gitbook.io/cyberops/defensive-security/digital-forensics-and-incident-response-dfir/incident-response/windows-event-log-forensics-soc-analyst-cheatsheet, https://xbpt.gitlab.io/ctf/windows-event-log-cheatsheet.html, https://www.github.com/TonyPhipps/SIEM/blob/master/Notable-Event-IDs.md, https://andreafortuna.org/2019/06/12/windows-security-event-logs-my-own-cheatsheet/, https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon, https://github.com/WithSecureLabs/chainsaw, https://github.com/Yamato-Security/hayabusa, https://github.com/omerbenamram/evtx, https://cyberdefenders.org/walkthroughs/hammered/, https://05t3.github.io/posts/Brutus/, https://dev.to/mihika/linux-log-analysis-hammered-lab-cyberdefenders-eic]
---
# Log analysis for CTF forensics

## Parsing EVTX files on Linux/Windows (evtx_dump, python-evtx, Chainsaw, Hayabusa, EvtxECmd, Get-WinEvent)
**When you see:** `.evtx` files (Security.evtx, System.evtx, Microsoft-Windows-Sysmon%4Operational.evtx, Microsoft-Windows-PowerShell%4Operational.evtx), or a disk image with `C:\Windows\System32\winevt\Logs\`.
**Try:** Convert to JSON/XML and grep, or hunt with Sigma-based tools.
```bash
evtx_dump -o jsonl Security.evtx > sec.jsonl              # omerbenamram/evtx (Rust, fast)
jq -c 'select(.Event.System.EventID==4625) | .Event.EventData | {TargetUserName,IpAddress,LogonType}' sec.jsonl | sort | uniq -c
python3 evtx_dump.py Security.evtx > sec.xml               # python-evtx
grep -c '<EventID>4625</EventID>' sec.xml
chainsaw search -t 'Event.System.EventID: =4624' Logs/ --json
chainsaw hunt Logs/ -s sigma/ --mapping mappings/sigma-event-logs-all.yml -r rules/
hayabusa csv-timeline -d Logs/ -o timeline.csv
EvtxECmd.exe -d C:\case\Logs --csv C:\case\out              # Eric Zimmerman, then Timeline Explorer
```
```powershell
Get-WinEvent -Path .\Security.evtx -FilterXPath "*[System[EventID=4624]]" | Select TimeCreated,@{n='User';e={$_.Properties[5].Value}},@{n='Type';e={$_.Properties[8].Value}},@{n='IP';e={$_.Properties[18].Value}}
Get-WinEvent -Path .\Security.evtx | Group-Object Id | Sort Count -Desc
```
**Pitfalls:** Times in EVTX are UTC (SystemTime); the question may want local time. Property indexes in Get-WinEvent differ by event ID; check `$_.ToXml()` once. Large Security logs: filter by ID first.
**Sources:** https://github.com/omerbenamram/evtx , https://github.com/WithSecureLabs/chainsaw , https://github.com/Yamato-Security/hayabusa

## Windows Security log event IDs that answer most questions
**When you see:** "When did the attacker log in", "which account was created", "what service was installed", "which process ran", "was the log cleared".
**Try:** Filter by these IDs:
```text
4624 successful logon (LogonType, TargetUserName, IpAddress, WorkstationName, LogonId)
4625 failed logon (Status/SubStatus: 0xC000006A bad password, 0xC0000064 no such user, 0xC0000234 locked)
4634/4647 logoff        4648 logon with explicit credentials (runas, lateral movement)
4672 special privileges assigned (admin logon)      4688 process creation (NewProcessName, CommandLine, ParentProcessName)
4689 process exit       4697 service installed (Security)   7045 service installed (System log)
4698 scheduled task created  4699 deleted  4702 updated
4720 user created  4722 enabled  4723/4724 password change/reset  4726 deleted  4738 changed
4728/4732/4756 member added to global/local/universal group (e.g. Administrators)   4740 account locked out
4768 Kerberos TGT request (AS-REQ)  4769 service ticket (TGS, RC4 0x17 = kerberoasting)  4771 Kerberos pre-auth failed
4776 NTLM credential validation      4778/4779 RDP session reconnect/disconnect
5140 network share accessed   5145 share object access check (files on ADMIN$, C$)   5156 WFP allowed connection
4663 object access (file read/write with SACL)   4657 registry value modified   4719 audit policy changed
1102 Security log cleared     104 System/other log cleared    6005/6006 event log service start/stop (boot/shutdown)
```
Logon types: 2 interactive, 3 network (SMB, PsExec), 4 batch (scheduled task), 5 service, 7 unlock, 8 network cleartext (IIS basic), 9 new credentials (runas /netonly), 10 RemoteInteractive (RDP), 11 cached interactive.
**Pitfalls:** 4688 command lines only exist if "Include command line in process creation events" was enabled; otherwise use Sysmon 1. Brute force = burst of 4625 from one IpAddress then 4624 type 3/10 from same IP. Password spraying = 4625 for many users, one password.
**Sources:** https://rootguard.gitbook.io/cyberops/defensive-security/digital-forensics-and-incident-response-dfir/incident-response/windows-event-log-forensics-soc-analyst-cheatsheet , https://www.github.com/TonyPhipps/SIEM/blob/master/Notable-Event-IDs.md , https://andreafortuna.org/2019/06/12/windows-security-event-logs-my-own-cheatsheet/

## Sysmon event IDs (Microsoft-Windows-Sysmon/Operational)
**When you see:** Sysmon log; questions about hashes, parent process, network connections, DNS, dropped files.
**Try:**
```text
1 ProcessCreate (Image, CommandLine, ParentImage, Hashes, User)   2 file creation time changed (timestomping)
3 NetworkConnect (DestinationIp, DestinationPort, Image)          5 ProcessTerminate
6 DriverLoad   7 ImageLoad (DLL)   8 CreateRemoteThread (injection)   9 RawAccessRead
10 ProcessAccess (TargetImage lsass.exe + GrantedAccess 0x1010/0x1410 = credential dumping)
11 FileCreate (TargetFilename)   12/13/14 Registry create/delete, set value, rename (Run keys persistence)
15 FileCreateStreamHash (downloads with Zone.Identifier ADS)   17/18 named pipe created/connected (Cobalt Strike pipes)
19/20/21 WMI event filter/consumer/binding (WMI persistence)   22 DNSQuery (QueryName, Image)
23 FileDelete (archived)   24 ClipboardChange   25 ProcessTampering (hollowing)   26 FileDeleteDetected
```
```bash
jq -r 'select(.Event.System.EventID==1) | .Event.EventData | [.UtcTime,.ParentImage,.Image,.CommandLine] | @tsv' sysmon.jsonl
jq -r 'select(.Event.System.EventID==3) | .Event.EventData | [.Image,.DestinationIp,.DestinationPort] | @tsv' sysmon.jsonl | sort | uniq -c
jq -r 'select(.Event.System.EventID==22) | .Event.EventData.QueryName' sysmon.jsonl | sort | uniq -c | sort -rn
```
**Pitfalls:** Build a process tree by ProcessGuid/ParentProcessGuid (PIDs get reused). Suspicious parent-child: `winword.exe -> powershell.exe`, `w3wp.exe -> cmd.exe` (web shell), `services.exe -> PSEXESVC.exe`.
**Sources:** https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon , https://rootguard.gitbook.io/cyberops/defensive-security/dfir/window-forensics/enhanced-windows-event-log-investigation-guide

## PowerShell, RDP, scheduled tasks, Defender and other Windows logs
**When you see:** Questions about scripts executed, RDP source IP, malware detection names, persistence.
**Try:**
```text
PowerShell/Operational: 4103 module logging, 4104 script block (full deobfuscated script text; long scripts split across several 4104 events)
Windows PowerShell.evtx: 400/403 engine start/stop (HostApplication shows command line), 600 provider start
TerminalServices-RemoteConnectionManager/Operational 1149: RDP auth success (user + source IP)
TerminalServices-LocalSessionManager/Operational 21 logon, 22 shell start, 24 disconnect, 25 reconnect
TaskScheduler/Operational 106 task registered, 200 action started, 201 completed, 141 deleted
Windows Defender/Operational 1116 malware detected, 1117 action taken, 5001 real-time protection disabled
System 7045 new service (ImagePath), 7036 service state, 7040 start type changed
Bits-Client/Operational 59/60 BITS job start/stop (download URL)   WMI-Activity/Operational 5861 permanent consumer
```
```bash
jq -r 'select(.Event.System.EventID==4104) | .Event.EventData.ScriptBlockText' ps.jsonl > scripts.txt
grep -oE '[A-Za-z0-9+/=]{40,}' scripts.txt | head      # embedded base64 blobs (often UTF-16LE)
```
**Pitfalls:** Encoded commands: `-enc`/`-e` base64 of UTF-16LE (`base64 -d | iconv -f utf-16le`). Obfuscation layers (char arrays, `-join`, `[char]`, XOR, gzip `IO.Compression.GzipStream`) need iterative decoding; CyberChef recipes "From Base64 > Decode text UTF-16LE > Gunzip".
**Sources:** https://xbpt.gitlab.io/ctf/windows-event-log-cheatsheet.html , https://www.github.com/TonyPhipps/SIEM/blob/master/Notable-Event-IDs.md

## Linux auth.log / secure: SSH brute force, sudo, user creation
**When you see:** `/var/log/auth.log` (Debian/Ubuntu) or `/var/log/secure` (RHEL); `sshd[...]: Failed password for ...`, `Accepted password`, `Accepted publickey`, `sudo: ... COMMAND=`, `useradd`, `usermod`.
**Try:**
```bash
grep -c 'Failed password' auth.log
grep 'Failed password' auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head        # attacker IPs
grep 'Failed password' auth.log | grep -oP 'for (invalid user )?\K\S+' | sort | uniq -c | sort -rn | head   # targeted users
grep -E 'Accepted (password|publickey)' auth.log                                               # successful logins
grep 'Accepted' auth.log | awk '{print $9, $11}' | sort | uniq -c
grep -E 'sudo:.*COMMAND=' auth.log | sed 's/.*USER=//'                                          # commands as root
grep -E 'useradd|usermod|groupadd|passwd\[' auth.log                                            # persistence via accounts
grep 'session opened' auth.log | head; grep 'session closed' auth.log | tail                     # session duration
```
**Pitfalls:** syslog timestamps have no year or timezone; infer from context (file mtime, other logs). "Failed password for invalid user X" vs "for X" changes awk column numbers; `$(NF-3)` (IP) is stable. Brute-force success: last Accepted from the same IP right after many Failed.
**Sources:** https://05t3.github.io/posts/Brutus/ , https://cyberdefenders.org/walkthroughs/hammered/ , https://dev.to/mihika/linux-log-analysis-hammered-lab-cyberdefenders-eic

## Linux login records and other artifacts (wtmp, btmp, lastlog, auditd, journal, bash_history, cron)
**When you see:** Binary `wtmp`, `btmp`, `utmp`, `lastlog`; `audit.log`; `system.journal`; home directories.
**Try:**
```bash
last -f wtmp -F -i              # successful logins with full times and IPs
lastb -f btmp -F -i             # failed logins
utmpdump wtmp | less            # raw records (also: python utmp parsers)
ausearch -if audit.log -m USER_LOGIN,USER_AUTH -i
ausearch -if audit.log -k <key> -i ; aureport -if audit.log -x --summary       # executed binaries
grep 'type=EXECVE' audit.log | head      # a0="..." args (hex-encoded if they contain spaces: echo HEX | xxd -r -p)
journalctl --file system.journal -o short-iso | grep -i sshd
cat home/*/.bash_history root/.bash_history
cat etc/crontab var/spool/cron/crontabs/* ; ls -la etc/cron.*
grep -v nologin etc/passwd ; awk -F: '$3==0' etc/passwd        # extra UID 0 users
```
**Pitfalls:** `last` needs the file from the same architecture (works on x86-64 images). bash_history has no timestamps unless HISTTIMEFORMAT was set (`#1700000000` lines = epoch).
**Sources:** https://man7.org/linux/man-pages/man8/ausearch.8.html , https://cyberdefenders.org/walkthroughs/hammered/

## Web server logs (Apache/Nginx combined format, IIS W3C): attacker IP, tools, web shells
**When you see:** `access.log`, `error.log`, `u_ex*.log` (IIS); lines like `1.2.3.4 - - [10/Oct/2024:13:55:36 +0800] "GET /index.php?id=1' HTTP/1.1" 500 123 "-" "sqlmap/1.7"`.
**Try:** Fields (combined): `$1` IP, `$4` time, `$6` method, `$7` URI, `$9` status, `$10` size; with `-F'"'`: `$2` request, `$6` User-Agent.
```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head                       # top clients
awk -F'"' '{print $6}' access.log | sort | uniq -c | sort -rn | head                 # user agents (sqlmap, Nikto, gobuster, curl, python-requests)
awk '{print $9}' access.log | sort | uniq -c                                         # status distribution
awk '$9==404{print $1}' access.log | sort | uniq -c | sort -rn | head                # directory brute force source
grep -iE "union|select|sleep\(|benchmark|%27|or%201=1|\.\./|etc/passwd|<script|%3Cscript|cmd=|exec=|whoami|base64_decode|eval\(" access.log
grep -E 'POST .*\.(php|aspx|jsp)' access.log | awk '{print $7}' | sort | uniq -c | sort -rn   # web shell candidates
grep -E '" 200 ' access.log | grep -iE 'upload|shell|cmd' | head
python3 -c "import sys,urllib.parse as u;[print(u.unquote_plus(l),end='') for l in open('access.log')]" | grep -i select
# IIS W3C: read the #Fields: header line for column order
grep '^#Fields' u_ex*.log | head -1
```
**Pitfalls:** Logs record the URL only (not POST bodies), so web shell commands may be invisible except via parameters in GET. Response size changes reveal successful SQLi/LFI. Timezone is in the timestamp (`+0800` = PH time). X-Forwarded-For may hold the real IP behind a proxy.
**Sources:** https://cyberdefenders.org/walkthroughs/hammered/ , https://httpd.apache.org/docs/2.4/logs.html
