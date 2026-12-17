---
title: Username Enumeration and Account Pivoting
category: osint
tags: [username, handle, sherlock, maigret, whatsmyname, whatsmyname.app, blackbird, naminter, namechk, instantusername, socialscan, account enumeration, pivot, persona, sock puppet, alias, avatar, profile picture, reverse username, username variations]
sources: [https://github.com/sherlock-project/sherlock, https://github.com/soxoj/maigret, https://github.com/WebBreacher/WhatsMyName, https://whatsmyname.app/, https://github.com/p1ngul1n0/blackbird, https://bellingcat.gitbook.io/toolkit/more/all-tools/blackbird, https://maxintel.org/username-osint-guide-2026.html, https://ctftime.org/writeup/40679]
---
# Username Enumeration and Account Pivoting

## Pivot loop for persona challenges (method)
**When you see:** A fictional person/persona with a name, handle, email, or photo; multi-step "find X then find Y" chains (most CTF OSINT is a chain of pivots).
**Try:** Maintain a pivot table: every new identifier (handle, email, phone, real name, avatar, site, location, date) gets searched on every applicable tool. Loop until the flag appears.
1. Handle -> sherlock/maigret/whatsmyname -> manually verify each hit.
2. Each confirmed profile -> read bio, links, posts, followers/following, comments, timestamps, pinned items, old versions (Wayback).
3. New identifiers (emails from GitHub .patch, Linktree, website WHOIS) -> email tools (holehe, GHunt, Gravatar).
4. Photos -> EXIF + reverse image search -> location.
5. Record what each step proved; the flag is usually on the last platform in the chain (bio, post, pinned comment, playlist, review, commit, paste).
**Pitfalls:** Tools generate false positives (sites returning 200 for any name). Always open the profile and confirm it is the same persona (same avatar, same bio style, cross-links). CTF personas are often created shortly before the event: account creation dates help confirm.
**Sources:** https://ctftime.org/writeup/40679 , https://maxintel.org/username-osint-guide-2026.html

## Sherlock (fast username sweep, ~400 sites)
**When you see:** Any handle.
**Try:**
```bash
pipx install sherlock-project        # or: pip install sherlock-project ; docker run -it --rm sherlock/sherlock
sherlock jdelacruz88
sherlock jdelacruz88 jdc_88 juan.dc  # several names
sherlock "jdelacruz{?}88"            # {?} tries _, -, . variants
sherlock jdelacruz88 --site GitHub --site Reddit
sherlock jdelacruz88 --print-found --csv --timeout 15
sherlock jdelacruz88 --nsfw --browse # include nsfw sites, open hits in browser
sherlock jdelacruz88 --proxy socks5://127.0.0.1:9050
```
**Pitfalls:** Ubuntu 24.04/ParrotOS apt packages reported broken: use pipx/pip/docker. Some sites block datacenter IPs/VPNs, causing false negatives. Results are saved to `<username>.txt`.
**Sources:** https://github.com/sherlock-project/sherlock

## Maigret (deep search, 3000+ sites, profile parsing, recursive)
**When you see:** Sherlock found little, or you want extracted profile data (names, links, other usernames) and automatic recursion.
**Try:**
```bash
pip3 install maigret                  # Windows: maigret_standalone.exe from Releases
maigret jdelacruz88                   # top 500 sites by default
maigret jdelacruz88 -a                # all sites in DB
maigret jdelacruz88 --tags ph         # country tag ; or --tags photo,coding,forum
maigret jdelacruz88 --site GitHub
maigret jdelacruz88 --html --pdf      # reports (pdf needs maigret[pdf])
maigret --parse https://some.site/profile/xyz   # extract ids from a page and search them
maigret juan delacruz --permute       # generate username permutations from name parts
maigret jdelacruz88 -J ndjson -fo out/
```
**Pitfalls:** Slower than sherlock; use `--timeout`. Recursive mode can drift onto unrelated real people; stay on the persona.
**Sources:** https://github.com/soxoj/maigret

## WhatsMyName (web app + dataset) and tools using it
**When you see:** You need a quick, no-install check from a browser, or an extra opinion vs sherlock.
**Try:** whatsmyname.app (OSINT Combine) with category filtering and CSV/PDF export. CLI tools that use the WMN dataset: Blackbird, Naminter, WhatsMyName-Python.
```text
https://whatsmyname.app/?q=jdelacruz88
https://raw.githubusercontent.com/WebBreacher/WhatsMyName/main/wmn-data.json   # mirror offline (CC BY-SA 4.0)
```
**Pitfalls:** The WhatsMyName repo announced it is no longer maintained as of 9 Nov 2026 (archived, read-only); detections will slowly rot, so verify hits manually.
**Sources:** https://github.com/WebBreacher/WhatsMyName , https://whatsmyname.app/

## Blackbird (username AND email search)
**When you see:** You have an email and want account hits, or want a PDF/CSV report.
**Try:**
```bash
git clone https://github.com/p1ngul1n0/blackbird && cd blackbird && pip install -r requirements.txt
python blackbird.py --username jdelacruz88
python blackbird.py --email jdelacruz88@gmail.com
python blackbird.py --email jdelacruz88@gmail.com --pdf     # PDF report (CSV/JSON export also supported; see --help)
python blackbird.py --web                                    # local web UI
```
**Pitfalls:** Has an optional `--ai` profiling flag: do not use it during the competition (no AI tools allowed). Another unrelated project is also called "Blackbird"; use p1ngul1n0/blackbird.
**Sources:** https://github.com/p1ngul1n0/blackbird , https://bellingcat.gitbook.io/toolkit/more/all-tools/blackbird

## Username variations and naming conventions
**When you see:** A real-name persona without a known handle, or a handle that isn't found anywhere.
**Try:** Generate variants: `first.last`, `firstlast`, `flast`, `firstl`, `first_last`, `lastfirst`, add birth year/2-digit numbers, leetspeak (`a->4, e->3, o->0`), PH conventions (nicknames like "Jun", "Boy", "Inday", "Kuya", double names "Mary Grace" -> "mgrace"), and suffixes like `ph`, `official`, `_`. Check Linktree/beacons/carrd for a hub.
```bash
maigret juan dela cruz --permute
# quick manual list
for u in juandelacruz juan.delacruz jdelacruz juandc juan_dc jdc88; do echo $u; done > users.txt
sherlock $(cat users.txt)
```
**Pitfalls:** Filipino surnames with particles ("dela Cruz", "de los Santos", "Dela Rosa") may be joined, spaced, or abbreviated ("dlcruz").
**Sources:** https://github.com/soxoj/maigret

## Avatars and profile photos as identifiers
**When you see:** Same face/cartoon avatar across sites; need to confirm two accounts are the same persona.
**Try:** Download the highest-resolution avatar from each site and reverse-search it (Yandex, Bing, Google Lens, TinEye). Compare perceptual hashes. Check Gravatar (avatar from email hash). Many sites let you get full-size avatars by URL tweaks (e.g., remove `_normal` on Twitter images `pbs.twimg.com/profile_images/.../xyz_normal.jpg` -> `xyz.jpg`; Discord `?size=4096`; GitHub `avatars.githubusercontent.com/u/<id>?s=460`).
```bash
pip install imagehash pillow
python3 -c "import imagehash,PIL.Image as I;print(imagehash.phash(I.open('a.jpg'))-imagehash.phash(I.open('b.jpg')))"   # small distance = same image
```
**Pitfalls:** Default/generated avatars (identicons, AI faces) give no hits; GAN faces have eyes always centered at the same position.
**Sources:** https://maxintel.org/username-osint-guide-2026.html

## Account creation dates and ID numbers
**When you see:** Need to confirm the account belongs to the CTF (recently created) or answer "when did the user join".
**Try:** GitHub API `created_at`; Reddit `about.json` `created_utc`; X profile "Joined" + user ID ranges; Discord snowflake; Instagram user ID magnitude; YouTube "Joined" on About; Steam "Member since"; Telegram user IDs increase over time (rough dating).
**Pitfalls:** Times are UTC; flags may want local date (PH is UTC+8).
**Sources:** https://github.com/sherlock-project/sherlock
