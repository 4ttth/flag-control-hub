---
title: Disk images, partitions and file carving
category: forensics
tags: disk image e01 dd raw vmdk vhd qcow2 mmls fls icat istat tsk_recover sleuthkit autopsy mount loop losetup ewfmount photorec testdisk foremost scalpel bulk_extractor ntfs mft deleted files ext4 debugfs extundelete
sources: https://wiki.sleuthkit.org/index.php?title=TSK_Tool_Overview, https://book.hacktricks.wiki/en/generic-methodologies-and-resources/basic-forensic-methodology/partitions-file-systems-carving/index.html, https://www.cgsecurity.org/wiki/PhotoRec, https://github.com/simsong/bulk_extractor, https://github.com/libyal/libewf
author: researcher
---

# Disk images, partitions and file carving

## Identify the image and its partitions
**When you see:** `.dd`, `.img`, `.raw`, `.E01`, `.vmdk`, `.vhd(x)`, `.qcow2`, or "a USB drive image".
**Try:**
```bash
file disk.img; fdisk -l disk.img          # partition table + start sectors
mmls disk.img                              # Sleuth Kit view; note the start sector of each partition
ewfinfo disk.E01; ewfmount disk.E01 /mnt/ewf   # E01 -> /mnt/ewf/ewf1 raw device
qemu-img convert -O raw disk.vmdk disk.raw     # VMDK/VHD/QCOW2 to raw
```
**Pitfalls:** offsets in TSK tools are in sectors (`-o 2048`), `mount` needs bytes (`offset=$((2048*512))`).

## Mount read-only
```bash
sudo mount -o ro,loop,offset=$((2048*512)) disk.img /mnt/p1
sudo losetup -Pf --show disk.img   # creates /dev/loopNp1, p2...; then mount -o ro /dev/loop0p1 /mnt/p1
sudo mount -o ro,norecovery /dev/loop0p1 /mnt/p1   # ext4/xfs with a dirty journal
```
BitLocker: `dislocker -V /dev/loop0p2 -u<password> -- /mnt/bl` (or `-p<recovery key>`). LUKS: `cryptsetup open /dev/loop0p2 x`.

## Sleuth Kit: list, recover, read deleted files
**When you see:** "the file was deleted", "recover the document".
**Try:**
```bash
fls -r -o 2048 disk.img | less          # '*' marks deleted entries; inode in the middle column
fls -r -d -o 2048 disk.img              # only deleted
icat -o 2048 disk.img 1234 > out.bin     # extract by inode / MFT entry
istat -o 2048 disk.img 1234              # timestamps, size, data runs
tsk_recover -e -o 2048 disk.img outdir/  # dump everything incl. deleted
fls -r -m / -o 2048 disk.img > body; mactime -b body -d > timeline.csv   # timeline
```
NTFS alternate data streams show as `file:stream` in `fls`; extract with `icat disk.img 1234-128-4`.
**Pitfalls:** small NTFS files live inside the MFT record itself (resident), carving won't find them but `icat` will.

## Carving (no file system, or overwritten metadata)
```bash
photorec /log /d out/ disk.img          # interactive; best general carver, many formats
foremost -i disk.img -o out/ -t all
scalpel -c /etc/scalpel/scalpel.conf -o out/ disk.img   # uncomment the types you want first
bulk_extractor -o be_out disk.img        # emails, URLs, CC numbers, zip parts, pcaps -> text reports
strings -a -t d disk.img | grep -i 'flag\|ctf{'   # offset in decimal, then dd skip=
dd if=disk.img of=chunk.bin bs=1 skip=<offset> count=<len>
```
**Pitfalls:** fragmented files carve broken; JPEGs often still partially open. Try `testdisk` to rebuild a deleted partition table before carving.

## ext4 specifics
```bash
debugfs -R 'ls -d /home/user' disk.img   # -d shows deleted names
extundelete disk.img --restore-all        # or ext4magic
cat /mnt/p1/home/*/.bash_history          # always check shell history, .viminfo, .lesshst
```

## GUI option: Autopsy
Create case → add data source (image) → let ingest modules run (keyword search, recent activity, EXIF, web artifacts). The "Deleted Files", "Web History", "EXIF" and "Keyword Hits" trees answer most beginner disk questions quickly.
