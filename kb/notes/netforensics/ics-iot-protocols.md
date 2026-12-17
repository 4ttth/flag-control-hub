---
title: ICS / SCADA / IoT protocols in pcaps (Modbus, S7comm, DNP3, BACnet, MQTT, CoAP, Zigbee, CAN)
category: forensics
tags: [ics, scada, ot, plc, modbus, modbus tcp, port 502, function code, registers, coils, s7comm, siemens, port 102, dnp3, port 20000, bacnet, iec 104, mqtt, port 1883, publish, topic, coap, zigbee, can bus, candump, iot]
sources: [https://0x41414141-code.github.io/writeup/forensics/Bussing-Around, https://7rocky.github.io/en/ctf/htb-challenges/ics/watch-tower, https://godylockz.github.io/posts/scada-watchtower, https://zeroska.gitbook.io/zeroska/computer-cyber-security/ics-ot/learning-modbus-tcp, https://infosecstreams.github.io/csaw21/the-magic-modbus/, https://ctftime.org/writeup/38930, https://rishan-jadva.github.io/static-site-generator/tryhackme/AdventofCyber/Day24.html, https://jia.je/ctf-writeups/2025-10-18-hacklu-ctf-2025/zigbakvam.html, https://www.wireshark.org/docs/dfref/m/modbus.html, https://www.wireshark.org/docs/dfref/m/mqtt.html]
---
# ICS / SCADA / IoT protocols in pcaps

## Modbus/TCP basics and function codes
**When you see:** TCP port 502, protocol `Modbus/TCP`; questions like "which register was overwritten", "what value did the attacker write", "which unit ID", "how many coils changed".
**Try:** Know the function codes: 1 Read Coils, 2 Read Discrete Inputs, 3 Read Holding Registers, 4 Read Input Registers, 5 Write Single Coil, 6 Write Single Register, 15 Write Multiple Coils, 16 Write Multiple Registers, 23 Read/Write Multiple, 43 Read Device Identification (vendor/model strings), 8 Diagnostics. Exception responses have function code + 0x80 (e.g. 0x83).
```bash
tshark -r ics.pcap -Y modbus -T fields -e ip.src -e mbtcp.unit_id -e modbus.func_code | sort | uniq -c
tshark -r ics.pcap -Y 'modbus.func_code in {5 6 15 16}' -T fields -e frame.number -e ip.src -e modbus.reference_num -e modbus.regval_uint16 -e modbus.data
tshark -r ics.pcap -Y 'modbus.func_code==43' -V | grep -i -A1 'object value'   # device identification strings
```
Wireshark filters: `modbus.func_code == 6`, `mbtcp.unit_id == 1`, `modbus.reference_num == 40`, `modbus.exception_code`.
**Pitfalls:** Requests and responses both contain values for reads, but writes echo the values in the response too, so restrict to `tcp.dstport==502` to avoid duplicates. Wireshark shows register numbers 0-based (`reference_num`) while HMI docs often say 40001-style addresses.
**Sources:** https://zeroska.gitbook.io/zeroska/computer-cyber-security/ics-ot/learning-modbus-tcp , https://www.wireshark.org/docs/dfref/m/modbus.html

## Modbus register/coil values hiding a flag
**When you see:** Many writes/reads where register values are in 32-126 (ASCII), 0/1 (bits), or two ASCII bytes packed per 16-bit register.
**Try:** Extract values from requests only, in order, and decode as chars, as bits, or as 2 bytes per register.
```bash
tshark -r ics.pcap -Y 'tcp.dstport==502 && modbus.func_code==6' -T fields -e modbus.regval_uint16 | awk '{printf "%c",$1}'
tshark -r ics.pcap -Y 'tcp.dstport==502 && modbus.regnum16==0' -T fields -e modbus.regval_uint16 | tr -d '\n' | perl -lpe '$_=pack"B*",$_'   # bits -> bytes
tshark -r ics.pcap -Y 'tcp.dstport==502 && modbus.func_code==16' -T fields -e modbus.regval_uint16 | tr ',' '\n' | \
  python3 -c "import sys;print(b''.join(int(x).to_bytes(2,'big') for x in sys.stdin.read().split()).decode('latin1'))"
# coil writes (fc 5): 0xff00 = ON, 0x0000 = OFF
tshark -r ics.pcap -Y 'modbus.func_code==5' -T fields -e modbus.reference_num -e modbus.data
```
**Pitfalls:** Values may be ordered by register address, not by time; sort by `reference_num` if the time order is garbage. Some challenges also encode in the `unit_id` or transaction id (`mbtcp.trans_id`). Old tshark may not parse function 4 data unless "Decode as" Modbus register type is set (Preferences > Modbus/TCP).
**Sources:** https://0x41414141-code.github.io/writeup/forensics/Bussing-Around , https://7rocky.github.io/en/ctf/htb-challenges/ics/watch-tower , https://infosecstreams.github.io/csaw21/the-magic-modbus/

## Siemens S7comm / S7comm-plus (port 102)
**When you see:** TCP 102, TPKT/COTP, `s7comm`; PLC CPU stop/start, block upload/download, read/write var.
**Try:**
```bash
tshark -r ics.pcap -Y s7comm -T fields -e s7comm.param.func -e s7comm.param.item.area -e s7comm.param.item.address -e s7comm.resp.data
tshark -r ics.pcap -Y 's7comm.param.func==0x29'     # PLC STOP (0x28 = PI service, e.g. start)
tshark -r ics.pcap -Y 's7comm.param.func==0x05' -T fields -e s7comm.resp.data   # write var
```
**Pitfalls:** Function codes: 0x04 Read Var, 0x05 Write Var, 0x1a-0x1c download, 0x1d-0x1f upload, 0x28 PI service, 0x29 PLC Stop. S7comm-plus (newer PLCs) is partly encrypted/integrity-protected.
**Sources:** https://www.wireshark.org/docs/dfref/s/s7comm.html

## DNP3, IEC 60870-5-104, BACnet, EtherNet/IP (CIP)
**When you see:** TCP/UDP 20000 (DNP3), TCP 2404 (IEC-104), UDP 47808 (BACnet), TCP 44818 / UDP 2222 (EtherNet/IP).
**Try:**
```bash
tshark -r ics.pcap -Y dnp3 -T fields -e dnp3.src -e dnp3.dst -e dnp3.al.func      # 3 Read, 4 Select, 5 Operate, 13 Cold restart, 14 Warm restart
tshark -r ics.pcap -Y iec60870_asdu -T fields -e iec60870_asdu.typeid -e iec60870_asdu.ioa
tshark -r ics.pcap -Y bacapp -T fields -e bacapp.confirmed_service -e bacapp.objectType -e bacapp.instance_number
tshark -r ics.pcap -Y enip -T fields -e cip.service -e cip.symbol
```
**Pitfalls:** Attack questions usually ask for the function used to disrupt (DNP3 cold restart, BACnet DeviceCommunicationControl / ReinitializeDevice, CIP stop) and the timestamp.
**Sources:** https://www.wireshark.org/docs/dfref/d/dnp3.html

## MQTT (IoT messaging, port 1883 / 8883)
**When you see:** TCP 1883, `MQTT` CONNECT/PUBLISH/SUBSCRIBE; IoT sensor data; challenge mentions broker, topic, smart home.
**Try:** List CONNECT credentials, topics and payloads in order. Message types: 1 CONNECT, 3 PUBLISH, 8 SUBSCRIBE.
```bash
tshark -r iot.pcap -Y 'mqtt.msgtype==1' -T fields -e mqtt.clientid -e mqtt.username -e mqtt.passwd
tshark -r iot.pcap -Y 'mqtt.msgtype==3' -T fields -e frame.number -e mqtt.topic -e mqtt.msg
tshark -r iot.pcap -Y 'mqtt.msgtype==3' -T fields -e mqtt.msg | xxd -r -p          # payload often printed as hex
tshark -r iot.pcap -Y 'mqtt.msgtype==8' -T fields -e mqtt.topic                    # subscriptions (wildcards # +)
```
**Pitfalls:** `mqtt.msg` prints as hex bytes in many versions; decode before reading. Payloads can be JSON, base64, or binary (protobuf). TLS on 8883 needs keys. Retained messages and `$SYS/` topics can leak broker info.
**Sources:** https://rishan-jadva.github.io/static-site-generator/tryhackme/AdventofCyber/Day24.html , https://www.wireshark.org/docs/dfref/m/mqtt.html

## CoAP, AMQP, Zigbee, Z-Wave and other IoT
**When you see:** UDP 5683 (CoAP), TCP 5672 (AMQP), IEEE 802.15.4 / Zigbee link types, `zbee_nwk`, `zbee_zcl`.
**Try:**
```bash
tshark -r iot.pcap -Y coap -T fields -e coap.code -e coap.opt.uri_path -e coap.payload
tshark -r zb.pcap -Y zbee_zcl -T fields -e zbee_zcl.cmd.id -e data.data
tshark -x -2 -R zbee_nwk -r zb.pcap -T json > zb.json      # parse payloads in Python
```
Zigbee encryption: Wireshark Preferences > Protocols > ZigBee > Pre-configured keys; the well-known default Trust Center link key is `5A:69:67:42:65:65:41:6C:6C:69:61:6E:63:65:30:39` ("ZigBeeAlliance09"); the network key is often sent encrypted with it during joining, then Wireshark can decrypt the rest.
**Pitfalls:** 802.15.4 captures may have FCS included or not; toggle "802.15.4 > TI CC24xx FCS format" or "FCS present" if packets show as malformed.
**Sources:** https://jia.je/ctf-writeups/2025-10-18-hacklu-ctf-2025/zigbakvam.html , https://www.wireshark.org/docs/dfref/z/zbee_nwk.html

## CAN bus (automotive) logs
**When you see:** `candump` text logs `(1600000000.000000) can0 244#0000000123`, SocketCAN pcaps, `.asc`/`.blf` files.
**Try:** Group by arbitration ID, see which IDs change with events (speed, doors, unlock), decode bytes as ASCII.
```bash
cut -d' ' -f3 candump.log | cut -d'#' -f1 | sort | uniq -c | sort -rn
grep '#' candump.log | awk -F'#' '{print $2}' | xxd -r -p | strings
tshark -r can.pcap -T fields -e can.id -e can.padding -e data.data
```
**Pitfalls:** CAN payloads are max 8 bytes (CAN FD 64); multi-frame ISO-TP (first byte 0x10 / 0x2N) must be reassembled; Wireshark has an ISO-TP dissector via Decode As.
**Sources:** https://www.wireshark.org/docs/dfref/c/can.html
