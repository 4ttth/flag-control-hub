# Researcher brief: filling the Flag Control knowledge base

Paste this into one Claude session (Opus, high effort) after the hub is running.
It researches CTF techniques and posts each finished note to the hub, which saves it
under `kb/notes/research/<category>/<slug>.md` and makes it searchable at once.

## Setup the researcher runs first

```bash
HUB=http://localhost:11816            # the hub on this machine (HUB_PORT in .env)
TEAM_PASSPHRASE=$(grep ^TEAM_PASSPHRASE= .env | cut -d= -f2-)   # kept out of git
TOKEN=$(curl -s -X POST $HUB/api/auth/login -H 'content-type: application/json' \
  -d '{"passphrase":"'"$TEAM_PASSPHRASE"'","nickname":"researcher","client":"extension"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
curl -s $HUB/api/kb/notes -H "Authorization: Bearer $TOKEN"     # what already exists
```

## API

| Call | What it does |
| --- | --- |
| `GET /api/kb/notes` | Lists every note (path, title, category, tags, size). Check it before writing, so you don't duplicate. |
| `PUT /api/kb/notes` | Creates or replaces a note. JSON: `category`, `slug` (lowercase, digits, dashes), `title`, `tags` (space-separated), `sources` (array of URLs), `markdown` (the body, no front matter). Same category + slug overwrites. |
| `GET /api/kb/search?q=...` | Searches the whole knowledge base (notes, mirrored repos, local PDFs). Use it to see what is already covered. |
| `DELETE /api/kb/notes?path=notes/research/...md` | Removes one of the research notes. |

Every call needs `-H "Authorization: Bearer $TOKEN"`. Send the JSON from a file
(`--data-binary @note.json`) so quotes and backslashes in the markdown survive.

## The task

Research CTF techniques, tips and tricks from writeups and cheat sheets of the last five
years (2021–2026), and post one note per technique. **Gaps first.** The existing notes cover
web, OSINT, stego, network forensics, crypto basics and privilege escalation. Missing or thin:

1. **pwn:** stack overflows, ret2win, ret2libc, ROP, format strings, the pwntools template, checksec, one_gadget.
2. **rev:** Ghidra/IDA workflow, anti-debugging, .NET/Java/Python bytecode decompiling, Android APK, angr/z3.
3. **forensics:** disk images (Autopsy, sleuthkit), file carving, Windows artifacts (registry, prefetch, event logs), email/eml.
4. **cloud and AD:** AWS/S3 misconfigurations, Kubernetes, Active Directory (BloodHound, Kerberoasting), as seen in CTFs.
5. **misc:** pyjails and bash jails beyond the existing note, blockchain/Solidity basics, the trivia and "beginner" patterns common in Philippine CTFs (DICT, HackForGov).
6. Then deepen any existing category where the search above returns little.

Rules for each note:
- **Practical:** detection signs, then exact commands and payloads in code blocks, then common gotchas. Use `##` headings, because each `##` section becomes one search result.
- **Sourced:** list every page you used in `sources`. Prefer writeups (CTFtime, GitHub), HackTricks, PayloadsAllTheThings and GTFOBins.
- **Original wording:** summarize in your own words with short snippets, and don't paste whole pages.
- **No flags or answers to live challenges.** This is preparation material only.
- Post as you go (one `PUT` per finished note), so nothing is lost if the session stops.
- Finish with a short report: notes written, and the gaps still left.
