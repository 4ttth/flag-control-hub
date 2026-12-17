---
title: Web Archives (Wayback Machine, CDX API, archive.today, caches)
category: osint
tags: [wayback machine, web.archive.org, cdx api, archive.today, archive.ph, archive.is, waybackurls, gau, deleted page, old version, snapshot, timemap, memento, google cache, cachedview, deleted tweet, removed website, historical content]
sources: [https://github.com/internetarchive/wayback/blob/master/wayback-cdx-server/README.md, https://github.com/webrecorder/pywb/wiki/CDX-Server-API, https://archive.org/help/wayback_api.php, https://github.com/tomnomnom/waybackurls, https://github.com/lc/gau, https://timetravel.mementoweb.org/]
---
# Web Archives (Wayback Machine, CDX API, archive.today, caches)

## Wayback Machine basics (web.archive.org)
**When you see:** "the site was taken down", "they changed their page", "what did it say before", a dead domain, a profile/bio that was "updated", a date in the challenge text, a URL that returns 404.
**Try:** Paste the URL into the Wayback Machine. Use the calendar to pick the snapshot nearest the date in the story. Use the URL wildcard form to list every captured URL under a site (hidden pages, old robots.txt, old JS files, uploads).
```text
https://web.archive.org/web/*/example.com/*            # list all captured URLs under the domain
https://web.archive.org/web/2021*/example.com           # all 2021 captures of the homepage
https://web.archive.org/web/20210101000000*/example.com # calendar from a date
https://web.archive.org/web/2/https://example.com/page  # "latest" capture redirect
https://web.archive.org/web/20210615id_/https://example.com/  # id_ = raw original bytes, no Wayback toolbar/rewrites
https://web.archive.org/web/20210615if_/https://example.com/  # if_ = iframe mode (no banner)
```
**Pitfalls:** The `id_` suffix is important when the flag is in HTML comments, JS, or binary files; the normal view rewrites links and injects the toolbar. Captures may redirect to the nearest timestamp, so always check the timestamp in the address bar. Some sites are excluded by robots.txt or owner request.
**Sources:** https://archive.org/help/wayback_api.php , https://github.com/internetarchive/wayback/blob/master/wayback-cdx-server/README.md

## Wayback CDX Server API (list every snapshot, filter, dedupe)
**When you see:** You need all captures of a URL/domain, need to find a specific file type (pdf, txt, zip, js) that was once hosted, or want timestamps and content hashes quickly without clicking the calendar.
**Try:** Query the CDX endpoint. Fields returned: urlkey, timestamp, original, mimetype, statuscode, digest, length. Combine `matchType`, `filter`, `collapse`, `from`/`to`, `output=json`, `fl=` (field list), `limit`.
```bash
# all captures of one URL
curl "http://web.archive.org/cdx/search/cdx?url=example.com/about&output=json"
# every URL under a domain, one line per unique URL
curl "http://web.archive.org/cdx/search/cdx?url=example.com&matchType=domain&fl=original&collapse=urlkey"
# trailing * == matchType=prefix ; *.example.com == matchType=domain
curl "http://web.archive.org/cdx/search/cdx?url=example.com/files/*&fl=timestamp,original,mimetype"
# only PDFs that returned 200
curl "http://web.archive.org/cdx/search/cdx?url=example.com&matchType=host&filter=mimetype:application/pdf&filter=statuscode:200&collapse=urlkey"
# date range + only content changes (collapse on digest)
curl "http://web.archive.org/cdx/search/cdx?url=example.com/&from=2020&to=2022&collapse=digest"
# regex filter on original URL; ! negates
curl "http://web.archive.org/cdx/search/cdx?url=example.com&matchType=domain&filter=original:.*\.(txt|bak|sql|zip)$"
# then open a capture raw:
# https://web.archive.org/web/<timestamp>id_/<original>
```
**Pitfalls:** Domain-wide queries can be huge and slow; add `limit=` or `&page=` / `showNumPages=true`. `collapse` works on the Internet Archive server but not every pywb deployment. URLs are SURT-canonicalised in `urlkey` (e.g. `com,example)/about`).
**Sources:** https://github.com/internetarchive/wayback/blob/master/wayback-cdx-server/README.md , https://github.com/webrecorder/pywb/wiki/CDX-Server-API

## Wayback availability API and snapshot diffing
**When you see:** You just need "is there a capture near date X" from a script, or you need to see what changed between two captures.
**Try:**
```bash
curl "https://archive.org/wayback/available?url=example.com&timestamp=20200101"
# Visual diff between two captures (Changes tool in the Wayback UI):
# https://web.archive.org/web/diff/20200101000000/20220101000000/https://example.com/
```
**Pitfalls:** The availability API returns only the single closest snapshot. The Changes/diff view requires both captures to exist.
**Sources:** https://archive.org/help/wayback_api.php

## waybackurls / gau / waymore (bulk URL harvesting)
**When you see:** Web/OSINT hybrid challenges where an old endpoint, backup file, or parameter leaked in history; "find the old admin page".
**Try:** Pull historical URLs from Wayback, Common Crawl, OTX and URLScan in one go, then grep for interesting extensions/keywords.
```bash
go install github.com/tomnomnom/waybackurls@latest
echo example.com | waybackurls | sort -u > urls.txt
go install github.com/lc/gau/v2/cmd/gau@latest
gau --subs example.com | grep -Ei '\.(pdf|txt|bak|old|zip|sql|json|env|log)(\?|$)'
grep -Ei 'flag|secret|admin|backup|token|key' urls.txt
```
**Pitfalls:** Tools list URLs, not content; fetch each with the `id_` Wayback form. Common Crawl index may lag months.
**Sources:** https://github.com/tomnomnom/waybackurls , https://github.com/lc/gau

## archive.today (archive.ph / archive.is / archive.li / archive.md)
**When you see:** Social media posts or news articles that were deleted; the Wayback Machine has nothing; a link with `archive.ph/XXXXX` short code.
**Try:** Search archive.today for prior captures of a URL. It is often used for tweets, Instagram, Reddit and paywalled news. List captures for a whole domain with a wildcard.
```text
https://archive.ph/https://twitter.com/someuser/status/123        # list captures of that URL
https://archive.ph/*.example.com                                  # captures across a domain
https://archive.ph/newest/https://example.com
https://archive.ph/oldest/https://example.com
https://archive.ph/timegate/https://example.com                   # Memento TimeGate
```
**Pitfalls:** archive.today sometimes shows a CAPTCHA (solve it yourself manually; do not use bypass tools) and may block some VPN ranges. Its mirrors (.is/.ph/.li/.md/.vn/.fo) share one database, so try another mirror if one domain does not resolve.
**Sources:** https://archive.ph/ , https://timetravel.mementoweb.org/

## Memento TimeTravel (search many archives at once)
**When you see:** Nothing in Wayback; content might be in a national or other public archive (e.g., Library of Congress, Arquivo.pt, UK Web Archive, archive.today).
**Try:** Use TimeTravel to query many Memento-compliant archives for a URL at a date.
```text
https://timetravel.mementoweb.org/list/20200101000000/https://example.com
http://timetravel.mementoweb.org/api/json/20200101/https://example.com
```
**Pitfalls:** Coverage of small/local sites outside Wayback/archive.today is thin.
**Sources:** https://timetravel.mementoweb.org/

## Search engine caches and other "ghost copies"
**When you see:** A page was edited very recently (hours/days ago) and archives have not caught it.
**Try:** Google retired the public `cache:` operator in 2024, so rely on: Bing cache (the small arrow/"Cached" link next to some results), Yandex "Saved copy", the Wayback "Save Page Now" history, social media link previews (Facebook/Telegram/Discord previews keep the old title/description/image), RSS feeds (`/feed`, `/rss.xml`, `/atom.xml`), sitemap.xml, and Google Images thumbnails which may still show old images.
```text
https://example.com/feed        https://example.com/sitemap.xml        https://example.com/robots.txt
https://example.com/wp-json/wp/v2/posts   # WordPress REST API often exposes drafts' metadata, authors, old slugs
```
**Pitfalls:** Cached copies expire quickly; screenshot what you find. Different engines refresh at different speeds, so try them all.
**Sources:** https://archive.org/help/wayback_api.php

## Deleted social posts and profile history
**When you see:** "The user deleted the tweet / changed their bio / renamed the account".
**Try:** (1) Wayback with the exact post URL and with the profile URL; (2) archive.today; (3) search the post ID or the old username in quotes on search engines; (4) look for quote-tweets, replies or reposts that embed the original; (5) for X/Twitter, old usernames can still be found via the numeric user ID in archived pages; (6) check Ghost Archive / social archive mirrors used by journalists.
```text
https://web.archive.org/web/*/twitter.com/USERNAME*
https://web.archive.org/web/*/x.com/USERNAME*
https://web.archive.org/web/*/instagram.com/USERNAME*
```
**Pitfalls:** Many social sites block Wayback crawls or only archive the login wall. Both `twitter.com` and `x.com` URL forms must be tried; also `mobile.twitter.com` and `nitter` mirrors captured in the past.
**Sources:** https://archive.org/help/wayback_api.php , https://archive.ph/
