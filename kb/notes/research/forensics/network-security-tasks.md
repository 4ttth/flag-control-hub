---
title: Network security tasks: scanning, service enum, IDS rules, YARA, firewall logs
category: forensics
tags: network security nmap scan service version nse banner grab netcat enum smb ftp anonymous snmp redis mysql snort suricata rule sid content pcre yara rule strings condition iptables firewall log zeek conn.log ids alert incident
sources: https://nmap.org/book/man.html, https://book.hacktricks.wiki/en/network-services-pentesting/pentesting-network/index.html, https://docs.suricata.io/en/latest/rules/intro.html, https://docs.snort.org/rules/, https://yara.readthedocs.io/en/stable/writingrules.html, https://docs.zeek.org/en/master/logs/conn.html
author: researcher
---

# Network security tasks

## Scan only the challenge target
**When you see:** "a service is running on 10.x.x.x", a host given in the connection info.
**Rule reminder:** scan only hosts/ports the organizers gave you. Scanning the venue network or other teams is a disqualifiable offence.
```bash
nmap -sC -sV -p- --min-rate 2000 -oN scan.txt TARGET    # all TCP ports, default scripts, versions
nmap -sU --top-ports 50 TARGET                          # UDP: SNMP 161, TFTP 69, DNS 53
nc -nv TARGET PORT                                      # grab the banner by hand
```
**Pitfalls:** `-p-` on a slow target can take minutes; start with `--top-ports 1000`, scan all ports in a second terminal.

## Quick wins per service
```bash
ftp TARGET            # user: anonymous, pass: anything; then 'ls -la', 'get'
smbclient -N -L //TARGET ; smbclient -N //TARGET/share     # null session shares
snmpwalk -v2c -c public TARGET                              # community 'public'/'private'
redis-cli -h TARGET info ; redis-cli -h TARGET keys '*'
mysql -h TARGET -u root -p ; psql -h TARGET -U postgres
curl -sv http://TARGET:PORT/ ; showmount -e TARGET (NFS)
```
Default creds: try `admin:admin`, `root:root`, the vendor default, and anything leaked in the challenge text.

## Writing IDS rules (Snort / Suricata) when asked
**When you see:** "write a rule that detects …", "which SID fired", "fix this rule".
```text
alert tcp any any -> $HOME_NET 4444 (msg:"Reverse shell port"; flow:to_server,established; sid:1000001; rev:1;)
alert http any any -> any any (msg:"SQLi union"; http.uri; content:"union"; nocase; content:"select"; nocase; distance:0; sid:1000002; rev:1;)
alert dns any any -> any any (msg:"Long DNS label (tunnel?)"; dns.query; pcre:"/[a-z0-9]{40,}\./i"; sid:1000003; rev:1;)
```
Test against a pcap: `suricata -r capture.pcap -S my.rules -l out/ && cat out/fast.log`; Snort 3: `snort -R my.rules -r capture.pcap -A alert_fast`.
**Pitfalls:** local rules use SIDs ≥ 1000000; Suricata sticky buffers (`http.uri;`) go before `content`, Snort 2 used `http_uri` after it.

## YARA rules
```text
rule Suspicious_Dropper {
  strings:
    $a = "powershell -enc" nocase
    $b = { 4D 5A 90 00 }          // MZ header bytes
    $c = /https?:\/\/[a-z0-9.-]+\/[a-z]{8}\.exe/
  condition:
    $b at 0 and ($a or $c)
}
```
`yara -s -r rule.yar samples/` prints matching strings with offsets.

## Firewall, proxy and Zeek logs
```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head      # top talkers
grep -E 'DPT=(22|3389)' /var/log/kern.log | awk '{print $12}' | sort | uniq -c   # iptables LOG lines by source
zeek -r capture.pcap ; zeek-cut id.orig_h id.resp_h id.resp_p service duration < conn.log | sort -k5 -rn | head
```
Questions like "how many failed SSH logins from the attacker" → `grep 'Failed password' auth.log | grep -c ATTACKER_IP`.
