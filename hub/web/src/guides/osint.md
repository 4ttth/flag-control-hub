# OSINT

OSINT means open sources only. Never contact, social-engineer or harass real people, and stay within the event's rules. Challenges are designed around fictional or consenting personas.

## Images: where and when was this taken?

- [ ] **Metadata**: `exiftool -a -G1 img.jpg` for GPS, camera, timestamp and software. Social sites strip it, but challenge files often keep it.
- [ ] **Reverse image search**: Google Lens, Yandex Images (best for places and faces of buildings), Bing, TinEye.
- [ ] **Read the scene**: signs and their language, licence plates, road markings, bollards, power poles, vegetation, sun angle and shadows, the side of the road traffic drives on.
- [ ] **Narrow it down**: Google Maps / Street View, OpenStreetMap Overpass Turbo for "a church next to a river and a petrol station" queries, Wikimapia, Mapillary.
- [ ] **When**: shadows (SunCalc), weather history, event posters, Wayback Machine snapshots.

## Usernames and people (fictional personas)

- Check the username across platforms with `sherlock <username>` or `maigret` (`pip install sherlock-project maigret`), or with WhatsMyName.
- Email → Gravatar hash, `holehe` (which sites have an account), and breach-data mentions in public writeups only.
- Look at older versions: Wayback Machine, archive.today, Google cache-style search operators.
- Code sites: GitHub commits leak real names and emails (`https://github.com/<user>.patch` shows the author email). Check deleted repos via forks.

## Domains and infrastructure

```bash
whois example.com
dig any example.com; dig txt example.com      # flags hide in TXT records
```

- Certificate transparency: crt.sh for subdomains.
- Historical DNS and hosting: SecurityTrails, ViewDNS, DNSDumpster.
- Shodan / Censys for exposed services, if the challenge points at real IPs.

## Search operators

`site:` `inurl:` `intitle:` `filetype:pdf` `"exact phrase"` `before:2020-01-01` `-exclude`

## Tips

- OSINT flags often depend on a **specific format** (for example `flag{city_country}`). Read the format instructions twice.
- Keep a breadcrumb trail of every URL in Live notes, so the reasoning can be rebuilt for the writeup.
- If the trail goes cold, return to the original artefact. You probably missed a detail in it.
