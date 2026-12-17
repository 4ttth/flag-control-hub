---
title: Social Media OSINT (X/Twitter, Instagram, Facebook, TikTok, Reddit, Discord, Telegram, YouTube, LinkedIn)
category: osint
tags: [socmint, twitter, x.com, advanced search, snowflake, tweet id timestamp, instagram, facebook, tiktok, tiktok timestamp, reddit, json, arctic shift, pullpush, discord, discord snowflake, widget.json, invite, telegram, t.me/s, tgstat, youtube, channel id, linkedin, mastodon, threads, spotify, steam, strava, pinterest, flickr]
sources: [https://developer.x.com/en/docs/x-api/v1/rules-and-filtering/search-operators, https://gist.github.com/andy-clarke-uofg/3b4e062a45323138bd28ec52d80eb7b1, https://maxintel.org/discord-osint.html, https://discord.com/developers/docs/reference#snowflakes, https://jjolley91.github.io/blog/huntress_ctf_2023/1.easy/discord_snowflake_scramble, https://ctftime.org/writeup/29554, https://maxintel.org/telegram-osint.html, https://github.com/The-Osint-Toolbox/Telegram-OSINT, https://arxiv.org/abs/2504.13279, https://trevorfox.com/tiktok-video-date-extractor/, https://github.com/ArthurHeitmann/arctic_shift, https://www.osintcombine.com/post/reddit-an-in-depth-guide-to-searching-and-monitoring, https://github.com/megadose/toutatis, https://ctftime.org/writeup/40679]
---
# Social Media OSINT

## X / Twitter advanced search operators
**When you see:** A handle, a tweet screenshot, "the user tweeted about it around <date>", a deleted tweet.
**Try:** Use the search box (logged in) with operators, sorted by "Latest".
```text
from:handle  to:handle  @handle               # by, replying to, mentioning
since:2024-01-01 until:2024-02-01             # dates (UTC; until is exclusive in most tests)
"exact phrase"  word -exclude  (a OR b)
filter:media  filter:images  filter:videos  filter:links  filter:replies  -filter:replies
min_retweets:10  min_faves:50  min_replies:5
url:example.com   lang:tl   list:<list_id>
conversation_id:<tweet_id>                    # whole thread
from:handle since_id:<id> max_id:<id>         # ID-based ranges
geocode:14.59,120.98,5km  near:Manila         # largely broken since 2023, try anyway
```
**Pitfalls:** Search requires login now. Twitter and x.com URLs are interchangeable; archived pages may be under either. Accounts can be renamed: the numeric user ID stays constant (visible in page source as `"rest_id"` or in archived JSON).
**Sources:** https://developer.x.com/en/docs/x-api/v1/rules-and-filtering/search-operators , https://gist.github.com/andy-clarke-uofg/3b4e062a45323138bd28ec52d80eb7b1

## Snowflake IDs -> timestamps (Twitter, Discord, others)
**When you see:** Long numeric IDs (17-19 digits) for tweets, Discord users/messages/servers, and the question asks "when was this created/posted".
**Try:** Shift right 22 bits and add the platform epoch (ms).
```python
tw = 1780000000000000000; print((tw >> 22) + 1288834974657)   # Twitter epoch (2010-11-04)
dc = 123456789012345678;  print((dc >> 22) + 1420070400000)   # Discord epoch 2015-01-01
import datetime; print(datetime.datetime.utcfromtimestamp(((dc>>22)+1420070400000)/1000))
```
TikTok video/comment IDs: top 32 bits = Unix seconds: `id >> 32`.
Instagram media IDs also embed time (`(id >> 23) + 1314220021721` ms, legacy shortcode = base64-ish encoding of the media ID).
Online: snowsta.mp, discord.id / Discord snowflake decoders, TikTok timestamp tool (Bellingcat/trevorfox).
**Pitfalls:** Tweets before Nov 2010 are not snowflakes. Discord message links `discord.com/channels/<guild>/<channel>/<message>` give three snowflakes in order.
**Sources:** https://discord.com/developers/docs/reference#snowflakes , https://jjolley91.github.io/blog/huntress_ctf_2023/1.easy/discord_snowflake_scramble , https://arxiv.org/abs/2504.13279 , https://trevorfox.com/tiktok-video-date-extractor/

## Discord OSINT (profiles, invites, widgets)
**When you see:** Discord invite links, usernames, server names, "the admin of the CTF Discord", bot profiles.
**Try:** Join the CTF's own Discord and read user profiles: About Me, pronouns, connected accounts (GitHub, Steam, Spotify, X), custom status, banner and spoiler text. Invite API reveals guild ID/name/icon/inviter without joining. Server widget (if enabled) lists online members and an instant invite.
```bash
curl -s "https://discord.com/api/v10/invites/<code>?with_counts=true" | jq     # guild id, name, inviter, member counts
curl -s "https://discord.com/api/guilds/<guild_id>/widget.json" | jq           # if widget enabled
# Avatars: https://cdn.discordapp.com/avatars/<user_id>/<hash>.png?size=4096
# Icons:   https://cdn.discordapp.com/icons/<guild_id>/<hash>.png
```
Enable Developer Mode (Settings > Advanced) to copy IDs. Search messages in a server: `from:user has:link in:#channel before:2024-01-01`.
**Pitfalls:** Flags in Discord CTFs are often in role names, channel topics, pinned messages, bot slash-command responses, or deleted messages quoted by others. Do not DM or harass real users.
**Sources:** https://maxintel.org/discord-osint.html , https://ctftime.org/writeup/29554 , https://ctftime.org/writeup/40679

## Telegram OSINT (users, channels, bots)
**When you see:** `t.me/` links, `@handle` with "bot" suffix, Telegram screenshots.
**Try:** `https://t.me/<name>` shows profile/channel title, bio, photo (no login). `https://t.me/s/<channel>` shows a public channel's web preview with all posts (scrollable, searchable with `?q=`). Index sites: tgstat, telemetr.io, lyzem. Dork with `site:t.me`. Bots: open them and send `/start`, `/help`, check their commands list and description.
```text
https://t.me/s/channelname
https://t.me/s/channelname?q=flag
https://t.me/s/channelname/123          # specific post
site:t.me "keyword"      site:t.me/s "keyword"
```
**Pitfalls:** Private groups need an invite (`t.me/+hash` or `joinchat`). Message edit history isn't public. The Wayback Machine has archived t.me/s pages since 2022.
**Sources:** https://maxintel.org/telegram-osint.html , https://github.com/The-Osint-Toolbox/Telegram-OSINT

## Instagram
**When you see:** A handle, a photo with Instagram UI, location tags, "check their story highlights".
**Try:** Check bio, external link, posts (geotags, tagged users, captions, comments, alt text), Highlights, Reels, tagged photos tab, followed hashtags. Public web viewers (they change often: e.g., imginn/picuki-like sites) let you browse without login. Location pages `instagram.com/explore/locations/<id>/` list posts from a place. Toutatis / Osintgram extract details but need a logged-in session cookie (use a throwaway account; do not use your personal account).
```text
https://www.instagram.com/<handle>/
https://www.instagram.com/p/<shortcode>/      https://www.instagram.com/reel/<shortcode>/
https://www.instagram.com/explore/tags/<tag>/
toutatis -u <handle> -s <sessionid>
```
**Pitfalls:** Instagram strips EXIF from uploads. Rate limiting/login walls are heavy; Wayback rarely has full posts. Archive.today often captures single posts.
**Sources:** https://github.com/megadose/toutatis

## Facebook
**When you see:** A page/group name, "posted on Facebook", PH challenges (Facebook is dominant in the Philippines: barangay pages, LGU pages, school pages, sari-sari store pages).
**Try:** Use Facebook search with filters (Posts, Photos, Videos, Places, Groups, Events; filter by date/location). Page "Page transparency" section shows creation date, name changes, and admin country. Photos have albums with captions/dates. Profile/page numeric IDs appear in page source (`"userID"`, `"pageID"`, `fb://profile/`), and `facebook.com/<numeric_id>` resolves.
```text
Page > About > "Page transparency" (creation date, previous names, admin locations)
https://www.facebook.com/<numeric_id>
https://www.facebook.com/search/posts/?q="exact phrase"
https://www.facebook.com/<page>/photos
site:facebook.com "exact phrase"
```
**Pitfalls:** Many features need login; use a sock-puppet that is not your personal account. Facebook strips EXIF but keeps an internal photo ID in filenames (`<num>_<num>_<num>_n.jpg`, the middle number is often the photo ID: `facebook.com/photo.php?fbid=<id>`).
**Sources:** https://www.osintcombine.com/post/reddit-an-in-depth-guide-to-searching-and-monitoring

## TikTok
**When you see:** TikTok link or screen recording with watermark (watermark shows @handle).
**Try:** Resolve short links (`vm.tiktok.com`, `tiktok.com/t/`) to get the full `/video/<id>` URL; decode posting time with `id >> 32`. Check profile bio, linked Instagram/YouTube, sounds (original sound name often equals the uploader), comments, and location stickers/hashtags. Download with yt-dlp for frames and metadata.
```bash
curl -sIL https://vm.tiktok.com/XXXX | grep -i location
python3 -c "print(__import__('datetime').datetime.utcfromtimestamp(7212345678901234567>>32))"
yt-dlp --write-info-json -o '%(id)s.%(ext)s' https://www.tiktok.com/@user/video/<id>
```
**Pitfalls:** Timestamp from the ID works even if the video is deleted. The displayed date in-app is relative ("3d ago").
**Sources:** https://arxiv.org/abs/2504.13279 , https://trevorfox.com/tiktok-video-date-extractor/

## Reddit (JSON endpoints, deleted content archives)
**When you see:** u/username, r/subreddit, "they deleted their comment".
**Try:** Append `.json` to almost any Reddit URL for raw data (created_utc, edited, author, IDs). User `about.json` gives account creation time and karma. Deleted/removed content: Arctic Shift and PullPush archives (Pushshift replacements), Reveddit (shows removal status), Wayback/archive.today.
```bash
curl -s -A 'osint-ctf' https://www.reddit.com/user/USERNAME/about.json | jq '.data.created_utc'
curl -s -A 'osint-ctf' "https://www.reddit.com/user/USERNAME/comments.json?limit=100"
curl -s -A 'osint-ctf' https://www.reddit.com/r/SUB/comments/<postid>.json
curl -s "https://arctic-shift.photon-reddit.com/api/comments/search?author=USERNAME&limit=100"
curl -s "https://api.pullpush.io/reddit/search/comment/?author=USERNAME"
```
Also use old.reddit.com (lighter, shows more) and Reddit search `author:USERNAME subreddit:SUB "text"`.
**Pitfalls:** Reddit blocks default curl user agents; set `-A`. Archives may lag or be missing recent months.
**Sources:** https://github.com/ArthurHeitmann/arctic_shift , https://www.osintcombine.com/post/reddit-an-in-depth-guide-to-searching-and-monitoring

## YouTube
**When you see:** Video link, channel handle, "when was it uploaded", "what's in the description".
**Try:** yt-dlp metadata (upload_date, description, tags, chapters, channel_id, location if set). Channel ID (`UC...`) is stable across renames. Old channel names show up on Wayback and in comment replies. Thumbnail URLs: `https://i.ytimg.com/vi/<id>/maxresdefault.jpg`. Amnesty's YouTube DataViewer-style tools show exact upload time.
```bash
yt-dlp --skip-download --write-info-json --write-description --write-comments URL
jq '.upload_date, .uploader_id, .channel_id, .tags' *.info.json
yt-dlp --write-subs --write-auto-subs --sub-langs all --skip-download URL   # captions often contain hidden text
```
**Pitfalls:** Unlisted videos are reachable by link only; playlists may include them. Community posts and "About" links contain pivots.
**Sources:** https://gist.github.com/andy-clarke-uofg/3b4e062a45323138bd28ec52d80eb7b1

## LinkedIn and company footprints
**When you see:** A company persona, employee names, "who is the CTO", office addresses.
**Try:** Company page (About, People, Posts, address), employee titles, posts mentioning events. Dork: `site:linkedin.com/in "Company" "Title"` and `site:linkedin.com/posts "event name"`. Logged-out views hide names ("LinkedIn Member"); search engines often cache the names.
**Pitfalls:** Respect privacy: only for CTF-fictional or explicitly in-scope organisations.
**Sources:** https://ctftime.org/writeup/40679

## Other platforms worth checking
**When you see:** A handle and nothing obvious on the big platforms.
**Try:** Mastodon/Fediverse (`@user@instance`, WebFinger: `https://instance/.well-known/webfinger?resource=acct:user@instance`), Bluesky (`bsky.app/profile/handle`, DID via `https://bsky.social/xrpc/com.atproto.identity.resolveHandle?handle=handle`), Threads, Pinterest, Flickr (keeps EXIF! map view), Strava (routes reveal home/gym), Spotify playlists (names/descriptions), Steam (`steamcommunity.com/id/<name>`, name history), Keybase (proofs link accounts), Gravatar (`https://en.gravatar.com/<username>.json`), About.me, Linktree, Medium, Dev.to, Chess.com/Lichess, Roblox, Minecraft (NameMC name history).
```bash
curl -s https://en.gravatar.com/USERNAME.json | jq
curl -s "https://api.mojang.com/users/profiles/minecraft/USERNAME"
```
**Pitfalls:** Flickr and some forums keep original EXIF; most big platforms strip it.
**Sources:** https://maxintel.org/telegram-osint.html
