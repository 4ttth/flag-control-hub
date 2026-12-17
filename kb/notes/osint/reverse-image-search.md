---
title: Reverse Image Search (Google Lens, Yandex, Bing, TinEye, face and video search)
category: osint
tags: [reverse image search, google lens, yandex images, bing visual search, tineye, baidu, search by image, crop, similar images, face search, pimeyes, facecheck, invid, weverify, keyframes, image source, original image, perceptual hash, phash, sauceNAO, anime source, product identification, logo search]
sources: [https://www.bellingcat.com/resources/how-tos/2019/12/26/guide-to-using-reverse-image-search-for-investigations/, https://bellingcat.gitbook.io/toolkit/more/all-tools/search-by-image, https://www.snopes.com//articles/400681/how-to-perform-reverse-image-searches/, https://citizenevidence.org/2020/01/29/how-to-use-reverse-image-search-for-human-rights-investigations/, https://research.securitum.com/?p=1722, https://www.domaintools.com/blog/a-brief-comparison-of-reverse-image-searching-platforms, https://ctftime.org/writeup/40679]
---
# Reverse Image Search

## Engine strengths cheat sheet
**When you see:** Any photo in an OSINT challenge (landmark, product, person-less scene, logo, artwork, screenshot).
**Try:** Run ALL engines; each has a different index.
- **Yandex Images**: historically best for places/buildings, faces and near-duplicates, strong for Eastern Europe/Russia; good at "similar images" of scenery.
- **Google Lens**: best at object/product/landmark identification and text in images; desktop Chrome lets you drag a selection box; tends to show visually similar shopping results.
- **Bing Visual Search**: has a built-in crop box; good for landmarks and exact-match pages; different index from Google.
- **TinEye**: exact/near-exact duplicates only; sort by "Oldest" to find the original upload; good for tracing first appearance and edited copies.
- **Baidu Images / Sogou / Naver**: for Chinese/Korean content.
- **SauceNAO / IQDB / trace.moe**: anime/art/manga source and anime scene identification.
```text
https://yandex.com/images/   (camera icon)
https://lens.google.com/   (or images.google.com camera icon)
https://www.bing.com/visualsearch
https://tineye.com/   (sort: Oldest / Most changed / Biggest image)
https://graph.baidu.com/   https://saucenao.com/   https://trace.moe/
```
**Pitfalls:** Google once failed even on Street View images in Bellingcat tests; never stop at one engine. Results depend on your IP region: a VPN to another country can surface local results.
**Sources:** https://www.bellingcat.com/resources/how-tos/2019/12/26/guide-to-using-reverse-image-search-for-investigations/ , https://research.securitum.com/?p=1722

## Crop, flip, and isolate the distinctive part
**When you see:** The full image returns generic results ("beach", "street"); the useful clue is small (a sign, a building top, a statue, a logo on a shirt).
**Try:** Crop tightly around one distinctive object at a time and search each crop. Remove borders/watermarks/UI overlays (screenshots of Instagram/TikTok). Mirror the image (people often post mirrored selfies). Increase contrast or upscale small crops. Try a screenshot of the area if upload fails.
```bash
convert in.jpg -crop 400x300+820+150 crop1.jpg        # ImageMagick crop WxH+X+Y
convert in.jpg -flop mirrored.jpg                      # horizontal flip
convert in.jpg -resize 300% -sharpen 0x1 big.jpg
```
**Pitfalls:** Over-tight crops lose context; try multiple crop sizes.
**Sources:** https://www.snopes.com//articles/400681/how-to-perform-reverse-image-searches/

## Adding keywords to image search
**When you see:** Visual results are close but not exact.
**Try:** Google Lens "Add to your search" text box: add a country/city or descriptive words ("church Pampanga", "mall Philippines"). In Yandex, after results, use the text tags it suggests. Search the matching page titles with dorks.
**Pitfalls:** Wrong keyword assumptions bias results; try with and without.
**Sources:** https://citizenevidence.org/2020/01/29/how-to-use-reverse-image-search-for-human-rights-investigations/

## Finding the original/first upload and higher resolution
**When you see:** "Who took this photo", "when was it first posted", "find the original uploader", or you need full-res for EXIF/zoom.
**Try:** TinEye sorted by Oldest; Google Lens "Find image source" / "Exact matches"; Bing "Pages with this image"; check Flickr/500px/Wikimedia Commons (often keep EXIF + license + author + date); Wikimedia file pages show camera EXIF and coordinates.
```text
https://commons.wikimedia.org/w/index.php?search=<keywords>&title=Special:MediaSearch&type=image
https://www.flickr.com/search/?text=<keywords>   (then Map view / EXIF in "Show EXIF")
```
**Pitfalls:** Search engines show re-uploads first; the oldest indexed copy is not always the original. Compare resolution: the original is usually the largest.
**Sources:** https://www.bellingcat.com/resources/how-tos/2019/12/26/guide-to-using-reverse-image-search-for-investigations/

## Search-by-image browser extensions and automation
**When you see:** You'll do many searches; want one-click search on every engine.
**Try:** "Search by Image" extension (Firefox/Chrome; dessant) sends an image to dozens of engines at once; InVID-WeVerify plugin for video keyframes + multi-engine search + forensic filters; RevEye extension.
```text
https://github.com/dessant/search-by-image
https://www.invid-project.eu/tools-and-services/invid-verification-plugin/
```
**Pitfalls:** Install before the competition; extensions may need permissions.
**Sources:** https://bellingcat.gitbook.io/toolkit/more/all-tools/search-by-image

## Video reverse search (keyframes)
**When you see:** A video clip; need its source or location.
**Try:** Extract keyframes (InVID "Keyframes" or ffmpeg), reverse search each; also search distinctive audio/subtitle text; check YouTube thumbnails (`i.ytimg.com/vi/<id>/hqdefault.jpg`) via image search.
```bash
ffmpeg -i clip.mp4 -vf "select=eq(pict_type\,I)" -vsync vfr kf_%03d.png   # I-frames
```
**Pitfalls:** First and last frames often contain logos/watermarks that identify the uploader channel.
**Sources:** https://citizenevidence.org/2020/01/29/how-to-use-reverse-image-search-for-human-rights-investigations/

## Face search engines (use with care)
**When you see:** A CTF persona's face photo that must be matched to another profile (the challenge explicitly built this way).
**Try:** Yandex and Bing sometimes match faces; dedicated engines (PimEyes, FaceCheck.ID) exist but are paid/ethically sensitive. In CTFs, the intended route is usually a reverse search of the exact same photo reused across the persona's accounts.
**Pitfalls:** Never use face search on real private people outside the challenge scope. Many CTF personas use AI-generated faces which return nothing; look for other clues instead.
**Sources:** https://ctftime.org/writeup/40679 , https://www.domaintools.com/blog/a-brief-comparison-of-reverse-image-searching-platforms

## Product, logo, plant and object identification
**When you see:** You must name a product/brand/car model/plant species/aircraft/ship type from a photo.
**Try:** Google Lens (shopping results), Yandex "similar", brand logo dorks; car model: compare grille/lights; plants/animals: compare with Wikipedia/field-guide photos (automatic species identifiers and AI geolocators like GeoSpy may count as AI tools under the competition rules, so avoid them); aircraft: registration letters on fuselage -> flight tracking (see transport-tracking.md).
**Pitfalls:** Product images get reused by many shops; look for the manufacturer's page.
**Sources:** https://www.snopes.com//articles/400681/how-to-perform-reverse-image-searches/

## Comparing two images (same photo? edited?)
**When you see:** Need to prove two images are the same, or find the edited region.
**Try:** Perceptual hash distance (imagehash), visual diff in ImageMagick, Error Level Analysis (FotoForensics), and metadata comparison.
```bash
compare a.jpg b.jpg -compose src diff.png
python3 -c "import imagehash as h,PIL.Image as I;print(h.phash(I.open('a.jpg'))-h.phash(I.open('b.jpg')))"
# https://fotoforensics.com/  (ELA, metadata, hidden pixels)
```
**Pitfalls:** Recompression changes ELA; it is a hint, not proof.
**Sources:** https://www.domaintools.com/blog/a-brief-comparison-of-reverse-image-searching-platforms
