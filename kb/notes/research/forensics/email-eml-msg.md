---
title: Email forensics (.eml, .msg, mbox, phishing headers)
category: forensics
tags: email eml msg mbox pst headers received spf dkim dmarc phishing attachment base64 mime quoted-printable munpack ripmime extract_msg readpst oletools olevba macro x-originating-ip message-id
sources: https://book.hacktricks.wiki/en/generic-methodologies-and-resources/basic-forensic-methodology/specific-software-file-type-tricks/office-file-analysis.html, https://github.com/TeamMsgExtractor/msg-extractor, https://github.com/decalage2/oletools, https://www.rfc-editor.org/rfc/rfc5322, https://mxtoolbox.com/EmailHeaders.aspx
author: researcher
---

# Email forensics (.eml, .msg, mbox, phishing headers)

## Read the headers bottom-up
**When you see:** an `.eml` file, a pasted raw email, "where did the phishing mail really come from".
**Try:** `Received:` lines are prepended by each hop, so the **lowest** one is closest to the sender.
```bash
grep -iE '^(received|from|to|reply-to|return-path|x-originating-ip|message-id|date|authentication-results|x-mailer):' mail.eml
```
Look for: mismatched `From` vs `Return-Path`/`Reply-To`, `spf=fail`/`dkim=fail` in `Authentication-Results`, sender IP in the first `Received`, odd `X-Mailer`, lookalike domains (`rn` for `m`, punycode `xn--`).
**Pitfalls:** headers above the first hop you control can be forged; only trust hops added by known servers.

## Pull out attachments and encoded bodies
```bash
munpack -t mail.eml                 # mpack package; writes attachments + text parts
ripmime -i mail.eml -d out/
python3 -c "import email,sys;m=email.message_from_file(open('mail.eml'));[open(p.get_filename() or 'part%d'%i,'wb').write(p.get_payload(decode=True)) for i,p in enumerate(m.walk()) if p.get_payload(decode=True)]"
```
Body encodings: `Content-Transfer-Encoding: base64` → `base64 -d`; `quoted-printable` (`=3D`, soft line breaks `=`) → `python3 -c "import quopri,sys;sys.stdout.buffer.write(quopri.decodestring(open('b.txt','rb').read()))"`. Encoded subjects `=?UTF-8?B?...?=` are base64, `?Q?` is quoted-printable.

## Outlook .msg, .pst, mbox
```bash
pip install extract-msg; extract_msg --out out/ mail.msg   # body, headers, attachments
readpst -r -o out/ mailbox.pst                              # libpst; folders -> mbox/eml
grep -c '^From ' inbox.mbox; mutt -f inbox.mbox             # mbox = many mails concatenated
```

## Malicious attachments (Office macros, PDFs, HTML smuggling)
```bash
olevba invoice.docm                # macro source + suspicious keywords + decoded strings
oleid file.doc; mraptor file.doc
unzip -l file.docx                 # OOXML is a zip: look at word/_rels for external templates (remote template injection)
pdfid.py file.pdf; pdf-parser.py -s JavaScript file.pdf
```
HTML attachments often hide a base64 blob decoded by JavaScript (`atob`): copy the blob into CyberChef instead of opening it.
**Pitfalls:** never open attachments on the host; analyze statically in the toolbox.
