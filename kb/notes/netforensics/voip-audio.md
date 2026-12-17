---
title: VoIP and media in pcaps (SIP, RTP audio extraction, DTMF, codecs, video streams)
category: forensics
tags: [voip, sip, rtp, rtcp, sdp, audio, g711, pcmu, pcma, g729, opus, dtmf, rtpevent, rfc2833, telephony, rtp player, sox, ffmpeg, spectrogram, morse, sstv, h264]
sources: [https://www.wireshark.org/docs/wsug_html_chunked/ChTelRTP.html, https://www.wireshark.org/docs/wsug_html_chunked/ChTelPlayingCalls.html, https://wiki.wireshark.org/VoIP_calls, https://ask.wireshark.org/questions/2270/dtmf-rtpevent-causes-save-payload-to-be-corrupted, https://ctftime.org/writeup/5162, https://acergion.github.io/writeups/next-hunt-allo-pcap, https://leanpub.com/read/practical-wireshark/chapter-11-voice-and-video-sip-rtp-and-voip-analysis]
---
# VoIP and media in pcaps

## Find calls and play/export RTP audio in Wireshark
**When you see:** SIP (5060/UDP or TCP), `INVITE`, `200 OK` with SDP, RTP streams on even UDP ports; challenge mentions phone call, voicemail, PBX, Asterisk.
**Try:** Telephony > VoIP Calls > select call > Play Streams (RTP Player). Telephony > RTP > RTP Streams > select > Analyze / Play. In Wireshark 3.5+ RTP Player: Export > "Stream Synchronized Audio" (.au/.wav) or payload. Also Telephony > SIP Flows for caller/callee (From/To headers, User-Agent).
```bash
tshark -r voip.pcap -Y 'sip.Method=="INVITE"' -T fields -e sip.from.user -e sip.to.user -e sip.User-Agent
tshark -r voip.pcap -qz rtp,streams                         # SSRC, payload type, packets, loss
tshark -r voip.pcap -Y sdp -T fields -e sdp.media -e sdp.connection_info
```
**Pitfalls:** RTP only decodes when the SIP/SDP setup is in the capture; otherwise enable the RTP heuristic (Analyze > Enabled Protocols > `rtp_udp`) or Decode As RTP on the UDP port. Only G.711 (PCMU/PCMA), G.722 and a few others play natively; G.729/Opus need conversion.
**Sources:** https://www.wireshark.org/docs/wsug_html_chunked/ChTelRTP.html , https://www.wireshark.org/docs/wsug_html_chunked/ChTelPlayingCalls.html

## Extract RTP payload from the command line and convert to WAV
**When you see:** No GUI, or you want to run a spectrogram/speech check on the audio.
**Try:** Dump the payload of one SSRC (one direction), then wrap with sox/ffmpeg by codec (payload type 0 = PCMU/u-law 8 kHz, 8 = PCMA/a-law, 9 = G.722, 18 = G.729).
```bash
tshark -r voip.pcap -o rtp.heuristic_rtp:TRUE -Y 'rtp.ssrc==0x1234abcd' -T fields -e rtp.payload | tr -d ':\n' | xxd -r -p > call.raw
sox -t raw -r 8000 -e u-law -c 1 call.raw call.wav        # PCMU (PT 0)
sox -t raw -r 8000 -e a-law -c 1 call.raw call.wav        # PCMA (PT 8)
ffmpeg -f mulaw -ar 8000 -ac 1 -i call.raw call.wav
ffmpeg -f g729 -i call.raw call.wav                        # G.729 if ffmpeg build supports it
sox call.wav -n spectrogram -o spec.png                    # look for text/QR in spectrogram
```
**Pitfalls:** Mixed SSRCs (both directions) in one file produce garbled audio; extract per SSRC. Remove DTMF event packets (`!rtpevent`) before exporting or the audio can be corrupted. Lost packets cause gaps but not failure.
**Sources:** https://ask.wireshark.org/questions/2270/dtmf-rtpevent-causes-save-payload-to-be-corrupted , https://wiki.wireshark.org/VoIP_calls

## DTMF digits (keypad tones): RFC 2833 events, SIP INFO, in-band tones
**When you see:** Caller entered a PIN, menu choice, phone number; `rtpevent` packets (payload type often 101, telephone-event); SIP INFO with `Signal=`.
**Try:**
```bash
tshark -r voip.pcap -Y 'rtpevent && rtpevent.end_of_event==1' -T fields -e rtpevent.event_id | uniq    # digits (10=*, 11=#)
tshark -r voip.pcap -Y 'sip.Method=="INFO"' -T fields -e sip.msg_body
# in-band tones inside the audio: decode the WAV with multimon-ng
sox call.wav -t raw -r 22050 -e signed -b 16 -c 1 call16.raw && multimon-ng -a DTMF -t raw call16.raw
```
**Pitfalls:** Each RFC 2833 digit is sent in several packets (and the end packet is repeated 3 times); collapse duplicates by timestamp (`rtp.timestamp`) rather than blindly using `uniq`, since repeated digits like "11" are real. Digits may map to letters (multi-tap phone keypad / T9) or to ASCII codes.
**Sources:** https://ctftime.org/writeup/5162 , https://leanpub.com/read/practical-wireshark/chapter-11-voice-and-video-sip-rtp-and-voip-analysis

## Audio content that hides data (Morse, SSTV, spectrogram, modem)
**When you see:** Extracted audio is beeps, screeching, or noise rather than speech.
**Try:** Beeps of two lengths: Morse (decode manually or with `multimon-ng -a MORSE_CW`). Screeching with sync tones: SSTV (`qsstv`, or the `sstv` Python package: `sstv -d call.wav -o out.png`). Modem/fax tones: `multimon-ng -a AFSK1200` or `minimodem --rx 1200 -f call.wav`. Always view the spectrogram (Audacity/Sonic Visualiser/sox).
```bash
sox call.wav -n spectrogram -x 2000 -o spec.png
minimodem --rx -f call.wav 1200
```
**Pitfalls:** Resample to the rate the decoder expects (multimon-ng raw input wants 22050 Hz, 16-bit signed mono).
**Sources:** https://github.com/EliasOenal/multimon-ng

## Video streams (RTP H.264, RTSP, HTTP streaming, MJPEG)
**When you see:** RTSP (554), RTP with dynamic payload type 96-127 and SDP `H264`, or HTTP `multipart/x-mixed-replace` (MJPEG camera).
**Try:** Wireshark: Decode As RTP, then use the "H.264 extractor" Lua plugin or `videosnarf`; for MJPEG, Export Objects HTTP or carve JPEGs (`foremost -t jpg`).
```bash
tshark -r cam.pcap -Y 'http' --export-objects http,out/ ; foremost -t jpg -i cam.pcap -o jpgs/
```
**Pitfalls:** H.264 over RTP (RFC 6184) uses FU-A fragmentation; plain payload concatenation does not play without re-adding NAL start codes `00 00 00 01`.
**Sources:** https://wiki.wireshark.org/RTP
