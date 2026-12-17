---
title: Writeups: OSINT
category: writeups
tags: [osint, geoint, geolocation, reverse-image-search, yandex, google-lens, google-maps, street-view, wayback-machine, socmint, username-enumeration, sherlock, ghunt, wigle, flight-tracking, metadata, exif]
sources: [https://warlocksmurf.github.io/, https://github.com/warlocksmurf/warlocksmurf.github.io]
---
# Writeups: OSINT

Index of past OSINT writeups (geolocation, people search, social media pivots, archived pages).
Search tip: grep for a platform (Instagram, LinkedIn, Spotify, Wayback, Google Maps) or a technique (reverse image, EXIF GPS, username pivot).

## IrisCTF 2024 — Czech Where? (osint)
**Link:** https://warlocksmurf.github.io/posts/irisctf2024
**Technique keywords:** geolocation, reverse image search, Google Lens, Japanese blog, Google Maps, Golden Lane Prague, street name
**Key trick (own words, 2-4 lines):** A reverse image search turns up the cafe in a foreign-language blog post. Its name gives a landmark area, and Maps confirms the exact street. Don't skip non-English results; travel blogs often identify a shop.

## IrisCTF 2024 — Away on Vacation / Personal Breach (osint)
**Link:** https://warlocksmurf.github.io/posts/irisctf2024
**Technique keywords:** email address pivot, Instagram followers, family member accounts, Facebook, people search, security-question answers
**Key trick (own words, 2-4 lines):** Email the address in the voicemail to get an auto-reply with more leads. The target appears among the assistant's Instagram followers, and a relative's Facebook gives the personal details (birthday, birthplace). Map the relationships between accounts before searching.

## UIUCTF 2024 — Hip With the Youth / An Unlikely Partnership / The Weakest Link (osint)
**Link:** https://warlocksmurf.github.io/posts/uiuctf2024
**Technique keywords:** SOCMINT chain, Instagram bio, Threads, LinkedIn endorsements, Spotify collaborative playlist, company persona
**Key trick (own words, 2-4 lines):** A fictional company persona is spread across platforms. The Instagram bio links to Threads, then LinkedIn, where a suspicious endorser leads to Spotify. Each flag sits on the next account. Look in bios, link-in-bio fields, endorsements and playlist descriptions.

## UIUCTF 2024 — Night / Chunky Boi / New Dallas (osint)
**Link:** https://warlocksmurf.github.io/posts/uiuctf2024
**Technique keywords:** GEOINT, skyline identification, Prudential Tower, aircraft type ID, airport apron coordinates, satellite view, road-rail intersection, Google Earth
**Key trick (own words, 2-4 lines):** Use a distinctive landmark (a skyscraper, an aircraft type) to narrow the city or airport. Then match the camera angle in Street View or satellite imagery for exact coordinates. If the flag format wants coordinates, check the required precision.

## WolvCTF 2024 — WOLPHV I: Reconnaissance / II: Infiltrate (osint)
**Link:** https://warlocksmurf.github.io/posts/wolvctf2024
**Technique keywords:** threat-actor persona, Twitter/X replies, Facebook group, video frame, Discord invite reconstruction, base64
**Key trick (own words, 2-4 lines):** Search the made-up ransomware group's name on every platform. A base64 string in tweet replies is flag 1. A Discord invite seen briefly in a Facebook video has to be rebuilt with the correct .gg/ path.

## ABOH CTF 2023 — We All Have That 1 K-Everything (osint)
**Link:** https://warlocksmurf.github.io/posts/bohctf2023
**Technique keywords:** video geolocation, K-pop music video, LCK trailer, container yard, reverse image search, Google Maps
**Key trick (own words, 2-4 lines):** Two videos share a location (a container yard). Screenshot a clean frame, reverse-search it to find the filming site, then confirm on Maps. Pick frames with signs or unusual structures.

## ABOH CTF 2023 — Sky Full of Cables (osint)
**Link:** https://warlocksmurf.github.io/posts/bohctf2023
**Technique keywords:** geolocation, Bangkok, BTS skytrain, overhead cables, cropping image regions, rail station between
**Key trick (own words, 2-4 lines):** The overhead wiring says Bangkok. Crop separate parts of the photo and reverse-search each one to find the street. The answer is the two rail stations on either side. Cropping beats whole-image search when the scene is generic.

## ABOH CTF 2023 — Who's That Pokémon? (osint)
**Link:** https://warlocksmurf.github.io/posts/bohctf2023
**Technique keywords:** CGC certification lookup, trading card grading, cert number, YouTube, error card
**Key trick (own words, 2-4 lines):** Grading companies have public lookup pages for cert numbers. The official page leaves some details out, so a web search on the cert number found a video showing the rest.

## ABOH CTF 2023 — A Shark Bit My Report (osint)
**Link:** https://warlocksmurf.github.io/posts/bohctf2023
**Technique keywords:** OCEARCH shark tracker, animal tracking, filters (sex, tracking activity), ping date
**Key trick (own words, 2-4 lines):** Public wildlife trackers like OCEARCH show the latest pings. Filter by the clues (sex, species, recent activity) to identify the individual animal.

## ABOH CTF 2023 — Hippity Hoppity Your Culture (osint)
**Link:** https://warlocksmurf.github.io/posts/bohctf2023
**Technique keywords:** cultural artefact registry, instrument registration number, Google search
**Key trick (own words, 2-4 lines):** The answer is a registration number for a specific historic flute, found with a plain web search on its distinguishing details.

## GOH CTF 2023 — Find Me (osint)
**Link:** https://warlocksmurf.github.io/posts/gohctf2023
**Technique keywords:** reverse image search, Pinterest likes, profile pivot, university affiliation (UniKL), Malaysia
**Key trick (own words, 2-4 lines):** An anime image's Pinterest copy shows who liked it. One liker's profile is tied to the right university, and their posts lead to the flag. Pinterest engagement (likes, saves) is an underused pivot.

## Hack A Day CTF 2023 — OSINT 1 (osint)
**Link:** https://warlocksmurf.github.io/posts/hackadayctf2023
**Technique keywords:** Wayback Machine, archived profile page, deleted staff bio
**Key trick (own words, 2-4 lines):** The insider's profile was removed from the cafe website, but an archived snapshot still has the bio. Whenever content was "removed" or "went incognito", try web.archive.org.

## rENTAS CTF 2024 — Medellín Cartel / Cali Cartel (osint)
**Link:** https://warlocksmurf.github.io/posts/rentasctf2024
**Technique keywords:** history research, Instagram profile, insider informant, name pivot, Malaysia local CTF
**Key trick (own words, 2-4 lines):** Research the real history (who betrayed the cartel) to get a name. Then search for a planted social media account under that name. Expect "real history plus a planted account" in local CTF OSINT.

## ISITDTU CTF 2024 — Two Steps Ahead (osint)
**Link:** https://warlocksmurf.github.io/posts/isitdtuctf2024
**Technique keywords:** username alias, social media footprint, cross-platform search, Vigenere/XOR decryption script, Vietnam CTF
**Key trick (own words, 2-4 lines):** Search the alias on every platform to rebuild the persona's posts. One post holds encrypted data and another leaks the key. Collect all the artifacts before trying to decrypt.

## osu!gaming CTF 2024 — kfc-with-who? / when-you-see-it (osint)
**Link:** https://warlocksmurf.github.io/posts/osu!gamingctf2024
**Technique keywords:** Reddit search, Twitch streamer, reverse GIF search, binwalk on GIF, hidden ZIP, community knowledge
**Key trick (own words, 2-4 lines):** Combine keywords on Reddit to identify the streamer. In the second task, binwalk finds a ZIP appended to the GIF, and its password comes from OSINT on the person shown.

## SwampCTF 2024 — Lost in Space / Aerial Attack / Hidden Snack Stop (osint)
**Link:** https://warlocksmurf.github.io/posts/swampctf2024
**Technique keywords:** reverse image search, Voyager 1, Wikipedia, campus building ID, blurred storefront, Google Maps address format
**Key trick (own words, 2-4 lines):** Even a blurred photo keeps its shapes and layout. Identify the building or brand, then copy the address exactly as Google Maps shows it when the flag format requires that.

## ShunyaCTF 2024 — Dawg / Uncover the Tea / who stole? (osint)
**Link:** https://warlocksmurf.github.io/posts/shunyactf2024
**Technique keywords:** Yandex reverse image, first Instagram post, celebrity news, YouTube channel of organizer, comments
**Key trick (own words, 2-4 lines):** Yandex found the original dog photo where Google didn't, leading to a blog and then a first-ever Instagram post. Try at least Google Lens, Yandex, Bing and TinEye.

## Incognito 5.0 CTF 2024 — Don't panic / Email Tracker (osint)
**Link:** https://warlocksmurf.github.io/posts/ictf2024
**Technique keywords:** username lookup, WhatsMyName, Bing vs Google, Twitter account, GHunt, Gmail to Google Maps reviews
**Key trick (own words, 2-4 lines):** Bing indexed the username when Google didn't. For a Gmail address, GHunt shows the Google account's public Maps reviews and photos, which hold the next clue.

## San Diego CTF 2024 — Chill Beats / Finding Savage (osint)
**Link:** https://warlocksmurf.github.io/posts/sdctf2024
**Technique keywords:** page source, embedded YouTube playlist, hidden/unlisted video, data broker sites, people-search, address lookup
**Key trick (own words, 2-4 lines):** Read the site's JavaScript to find an unlisted video in the embedded playlist. For people-finding, data broker removal is often incomplete, so check several people-search sites and old public records.

## BroncoCTF 2024 — Wiki Wiki Wiki (osint)
**Link:** https://warlocksmurf.github.io/posts/broncoctf2024
**Technique keywords:** Wikipedia anonymous edits, IP contributions, page history, changelog
**Key trick (own words, 2-4 lines):** Wikipedia logs anonymous edits by IP. Open Special:Contributions for the given IP and read the edits or their summaries.

## UTCTF 2024 — OSINT 1-3 (osint)
**Link:** https://warlocksmurf.github.io/posts/utctf2024
**Technique keywords:** fictional company, employee page, YouTube, Discord invite, chat logs, linktr.ee, Mastodon photos, travel-time radius, old Reddit, subreddit moderator, Fandom wiki edit history
**Key trick (own words, 2-4 lines):** Pick out the employee with a public footprint, follow their YouTube to a Discord server and read the chat logs for leaks. A linktree lists all their accounts. Narrow the home area with travel-time clues and photos, and check the edit history on the Fandom wiki the persona maintains.

## Wargames.MY 2024 — 迅帝 (osint)
**Link:** https://warlocksmurf.github.io/posts/wgmyctf2024
**Technique keywords:** unknown binary identification, BUILD.DAT/BUILD.TOC, Xbox 360 game data, UCL compression, forum research
**Key trick (own words, 2-4 lines):** Search the unusual filenames and magic strings to identify them as Xbox 360 game data, then find the game and details on forums. File-format OSINT: search the exact filenames in quotes.
