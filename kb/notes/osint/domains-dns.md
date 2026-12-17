---
title: Domains, DNS, WHOIS and Certificate Transparency
category: osint
tags: [whois, rdap, dns, dig, nslookup, txt record, mx, spf, dmarc, dkim, axfr, zone transfer, subdomain enumeration, crt.sh, certificate transparency, censys, shodan, securitytrails, dnsdumpster, viewdns, reverse ip, reverse whois, passive dns, favicon hash, mmh3, google analytics id, tracker id, builtwith, subfinder, amass, dotph, .ph domain]
sources: [https://crt.sh/, https://dev.to/0012303/crtsh-has-a-free-api-find-every-ssl-certificate-for-any-domain-3ph7, https://github.com/turbot/steampipe-plugin-crtsh, https://www.gharchive.org/, https://dnsdumpster.com/, https://viewdns.info/, https://lookup.icann.org/, https://github.com/projectdiscovery/subfinder, https://github.com/owasp-amass/amass, https://www.shodan.io/search/filters, https://search.censys.io/, https://ctftime.org/writeup/40679]
---
# Domains, DNS, WHOIS and Certificate Transparency

## DNS records first (flags hide in TXT)
**When you see:** A domain name in a challenge, "check their records", "the DNS knows", an email domain.
**Try:** Query every record type. CTF authors love TXT records, but also check subdomain TXT like `_flag.`, `_dmarc.`, `_domainkey.`, and CAA/HINFO/LOC records.
```bash
dig +short TXT example.com
dig ANY example.com @1.1.1.1            # many servers refuse ANY; query types individually
for t in A AAAA MX NS TXT SOA CNAME CAA SRV PTR HINFO LOC; do echo "== $t"; dig +short $t example.com; done
dig TXT _dmarc.example.com ; dig TXT default._domainkey.example.com
dig -x 203.0.113.10                     # reverse PTR
nslookup -type=txt example.com          # Windows
dig AXFR example.com @ns1.example.com   # zone transfer (works on misconfigured CTF servers)
```
Online: Google Admin Toolbox Dig (toolbox.googleapps.com/apps/dig), dnschecker.org (propagation), mxtoolbox.com.
**Pitfalls:** Long TXT values are split into multiple quoted 255-byte strings; concatenate them. Values may be base64/hex. Caching: query the authoritative NS (`dig @ns1...`) to get fresh data.
**Sources:** https://dnsdumpster.com/ , https://viewdns.info/

## WHOIS and RDAP (registrant, dates, registrar)
**When you see:** "Who owns this domain", "when was it registered", a registrar/creation date in the flag.
**Try:**
```bash
whois example.com
whois -h whois.verisign-grs.com example.com      # registry (thin) then registrar (thick)
curl -s https://rdap.org/domain/example.com | jq   # RDAP JSON (modern WHOIS)
curl -s https://rdap.org/ip/8.8.8.8 | jq
# ICANN lookup UI: https://lookup.icann.org/
# .ph domains: https://www.dot.ph/whois  (dotPH registry)
```
Historical WHOIS (before privacy was enabled): whoxy.com, whoisology, viewdns.info/whoishistory, SecurityTrails, DomainTools (paid).
**Pitfalls:** Since GDPR (2018) most registrant data is redacted ("REDACTED FOR PRIVACY"); look at historical WHOIS or at the abuse/registrar fields instead. Dates are often in UTC; flag may want YYYY-MM-DD.
**Sources:** https://lookup.icann.org/ , https://viewdns.info/

## Certificate Transparency (crt.sh, Censys) for subdomains
**When you see:** Need hidden subdomains (dev., staging., admin., flag.), or a certificate serial/fingerprint in the challenge.
**Try:** CT logs list every publicly issued TLS certificate, including SAN names.
```bash
curl -s "https://crt.sh/?q=%25.example.com&output=json" | jq -r '.[].name_value' | sed 's/\*\.//' | sort -u
curl -s "https://crt.sh/?q=example.com&output=json&exclude=expired"
curl -s "https://crt.sh/?O=Example%20Org&output=json"        # by organisation name in cert
# direct Postgres (public, read-only):
psql -h crt.sh -p 5432 -U guest certwatch
```
Censys Search (certificates + hosts): `search.censys.io` with queries like `services.tls.certificates.leaf_data.subject.common_name: "example.com"`.
**Pitfalls:** crt.sh is often slow/timeouts (502): retry or use the Postgres interface or Censys. Wildcard certs (`*.example.com`) hide specific hostnames. Let's Encrypt certs reveal the exact issue date: great for timelines.
**Sources:** https://crt.sh/ , https://dev.to/0012303/crtsh-has-a-free-api-find-every-ssl-certificate-for-any-domain-3ph7 , https://github.com/turbot/steampipe-plugin-crtsh

## Passive subdomain enumeration tools
**When you see:** Broader recon of an organisation domain is needed.
**Try:**
```bash
subfinder -d example.com -all -silent
amass enum -passive -d example.com
assetfinder --subs-only example.com
# GUIs: dnsdumpster.com (with map), securitytrails.com, viewdns.info, rapiddns.io, chaos.projectdiscovery.io
```
**Pitfalls:** Passive sources are stale. In CTFs, do not brute-force or scan infrastructure that is not in scope.
**Sources:** https://github.com/projectdiscovery/subfinder , https://github.com/owasp-amass/amass , https://dnsdumpster.com/

## Passive DNS and historical DNS
**When you see:** "The site used to be hosted at a different IP", "before they moved to Cloudflare", finding the origin IP.
**Try:** SecurityTrails historical data, ViewDNS IP history (viewdns.info/iphistory), DNSDB/Farsight (paid), VirusTotal domain "Relations" tab (passive DNS, subdomains, communicating files), AlienVault OTX passive DNS.
```text
https://viewdns.info/iphistory/?domain=example.com
https://www.virustotal.com/gui/domain/example.com/relations
https://otx.alienvault.com/indicator/domain/example.com
```
**Pitfalls:** Free tiers limit results; cross-check multiple sources.
**Sources:** https://viewdns.info/

## Reverse IP, reverse WHOIS and shared identifiers
**When you see:** You have one domain and need sibling domains owned by the same actor.
**Try:** Pivot on: same IP (Bing `ip:` operator, viewdns reverse IP, HackerTarget reverseiplookup), same registrant email/org (reverse WHOIS on viewdns/whoxy), same Google Analytics `UA-`/`G-` or AdSense `pub-` IDs, same favicon hash, same TLS cert, same nameservers.
```bash
curl "https://api.hackertarget.com/reverseiplookup/?q=203.0.113.10"
curl -s https://example.com | grep -Eo "(UA-[0-9]+-[0-9]+|G-[A-Z0-9]{6,}|GTM-[A-Z0-9]+|pub-[0-9]{10,})"
# search those IDs on: builtwith.com/relationships, dnslytics.com, spyonweb (legacy), publicwww.com
```
**Pitfalls:** Shared hosting (one IP, thousands of domains) makes reverse IP noisy. CDN IPs (Cloudflare) are useless for reverse IP.
**Sources:** https://viewdns.info/

## Shodan / Censys / FOFA / ZoomEye host search
**When you see:** An IP, a banner string, an HTTP title, a favicon, "find the server", IoT/camera challenges.
**Try:**
```text
Shodan:  hostname:example.com   ssl:"Example Org"   http.title:"Login"   http.favicon.hash:-123456789
         org:"PLDT"  country:PH  city:"Angeles"   port:8080   product:"nginx"
Censys:  services.http.response.html_title: "Admin"   and  location.country: "Philippines"
# favicon hash (mmh3 of base64 with newlines, Shodan style)
python3 -c "import mmh3,requests,codecs;r=requests.get('https://example.com/favicon.ico');print(mmh3.hash(codecs.encode(r.content,'base64')))"
```
**Pitfalls:** Shodan's free account has filter limits; InternetDB (`https://internetdb.shodan.io/<ip>`) is free and keyless for basic ports/CVEs. Look but do not connect to or exploit third-party systems.
**Sources:** https://www.shodan.io/search/filters , https://search.censys.io/

## Website fingerprinting and on-page artifacts
**When you see:** A company/persona website; need author, CMS, or hidden data.
**Try:** View source (HTML comments), robots.txt, sitemap.xml, security.txt (`/.well-known/security.txt`), humans.txt, `/wp-json/wp/v2/users` (WordPress usernames), JS source maps (`.map`), favicon, `og:` meta tags, CSP headers listing third-party domains, response headers (`Server`, `X-Powered-By`).
```bash
curl -sI https://example.com
curl -s https://example.com/robots.txt https://example.com/sitemap.xml https://example.com/.well-known/security.txt
curl -s https://example.com/wp-json/wp/v2/users | jq '.[].slug'
whatweb https://example.com
```
**Pitfalls:** Check the same files on the Wayback Machine (older robots.txt often lists removed secret paths).
**Sources:** https://viewdns.info/ , https://www.gharchive.org/

## Email-domain checks (MX, SPF, DMARC tell the provider)
**When you see:** Need to know which mail provider or third-party services an organisation uses.
**Try:** MX shows Google Workspace (`aspmx.l.google.com`) / Microsoft 365 (`*.mail.protection.outlook.com`); SPF `include:` reveals SaaS senders (Mailchimp, Zendesk, SendGrid); TXT verification tokens (`google-site-verification=`, `MS=`, `facebook-domain-verification=`, `atlassian-domain-verification=`) reveal services in use.
```bash
dig +short MX example.com ; dig +short TXT example.com | tr ' ' '\n' | grep -i include
```
**Pitfalls:** Verification TXT records persist long after a service is dropped.
**Sources:** https://dnsdumpster.com/
