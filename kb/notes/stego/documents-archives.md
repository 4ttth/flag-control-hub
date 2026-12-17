---
title: Documents, polyglots and hidden streams (PDF, Office, ODT, archives)
category: stego
tags: [pdf, pdf-parser, pdfid, peepdf, qpdf, mutool, pdftotext, pdfimages, pdfdetach, incremental update, javascript, docx, xlsx, pptx, ooxml, odt, oletools, olevba, oleid, macro, vba, hidden text, w:vanish, hidden sheet, white text, polyglot, zip appended, jar, apk, docm, ntfs ads, tar, gzip]
sources: [https://dev.to/rudycandy/pdfdumper-in-ctf-extracting-pdf-content-and-common-challenge-patterns-2286, https://git.disroot.org/0x22bb/hacktricks/raw/commit/1510b2a22fd377040026e1d372a8466584d5623d/forensics/basic-forensic-methodology/specific-software-file-type-tricks/pdf-file-analysis.md, https://blog.didierstevens.com/2008/05/07/solving-a-little-pdf-puzzle/, https://ctftime.org/writeup/29645, https://yuri08-qa210.github.io/tjctf-2026/forensics/invisible-ink/, https://github.com/decalage2/oletools, https://github.com/Zeecka/AperiSolve]
---
# Documents, polyglots and hidden streams (PDF, Office, ODT, archives)

## PDF triage: text, images, attachments, metadata
**When you see:** A PDF that looks blank, redacted (black boxes), has a single image, or is "just a cover letter".
**Try:**
```bash
pdfinfo a.pdf ; exiftool a.pdf                 # Author, Creator, Producer, Keywords, XMP
pdftotext -layout a.pdf - | less               # text incl. white-on-white and text under black redaction boxes
pdfimages -all a.pdf img/                      # extract embedded images (then image stego)
pdfdetach -list a.pdf ; pdfdetach -saveall a.pdf   # embedded file attachments
strings a.pdf | grep -iE 'flag|ctf|javascript|/JS|/EmbeddedFile|/URI'
mutool show a.pdf trailer ; mutool extract a.pdf    # dump all streams/images/fonts
```
Redaction fail: black rectangle drawn over text -> `pdftotext` or select-all/copy still reveals it. Text in white, tiny font, or off-page coordinates also shows in pdftotext.
**Pitfalls:** binwalk cannot see inside compressed object streams; decompress first. Some PDFs have hidden optional content groups (layers): open in a full viewer and toggle layers, or search `/OCG`.
**Sources:** https://dev.to/rudycandy/pdfdumper-in-ctf-extracting-pdf-content-and-common-challenge-patterns-2286

## PDF object/stream analysis (pdf-parser, qpdf, peepdf)
**When you see:** Suspicious objects, `/JavaScript`, `/OpenAction`, `/EmbeddedFile`, `/ObjStm`, many `/FlateDecode` streams, malformed PDF.
**Try:**
```bash
pdfid a.pdf                                         # counts of /JS /JavaScript /OpenAction /EmbeddedFile /AcroForm
pdf-parser.py --stats a.pdf
pdf-parser.py --search javascript a.pdf
pdf-parser.py --type /EmbeddedFile a.pdf
pdf-parser.py --object 12 --raw --filter a.pdf > obj12.bin      # decompressed stream of object 12
pdf-parser.py --object 12 --filter --dump obj12.out a.pdf
qpdf --qdf --object-streams=disable a.pdf plain.pdf             # uncompress everything into readable text
zlib-flate -uncompress < stream.bin > out.bin                   # (qpdf package) inflate a carved stream
peepdf -i a.pdf                                                 # interactive: info, object N, stream N
```
**Pitfalls:** Look for objects not referenced by any page (orphans) and for multiple `%%EOF` markers. Data after the final `%%EOF` is invisible to viewers (TJCTF 2026 "invisible ink" checked qpdf output first, then the appended data).
**Sources:** https://git.disroot.org/0x22bb/hacktricks/raw/commit/1510b2a22fd377040026e1d372a8466584d5623d/forensics/basic-forensic-methodology/specific-software-file-type-tricks/pdf-file-analysis.md , https://yuri08-qa210.github.io/tjctf-2026/forensics/invisible-ink/ , https://ctftime.org/writeup/29645

## PDF incremental updates (previous versions)
**When you see:** More than one `%%EOF`, more than one `xref`/`trailer`; "history", "previous version", "before edit".
**Try:** Each update appends objects; truncate at an earlier `%%EOF` to recover the older revision.
```bash
grep -abo '%%EOF' a.pdf                     # byte offsets of each EOF
head -c <offset_of_first_EOF+5> a.pdf > rev1.pdf && pdftotext rev1.pdf -
```
**Pitfalls:** Older object versions with the same object number are overridden in viewers but still in the file; pdf-parser lists all of them.
**Sources:** https://blog.didierstevens.com/2008/05/07/solving-a-little-pdf-puzzle/

## Office OOXML (docx/xlsx/pptx) are ZIP files
**When you see:** .docx/.xlsx/.pptx (magic `50 4B 03 04`), "document", "report", "spreadsheet".
**Try:** Unzip and grep everything. Look for hidden text, comments, revisions, hidden sheets, speaker notes, embedded media/objects, custom XML, and odd files not referenced in `[Content_Types].xml`.
```bash
mkdir d && cd d && unzip -o ../a.docx && find . -type f | sort
grep -rIl -iE 'flag|ctf' .
grep -o '<w:vanish/>' word/document.xml | wc -l          # hidden text runs (Word "hidden" font property)
grep -oE '<w:t[^>]*>[^<]*' word/document.xml | sed 's/<w:t[^>]*>//' | tr -d '\n'   # all text incl. hidden/white
ls word/media xl/media ppt/media 2>/dev/null              # embedded images -> image stego
cat docProps/core.xml docProps/app.xml docProps/custom.xml
grep -o 'state="hidden"\|state="veryHidden"' xl/workbook.xml   # hidden sheets
ls ppt/notesSlides/ ; ls word/embeddings xl/embeddings    # notes, OLE objects (.bin)
```
White text (`<w:color w:val="FFFFFF"/>`), font size 1 (`<w:sz w:val="2"/>`), text behind images, cells with `;;;` number format, very-hidden sheets, comments (`word/comments.xml`), tracked deletions (`<w:del>`/`<w:delText>`).
**Pitfalls:** `strings` on the .docx shows nothing useful because it is compressed; always unzip. LibreOffice may not render hidden content; read the XML.
**Sources:** https://github.com/decalage2/oletools

## Office macros and legacy OLE files (doc/xls/ppt, docm/xlsm)
**When you see:** `D0 CF 11 E0 A1 B1 1A E1` (OLE2/CFB), .docm/.xlsm, "enable content", VBA, malware-themed forensics.
**Try:**
```bash
pip install oletools
oleid a.doc                       # summary: macros, encryption, external links
olevba a.docm                     # extract & decode VBA (Base64/Hex/StrReverse strings decoded with --decode)
olevba --deobf --decode a.xls
oledump.py a.doc ; oledump.py -s 8 -v a.doc       # list streams; dump VBA stream 8 decompressed
oleobj a.doc                      # extract embedded OLE objects
msoffcrypto-tool -p pass enc.docx dec.docx        # encrypted OOXML (looks like OLE!)
```
XLM 4.0 macros in hidden sheets: `xlmdeobfuscator --file a.xls`.
**Pitfalls:** Never run macros on your host. A .docx that is OLE (not ZIP) means it is password-encrypted, not corrupted.
**Sources:** https://github.com/decalage2/oletools

## ODT/ODS/EPUB/JAR/APK are ZIPs too
**When you see:** OpenDocument (`mimetype` at offset 30 says `application/vnd.oasis.opendocument.text`), EPUB, JAR, APK, XPI, WAR.
**Try:** `unzip -l` and read `content.xml`, `meta.xml`, `Thumbnails/thumbnail.png`, `Pictures/`; for APK use `apktool d app.apk` / `jadx`; for JAR `jar tf` / `jd-gui`.
**Pitfalls:** ODT thumbnails can show an earlier version of the document.
**Sources:** https://github.com/decalage2/oletools

## Polyglot and appended files (image+zip, pdf+zip, etc.)
**When you see:** File opens as an image but `unzip -l` or `7z l` also lists contents; binwalk shows a second header; file larger than it should be; challenge says "two faces", "more than meets the eye".
**Try:**
```bash
binwalk a.jpg ; unzip -l a.jpg ; 7z l a.jpg
7z x a.jpg -oout          # 7z scans for archive signatures anywhere
binwalk --dd='.*' a.jpg   # carve every signature
foremost -t all -i a.jpg -o fm
```
Common combos: JPG/PNG + ZIP (zip directory read from end), PDF + ZIP, GIF + JS, PNG + HTML, "GIFAR" (GIF+JAR). Some polyglots start with the second format at offset 0 with the first's data inside a comment chunk.
**Pitfalls:** `unzip` may warn "extra bytes at beginning or within zipfile"; it still works. If offsets are off, fix with `zip -FF a.jpg --out fixed.zip`.
**Sources:** https://github.com/Zeecka/AperiSolve

## Tar, gzip, and filesystem images
**When you see:** `.tar`, `.gz`, `.img`, `.dd`, `.iso`, `.vhd`, `.E01`; "disk", "USB", "deleted".
**Try:**
```bash
tar tvf a.tar ; gzip -l a.gz ; zcat a.gz | file -
fdisk -l disk.img ; mmls disk.img ; fls -r -o <start> disk.img ; icat -o <start> disk.img <inode> > out
sudo mount -o loop,ro disk.img /mnt/x
photorec disk.img ; testdisk disk.img               # recover deleted files
7z x disk.iso ; isoinfo -l -i disk.iso
```
gzip header can carry an original filename and comment (`gzip -lv`, or `FNAME`/`FCOMMENT` bytes); tar entries can have long-name/pax headers with data.
**Pitfalls:** Deleted files in FAT/NTFS images: use `fls -rd`. NTFS alternate data streams: `fls` shows `file:stream`; extract with `icat`.
**Sources:** https://github.com/DominicBreuker/stego-toolkit

## Email and other container formats (eml, msg, mbox)
**When you see:** `.eml`, `.msg` (OLE), `.mbox`; attachments base64-encoded inside MIME.
**Try:**
```bash
munpack a.eml                  # extract MIME attachments (mpack package)
ripmime -i a.eml -d out
python3 -c "import email,sys;m=email.message_from_file(open('a.eml'));[open(p.get_filename(),'wb').write(p.get_payload(decode=True)) for p in m.walk() if p.get_filename()]"
msgconvert a.msg               # .msg -> .eml (libemail-outlook-message-perl)
```
Look at headers (X- headers, DKIM, Received), HTML parts with hidden spans, and attachment names.
**Pitfalls:** quoted-printable (`=3D`) and base64 parts; decode before grepping.
**Sources:** https://ctftime.org/writeup/29645
