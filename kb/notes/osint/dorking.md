---
title: Search Engine Dorking (Google, Bing, Yandex, DuckDuckGo)
category: osint
tags: [google dork, google hacking, ghdb, search operators, site:, filetype:, ext:, intitle:, inurl:, intext:, before:, after:, bing operators, ip:, inbody:, contains:, yandex operators, mime:, host:, rhost:, date:, lang:, duckduckgo, exploit-db ghdb, pastebin, exposed documents, verbatim]
sources: [https://maxintel.org/google-dorking-reference-2026.html, https://support.microsoft.com/en-us/bing/advanced-search-keywords, https://yandex.com/support/search/en/query-language/search-operators.html, https://yandex.com/support/search/en/query-language/qlanguage.html, https://github.com/Provereno-Media/Bing-Search-Operators-Cheatsheet, https://www.exploit-db.com/google-hacking-database, https://www.yeswehack.com/learn-bug-bounty/recon-hackers-guide-google-dorking, https://duckduckgo.com/duckduckgo-help-pages/results/syntax/]
---
# Search Engine Dorking (Google, Bing, Yandex, DuckDuckGo)

## Google operators that still work (2024-2026)
**When you see:** You have a name, handle, unique phrase, domain, or file type to hunt for; challenge hints "it's on the internet somewhere", "public document", "the organisation's website".
**Try:**
```text
"exact phrase"                      # exact match; also forces the term
site:example.com                    # restrict to domain (includes subdomains)
site:*.example.com -site:www.example.com     # find subdomains indexed
filetype:pdf  (alias ext:pdf)       # pdf, docx, xlsx, pptx, txt, log, sql, env, bak, csv, kml, kmz
intitle:"index of"                  # directory listings
intext:"password"                   # word in body
allintitle: / allintext:            # all words in title / body
-word  -site:x.com                  # exclude
term1 OR term2 ,  term1 | term2     # alternatives (OR must be uppercase)
"john * smith"                      # * wildcard inside quotes
before:2020-01-01  after:2019-06-01 # date filter on indexed date (documented in Google help)
$100..$500 / 2015..2019             # numeric range (unreliable)
AROUND(3)                           # proximity, often ignored
```
Combine: `site:gov.ph filetype:xlsx "barangay"` or `"username123" -site:github.com`.
**Pitfalls:** `cache:` was removed in 2024, `related:` in 2023, `info:` and `link:` in 2017. `inurl:` is reported as increasingly unreliable; use `site:example.com/path` instead. Turn on Tools > "Verbatim" to stop Google rewriting your query. Results are personalised: use a private window.
**Sources:** https://maxintel.org/google-dorking-reference-2026.html , https://www.yeswehack.com/learn-bug-bounty/recon-hackers-guide-google-dorking

## Ready-made dorks for CTF OSINT
**When you see:** Need to find leaked files, exposed panels, documents with metadata, or a persona's footprint.
**Try:**
```text
site:example.com ext:pdf OR ext:docx OR ext:xlsx OR ext:pptx      # docs to pull metadata from
site:example.com intitle:"index of" "parent directory"
site:example.com ext:log OR ext:txt OR ext:env OR ext:sql OR ext:bak
site:pastebin.com "example.com"
site:github.com OR site:gitlab.com "example.com" password
site:trello.com "company name"                                     # public Trello boards
site:docs.google.com "company name"   site:drive.google.com "name"
site:s3.amazonaws.com "company"        site:blob.core.windows.net "company"
site:linkedin.com/in "Company Name" "Pampanga"
site:facebook.com "exact name"         site:instagram.com "handle"
"@example.com" email filetype:xls
intitle:"webcamXP 5" | inurl:"/view/view.shtml"                   # public cameras (look, do not touch)
"handle123" -site:twitter.com -site:x.com
```
**Pitfalls:** The Google Hacking Database (GHDB) on exploit-db.com has thousands of categorised dorks; search it by keyword. In a CTF, never log into or modify anything you find; just read.
**Sources:** https://www.exploit-db.com/google-hacking-database

## Bing operators (different index, sometimes better for old/small pages)
**When you see:** Google returns nothing; you need IP-based search; you want pages linking to a file type.
**Try:**
```text
site:example.com        filetype:pdf / ext:pdf
intitle:word            inbody:word          # inbody ~ Google intext
ip:203.0.113.10                              # all sites Bing knows on that IP (virtual-host discovery)
contains:pdf  "annual report"                # pages that LINK to pdf files
url:example.com/page                         # is this exact URL indexed
language:tl  loc:ph                          # language / country filter
feed:keyword   hasfeed:keyword               # RSS (hasfeed unreliable)
instreamset:(url title):admin                # string in url or title (unreliable)
```
**Pitfalls:** Bing does not support `inurl:` (removed long ago). `ip:` needs a dotted-quad IPv4 and is very useful for shared hosting pivots.
**Sources:** https://support.microsoft.com/en-us/bing/advanced-search-keywords , https://github.com/Provereno-Media/Bing-Search-Operators-Cheatsheet

## Yandex operators (best for Eastern Europe, faces, and exact-date filtering)
**When you see:** Content in Russian/Cyrillic, need precise date filters, or Google/Bing miss the page.
**Try:**
```text
site:example.com            # site + subdomains
host:example.com            # exact host;  host:example.com* for subdomains
rhost:com.example.*         # reversed host
url:example.com/about       # pages at an exact URL
mime:pdf                    # instead of filetype:
title:word                  # instead of intitle:
lang:en                     # ISO 639-1
date:20231001               # exact; date:>20230101 ; date:20230101..20230301
"word" | "other"            # OR ;  -word excludes ;  !word = exact form (no morphology)
```
**Pitfalls:** Use the bare host (no `www.`) for url/host/rhost. Yandex applies Russian morphology unless you use `!` or quotes.
**Sources:** https://yandex.com/support/search/en/query-language/search-operators.html , https://yandex.com/support/search/en/query-language/qlanguage.html

## DuckDuckGo, Brave, Startpage and others
**When you see:** You want unpersonalised results or another index (Brave has its own independent index; DuckDuckGo mostly Bing).
**Try:**
```text
DuckDuckGo: "phrase"  -word  +word  site:  -site:  filetype:pdf  intitle:  inurl:  !bang shortcuts (!w wikipedia, !gh github, !a archive)
Brave Search: site:, filetype:, intitle:, inbody:, inpage:, lang:, loc:
```
**Pitfalls:** DuckDuckGo `filetype:` only supports a handful of types (pdf, doc(x), xls(x), ppt(x), html).
**Sources:** https://duckduckgo.com/duckduckgo-help-pages/results/syntax/ , https://maxintel.org/google-dorking-reference-2026.html

## Search engine image tab and Google Lens text search
**When you see:** You need a logo, poster or photo, or an image containing specific text.
**Try:** Google Images with `site:` and `filetype:` filters; Tools > Usage rights / Time; Google Lens "Search text in image"; Bing image "Visual search"; Yandex Images "Similar". Combine images search with dorks: `site:facebook.com "event name" 2024`.
**Pitfalls:** Images index lags behind web index. Use multiple engines (see reverse-image-search.md).
**Sources:** https://maxintel.org/google-dorking-reference-2026.html

## Dorking for people/handles (passive, CTF personas only)
**When you see:** A fictional persona name or handle from the challenge.
**Try:** Quote every variation; add context words (city, school, company); search each social site; check the handle as an email local part.
```text
"Juan Dela Cruz" "Angeles City"
"jdelacruz88" OR "j.delacruz88" OR "jdc88"
"jdelacruz88@gmail.com"
site:reddit.com "jdelacruz88"
inurl:jdelacruz88 (Brave/DDG)       site:x.com/jdelacruz88
```
**Pitfalls:** Only collect what the challenge is about; do not dig into real private people who happen to share the name.
**Sources:** https://www.yeswehack.com/learn-bug-bounty/recon-hackers-guide-google-dorking

## Paste sites and code-sharing sites
**When you see:** "Leaked", "dumped", "posted anonymously", random-looking IDs like `aBcD1234`.
**Try:** Search pastes via search engines because most paste sites have no public search:
```text
site:pastebin.com "keyword"     site:ghostbin.com     site:rentry.co "keyword"
site:paste.ee   site:dpaste.org   site:controlc.com   site:justpaste.it   site:hastebin.com
https://pastebin.com/u/USERNAME           # user's public pastes
https://pastebin.com/raw/<id>             # raw text
```
**Pitfalls:** Deleted pastes: try Wayback `web.archive.org/web/*/pastebin.com/<id>`.
**Sources:** https://www.exploit-db.com/google-hacking-database
