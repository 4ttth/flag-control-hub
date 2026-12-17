---
title: Wireless captures (802.11 WEP/WPA/WPA2 cracking and decryption, deauth, Bluetooth, BLE)
category: forensics
tags: [wifi, 802.11, wlan, wpa, wpa2, wep, psk, pmkid, eapol, 4-way handshake, aircrack-ng, airdecap-ng, hcxpcapngtool, hashcat 22000, deauthentication, beacon, ssid, bluetooth, btsnoop, hci, l2cap, rfcomm, obex, ble, gatt, att, hid]
sources: [https://hashcat.net/wiki/cracking_wpawpa2, https://manpages.debian.org/testing/hcxtools/hcxpcapngtool.1, https://www.wireshark.org/docs/wsug_html_chunked/Ch80211Keys.html, https://wiki.wireshark.org/HowToDecrypt802.11, https://github.com/koutto/pi-pwnbox-rogueap/wiki/09.-WPA-WPA2-Personal-(PSK)-Traffic-Decryption, https://www.aircrack-ng.org/doku.php?id=aircrack-ng, https://megabeets.net/blog/asis-ctf-sky-blue-writeup, https://ctftime.org/writeup/22375, https://cpurcell31.github.io/2021/10/13/PBCTF-2021.html, https://ask.wireshark.org/question/37399/bluetooth-obex-decoding-not-working]
---
# Wireless captures (802.11 and Bluetooth)

## Recognize an 802.11 capture and list networks
**When you see:** Link type IEEE 802.11 / 802.11 plus radiotap; protocol column `802.11`, `EAPOL`; all data frames show as "Data" (encrypted).
**Try:** List SSIDs/BSSIDs from beacons and probe responses, find EAPOL handshakes, identify which clients belong to which AP.
```bash
tshark -r wifi.cap -Y 'wlan.fc.type_subtype==0x08' -T fields -e wlan.bssid -e wlan.ssid -e wlan_radio.channel | sort -u
tshark -r wifi.cap -Y 'eapol' -T fields -e frame.number -e wlan.sa -e wlan.da -e wlan_rsna_eapol.keydes.msgnr
aircrack-ng wifi.cap          # lists networks, encryption, and "(1 handshake)" counts
```
Wireshark filters: `wlan.fc.type_subtype == 0x08` beacon, `0x04` probe request, `0x05` probe response, `0x0b` authentication, `0x0c` deauthentication, `0x0a` disassociation, `eapol`, `wlan.ssid == "Name"`, `wlan.fc.protected == 1`.
**Pitfalls:** Hidden SSIDs show as empty/`<MISSING>` in beacons; the real name appears in probe responses or association requests from clients. SSIDs may be hex-encoded in tshark output (`wlan.ssid` prints hex for non-ASCII).
**Sources:** https://www.aircrack-ng.org/doku.php?id=aircrack-ng , https://www.wireshark.org/docs/dfref/w/wlan.html

## Crack WPA/WPA2-PSK: hcxpcapngtool + hashcat 22000 or aircrack-ng
**When you see:** EAPOL 4-way handshake (messages 1-4, or at least M1+M2) or a PMKID in the first EAPOL message; question asks for the Wi-Fi password.
**Try:**
```bash
hcxpcapngtool -o hash.hc22000 -E essids.txt wifi.pcapng      # converts pcap/pcapng/cap
hashcat -m 22000 hash.hc22000 /usr/share/wordlists/rockyou.txt
hashcat -m 22000 hash.hc22000 --show
# alternative: aircrack-ng directly
aircrack-ng -w rockyou.txt -b AA:BB:CC:DD:EE:FF wifi.cap
aircrack-ng -w rockyou.txt -e "SSIDname" wifi.cap
# John: hcxpcapngtool --john=hash.john wifi.cap ; john hash.john --wordlist=rockyou.txt
```
**Pitfalls:** Old modes 2500/16800 are deprecated; use 22000 (WPA-PBKDF2-PMKID+EAPOL). WPA passwords are at least 8 chars; filter wordlists (`hashcat` does this automatically). Do not "clean" the capture with third-party tools before hcxpcapngtool. WPA3-SAE and FT-PSK handshakes cannot be cracked this way. If no handshake is found, check that the capture has EAPOL frames from the same client/AP pair.
**Sources:** https://hashcat.net/wiki/cracking_wpawpa2 , https://manpages.debian.org/testing/hcxtools/hcxpcapngtool.1

## Crack WEP
**When you see:** `wlan.wep.iv` present, Privacy bit set, no EAPOL; lots of ARP-sized data frames (ARP replay attack).
**Try:**
```bash
aircrack-ng wifi.cap                       # PTW attack, needs ~20k-80k IVs
aircrack-ng -K wifi.cap                    # KoreK fallback
aircrack-ng -w wordlist.txt wifi.cap       # dictionary for small captures
```
**Pitfalls:** Too few IVs = "Failed. Next try with N IVs". The key prints as hex `AB:CD:...` and sometimes as ASCII; both are valid for decryption.
**Sources:** https://www.aircrack-ng.org/doku.php?id=aircrack-ng

## Decrypt 802.11 traffic after you have the key
**When you see:** You know the passphrase/WEP key and need the inner HTTP/DNS/flag.
**Try:** Wireshark: Edit > Preferences > Protocols > IEEE 802.11 > enable decryption > Decryption keys > Edit > add `wpa-pwd` as `password:SSID` (or `wpa-psk` 64-hex PSK, or `wep` hex key). Or decrypt to a new pcap with airdecap-ng and open that.
```bash
airdecap-ng -e 'SSIDname' -p 'password' wifi.cap          # writes wifi-dec.cap
airdecap-ng -w 'AB:CD:EF:01:23' wifi.cap                  # WEP
tshark -r wifi.cap -o wlan.enable_decryption:TRUE \
  -o 'uat:80211_keys:"wpa-pwd","password:SSIDname"' -Y http
wpa_passphrase SSIDname password      # prints PSK (PMK) hex for wpa-psk entries
```
**Pitfalls:** Wireshark needs the full 4-way handshake of each client session (it derives a per-client PTK); traffic before the handshake or from clients without a captured handshake stays encrypted. If the client reconnects, each session needs its own handshake. airdecap-ng output keeps the 802.11 header stripped to Ethernet, making it easier for other tools.
**Sources:** https://www.wireshark.org/docs/wsug_html_chunked/Ch80211Keys.html , https://wiki.wireshark.org/HowToDecrypt802.11 , https://github.com/koutto/pi-pwnbox-rogueap/wiki/09.-WPA-WPA2-Personal-(PSK)-Traffic-Decryption

## Wireless attack detection (deauth flood, evil twin, rogue AP, KRACK, WPS)
**When you see:** Questions like "which MAC launched the deauth attack", "how many deauth frames", "what is the rogue AP BSSID".
**Try:**
```bash
tshark -r wifi.cap -Y 'wlan.fc.type_subtype==0x0c' -T fields -e wlan.sa -e wlan.da -e wlan.fixed.reason_code | sort | uniq -c | sort -rn
tshark -r wifi.cap -Y 'wlan.fc.type_subtype==0x08' -T fields -e wlan.ssid -e wlan.bssid | sort | uniq -c   # same SSID, two BSSIDs = evil twin
tshark -r wifi.cap -Y 'wps' -T fields -e wlan.sa -e wps.device_name -e wps.model_name
tshark -r wifi.cap -Y 'eapol' -T fields -e wlan_rsna_eapol.keydes.replay_counter     # repeated M3 / replay counters -> KRACK-like
```
**Pitfalls:** Deauth source MAC is usually spoofed as the AP BSSID; the real attacker is inferred from timing, radiotap signal strength (`radiotap.dbm_antsignal`) or the device that later appears. Reason code 7 ("Class 3 frame from nonassociated STA") is common in aireplay-ng deauths.
**Sources:** https://www.wireshark.org/docs/dfref/w/wlan.html

## Bluetooth Classic captures (btsnoop / HCI logs, RFCOMM, OBEX file transfer)
**When you see:** `file` says "BTSnoop version 1"; Android `btsnoop_hci.log` from bug reports; protocols HCI_CMD, HCI_EVT, L2CAP, RFCOMM, OBEX, SDP, A2DP/AVDTP (audio).
**Try:** Open in Wireshark directly. For file transfers look for OBEX PUT; if Wireshark shows only RFCOMM, use Decode As (RFCOMM channel -> OBEX) and then reassemble the body; Export Objects does not cover OBEX, so carve. Paired device names/addresses come from HCI events (Remote Name Request Complete).
```bash
tshark -r bt.log -Y 'obex' -T fields -e obex.name -e obex.length
tshark -r bt.log -Y 'btrfcomm && btrfcomm.len>0' -T fields -e data.data | tr -d '\n:' | xxd -r -p > rfcomm.bin; binwalk -e rfcomm.bin
tshark -r bt.log -Y 'bthci_evt.code==0x07' -T fields -e bthci_evt.bd_addr -e bthci_evt.remote_name   # remote names
tshark -r bt.log -Y 'bthci_cmd.opcode==0x0405' -T fields -e bthci_cmd.bd_addr                       # Create Connection
```
**Pitfalls:** OBEX bodies are split into many packets with headers (`0x48` Body, `0x49` End-of-Body); strip those headers or carve by magic bytes. Bluetooth keyboards (HID over L2CAP PSM 0x13) carry the same 8-byte boot reports as USB keyboards: reuse the USB HID decoder on `bthid.data`.
**Sources:** https://megabeets.net/blog/asis-ctf-sky-blue-writeup , https://ask.wireshark.org/question/37399/bluetooth-obex-decoding-not-working , https://ctftime.org/writeup/22288

## Bluetooth Low Energy (BLE) GATT / ATT values
**When you see:** `btatt` / `btle` packets, Write Request/Command, Handle Value Notification; nRF Sniffer captures; IoT bulbs/locks.
**Try:** Filter ATT writes and notifications, dump `btatt.value` per handle in order, and decode (ASCII, hex, little-endian ints). Group by handle; the flag is often written byte-by-byte to one handle.
```bash
tshark -r ble.pcap -Y 'btatt.opcode==0x12 || btatt.opcode==0x52' -T fields -e btatt.handle -e btatt.value   # write req/cmd
tshark -r ble.pcap -Y 'btatt.opcode==0x1b' -T fields -e btatt.handle -e btatt.value                         # notifications
tshark -r ble.pcap -Y 'btatt.handle==0x002a' -T fields -e btatt.value | tr -d '\n:' | xxd -r -p
tshark -r ble.pcap -Y 'btl2cap.cid==0x0004' -T fields -e btatt.value      # ATT channel
```
**Pitfalls:** BLE link-layer encryption (after LL_ENC_REQ) hides ATT; if pairing used Just Works/legacy pairing, `crackle` can recover the key from the pairing exchange (`crackle -i ble.pcap -o dec.pcap`). Read Blob/long writes (Prepare Write 0x16 + Execute Write 0x18) split values across packets with offsets.
**Sources:** https://ctftime.org/writeup/22375 , https://cpurcell31.github.io/2021/10/13/PBCTF-2021.html , https://github.com/mikeryan/crackle
