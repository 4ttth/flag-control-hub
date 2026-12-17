---
title: USB pcap forensics (HID keyboard, mouse, tablet, mass storage)
category: forensics
tags: [usb, usbpcap, hid, keyboard, keystrokes, mouse, tablet, wacom, usb.capdata, usbhid.data, leftover capture data, interrupt transfer, mass storage, usbms, tshark, scapy, matplotlib]
sources: [https://05t3.github.io/posts/Dissecting-USB-Traffic, https://teamrocketist.github.io/2017/08/29/Forensics-Hackit-2017-USB-ducker/, https://github.com/TeamRocketIst/ctf-usb-keyboard-parser, https://ctftime.org/writeup/27705, https://ctftime.org/writeup/39520, https://github.com/wangyihang/usb-mouse-pcap-visualizer, https://www.rootusers.com/google-ctf-2016-forensic-for2-write-up/, https://usb.org/sites/default/files/hut1_5.pdf, https://metactf.com/?p=3757]
---
# USB pcap forensics (HID keyboard, mouse, tablet, mass storage)

## Identify the USB devices in the capture
**When you see:** Protocol column shows `USB`, `USBHID`, `USBMS`; source/destination like `1.5.1` and `host`; link type USBPcap (Windows) or Linux usbmon.
**Try:** Find GET DESCRIPTOR responses to learn what each device is (idVendor/idProduct, bInterfaceClass 0x03 = HID, bInterfaceProtocol 1 = keyboard, 2 = mouse; class 0x08 = mass storage). Then list data endpoints and report sizes. Keyboard reports are usually 8 bytes; mice 3-8 bytes (often 4); tablets 8-10+.
```bash
# Descriptors: what devices exist
tshark -r usb.pcap -Y 'usb.bDescriptorType==1 || usb.bInterfaceClass' -T fields -e usb.src -e usb.idVendor -e usb.idProduct -e usb.bInterfaceClass -e usb.bInterfaceProtocol
# Which addresses send interrupt data and how big
tshark -r usb.pcap -Y 'usb.transfer_type==0x01 && usb.endpoint_address.direction==1' -T fields -e usb.src -e usb.data_len | sort | uniq -c
```
Wireshark filters: `usb.transfer_type == 0x01` (interrupt), `usb.transfer_type == 0x03` (bulk), `usb.device_address == 5`, `usb.src == "1.5.1"`, `usb.data_len == 8`.
**Pitfalls:** Device address differs per capture; always check first. If the capture starts after enumeration, there are no descriptors; infer device type from report length and pattern.
**Sources:** https://05t3.github.io/posts/Dissecting-USB-Traffic

## Extract HID report bytes: usb.capdata vs usbhid.data
**When you see:** Packet details show "Leftover Capture Data" (field `usb.capdata`) or a "HID Data" tree (field `usbhid.data`).
**Try:** Try both fields; newer Wireshark parses HID with the report descriptor and puts bytes in `usbhid.data`, older versions or captures without descriptor use `usb.capdata`. Drop empty (all-zero) reports.
```bash
tshark -r usb.pcap -Y 'usb.src=="1.5.1" && usb.data_len==8' -T fields -e usb.capdata > keys.txt
[ -s keys.txt ] || tshark -r usb.pcap -Y 'usb.src=="1.5.1" && usbhid.data' -T fields -e usbhid.data > keys.txt
grep -v '^0000000000000000$' keys.txt | grep -v '^00:00:00:00:00:00:00:00$' > keys_nz.txt
```
**Pitfalls:** Older tshark prints `02:00:04:...` with colons, newer prints `020004...`; strip colons (`tr -d ':'`). Some keyboards prepend a 1-byte Report ID (9-byte reports), shifting all offsets by one. Re-saved captures can change which field is populated.
**Sources:** https://05t3.github.io/posts/Dissecting-USB-Traffic , https://ctftime.org/writeup/27705

## Decode USB keyboard keystrokes (HID boot report)
**When you see:** 8-byte reports `MM 00 K1 K2 K3 K4 K5 K6`: byte 0 modifier bitmap (0x01 LCtrl, 0x02 LShift, 0x04 LAlt, 0x08 LGUI, 0x10 RCtrl, 0x20 RShift, 0x40 RAlt, 0x80 RGUI), byte 1 reserved, bytes 2-7 currently pressed keycodes (usage IDs 0x04 = a ... 0x1d = z, 0x1e-0x27 = 1..0, 0x28 Enter, 0x2a Backspace, 0x2c Space, 0x39 CapsLock).
**Try:** Run a decoder that handles Shift, CapsLock, Backspace and only counts newly pressed keys. Ready-made: TeamRocketIst ctf-usb-keyboard-parser (`python3 usbkeyboard.py keys.txt`).
```python
#!/usr/bin/env python3
# usage: python3 kbd.py keys.txt   (one hex report per line, colons optional)
import sys
N = {0x04+i: c for i, c in enumerate("abcdefghijklmnopqrstuvwxyz")}
N.update({0x1e+i: c for i, c in enumerate("1234567890")})
N.update({0x28:"\n",0x2c:" ",0x2b:"\t",0x2d:"-",0x2e:"=",0x2f:"[",0x30:"]",0x31:"\\",
          0x33:";",0x34:"'",0x35:"`",0x36:",",0x37:".",0x38:"/"})
S = {0x04+i: c for i, c in enumerate("ABCDEFGHIJKLMNOPQRSTUVWXYZ")}
S.update({0x1e+i: c for i, c in enumerate("!@#$%^&*()")})
S.update({0x28:"\n",0x2c:" ",0x2b:"\t",0x2d:"_",0x2e:"+",0x2f:"{",0x30:"}",0x31:"|",
          0x33:":",0x34:'"',0x35:"~",0x36:"<",0x37:">",0x38:"?"})
out, prev, caps = [], set(), False
for line in open(sys.argv[1]):
    h = line.strip().replace(":", "")
    if len(h) < 16: continue
    b = bytes.fromhex(h[-16:])              # last 8 bytes (skips a report-ID prefix)
    mod, keys = b[0], [k for k in b[2:8] if k]
    for k in keys:
        if k in prev: continue              # held key, not a new press
        if k == 0x2a: out and out.pop(); continue      # backspace
        if k == 0x39: caps = not caps; continue        # capslock
        shift = bool(mod & 0x22)
        if k in N:
            c = S[k] if shift else N[k]
            if caps and c.isalpha(): c = c.swapcase()
            out.append(c)
        else:
            out.append(f"<{k:#04x}>")       # arrows 0x4f-0x52, F-keys, etc.
    prev = set(keys)
print("".join(out))
```
**Pitfalls:** Arrow keys (0x4f right, 0x50 left, 0x51 down, 0x52 up) and Delete (0x4c) mean the typed text was edited in place; the flag may need manual reconstruction (print the `<0x50>` markers and replay). Non-US layouts (AZERTY, QWERTZ) map the same usage IDs to different characters. Ctrl/Alt combos (e.g. Ctrl+V paste) hide content you never see. Use `h[-16:]` only if reports are 8 bytes plus optional prefix.
**Sources:** https://teamrocketist.github.io/2017/08/29/Forensics-Hackit-2017-USB-ducker/ , https://github.com/TeamRocketIst/ctf-usb-keyboard-parser , https://usb.org/sites/default/files/hut1_5.pdf , https://metactf.com/?p=3757

## Decode USB mouse movement and draw the path
**When you see:** Short reports (3-4 bytes, sometimes 6-8) from a device with bInterfaceProtocol 2; values near 00/01/FF/FE change constantly. Layout (boot mouse): byte 0 buttons (bit0 left, bit1 right, bit2 middle), byte 1 X delta (signed int8), byte 2 Y delta (signed int8), byte 3 wheel. Some mice use 16-bit X/Y or a leading Report ID.
**Try:** Accumulate signed deltas, plot points where the left button is held (that is the "pen down"), invert Y because screen Y grows downward.
```bash
tshark -r usb.pcap -Y 'usb.src=="1.3.1"' -T fields -e usbhid.data > mouse.txt   # or -e usb.capdata
```
```python
import matplotlib.pyplot as plt
x = y = 0; X=[]; Y=[]; ax=[]; ay=[]
for l in open("mouse.txt"):
    h = l.strip().replace(":", "")
    if len(h) < 6: continue
    b = bytes.fromhex(h)
    btn, dx, dy = b[0], int.from_bytes(b[1:2],'big',signed=True), int.from_bytes(b[2:3],'big',signed=True)
    x += dx; y += dy
    ax.append(x); ay.append(-y)
    if btn & 1: X.append(x); Y.append(-y)
plt.figure(figsize=(14,5)); plt.scatter(X, Y, s=2); plt.gca().set_aspect('equal'); plt.savefig("mouse.png")
```
**Pitfalls:** If the plot is a blob, try other offsets (Report ID at byte 0 -> buttons at byte 1), 16-bit little-endian deltas (`int.from_bytes(b[1:3],'little',signed=True)`), or button bit 2 (right button) as pen. Mirror/rotate the image if text looks reversed. Tools such as USB-Mouse-Pcap-Visualizer may show blank output for unusual layouts.
**Sources:** https://www.rootusers.com/google-ctf-2016-forensic-for2-write-up/ , https://ctftime.org/writeup/39520 , https://github.com/wangyihang/usb-mouse-pcap-visualizer , https://ctftime.org/writeup/24494

## Graphics tablet / stylus (Wacom) captures
**When you see:** Larger HID reports (8-10+ bytes) with absolute coordinates growing smoothly, plus a pressure field.
**Try:** Coordinates are absolute (not deltas), usually 16-bit little-endian at bytes 2-3 (X) and 4-5 (Y), pressure at 6-7; plot points where pressure > 0.
```python
import matplotlib.pyplot as plt
P=[]
for l in open("tablet.txt"):
    b = bytes.fromhex(l.strip().replace(":",""))
    if len(b) < 8: continue
    x=int.from_bytes(b[2:4],'little'); y=int.from_bytes(b[4:6],'little'); p=int.from_bytes(b[6:8],'little')
    if p>0: P.append((x,-y))
plt.scatter(*zip(*P), s=1); plt.gca().set_aspect('equal'); plt.savefig("tablet.png")
```
**Pitfalls:** Offsets vary by model; print several reports and see which bytes change smoothly with the pen.
**Sources:** https://ctftime.org/writeup/33279

## USB mass storage (flash drive) file extraction
**When you see:** `USBMS` / SCSI protocol, bulk transfers (`usb.transfer_type==0x03`), SCSI `Write(10)` / `Read(10)` commands, large URB_BULK payloads.
**Try:** Filter SCSI data-out (writes) or data-in (reads) payloads, dump them, and carve with binwalk/foremost or look for file signatures. For a whole FAT image, concatenate by LBA.
```bash
tshark -r usb.pcap -Y 'usbms && usb.data_len > 0' -T fields -e scsi.request_frame -e usb.capdata | head
tshark -r usb.pcap -Y 'usb.transfer_type==0x03 && usb.data_len>64' -T fields -e usb.capdata | tr -d ':\n' | xxd -r -p > bulk.bin
binwalk -e bulk.bin; foremost -i bulk.bin -o carved; strings -n 8 bulk.bin | grep -i flag
```
**Pitfalls:** Reads and writes are both captured; data may appear twice. File system metadata blocks (FAT, directory entries) are interleaved; carving is usually easier than rebuilding. Also check `usb.capdata` vs `scsi` data fields depending on version.
**Sources:** https://05t3.github.io/posts/Dissecting-USB-Traffic

## Other USB devices (serial adapters, Arduino, gamepads, MIDI)
**When you see:** CDC-ACM / FTDI / CH340 vendor IDs, bulk transfers with readable ASCII, or gamepad reports with button bitmasks.
**Try:** For serial adapters, concatenate bulk OUT and IN payloads separately and read as text. For gamepads, map changing bits to buttons (D-pad directions may spell Konami-style sequences or Morse/binary).
```bash
tshark -r usb.pcap -Y 'usb.transfer_type==0x03 && usb.endpoint_address.direction==0' -T fields -e usb.capdata | tr -d ':\n' | xxd -r -p
```
**Pitfalls:** FTDI prepends 2 status bytes to every IN packet; strip them.
**Sources:** https://05t3.github.io/posts/Dissecting-USB-Traffic
