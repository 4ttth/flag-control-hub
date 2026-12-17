---
title: Flight, Ship, Train and Vehicle Tracking
category: osint
tags: [flight tracking, ads-b exchange, adsbexchange, globe.adsbexchange.com, flightradar24, flightaware, opensky, icao hex, aircraft registration, tail number, RP-C, callsign, playback, history, ship tracking, ais, mmsi, imo, marinetraffic, vesselfinder, myshiptracking, equasis, global fishing watch, train tracking, openrailwaymap, bus, jeepney, license plate, vin, airport code, iata, icao]
sources: [https://bellingcat.com/resources/how-tos/2019/10/15/a-beginners-guide-to-flight-tracking, https://bellingcat.gitbook.io/toolkit/more/all-tools/ads-b-exchange, https://bellingcat.gitbook.io/toolkit/more/all-tools/flightradar24, https://medium.com/@jakecreps/using-ads-b-exchange-to-collect-unfiltered-open-source-flight-data-90328405864d, https://cyberc0dex.github.io/ctf-csg2024/solution/OSINT/Telegram%20Cofounder.pdf, https://pulitzercenter.org/resource/how-track-ships-pro-using-osint-part-i, https://bellingcat.gitbook.io/toolkit/more/all-tools/marinetraffic.md, https://0x4ndr0m3da.github.io/posts/osintfrozennorth, https://www.maltego.com/blog/osint-ctf-challenge-walkthroughs/, https://www.openrailwaymap.org/]
---
# Flight, Ship, Train and Vehicle Tracking

## Aircraft identifiers (registration, ICAO hex, callsign, flight number)
**When you see:** Photo of a plane (letters on fuselage/tail), an airline flight number (PR 102, 5J 560), a callsign (PAL102, CEB560), a 6-hex-digit code (e.g., `758XXX`), "which aircraft", "where was it at time X".
**Try:** Map identifiers: Registration (tail number, country prefix: PH = `RP-C####`, US = `N...`, JP = `JA...`), ICAO 24-bit hex (Mode S address, unique per airframe), flight number (IATA airline code + number: PR = Philippine Airlines, 5J = Cebu Pacific, Z2 = AirAsia Philippines), callsign (ICAO airline code: PAL, CEB, APG). Look up registrations in national registers and planespotters.net / airfleets / jetphotos (photo history, previous registrations, operator).
```text
https://www.planespotters.net/search?q=RP-C3441
https://www.jetphotos.com/registration/RP-C3441
https://globe.adsbexchange.com/?reg=RP-C3441
https://globe.adsbexchange.com/?icao=758abc
https://www.flightradar24.com/data/aircraft/rp-c3441
https://www.flightaware.com/live/flight/PAL102
```
**Pitfalls:** Flight numbers are reused daily and move between airframes; registration/hex identifies the physical aircraft. Codeshares give one flight multiple numbers.
**Sources:** https://bellingcat.com/resources/how-tos/2019/10/15/a-beginners-guide-to-flight-tracking

## ADS-B Exchange history and playback
**When you see:** "Where was this aircraft at <time>", "which country did it fly over", private/military jets (often filtered on FR24 but not on ADS-B Exchange).
**Try:** globe.adsbexchange.com: search the hex/registration, click the date picker (history), press Play to replay, and read position at the needed timestamp (times shown in UTC by default; toggle local). Note departure/arrival airports and squawk codes (7500 hijack, 7600 radio failure, 7700 emergency).
```text
https://globe.adsbexchange.com/?icao=<hex>&showTrace=2024-05-01
https://globe.adsbexchange.com/?icao=<hex>&showTrace=2024-05-01&timestamp=1714550400
```
Cross-check with FlightRadar24 playback (`flightradar24.com/data/flights/<flight>` -> Play), FlightAware history, OpenSky Network (free historical database for researchers).
**Pitfalls:** Coverage gaps over oceans/rural areas (satellite ADS-B is paid). Some military aircraft only appear via MLAT/TIS-B or not at all. Historical depth on free tiers is limited for FR24; ADS-B Exchange keeps longer free history.
**Sources:** https://bellingcat.gitbook.io/toolkit/more/all-tools/ads-b-exchange , https://cyberc0dex.github.io/ctf-csg2024/solution/OSINT/Telegram%20Cofounder.pdf , https://medium.com/@jakecreps/using-ads-b-exchange-to-collect-unfiltered-open-source-flight-data-90328405864d

## Airport and route identification from photos
**When you see:** Airport window shot, runway, gate signage, boarding pass photo.
**Try:** Gate/terminal signage fonts, airline livery on visible planes, runway numbers (magnetic heading /10: runway 06/24 at NAIA Manila, 13/31 secondary), jet bridges, mountain backdrop. Boarding passes: the barcode (PDF417/Aztec, BCBP format) encodes name, PNR, flight, seat, date (Julian day) - decode with a barcode reader (see qr-barcode.md).
```text
IATA/ICAO codes: MNL/RPLL (NAIA Manila), CRK/RPLC (Clark, Pampanga), CEB/RPVM (Mactan-Cebu), DVO/RPMD (Davao)
https://www.airnav.com/  https://ourairports.com/countries/PH/
```
**Pitfalls:** BCBP date field is day-of-year (001-366), not month/day.
**Sources:** https://bellingcat.com/resources/how-tos/2019/10/15/a-beginners-guide-to-flight-tracking

## Ship identifiers (IMO, MMSI, call sign) and AIS tracking
**When you see:** A ship name on a hull/stern, a ferry photo, a port, "which vessel", 7-digit IMO or 9-digit MMSI numbers.
**Try:** IMO number (7 digits, permanent for the hull, painted on the stern/superstructure) beats name (ships are renamed) and MMSI (9 digits; first three digits = MID country code, Philippines MID = 548). Look up on MarineTraffic, VesselFinder, MyShipTracking (positions, port calls), Equasis (free registration: ownership, flag history, inspections), Global Fishing Watch (fishing/AIS gaps, historical).
```text
https://www.marinetraffic.com/en/ais/details/ships/imo:9413432
https://www.vesselfinder.com/vessels/details/9413432
https://www.myshiptracking.com/
https://www.equasis.org/
https://globalfishingwatch.org/map
```
**Pitfalls:** MarineTraffic historical tracks are mostly paid; Global Fishing Watch has free history. AIS is self-reported and can be spoofed or switched off. PH inter-island ferries (2GO, Starlite, Montenegro Lines, OceanJet) are well covered near ports.
**Sources:** https://pulitzercenter.org/resource/how-track-ships-pro-using-osint-part-i , https://bellingcat.gitbook.io/toolkit/more/all-tools/marinetraffic.md , https://www.maltego.com/blog/osint-ctf-challenge-walkthroughs/

## Satellite image + port + vessel identification (combined)
**When you see:** A satellite image of a port with ships, asked to identify the ship/date.
**Try:** Geolocate the port (coastline shape, piers), then use MarineTraffic port page and Global Fishing Watch to list vessels at that port on the date; match length/shape/color from imagery.
**Pitfalls:** Sentinel-2 resolution (10 m) only shows large ships as blobs; use length estimates.
**Sources:** https://0x4ndr0m3da.github.io/posts/osintfrozennorth

## Trains, rail lines and public transport
**When you see:** Train livery, rail station, tram/LRT, bus route sign, "which line".
**Try:** OpenRailwayMap (all rail lines, stations, gauges), official transit maps, Wikipedia station lists with photos. PH rail: LRT-1 (Roosevelt-Dr. Santos/Baclaran), LRT-2 (Recto-Antipolo), MRT-3 (North Ave-Taft along EDSA), PNR (south commuter), upcoming NSCR (Clark-Calamba) and Metro Manila Subway. Station architecture and train car liveries differ per line.
```text
https://www.openrailwaymap.org/
https://www.sakay.ph/          (Metro Manila commute planner incl. jeepney/bus routes)
```
**Pitfalls:** OSM transit route relations for jeepneys are incomplete outside Metro Manila/Cebu.
**Sources:** https://www.openrailwaymap.org/

## Vehicles: license plates and VINs
**When you see:** A car photo with a plate or VIN; "which country/region", "what model/year".
**Try:** Plate format tells the country (see philippines.md for PH formats; worldwide: platesmania.com, francoplaque/worldlicenseplates). VIN (17 chars) decodes to manufacturer (WMI first 3 chars), model year (10th char), plant (11th): use vPIC NHTSA decoder.
```bash
curl -s "https://vpic.nhtsa.dot.gov/api/vehicles/decodevin/1HGCM82633A004352?format=json" | jq '.Results[] | select(.Value!=null and .Value!="") | "\(.Variable): \(.Value)"'
```
**Pitfalls:** Never use plate lookups that return owner personal data; in CTF only identify region/model. NHTSA decoder is best for US-market VINs.
**Sources:** https://bellingcat.com/resources/how-tos/2019/10/15/a-beginners-guide-to-flight-tracking
