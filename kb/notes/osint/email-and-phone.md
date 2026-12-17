---
title: Email and Phone Number Pivots
category: osint
tags: [email osint, holehe, ghunt, gaia id, google account, epieos, gravatar, haveibeenpwned, hibp, breach, email header, received, x-originating-ip, message-id, eml, msg, dkim, spf, email format, hunter.io, phone osint, phoneinfoga, e.164, libphonenumber, +63, carrier lookup, whatsapp wa.me, viber, telegram contact, google maps contributor]
sources: [https://github.com/megadose/holehe, https://github.com/mxrch/GHunt, https://bellingcat.gitbook.io/toolkit/more/all-tools/ghunt, https://epieos.com/, https://medium.com/@R00tendo/email-osint-techniques-c1e82efb253d, https://docs.gravatar.com/api/profiles/rest-api/, https://haveibeenpwned.com/API/v3, https://github.com/sundowndev/phoneinfoga, https://ctftime.org/writeup/33280, https://glsanclem.github.io/2025_wicys_target_ctf/main_challenges/d1-mystery-mail, https://github.com/google/libphonenumber]
---
# Email and Phone Number Pivots

## Holehe (which sites is this email registered on)
**When you see:** An email address for a persona; need to find what accounts it has.
**Try:** Holehe checks ~120 sites through their password-reset / signup flows without sending emails to the target.
```bash
pip3 install holehe
holehe persona@gmail.com
holehe persona@gmail.com --only-used        # show only sites where the email exists
holehe persona@gmail.com --only-used -C     # also write CSV
```
**Pitfalls:** Many modules hit rate limits (`[x]` rateLimit); rerun later or from another IP. Partially masked recovery emails/phones in the output (e.g., `p*****@gmail.com`, `+63 ** *** **89`) can be strong pivots. Use only on CTF personas.
**Sources:** https://github.com/megadose/holehe

## GHunt (Google account from an email / Gaia ID)
**When you see:** A Gmail or Google Workspace address, a Google Drive/Docs link, a Google Maps review, a Gaia ID (21-digit number).
**Try:** GHunt returns the account's name (if public), Gaia ID, profile picture, last profile edit, and public Google services (Maps reviews/photos, Calendar if public, YouTube). Requires logging in with a throwaway Google account via the GHunt Companion extension cookies.
```bash
pipx install ghunt
ghunt login                         # companion extension or paste cookies (throwaway account)
ghunt email persona@gmail.com --json out.json
ghunt gaia 1234567890123456789012
ghunt drive <file_or_folder_id>     # owner name/email/photo of a shared Drive file
ghunt geolocate <BSSID>
```
Google Maps contributions: `https://www.google.com/maps/contrib/<GAIA_ID>` (reviews, photos, ratings: frequently the location clue in CTF personas).
**Pitfalls:** AGPL license. Google changes internals often; update GHunt before the event. Do not use your personal Google account.
**Sources:** https://github.com/mxrch/GHunt , https://bellingcat.gitbook.io/toolkit/more/all-tools/ghunt

## Epieos and other web email lookups
**When you see:** You want a quick browser-based check without installing tools.
**Try:** epieos.com (Google account + site registration checks; some results now premium), Gravatar, OSINT Industries (paid), Hunter.io (email format of a company domain and verification), emailrep.io (reputation, first seen, profiles).
```text
https://epieos.com/
https://hunter.io/email-verifier
```
**Pitfalls:** Free tiers are limited. Verification by SMTP RCPT probing is noisy; in CTF prefer passive checks.
**Sources:** https://epieos.com/ , https://medium.com/@R00tendo/email-osint-techniques-c1e82efb253d

## Gravatar (email hash -> avatar and profile)
**When you see:** An email address and a WordPress/GitHub/Stack Overflow-style avatar, or an MD5/SHA-256 hash in an avatar URL.
**Try:** Gravatar URLs embed the hash of the lowercase trimmed email. Compute and request the profile.
```bash
e=$(printf '%s' ' Persona@Gmail.com ' | tr 'A-Z' 'a-z' | xargs)
h=$(printf '%s' "$e" | sha256sum | cut -d' ' -f1)      # md5sum also accepted for legacy
curl -s "https://gravatar.com/$h.json" | jq
curl -s "https://api.gravatar.com/v3/profiles/$h" | jq
curl -o avatar.jpg "https://gravatar.com/avatar/$h?s=2048&d=404"
```
Reverse: if you have an avatar hash from a comment section, hash candidate emails and compare.
**Pitfalls:** `d=404` returns 404 when no avatar exists (useful existence check).
**Sources:** https://docs.gravatar.com/api/profiles/rest-api/

## Breach exposure (Have I Been Pwned) without touching breach data
**When you see:** "Was this account in a breach?", "which breach leaked it".
**Try:** HIBP web search shows breach names and dates for an email (API needs a key). Pwned Passwords range API is free and anonymised (k-anonymity) to check if a password string appears in breaches.
```bash
h=$(printf '%s' 'P@ssw0rd' | sha1sum | tr a-f A-F | cut -c1-40)
curl -s https://api.pwnedpasswords.com/range/${h:0:5} | grep ${h:5}
```
**Pitfalls:** Do not download or use leaked credential dumps; that is illegal and out of scope. Breach names alone are enough for CTF answers.
**Sources:** https://haveibeenpwned.com/API/v3

## Email header analysis (.eml / .msg files)
**When you see:** An `.eml`, `.msg`, or pasted raw email; "find the sender's IP", "which mail server", "when was it sent", "was it spoofed".
**Try:** Read the headers bottom-up: the lowest `Received:` is closest to the sender. Look at `X-Originating-IP`, `X-Sender-IP`, `Return-Path`, `Reply-To` (often the real attacker), `Message-ID` (domain reveals the sending system), `X-Mailer`/`User-Agent`, `Authentication-Results` (SPF/DKIM/DMARC pass/fail), DKIM `d=` domain, `Date` and time zone, custom `X-` headers (flags hide here), and base64 MIME parts/attachments.
```bash
cat mail.eml | sed -n '1,/^$/p'                     # headers only
grep -iE '^(received|x-originating-ip|x-sender-ip|return-path|reply-to|message-id|x-mailer|authentication-results|dkim-signature):' -A2 mail.eml
munpack mail.eml          # or: ripmime -i mail.eml -d out/  (extract attachments)
python3 -c "import email,sys;m=email.message_from_file(open('mail.eml'));[print(p.get_content_type(),p.get_filename()) for p in m.walk()]"
msgconvert mail.msg       # Outlook .msg -> .eml (libemail-outlook-message-perl)
```
Online: Google Admin Toolbox Messageheader, MXToolbox header analyzer.
**Pitfalls:** Headers above the first trusted server can be forged. A missing provider-specific header (e.g., Gmail's `X-Gm-Message-State`) can reveal tampering. Times in headers carry offsets; convert to UTC.
**Sources:** https://ctftime.org/writeup/33280 , https://glsanclem.github.io/2025_wicys_target_ctf/main_challenges/d1-mystery-mail

## Phone number parsing and carrier/region info
**When you see:** A phone number (on a sign, a profile, a document), "which network", "which country/region".
**Try:** Normalise to E.164 (`+639171234567`). Use libphonenumber (Python `phonenumbers`) for validity, type (mobile/fixed), region and original carrier. PhoneInfoga runs local + numverify + search-engine dork scanners.
```bash
pip install phonenumbers
python3 - <<'EOF'
import phonenumbers as p
from phonenumbers import carrier, geocoder, timezone
n=p.parse("+63 917 123 4567")
print(p.is_valid_number(n), p.number_type(n), geocoder.description_for_number(n,"en"), carrier.name_for_number(n,"en"), timezone.time_zones_for_number(n))
print(p.format_number(n,p.PhoneNumberFormat.E164))
EOF
phoneinfoga scan -n "+639171234567"
phoneinfoga serve -p 8080          # web UI
```
Dork the number in all common formats: `"0917 123 4567"`, `"09171234567"`, `"+639171234567"`, `"917-123-4567"`.
**Pitfalls:** PH mobile number portability (RA 11202, 2019) means the prefix shows the original network only. PhoneInfoga v2 dropped Google scraping; dork manually.
**Sources:** https://github.com/sundowndev/phoneinfoga , https://github.com/google/libphonenumber

## Messaging apps: wa.me, Viber, Telegram, Signal
**When you see:** A phone number and the challenge hints at a chat app, profile picture, or status/about text.
**Try:** `https://wa.me/<number_without_plus>` opens a WhatsApp chat link (shows whether the number is on WhatsApp when opened in the app). Saving the number in a burner phone's contacts reveals WhatsApp/Viber/Telegram profile photo and "About" if public. Telegram usernames are public via `t.me/<username>`.
**Pitfalls:** Only do this for CTF-provided persona numbers; never message real people. Many CTFs forbid contacting anyone; read the rules.
**Sources:** https://medium.com/@R00tendo/email-osint-techniques-c1e82efb253d

## Email address format and provider clues
**When you see:** Need to guess a corporate email, or decide which provider an address uses.
**Try:** Corporate format from public examples (`first.last@`, `flast@`), Hunter.io domain search, PGP keyservers (`keys.openpgp.org/search?q=domain.com`), GitHub commit emails (see github-osint.md). Provider from MX records (see domains-dns.md). Plus-addressing (`user+tag@gmail.com`) and dots in Gmail are ignored by Gmail: normalise before searching.
```bash
curl -s "https://keys.openpgp.org/vks/v1/by-email/persona%40example.com"
```
**Pitfalls:** keys.openpgp.org only returns keys with verified emails.
**Sources:** https://medium.com/@R00tendo/email-osint-techniques-c1e82efb253d
