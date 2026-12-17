---
title: Metadata (EXIF, PDF, Office documents, media files)
category: osint
tags: [exif, exiftool, gps, gpslatitude, datetimeoriginal, camera model, serial number, thumbnail, xmp, iptc, pdf metadata, pdfinfo, pdf-parser, pdfid, incremental update, docx, core.xml, app.xml, lastModifiedBy, tracked changes, comments, metagoofil, foca, oletools, olevba, mediainfo, ffprobe, mp4 metadata, gpx, kml, makernotes, heic, png text chunks, ole, xlsx hidden sheets]
sources: [https://exiftool.org/, https://exiftool.org/TagNames/GPS.html, https://viperone.gitbook.io/pentest-everything/everything/everything-osint/metadata-osint, https://dipsylala.github.io/PentestingNotes/reconnaissance/metadata-extraction, https://www.nccgroup.com/research/new-sources-of-microsoft-office-metadata-tool-release-metadataplus/, https://github.com/opsdisk/metagoofil, https://blog.didierstevens.com/programs/pdf-tools/, https://github.com/decalage2/oletools, https://ctftime.org/writeup/39333]
---
# Metadata (EXIF, PDF, Office documents, media files)

## ExifTool first pass on any file
**When you see:** Any image, document, audio or video file attached to an OSINT challenge. Always do this first.
**Try:**
```bash
exiftool -a -u -g1 file.jpg            # all tags incl. duplicates/unknown, grouped
exiftool -n -GPS:all file.jpg          # numeric GPS (decimal degrees)
exiftool -c "%.6f" -GPSPosition file.jpg
exiftool -time:all -a -G1 file.jpg     # every timestamp (DateTimeOriginal, CreateDate, ModifyDate, GPSDateStamp, OffsetTime)
exiftool -Make -Model -SerialNumber -LensModel -Software -Artist -Copyright -OwnerName -CameraOwnerName file.jpg
exiftool -r -csv dir/ > meta.csv       # bulk
exiftool -b -ThumbnailImage file.jpg > thumb.jpg     # embedded thumbnail (may show the UNEDITED/uncropped original!)
exiftool -b -PreviewImage file.jpg > preview.jpg
exiftool -XMP:all -IPTC:all file.jpg   # captions, keywords, location names, "Sub-location", "City"
strings -n 6 file.jpg | grep -iE 'flag|ctf|http'   # free-text comments
```
Online alternative: exif.tools, exifinfo.org, Jeffrey's Image Metadata Viewer, FotoForensics.
**Pitfalls:** GPS in DMS needs conversion (S/W negative). GPS timestamps are UTC while DateTimeOriginal is local camera time. Social media uploads strip EXIF; Flickr, Wikimedia Commons, some forums and direct email/Drive files keep it. Edited images keep the original camera thumbnail sometimes.
**Sources:** https://exiftool.org/ , https://exiftool.org/TagNames/GPS.html , https://ctftime.org/writeup/39333

## Camera serial numbers and device linking
**When you see:** "Find other photos taken with the same camera", "who owns this camera".
**Try:** Pull `SerialNumber`, `InternalSerialNumber`, `LensSerialNumber`, `ImageUniqueID`. Search serials in quotes on search engines and photo sites (Flickr EXIF, stolencamerafinder-style services).
**Pitfalls:** Phones rarely write serials; DSLRs often do (MakerNotes).
**Sources:** https://exiftool.org/

## PDF metadata, revisions and embedded files
**When you see:** A PDF (report, memo, flyer, certificate), "who wrote this", "what was redacted", "earlier version".
**Try:**
```bash
pdfinfo doc.pdf ; pdfinfo -meta doc.pdf          # Info dict + XMP (Author, Creator, Producer, dates)
exiftool -a -G1 doc.pdf
pdfid.py doc.pdf                                  # counts /JS /EmbeddedFile /ObjStm /AA
pdf-parser.py --search /EmbeddedFile doc.pdf
pdf-parser.py -o <obj> -f -d out.bin doc.pdf      # dump a stream (decompressed)
pdfdetach -list doc.pdf ; pdfdetach -saveall doc.pdf
grep -a -c '%%EOF' doc.pdf                        # >1 means incremental updates (older versions inside)
qpdf --qdf --object-streams=disable doc.pdf plain.pdf    # readable objects
pdftotext -layout doc.pdf - | less                # text under black boxes (bad redaction) is still extractable
pdfimages -all doc.pdf img/                       # images with their own EXIF
```
**Pitfalls:** "Redactions" that are just black rectangles leave text extractable. Each incremental update appends objects; truncating at an earlier `%%EOF` gives the previous version. Producer strings reveal software (e.g., "Microsoft Word for Microsoft 365", "LibreOffice 7.x", "Canva") useful for persona profiling.
**Sources:** https://blog.didierstevens.com/programs/pdf-tools/ , https://viperone.gitbook.io/pentest-everything/everything/everything-osint/metadata-osint

## Office documents (docx/xlsx/pptx are ZIPs)
**When you see:** .docx, .xlsx, .pptx, .odt; "the author left something behind".
**Try:** Unzip and read the XML parts. Look at `docProps/core.xml` (creator, lastModifiedBy, created/modified, title, subject, keywords, description), `docProps/app.xml` (Company, Template, Application, TotalTime), `docProps/custom.xml`, `word/comments.xml`, tracked changes (`<w:ins>`/`<w:del>` with `w:author`), `word/settings.xml` (rsid revision IDs), hidden text (`<w:vanish/>`), `xl/worksheets` (hidden sheets `state="hidden"`/`veryHidden`), `ppt/notesSlides` (speaker notes), `customXml/`, embedded media in `word/media/` with their own EXIF, and external links/templates (`_rels/*.rels` with Target URLs or UNC paths revealing usernames like `C:\Users\jdoe\`).
```bash
mkdir x && cd x && unzip -o ../file.docx
cat docProps/core.xml docProps/app.xml | xmllint --format -
grep -rhoE 'w:author="[^"]+"' word/ | sort | uniq -c
grep -rE 'Target="[^"]+"' --include=*.rels .
grep -rl 'vanish' word/ ; grep -l 'state="hidden"\|veryHidden' xl/workbook.xml
exiftool ../file.docx
```
Legacy OLE (.doc/.xls/.ppt/.msg): `olemeta`, `oleid`, `olevba` (macros often contain strings/URLs).
```bash
pip install oletools ; olemeta file.doc ; olevba file.xls
```
**Pitfalls:** ExifTool shows core properties but not tracked changes/comments/hidden sheets. Very hidden sheets do not show in Excel UI at all. NCC Group's MetadataPlus covers extra Office sources.
**Sources:** https://dipsylala.github.io/PentestingNotes/reconnaissance/metadata-extraction , https://www.nccgroup.com/research/new-sources-of-microsoft-office-metadata-tool-release-metadataplus/ , https://github.com/decalage2/oletools

## Bulk document harvesting from a domain (metagoofil, FOCA)
**When you see:** "The organisation's public documents leak usernames/software/printers".
**Try:** Find documents via dorks (`site:example.com ext:pdf`), download, then batch-extract metadata.
```bash
metagoofil -d example.com -t pdf,docx,xlsx -l 100 -o docs/ -w     # opsdisk/metagoofil (uses Google, may be blocked)
exiftool -r docs/ | grep -iE 'Author|Creator|Last Modified By|Producer|Company|Template' | sort | uniq -c | sort -rn
```
FOCA (Windows GUI, ElevenPaths) does search + download + metadata + network mapping.
**Pitfalls:** Search engines throttle automated dorking; do it manually if blocked. Don't hammer target sites.
**Sources:** https://github.com/opsdisk/metagoofil , https://viperone.gitbook.io/pentest-everything/everything/everything-osint/metadata-osint

## Video and audio metadata
**When you see:** MP4/MOV/MKV/MP3/M4A files, phone videos (iPhone MOV often has GPS in QuickTime keys).
**Try:**
```bash
exiftool -ee -G3 -a video.mov            # -ee extracts embedded per-frame data (GPS tracks from dashcams/drones/GoPro)
ffprobe -hide_banner -show_format -show_streams video.mp4
mediainfo video.mp4
exiftool -Keys:GPSCoordinates -Keys:CreationDate -Keys:Make -Keys:Model video.mov
exiftool -ID3:all song.mp3               # title, artist, comment, lyrics, cover art (APIC)
```
**Pitfalls:** QuickTime `CreateDate` is often UTC, while `Keys:CreationDate` has the local offset. Drone (DJI) videos embed telemetry in subtitle tracks (`.srt` style): extract with `ffmpeg -i v.mp4 -map 0:s:0 out.srt`.
**Sources:** https://exiftool.org/

## PNG/GIF/WebP/HEIC specific metadata
**When you see:** PNG screenshots, HEIC from iPhones, WebP from websites.
**Try:** PNG `tEXt/zTXt/iTXt` chunks (Comment, Author, Software, sometimes full XMP), `eXIf` chunk; HEIC carries full EXIF+GPS; WebP can hold EXIF/XMP chunks; GIF comment extensions.
```bash
exiftool -a -G1 shot.png ; pngcheck -t -7 shot.png     # print text chunks
heif-convert in.heic out.jpg  # keep exif with exiftool -tagsfromfile in.heic out.jpg
```
**Pitfalls:** Screenshots carry device/software tags (e.g., "Screenshot" UserComment on iOS, Windows Snipping tool none) but not GPS. Overlaps with steganography (see stego notes) when data is in pixels, not metadata.
**Sources:** https://exiftool.org/

## GPX/KML/KMZ and location files
**When you see:** `.gpx`, `.kml`, `.kmz`, `.geojson` attachments, fitness exports.
**Try:** Open in Google Earth Pro / geojson.io / gpx.studio; KMZ is a ZIP containing doc.kml plus images; look for `<name>`, `<description>`, waypoints, and timestamps; plot the track: shapes can spell letters (flag drawn on the map!).
```bash
unzip -o file.kmz -d kmz/ ; grep -E '<name>|<description>|<coordinates>' -A1 kmz/doc.kml
gpsbabel -i gpx -f track.gpx -o kml -F track.kml
```
**Pitfalls:** Coordinates in KML are `lon,lat,alt` order.
**Sources:** https://exiftool.org/

## Metadata as timeline evidence
**When you see:** "When was this created", inconsistent dates, need to prove a document was backdated.
**Try:** Compare CreateDate/ModifyDate/MetadataDate, filesystem times inside archives (`unzip -l`, `7z l -slt`), ZIP entry timestamps, PDF `/CreationDate (D:20240115093000+08'00')` format with timezone, Office `TotalTime` editing minutes.
```bash
7z l -slt archive.zip | grep -E 'Path|Modified'
```
**Pitfalls:** ZIP times have no timezone (local time of the zipping machine) and 2-second resolution.
**Sources:** https://exiftool.org/
