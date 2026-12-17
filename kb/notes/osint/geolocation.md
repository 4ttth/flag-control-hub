---
title: Image Geolocation (GeoGuessr-style, GEOINT)
category: osint
tags: [geolocation, geoint, geoguessr, where was this photo taken, coordinates, plus code, what3words, overpass turbo, openstreetmap, bellingcat osm search, suncalc, shadow, chronolocation, peakvisor, street view, google earth, bollards, utility poles, license plates, road markings, driving side, signage, landmark, skyline, satellite imagery, sentinel, triangulation]
sources: [https://www.bellingcat.com/resources/2020/12/03/using-the-sun-and-the-shadows-for-geolocation/, https://bellingcat.com/resources/2021/05/18/unsure-when-a-video-or-photo-was-taken-how-to-tell-by-measuring-the-length-of-shadows, https://bellingcat.com/resources/2024/08/22/shadow-geolocate-geolocation-locate-image-tool-open-source-bellingcat-measure, https://www.bellingcat.com/resources/how-tos/2023/05/08/finding-geolocation-leads-with-bellingcats-openstreetmap-search-tool/, https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_API_by_Example, https://dev.overpass-api.de/overpass-doc/en/full_data/polygon.html, https://geohints.com/, https://www.plonkit.net/guide, https://geometas.com/metas/countries/philippines, https://cornell-cybersecurity-club.github.io/2026/02/18/osint-1.html, https://ctftime.org/writeup/38388]
---
# Image Geolocation (GeoGuessr-style, GEOINT)

## Geolocation workflow (start here)
**When you see:** "Where was this photo taken?", flag format like `flag{lat,lon}` / `flag{City_Name}` / `flag{street_name}` / `flag{plus_code}`, a single photo or video frame with no text.
**Try:**
1. Run `exiftool` first (GPS tags solve many easy ones; see metadata.md).
2. Reverse image search the full image AND crops of distinctive parts (Google Lens, Yandex, Bing, TinEye; see reverse-image-search.md).
3. List every clue in writing: script/language, phone numbers, domains, shop names, brand chains, car plates, driving side, road markings, bollards, poles, signs, vegetation, architecture, terrain, sun position, weather, clothing.
4. Narrow to country, then region, then town using the clue hierarchy (text > unique landmark > infrastructure > nature).
5. Search the exact business names or text on Google Maps; use Overpass Turbo / Bellingcat OSM Search when you know combinations of features.
6. Confirm by matching Street View / Mapillary from the same angle (line up 2-3 fixed objects).
7. Read the flag format carefully: decimal places, rounding vs truncation, lat/long order, building name vs street.
```text
Google Maps URL anatomy: https://www.google.com/maps/@14.5995,120.9842,17z
Street View: .../@14.5995,120.9842,3a,75y,90h,80t/...  (3a = street view, 75y = FOV, 90h = heading, 80t = tilt)
```
**Pitfalls:** "Where the photo was taken from" vs "what the photo shows" differ (camera position vs subject). Google personalises results by your location: try a private window / different region. Imagery age matters: buildings change; use Street View time machine and Google Earth historical imagery.
**Sources:** https://cornell-cybersecurity-club.github.io/2026/02/18/osint-1.html , https://ctftime.org/writeup/38388

## Country-level clues (GeoGuessr "metas")
**When you see:** No readable text, only road/landscape.
**Try:** Check in this order and look the clue up on GeoHints / Plonkit / GeoMetas:
- Driving side (left: PH is RIGHT-hand traffic; left-hand: Japan, UK, Australia, Indonesia, Malaysia, Thailand, Singapore, HK).
- Plate shape/color (EU blue strip, yellow rear plates UK/NL, PH white with black text, yellow for public utility vehicles).
- Road line colors (outer yellow vs white, dashed vs solid).
- Bollards (each European country has distinct roadside posts), chevrons, guardrails.
- Utility poles (wood vs concrete, crossarm style, transformer style).
- Script/alphabet, diacritics (e.g., Tagalog uses "ng", "sa", "Barangay", "Brgy.").
- Domain on signs (`.ph`, `.com.ph`, `.gov.ph`), phone formats (+63, 09xx).
- Vegetation/soil, sun position (sun in north half of sky = southern hemisphere, at noon).
- Street View car generation/camera artifacts, blur, follow car, snorkel antenna (country-specific in GeoGuessr).
```text
https://geohints.com/            (bollards, signs, poles, plates, scripts by country)
https://www.plonkit.net/guide    (per-country guides)
https://geometas.com/metas/countries/philippines
https://geotips.net/asia/
```
**Pitfalls:** Metas based on Google car quirks only apply to official Street View, not to user photos. Infrastructure evolves; older photos may show different plates.
**Sources:** https://geohints.com/ , https://www.plonkit.net/guide , https://geometas.com/metas/countries/philippines

## Text in the image (signs, shops, phone numbers)
**When you see:** Any readable text, even partial: store sign, banner, tarpaulin, jeepney route board, plate, graffiti, street sign.
**Try:** Transcribe exactly; search with quotes plus a candidate area. Use OCR (Google Lens text mode, `tesseract`) and translate. Phone numbers carry area codes (PH landline 02 = Metro Manila; mobile 09xx = no location). Shop chains: look up branch locator pages. Use Google Maps search "business name" then filter by the area.
```bash
tesseract image.png out -l eng+fil
# Google Maps search with area constraint:
#   "Aling Nena Sari-Sari Store" Angeles City
```
**Pitfalls:** Partial words: use wildcards in Google (`"san * street"`). Many small businesses are only on Facebook pages, not maps; search Facebook for the name too.
**Sources:** https://cornell-cybersecurity-club.github.io/2026/02/18/osint-1.html

## Overpass Turbo (query OpenStreetMap for feature combinations)
**When you see:** You know "a church next to a petrol station within 100 m of a river", "a roundabout near a McDonald's", "a street named X near a school", or a road with a specific name in an unknown city.
**Try:** Write Overpass QL at overpass-turbo.eu. Use `{{bbox}}` (current map view) or an area by name. The wizard converts plain phrases like `amenity=fuel in Pampanga` into QL.
```text
// 1) all fuel stations within 100 m of a place of worship, in the current view
[out:json][timeout:60];
nwr[amenity=place_of_worship]({{bbox}})->.church;
nwr[amenity=fuel](around.church:100);
out center;

// 2) named search inside an administrative area
[out:json][timeout:90];
area["name"="Pampanga"]["admin_level"="4"]->.a;
nwr["name"~"Jollibee",i](area.a);
out center;

// 3) bridges over a river near railway
[out:json];
way[bridge=yes]({{bbox}})->.b;
way[railway=rail](around.b:50);
out geom;

// 4) radius around coordinates
nwr(around:200,15.1450,120.5887)[shop];
out center;
```
Common tags: `amenity=place_of_worship|fuel|school|hospital|bank|fast_food`, `shop=convenience`, `highway=bus_stop|traffic_signals|motorway`, `man_made=water_tower|tower|lighthouse`, `power=tower|line`, `leisure=stadium|park`, `natural=peak`, `brand=...`, `name~"regex",i`.
**Pitfalls:** Large areas time out: shrink the bbox or raise `[timeout:]`. OSM coverage in rural Philippines can be incomplete (missing names/shops), so absence is not proof. Use `nwr` (node+way+relation) not just `node`, buildings are ways.
**Sources:** https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_API_by_Example , https://dev.overpass-api.de/overpass-doc/en/full_data/polygon.html

## Bellingcat OpenStreetMap Search (no-code Overpass)
**When you see:** Same as Overpass but you want a GUI: pick 2-3 features and a max distance between them.
**Try:** osm-search.bellingcat.com: pick presets (e.g., "church", "bridge", "pharmacy") or custom OSM key/value, set distance and search area, then review result pins one by one in satellite view.
```text
https://osm-search.bellingcat.com/
https://github.com/bellingcat/osm-search
```
**Pitfalls:** Database snapshot can be months old; very new buildings or shops may be missing.
**Sources:** https://www.bellingcat.com/resources/how-tos/2023/05/08/finding-geolocation-leads-with-bellingcats-openstreetmap-search-tool/

## Sun and shadows (direction, time, hemisphere, SunCalc, ShadowFinder)
**When you see:** Visible shadows, the challenge asks "what time was this taken" (chronolocation), or you must decide between two candidate locations.
**Try:** Measure the ratio of object height to shadow length; in SunCalc set the location/date, set object height, and slide the time until the shadow length/direction matches. Shadows pointing roughly south at noon means northern hemisphere outside the tropics (in the tropics like the Philippines the noon sun can be north or south depending on season). Bellingcat ShadowFinder takes height, shadow length and a UTC time and outputs a band of possible locations on a map.
```text
https://www.suncalc.org/#/14.5995,120.9842,17/2024.06.21/12:00/1/3
# format: #/lat,lon,zoom/YYYY.MM.DD/HH:MM/objectHeight/mapType
pip install shadowfinder   # bellingcat/ShadowFinder (Colab notebook also available)
```
**Pitfalls:** The same shadow length happens twice a day (morning and afternoon); use direction to disambiguate. Perspective/oblique camera angles distort lengths. Avoid trees and sloped ground. Times are local; watch for DST (PH has none, UTC+8).
**Sources:** https://www.bellingcat.com/resources/2020/12/03/using-the-sun-and-the-shadows-for-geolocation/ , https://bellingcat.com/resources/2021/05/18/unsure-when-a-video-or-photo-was-taken-how-to-tell-by-measuring-the-length-of-shadows , https://bellingcat.com/resources/2024/08/22/shadow-geolocate-geolocation-locate-image-tool-open-source-bellingcat-measure

## Mountains, skylines and terrain matching (PeakVisor, Google Earth 3D)
**When you see:** Mountain ridgeline, volcano silhouette (e.g., Mt. Arayat, Mt. Pinatubo, Mayon in PH), coastline, island shapes.
**Try:** Use PeakVisor (web/app) which renders labelled panoramas from any point; compare ridge profiles. In Google Earth (web or Pro), tilt to ground level at candidate spots and compare the horizon. For islands/coastlines, compare outlines on satellite maps.
```text
https://peakvisor.com/  (3D panorama with peak labels)
https://earth.google.com/web/  (3D, ground-level view)
https://www.heywhatsthat.com/   (computes visible horizon/panorama from a point)
```
**Pitfalls:** Focal length/zoom compresses mountains; match relative peak positions rather than heights. Haze hides distant ridges.
**Sources:** https://www.bellingcat.com/resources/how-tos/2023/05/08/finding-geolocation-leads-with-bellingcats-openstreetmap-search-tool/

## Satellite and historical imagery (Google Earth Pro, Sentinel, Esri Wayback)
**When you see:** "When was this building built", "what was here in 2015", construction progress, a field/road layout only visible from above, aerial or drone photo.
**Try:** Google Earth Pro (desktop) has the Historical Imagery slider (clock icon). Esri World Imagery Wayback offers dated versions of Esri basemap. Sentinel Hub EO Browser / Copernicus Browser give free 10 m imagery every few days since 2015; Landsat for older.
```text
Google Earth Pro: View > Historical Imagery
https://livingatlas.arcgis.com/wayback/
https://browser.dataspace.copernicus.eu/
https://apps.sentinel-hub.com/eo-browser/
https://www.bing.com/maps (aerial, different date than Google)
```
**Pitfalls:** Different providers have different capture dates; compare all. Sentinel resolution is too coarse for small objects.
**Sources:** https://www.bellingcat.com/resources/how-tos/2023/05/08/finding-geolocation-leads-with-bellingcats-openstreetmap-search-tool/

## Coordinate formats and conversions (DMS, decimal, plus codes, what3words, MGRS, geohash)
**When you see:** Strings like `14°35'58.2"N 120°58'59.1"E`, `7Q63HXRM+XX`, `///word.word.word`, `51PTS...` (MGRS), `wdw4...` (geohash), or a flag that needs specific precision.
**Try:**
```text
DMS -> decimal: deg + min/60 + sec/3600 ; S and W are negative
Plus code (Open Location Code): paste into Google Maps search; full code e.g. 7Q63HXRM+XX, short code needs a locality ("HXRM+XX Manila")
what3words: https://what3words.com/word.word.word (3 m squares)
MGRS/UTM: convert at https://www.earthpoint.us/convert.aspx or with `pip install mgrs`
geohash: python -c "import pygeohash as g; print(g.decode('wdw4f...'))"
```
**Pitfalls:** Google Maps right-click copies `lat, lon` with ~5-7 decimals; flags may want 3 or 4 decimals (check rounding instruction). Some tools output `lon,lat` (GeoJSON order).
**Sources:** https://wiki.openstreetmap.org/wiki/Overpass_API/Overpass_API_by_Example

## Street-level imagery beyond Google (Mapillary, KartaView, Apple Look Around, Yandex/Naver)
**When you see:** Google Street View has no coverage of the road (common in rural PH), or the photo looks dashcam-like.
**Try:** Mapillary (crowd-sourced, has object detections like traffic signs you can filter on the map), KartaView, Apple Look Around (Apple Maps web/device), Bing Streetside, Yandex Panoramas (Russia/ex-USSR), Naver/Kakao (Korea), Baidu (China).
```text
https://www.mapillary.com/app/?lat=14.59&lng=120.98&z=15
https://kartaview.org/map
```
**Pitfalls:** Mapillary filters let you show only images containing e.g. specific sign classes: very handy to find a sign seen in the photo.
**Sources:** https://www.mapillary.com/app/

## Video geolocation and frame extraction
**When you see:** MP4/YouTube/TikTok clip, the clue appears for a moment.
**Try:** Extract frames, pick the sharpest ones with text/landmarks, then reverse search each. Check YouTube description, chapters and comments for location. InVID/WeVerify plugin extracts keyframes and does reverse searches.
```bash
ffmpeg -i clip.mp4 -vf fps=1 frames/f_%04d.png          # one frame per second
ffmpeg -i clip.mp4 -vf "select=gt(scene\,0.3)" -vsync vfr frames/s_%03d.png   # scene changes
yt-dlp --write-info-json --write-thumbnail --skip-download URL   # metadata, upload date
```
**Pitfalls:** Reuploaded videos lose metadata; search for the oldest copy. Audio (announcements, language, jeepney barker calls) can also locate.
**Sources:** https://cornell-cybersecurity-club.github.io/2026/02/18/osint-1.html

## Triangulation / trilateration from multiple clues
**When you see:** Challenge gives distances ("3 km from X, 5 km from Y") or bearings, or a photo shows two landmarks with known positions.
**Try:** Draw circles/lines on a map: use mapdevelopers.com "draw a circle", Google Earth Pro ruler, or geojson.io; intersection gives the position. For bearings, measure angle between landmarks in the photo and match with map lines.
```text
https://www.mapdevelopers.com/draw-circle-tool.php
https://geojson.io/
https://www.freemaptools.com/radius-around-point.htm
```
**Pitfalls:** Earth curvature negligible at city scale; do not overthink. Verify with Street View. Measured trilateration beats eyeballing, but imagery age can shift landmarks.
**Sources:** https://www.freemaptools.com/radius-around-point.htm , https://geojson.io/

## Worked example: EXIF GPS + title hint (DownUnderCTF 2024 "offtheramp")
**When you see:** Photo of a place plus a punny title; flag wants a place name not coordinates.
**Try:** exiftool reveals GPSLatitude/GPSLongitude in DMS; convert to decimal, open in Google Maps, confirm scenery (water, car park), then use the challenge title word ("ramp") to pick the exact named feature (a boat ramp) for the flag text.
```bash
exiftool -n -GPSLatitude -GPSLongitude photo.jpg   # -n prints decimal directly
```
**Pitfalls:** Flag often needs the official OSM/Google name of the feature, lowercased with underscores.
**Sources:** https://ctftime.org/writeup/39333
