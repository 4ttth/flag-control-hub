---
title: Philippines-Specific OSINT Reference (geolocation clues, public data, codes)
category: osint
tags: [philippines, ph, pinoy, filipino, tagalog, kapampangan, ilocano, cebuano, region 3, central luzon, pampanga, angeles city, clark, bulacan, bataan, tarlac, zambales, nueva ecija, aurora, psgc, barangay, zip code, phlpost, area code, +63, 09xx prefix, globe, smart, dito, lto plate, jeepney, tricycle, kilometer post, km 0, dpwh, namria geoportal, dti bnrs, sec check, foi.gov.ph, data.gov.ph, gov.ph, hack4gov, hackforgov, dict, cert-ph]
sources: [https://psa.gov.ph/classification/psgc, https://en.wikipedia.org/wiki/Philippine_Standard_Geographic_Code, https://en.wikipedia.org/wiki/Telephone_numbers_in_the_Philippines, https://filipiknow.net/list-of-mobile-number-prefixes/, https://www.github.com/0xbitx/PH_Mobile_Number_Prefixes, https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_the_Philippines, https://dfa.gov.ph/dfa-news/dfa-releasesupdate/31451-dfa-and-lto-launch-new-diplomatic-license-plates, https://www.topgear.com.ph/features/feature-articles/explainer-how-to-decode-kilometer-posts-on-philippine-roads-a4682-20250626-lfrm, https://www.dpwh.gov.ph/DPWH/sites/default/files/issuances/DO_031_S2019.pdf, https://mb.com.ph/2024/9/25/kilometer-0-where-all-philippine-roads-begin, https://geometas.com/metas/countries/philippines, https://geotips.net/asia/, https://www.geoportal.gov.ph/, https://phlpost.gov.ph/zip-code-locator/, https://bnrs.dti.gov.ph/, https://atlasofpopulartransport.mit.edu/manila, https://mb.com.ph/2019/10/04/migration-to-8-digit-landline-number-starts-october-6]
---
# Philippines-Specific OSINT Reference

## Recognising the Philippines in a photo
**When you see:** Tropical scenery, right-hand traffic, English + Tagalog/regional language signs, jeepneys, tricycles, sari-sari stores, tarpaulin banners, basketball hoops on the street.
**Try:** Confirm with country clues:
- **Traffic:** drives on the RIGHT (unlike neighbours Malaysia, Indonesia, Thailand, Singapore, Hong Kong, Japan which drive left).
- **Plates:** white with black text for private (LLL-DDDD for cars), yellow background for public utility vehicles (jeepneys, buses, taxis), red text = government, green = electric/hybrid, blue = diplomatic.
- **Poles:** mostly wooden "crucifix"-style or concrete poles with dense tangled cables.
- **Roads:** concrete roads, mainly white markings, sometimes yellow centre lines; European-style warning signs (red-bordered triangles).
- **Language:** Tagalog/Filipino words ("Bawal", "Mag-ingat", "Barangay/Brgy.", "Purok", "Sitio", "Maligayang Pagdating", "Salamat", "Tindahan"), Kapampangan in Pampanga/Tarlac ("Mayap a abak"), Cebuano/Bisaya in Visayas/Mindanao ("Maayong pag-abot"), Ilocano in the north ("Naimbag nga isasangpet").
- **Brands:** Jollibee, Mang Inasal, Chowking, Greenwich, Puregold, SM, Robinsons, Mercury Drug, 7-Eleven, Alfamart, Petron, Phoenix, Seaoil, Cleanfuel, Caltex, Shell, Palawan Pawnshop, Cebuana Lhuillier, M Lhuillier, LBC.
- **Infrastructure:** yellow-and-white DPWH kilometer posts; barangay halls with names painted; "Welcome to [Municipality]" arches at town borders; election tarpaulins with politicians' faces and LGU names.
**Pitfalls:** Many clues are shared with Latin America (Spanish place names, churches). Check driving side and plates.
**Sources:** https://geometas.com/metas/countries/philippines , https://geotips.net/asia/ , https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_the_Philippines

## DPWH kilometer posts (distance to KM 0 and next town)
**When you see:** Small concrete post, yellow/white, showing "KM 85" and a letter code with a number.
**Try:** Read: KM number = distance from the island/province's KM 0 reference; the letter(s) abbreviate the next town; small number = km to that town (e.g., "KM 100 / ST 35"). Luzon's KM 0 is at Rizal Park (Luneta), Manila, across from the Rizal Monument; other islands/provinces measure from their provincial capitol. Post on the right side of your travel direction = you are moving away from KM 0. Then use Google Maps/OSM along the national road to find where that km value falls (OSM sometimes tags `highway=milestone` with `distance=`).
```text
// Overpass: milestones on a road in view
[out:json];
node[highway=milestone]({{bbox}});
out;
```
**Pitfalls:** Older posts may be faded or use older reference points; road realignments change values slightly.
**Sources:** https://www.topgear.com.ph/features/feature-articles/explainer-how-to-decode-kilometer-posts-on-philippine-roads-a4682-20250626-lfrm , https://www.dpwh.gov.ph/DPWH/sites/default/files/issuances/DO_031_S2019.pdf , https://mb.com.ph/2024/9/25/kilometer-0-where-all-philippine-roads-begin

## Jeepneys, buses, tricycles and route signboards
**When you see:** A jeepney/modern PUV with route text ("CUBAO - QUIAPO", "ANGELES - MAGALANG", "DAU - MABALACAT"), a tricycle with a body number and TODA name, a bus with company livery.
**Try:** Route boards name both terminals: search "<A> - <B> jeepney route" and trace the corridor on Sakay.ph (Metro Manila) or OSM route relations. Tricycles carry a TODA (Tricycle Operators and Drivers Association) name, usually including a barangay or municipality, and often a municipal color scheme and body number. Bus liveries map to operators with known routes (e.g., Victory Liner to Pangasinan/Zambales/Baguio, Genesis/JoyBus to Bataan/Baguio, Five Star, Partas to Ilocos, Philippine Rabbit historically Central Luzon).
```text
https://www.sakay.ph/
Overpass: relation[route=share_taxi]({{bbox}}); out geom;   // OSM jeepney routes often tagged route=share_taxi or route=bus
```
**Pitfalls:** Angeles/Clark jeepneys use colour-coded routes; LGU tricycle colours are not documented centrally: search Facebook pages of the TODA or LGU.
**Sources:** https://atlasofpopulartransport.mit.edu/manila , https://www.sakay.ph/

## Vehicle plates (LTO formats and colours)
**When you see:** A readable plate.
**Try:** Private cars LLL-DDDD (black on white; older formats LLL-DDD); motorcycles DDD-LLL or L-DDD-LL style; PUV yellow background; government plates red text on white (with conflicting rules about post-2020 government vehicles); electric/hybrid green; diplomatic: blue numerals on white (new 7-digit numeric format since Dec 2022). Temporary/improvised plates follow the same colour scheme. Plate letter series historically indicated the registration region (first letter): use the Wikipedia table to map, then check for exceptions.
**Pitfalls:** Since the national plate standardisation, the first letter is a weaker regional indicator than in the old series. Never look up owners; just use format/region.
**Sources:** https://en.wikipedia.org/wiki/Vehicle_registration_plates_of_the_Philippines , https://dfa.gov.ph/dfa-news/dfa-releasesupdate/31451-dfa-and-lto-launch-new-diplomatic-license-plates

## Phone numbers: mobile prefixes and landline area codes
**When you see:** A number on a sign, business tarpaulin, Facebook page, flyer.
**Try:** Mobile: 11 digits `09XX-XXX-XXXX` / `+63 9XX XXX XXXX`; the 4-digit prefix gives the original network (e.g., Globe/TM 0905, 0915, 0917, 0926, 0927...; Smart/TNT 0908, 0918, 0919, 0920, 0921, 0928...; DITO 0895-0898, 0991-0994) but is NOT a location. Landline area codes ARE location: 02 Metro Manila (8-digit numbers since 6 Oct 2019, first digit 8 = PLDT, 7 = Globe), 042 Aurora/Quezon, 044 Bulacan & Nueva Ecija, 045 Pampanga & Tarlac, 047 Bataan & Zambales, 032 Metro Cebu, 033 Iloilo, 074 Baguio/Benguet, 082 Davao. Provincial landlines have 7-digit local numbers.
```bash
python3 -c "import phonenumbers as p;from phonenumbers import geocoder,carrier;n=p.parse('+63455551234');print(geocoder.description_for_number(n,'en'),carrier.name_for_number(n,'en'))"
```
**Pitfalls:** Mobile Number Portability (RA 11202) lets users keep numbers when switching networks. Prefix lists online disagree; verify with several.
**Sources:** https://en.wikipedia.org/wiki/Telephone_numbers_in_the_Philippines , https://filipiknow.net/list-of-mobile-number-prefixes/ , https://www.github.com/0xbitx/PH_Mobile_Number_Prefixes , https://mb.com.ph/2019/10/04/migration-to-8-digit-landline-number-starts-october-6

## PSGC codes (Philippine Standard Geographic Code)
**When you see:** 9- or 10-digit numeric codes in a dataset/flag ("1400100000", "0434040057"), "barangay code", "PSGC".
**Try:** PSA publishes the PSGC (quarterly updates) listing regions, provinces, cities/municipalities and barangays. 10-digit layout is commonly described as RR PPP MM BBB (region 2 digits, province 3, city/municipality 2, barangay 3); the older 9-digit "correspondence code" is RR PP MM BBB. Region 03 = Central Luzon; NCR = 13; CAR = 14; BARMM = 19.
```text
https://psa.gov.ph/classification/psgc
https://psa.gov.ph/classification/psgc/provinces/1900000000
R package `psgc` and npm packages mirror the tables (check date of release)
```
**Pitfalls:** Codes change when barangays/municipalities are created or merged (e.g., BARMM Special Geographic Area updates 2024); match the release date the challenge implies. Verify the segment layout against PSA's own documentation.
**Sources:** https://psa.gov.ph/classification/psgc , https://en.wikipedia.org/wiki/Philippine_Standard_Geographic_Code

## ZIP codes (PHLPost)
**When you see:** 4-digit numbers on addresses/envelopes (e.g., 2009 = Angeles City, 1000 = Ermita/Manila range starts at 1000s for Metro Manila).
**Try:** PHLPost ZIP code locator; FOI portal has an Excel list of ZIP codes; Wikipedia list by province. Metro Manila ZIPs are 0400-1800s range; Central Luzon 2000-2xxx and 3000s (Bulacan 30xx, Nueva Ecija 31xx).
```text
https://phlpost.gov.ph/zip-code-locator/
```
**Pitfalls:** ZIP codes are per municipality/district, not per barangay; not geocoded officially.
**Sources:** https://phlpost.gov.ph/zip-code-locator/

## Central Luzon (Region 3) landmarks and geography cheat sheet
**When you see:** Regional challenge flavor (HackForGov Region 3), Kapampangan text, volcanic landscape, Clark/Subic signage.
**Try:** Known anchors: Mt. Arayat (isolated cone visible across Pampanga plains), Mt. Pinatubo and lahar-filled rivers (Zambales/Tarlac/Pampanga), Clark Freeport and Clark International Airport (CRK) in Angeles/Mabalacat, Subic Bay Freeport (Olongapo, Zambales), Barasoain Church (Malolos, Bulacan), Mt. Samat Shrine / Dambana ng Kagitingan cross (Pilar, Bataan), Capas National Shrine (Tarlac), San Fernando Giant Lantern Festival (Pampanga), Bataan Nuclear Power Plant (Morong), Baler (Aurora), Minalungao (Nueva Ecija). Expressways: NLEX, SCTEX (Subic-Clark-Tarlac), TPLEX, CLLEX. Use these as horizon references for PeakVisor/Google Earth comparisons.
**Pitfalls:** Street View coverage in barangay interiors is patchy; Mapillary and Facebook photos may help.
**Sources:** https://psa.gov.ph/classification/psgc , https://geometas.com/metas/countries/philippines

## Philippine public records and government portals (non-personal)
**When you see:** Company, agency, project, or place questions with a PH context.
**Try:**
- Business names (sole proprietors): DTI BNRS business name search (exact-name matching).
- Corporations/partnerships: SEC "Check with SEC" / SEC company search by name or registration number.
- Cooperatives: Cooperative Development Authority.
- Government procurement: PhilGEPS notices/awards (contract titles, agency, dates).
- Laws/orders: Official Gazette (officialgazette.gov.ph), LawPhil, Supreme Court E-Library.
- FOI requests and released datasets: foi.gov.ph; open data: data.gov.ph.
- Maps/geodata: NAMRIA Geoportal (geoportal.gov.ph), PHIVOLCS hazard maps (HazardHunterPH), PAGASA weather archives (for "what was the weather on date X").
- Schools: DepEd school IDs (6-digit) and school directories; CHED higher-education institution lists.
- Gov web estate: `*.gov.ph` domains are managed by DICT; `dig`/crt.sh work as usual (see domains-dns.md).
```text
https://bnrs.dti.gov.ph/    https://www.sec.gov.ph/    https://notices.philgeps.gov.ph/
https://www.officialgazette.gov.ph/    https://lawphil.net/    https://elibrary.judiciary.gov.ph/
https://www.foi.gov.ph/    https://data.gov.ph/    https://www.geoportal.gov.ph/    https://hazardhunter.georisk.gov.ph/
site:gov.ph filetype:pdf "keyword"
```
**Pitfalls:** Never query or compile personal data on private individuals (voter records, IDs, plates to owners). Gov sites can be slow or geo-restricted; use Wayback for old PDFs.
**Sources:** https://bnrs.dti.gov.ph/ , https://www.geoportal.gov.ph/

## PH internet infrastructure (IP/ASN context)
**When you see:** An IP in a challenge that geolocates to the Philippines; "which ISP".
**Try:** Look up the ASN: major PH networks include PLDT, Smart, Globe, Converge ICT, DITO, Sky, Eastern Communications; IXs: PhOpenIX, GetaFIX, PH-IX. Use bgp.he.net / ipinfo.io / RDAP to confirm owner and allocation; APNIC is the RIR.
```bash
curl -s https://ipinfo.io/203.0.113.10/json
whois -h whois.apnic.net 203.0.113.10
curl -s https://rdap.apnic.net/ip/203.0.113.10 | jq '.name,.country'
# bgp.he.net/search?search[search]=PLDT
```
**Pitfalls:** IP geolocation is city-level at best and often wrong for mobile carriers (CGNAT routes many provinces through Manila).
**Sources:** https://en.wikipedia.org/wiki/Telephone_numbers_in_the_Philippines

## Filipino-language search tips
**When you see:** Taglish captions, local Facebook posts, news in Filipino.
**Try:** Search in both English and Filipino; use local spellings and slang ("brgy", "purok", "poblacion", "sitio", "kanto", "palengke", "simbahan", "munisipyo", "kapitolyo"). Local news sites (Rappler, Inquirer, Philstar, GMA, ABS-CBN, Manila Bulletin, SunStar, PNA, PIA regional pages) often name exact barangays. Facebook is the primary local publishing platform (LGU pages, barangay pages, school pages).
```text
"barangay" "Pampanga" site:pia.gov.ph
site:facebook.com "Brgy. Pulung Maragul"
```
**Pitfalls:** Place names repeat across provinces (San Jose, San Isidro, Poblacion, Santa Cruz); always qualify with province.
**Sources:** https://geometas.com/metas/countries/philippines

## Filipino CTF scene and past events (for practice)
**When you see:** Want practice resembling the competition.
**Try:** DICT/CERT-PH run Hack4Gov (HackForGov) regional and national CTFs for students and gov employees; categories typically include OSINT, web, forensics, stego, crypto, misc. Public writeups are scarce; practice with general OSINT CTFs (TryHackMe OhSINT/Sakura/Searchlight rooms, Trace Labs, OSINT Industries/Swimmer OSINT CTF, NahamCon/DUCTF OSINT, Bellingcat challenges, GeoGuessr PH maps).
**Pitfalls:** Regional rounds often feature local landmarks, local government pages and Filipino-language clues.
**Sources:** https://mb.com.ph/2024/5/3/putting-skills-to-good-use-dict-launches-hack-for-gov-2024 , https://andrianllmm.dev/achievements/hack4gov25
