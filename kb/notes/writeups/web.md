---
title: Writeups: Web Application Security
category: writeups
tags: [web, sqli, xss, ssti, lfi, rfi, php-filter-chain, command-injection, ssrf, xxe, deserialization, prototype-pollution, jwt, cookies, idor, file-upload, nextjs, open-redirect, css-injection, dom-clobbering, burp, curl, sqlmap]
sources: [https://vicevirus.github.io/, https://github.com/Cajac/picoCTF-Writeups, https://warlocksmurf.github.io/, https://andrianllmm.dev/, https://github.com/flawwan/CTF-Writeups]
---
# Writeups: Web Application Security

Index of web exploitation writeups, from beginner (picoCTF) to regional finals (Wargames.MY, IBOH, ACS, CYDES).
Search tip: grep for the bug class (SQLi, SSTI, LFI, XSS, SSRF), the stack (PHP, Flask, Express, Next.js, Spring, WordPress) or a tool (sqlmap, Burp, php_filter_chain_generator).

## Hack4Gov 2025 (PH) — Next.js middleware challenge (web)
**Link:** https://andrianllmm.dev/posts/hack4gov25-reflections
**Technique keywords:** Next.js, middleware authorization bypass, CVE-2025-29927, x-middleware-subrequest header, framework CVE, Philippines DICT CERT-PH
**Key trick (own words, 2-4 lines):** A 200-point Hack4Gov web task fell to a recent framework CVE. Sending the internal `x-middleware-subrequest` header makes Next.js skip middleware auth. When a challenge runs a recent framework version, check its recent advisories (GitHub GHSA, NVD) first.

## Hack4Gov 2026 (PH, Region VI qualifier) — DICT chatbot (web)
**Link:** https://andrianllmm.dev/posts/hack4gov26-reflections
**Technique keywords:** Express.js, /chat endpoint, input fuzzing, empty and odd inputs, reflected/stored XSS, chatbot UI
**Key trick (own words, 2-4 lines):** The chatbot logic ran entirely on an Express server. Sending empty and malformed input to `/chat` showed the reply was rendered unsafely, so it was an XSS bug. Fuzz edge-case inputs against every JSON endpoint and watch how responses are rendered.

## IBOH CTF 2024 (MY) — Echoes of the System (web)
**Link:** https://vicevirus.github.io/posts/iboh-2024-writeup
**Technique keywords:** OS command injection, keyword blacklist bypass, quote splitting c''at, glob wildcards /???/c?t, shell tricks
**Key trick (own words, 2-4 lines):** The filter blocks literal words only. Break blocked commands with empty quotes or backslashes, or use `?`/`*` globs, so the shell rebuilds them after the filter has passed.

## IBOH CTF 2024 (MY) — Kelvin Diner (web)
**Link:** https://vicevirus.github.io/posts/iboh-2024-writeup
**Technique keywords:** PHP LFI to RCE, php://filter chain, Synacktiv php_filter_chain_generator, include()
**Key trick (own words, 2-4 lines):** With control over an include() path and no upload, a php://filter chain conjures arbitrary PHP from nothing. Generate one with php_filter_chain_generator and you have RCE.

## IBOH CTF 2024 (MY) — Warmup (web)
**Link:** https://vicevirus.github.io/posts/iboh-2024-writeup
**Technique keywords:** preg_replace single-pass filter, nested keyword bypass, str_replace
**Key trick (own words, 2-4 lines):** The filter strips a banned word once and doesn't loop. Nest the word inside itself (e.g. `flflagag`) so what's left after removal is the banned word.

## IBOH CTF 2024 (MY) — King (web)
**Link:** https://vicevirus.github.io/posts/iboh-2024-writeup
**Technique keywords:** Pillow ImageMath.eval, CVE-2022-22817, Python code injection, reverse shell, ngrok
**Key trick (own words, 2-4 lines):** The pinned Pillow version is the hint. User input reaching ImageMath.eval gives Python expression execution. Check requirements.txt versions against known CVEs.

## IBOH CTF 2024 (MY) — Kachow (web)
**Link:** https://vicevirus.github.io/posts/iboh-2024-writeup
**Technique keywords:** SQL injection, case-sensitive WAF, sqlmap --tamper=randomcase, hash cracking CrackStation, file upload race condition, threading
**Key trick (own words, 2-4 lines):** Mixed-case keywords get past the case-sensitive SQL blocklist, so you can dump and crack the admin hash. The upload saves a file before validating and deleting it. Race a request to it in that window.

## IBOH CTF 2024 (MY) — Pollution Donation Site (web)
**Link:** https://vicevirus.github.io/posts/iboh-2024-writeup
**Technique keywords:** Node.js prototype pollution, __proto__, unsafe merge, isAdmin, JSON body
**Key trick (own words, 2-4 lines):** A recursive merge of user JSON lets `{"__proto__":{"isAdmin":true}}` pollute every object. Look for custom merge/extend functions in Express apps.

## IBOH CTF 2024 (MY) — Productivity (web)
**Link:** https://vicevirus.github.io/posts/iboh-2024-writeup
**Technique keywords:** stored XSS, Jinja |safe filter, JavaScript template literal breakout, admin bot Selenium, cookie exfil webhook.site
**Key trick (own words, 2-4 lines):** The template marks user data `|safe` inside a JS template literal. Break out with a backtick and `${}` so the admin bot runs your payload and sends `document.cookie` to your webhook.

## Wargames.MY 2024 (MY) — Dear Admin (web)
**Link:** https://vicevirus.github.io/posts/wgmy-2024-web-writeup
**Technique keywords:** Twig SSTI, register_argc_argv, CLI option injection via query string, ftp:// wrapper, file_exists bypass, pyftpdlib, filter evasion
**Key trick (own words, 2-4 lines):** With register_argc_argv on, query-string spaces become argv, so you can smuggle a template-path option. Host a malicious Twig template on an FTP server (ftp:// passes file_exists) and build blocked words by concatenation.

## Wargames.MY 2024 (MY) — Warmup 2 (web)
**Link:** https://vicevirus.github.io/posts/wgmy-2024-web-writeup
**Technique keywords:** Dart Jaguar static server, path traversal, URL-encoded ../, /proc/self/environ
**Key trick (own words, 2-4 lines):** Encoded dot-dot sequences escape the static root. Read /proc/self/environ, because the flag was in an environment variable. Check environ whenever the flag isn't a file.

## Wargames.MY 2024 (MY) — Secret 2 (web/cloud)
**Link:** https://vicevirus.github.io/posts/wgmy-2024-web-writeup
**Technique keywords:** file read, Kubernetes service account token /var/run/secrets, HashiCorp Vault kubernetes auth, short TTL, scripting with curl and jq
**Key trick (own words, 2-4 lines):** Read the pod's service-account JWT, exchange it at Vault's kubernetes login for a client token, then read the KV secret. The 1-second TTL means it has to be scripted.

## Wargames.MY 2024 (MY) — WordMarket (web)
**Link:** https://vicevirus.github.io/posts/wgmy-2024-web-writeup
**Technique keywords:** WordPress plugin audit, wp_ajax_nopriv, admin-ajax.php, secret disclosure, user creation, LFI include()
**Key trick (own words, 2-4 lines):** grep the plugin for `wp_ajax_nopriv_` hooks, since those run unauthenticated. One leaks a secret that enables account creation, and then a plugin setting flows into include() for LFI.

## Wargames.MY 2024 (MY) — Wizard Chamber (web)
**Link:** https://vicevirus.github.io/posts/wgmy-2024-web-writeup
**Technique keywords:** Spring SpEL injection, WAF bypass concatenation, OpenRASP bypass, ReflectUtils defineClass, Java bytecode
**Key trick (own words, 2-4 lines):** The SpEL sink is blocked by a blocklist and RASP. Define your own class at runtime through Spring's ReflectUtils so you never call the hooked APIs directly. This is a hard one, for reference.

## CYDES 2025 (MY) — Baby Web (web)
**Link:** https://vicevirus.github.io/posts/cydes-2025-writeup
**Technique keywords:** Express query parsing, array parameter query[]=, includes() bypass, type confusion
**Key trick (own words, 2-4 lines):** Sending `query[]=` turns the input into an array, so `.includes("x")` checks array elements instead of substrings and the blacklist is skipped. Try array and object parameter forms on every Node endpoint.

## CYDES 2025 (MY) — Note Safe (web)
**Link:** https://vicevirus.github.io/posts/cydes-2025-writeup
**Technique keywords:** .NET Json.NET deserialization, TypeNameHandling.All, $type gadget, path traversal file listing, ILSpy
**Key trick (own words, 2-4 lines):** TypeNameHandling.All lets a `$type` field instantiate arbitrary classes. Use a file-read gadget, plus the traversal listing to learn the random flag filename.

## CYDES 2025 (MY) — Metasnoop (web)
**Link:** https://vicevirus.github.io/posts/cydes-2025-writeup
**Technique keywords:** PHP unserialize, archive metadata, phar-like, PHPGGC Guzzle gadget chain, object injection
**Key trick (own words, 2-4 lines):** The custom archive parser unserializes metadata from uploaded files. Embed a PHPGGC gadget chain for an installed library (Guzzle) to get code execution.

## CYDES 2025 (MY) — Googs (web)
**Link:** https://vicevirus.github.io/posts/cydes-2025-writeup
**Technique keywords:** SSRF allowlist prefix check, Google open redirect google.com/url?q=, internal endpoint
**Key trick (own words, 2-4 lines):** The allowlist only checks that the URL starts with Google's redirector. Use that redirect to bounce the server's request to localhost.

## CYDES 2025 (MY) — Noway (web)
**Link:** https://vicevirus.github.io/posts/cydes-2025-writeup
**Technique keywords:** SSRF URL parser confusion @, gopher:// to Redis, OTP write, debug command injection, XSS filter bypass decimal IP, chained exploit
**Key trick (own words, 2-4 lines):** Chain SSRF into gopher, write a known OTP into Redis, reach the debug endpoint, and steal the admin token with XSS loaded from a numeric-IP host. When gopher is allowed, Redis is usually the target.

## CYDES 2025 (MY) — CSS Playground (web)
**Link:** https://vicevirus.github.io/posts/cydes-2025-writeup
**Technique keywords:** CSS injection, Scroll-to-Text Fragment STTF, :target, exfiltration without JS
**Key trick (own words, 2-4 lines):** With only CSS injection, text fragments (`#:~:text=`) combined with CSS that fires a request on scroll can test guesses about page content.

## ASEAN Cyber Shield 2024 — Can you redirect me (web)
**Link:** https://vicevirus.github.io/posts/acs-2024-writeup
**Technique keywords:** admin bot, hostname allowlist, open redirect chain, Google redirect
**Key trick (own words, 2-4 lines):** The bot checks only the first hostname. An open redirect on an allowed domain sends it anywhere. Keep a list of public open redirects ready.

## ASEAN Cyber Shield 2024 — Convert SVG to PNG (web)
**Link:** https://vicevirus.github.io/posts/acs-2024-writeup
**Technique keywords:** XSLT injection, XXE, SVG upload, missing Content-Type, bot renders file, internal /flag route
**Key trick (own words, 2-4 lines):** A second endpoint serves uploads without a Content-Type, so the bot renders an uploaded XSLT document that fetches the internal flag route and leaks it.

## ASEAN Cyber Shield 2024 — SimpleParser (web)
**Link:** https://vicevirus.github.io/posts/acs-2024-writeup
**Technique keywords:** happy-dom CVE-2024-51757, npm audit, case-sensitive script filter, <ScRiPt>
**Key trick (own words, 2-4 lines):** Run npm audit or Snyk on package.json. The vulnerable happy-dom executes scripts, and a mixed-case tag gets past the case-sensitive filter.

## ASEAN Cyber Shield 2024 — Find Admin Info (web)
**Link:** https://vicevirus.github.io/posts/acs-2024-writeup
**Technique keywords:** Express body-parser extended:true, qs nested objects, password[$ne] style, SQL logic change
**Key trick (own words, 2-4 lines):** With extended parsing, `username[]=` and `password[x]=` turn into arrays and objects, which changes how the query is built. Type confusion in auth checks.

## ASEAN Cyber Shield 2024 — Alien Shop (web)
**Link:** https://vicevirus.github.io/posts/acs-2024-writeup
**Technique keywords:** addslashes bypass, SQLi, cookie overrides parameter, PHP session file injection, include session file
**Key trick (own words, 2-4 lines):** Query results are written into a PHP session file that is later included. Put PHP code in that data and it executes.

## ASEAN Cyber Shield 2024 — My First To do List (web/rev)
**Link:** https://vicevirus.github.io/posts/acs-2024-writeup
**Technique keywords:** compiled React bundle, client-side flag check, Z3 constraints, XOR
**Key trick (own words, 2-4 lines):** The flag check lives in minified JS. Pull out the constraints and solve them with Z3 instead of reading by hand.

## ASEAN Cyber Shield 2023 Quals — PHP Session Upload Progress LFI (web)
**Link:** https://vicevirus.github.io/posts/acs-2023-qual
**Technique keywords:** LFI include_once, PHP_SESSION_UPLOAD_PROGRESS, session.upload_progress, /tmp/sess_, race, phpinfo
**Key trick (own words, 2-4 lines):** phpinfo shows upload_progress is enabled. Send a multipart upload with PHP code in the progress field and it lands in the session file, then include that file. A classic LFI-to-RCE with no upload feature needed.

## ASEAN Cyber Shield 2023 Finals — Ziggerling / Zigger Zagger (web)
**Link:** https://vicevirus.github.io/posts/acs-2023-finals
**Technique keywords:** jeopardy-defense, gnuboard CMS, UNION SQLi, filename SQLi, boolean blind, SUBSTRING, access.log checker payload
**Key trick (own words, 2-4 lines):** In jeopardy-defense, the checker's own requests show up in access.log and reveal the exploit path. The uploaded filename went unfiltered into SQL, so a boolean-blind oracle (alert vs redirect) leaks data.

## Grey Cat The Flag 2024 (SG) — Markdown Parser (web)
**Link:** https://vicevirus.github.io/posts/greycat-2024-writeup
**Technique keywords:** custom markdown parser, code fence language attribute, attribute breakout XSS, admin bot cookie theft
**Key trick (own words, 2-4 lines):** The fenced-code language string goes unescaped into a class attribute. Close the attribute and tag to inject a script.

## Grey Cat The Flag 2024 (SG) — Greyctf Survey (web)
**Link:** https://vicevirus.github.io/posts/greycat-2024-writeup
**Technique keywords:** JavaScript parseInt, scientific notation 1e-7, type coercion, range check bypass
**Key trick (own words, 2-4 lines):** A tiny float like 0.0000005 stringifies to "5e-7", and parseInt reads it as 5. That passes a small-range check but adds a large value.

## Grey Cat The Flag 2024 (SG) — Beautiful Styles (web)
**Link:** https://vicevirus.github.io/posts/greycat-2024-writeup
**Technique keywords:** CSS injection, attribute selector input[value^=], background-image exfil, char-by-char brute force
**Key trick (own words, 2-4 lines):** Each `[value^="prefix"]` selector loads a unique URL only when it matches. Script the prefix extension character by character.

## BackdoorCTF 2024 — Cascade Chaos (web)
**Link:** https://vicevirus.github.io/posts/backdoor-ctf-2024-writeup
**Technique keywords:** DOM clobbering, DOMPurify disabled via global, XSS chain, second-origin XSS, CORS bypass
**Key trick (own words, 2-4 lines):** An element with a chosen id overwrites a global config flag and turns off sanitizing. Use that XSS to reach a second internal service.

## BackdoorCTF 2024 — Juggernaut (web)
**Link:** https://vicevirus.github.io/posts/backdoor-ctf-2024-writeup
**Technique keywords:** query string parsing mismatch, last = segment check, XSS in script context
**Key trick (own words, 2-4 lines):** The validator and the renderer parse the query differently. Hide the payload in a part only the renderer uses.

## rENTAS CTF 2024 (MY) — simplelazy (web)
**Link:** https://warlocksmurf.github.io/posts/rentasctf2024
**Technique keywords:** PHP include() GET parameter, php_filter_chain_generator, LFI to RCE
**Key trick (own words, 2-4 lines):** The page includes a file named in a GET parameter. Generate a filter chain that writes a webshell expression and run commands. This pattern recurs across MY/PH events.

## rENTAS CTF 2024 (MY) — La Itu Je! (web)
**Link:** https://warlocksmurf.github.io/posts/rentasctf2024
**Technique keywords:** hidden /register.php, HTML comment, obfuscated JavaScript, de-obfuscation, client-side code check
**Key trick (own words, 2-4 lines):** Find the register endpoint in a comment (or by fuzzing), then de-obfuscate the JS to see how the required code is generated.

## rENTAS CTF 2024 (MY) — Bring Your Own Script (web)
**Link:** https://warlocksmurf.github.io/posts/rentasctf2024
**Technique keywords:** recursive crawler, BeautifulSoup, many directories, image flag, python requests
**Key trick (own words, 2-4 lines):** A deep tree of directories means you should write a crawler to visit every link and find the one page with an image.

## XMAS CTF 2018 — Santa's helper mechagnome (web)
**Link:** https://github.com/flawwan/CTF-Writeups/blob/master/XMAS2018/Santas%20helper%20mechagnome/writeup.md
**Technique keywords:** Discord bot, command injection, parameter fuzzing, OWASP command injection, chained secret (restart codes)
**Key trick (own words, 2-4 lines):** Rule out the bot commands that take no input. Test each argument of the remaining ones for shell metacharacters. The second argument of the letter-sending command was injectable and leaked codes for a privileged command. Chat bots are web inputs too.

## picoCTF 2025 — SSTI1 (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2025/Web_Exploitation/SSTI1.md
**Technique keywords:** Jinja2 SSTI, {{7*7}}, template engine decision tree, config, __globals__, os.popen
**Key trick (own words, 2-4 lines):** Echoing `{{7*7}}` as 49 confirms server-side templating. Climb from a known object to `os` (e.g. via `request.application.__globals__`) and run commands.

## picoCTF 2025 — head-dump (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2025/Web_Exploitation/head-dump.md
**Technique keywords:** API docs /api-docs Swagger, Node heapdump endpoint, .heapsnapshot, grep
**Key trick (own words, 2-4 lines):** The site's API documentation lists a heap-dump endpoint. Download the snapshot and grep it for secrets that sit in memory.

## picoCTF 2025 — n0s4n1ty 1 (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2025/Web_Exploitation/n0s4n1ty_1.md
**Technique keywords:** unrestricted file upload, PHP webshell, sudo -l NOPASSWD, privilege escalation
**Key trick (own words, 2-4 lines):** The profile-picture upload accepts .php. Upload a one-line webshell, run `sudo -l`, then read /root.

## picoCTF 2025 — Cookie Monster Secret Recipe (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2025/Web_Exploitation/Cookie_Monster_Secret_Recipe.md
**Technique keywords:** cookie inspection, DevTools Application tab, URL-decode, base64
**Key trick (own words, 2-4 lines):** A failed login still sets a cookie. Decode it (URL, then base64).

## picoCTF 2025 — Apriti Sesamo (web)
**Link:** https://kur0sh1r0.gitbook.io/ctf-writeups/picoctf/web-exploitation/picoctf-2025-web-exploitation-apriti-sesamo-writeup
**Technique keywords:** emacs backup file ~, source disclosure, PHP sha1 array type juggling, username[]=, password[]=
**Key trick (own words, 2-4 lines):** Requesting the page with a trailing `~` returns the backup source. That shows a sha1 comparison which returns NULL for arrays, so sending both fields as arrays passes the check. Written by a PH player (Kur0Sh1r0).

## picoCTF 2024 — IntroToBurp (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2024/Web_Exploitation/IntroToBurp.md
**Technique keywords:** Burp Suite proxy, intercept, OTP parameter removal, request tampering
**Key trick (own words, 2-4 lines):** The 2FA step trusts the request. Drop or blank the OTP parameter in Burp Repeater.

## picoCTF 2024 — Bookmarklet / Unminify / WebDecode (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2024/Web_Exploitation/Bookmarklet.md
**Technique keywords:** DevTools console, run JavaScript, minified source, beautify, base64 in HTML attribute
**Key trick (own words, 2-4 lines):** Warm-ups: run the provided JS in the console, beautify the minified HTML, or decode a base64 attribute. Always use view-source and the Network tab first.

## picoCTF 2024 — Trickster (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/tree/main/picoCTF_2024/Web_Exploitation
**Technique keywords:** file upload bypass, PNG magic bytes, double extension .png.php, robots.txt, PHP webshell
**Key trick (own words, 2-4 lines):** The upload checks only that the name contains .png and that the file starts with PNG magic bytes. Prepend the magic bytes to a PHP webshell named x.png.php.

## picoCTF 2023 — SOAP (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2023/Web_Exploitation/SOAP.md
**Technique keywords:** XXE, XML external entity, Burp, /etc/passwd, DOCTYPE SYSTEM file://
**Key trick (own words, 2-4 lines):** The form posts XML. Add a DOCTYPE with an external entity pointing at file:///etc/passwd and reference it in a field that gets echoed back.

## picoCTF 2023 — More SQLi (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2023/Web_Exploitation/More_SQLi.md
**Technique keywords:** SQLite injection, login bypass, UNION SELECT, sqlite_master, error message shows query
**Key trick (own words, 2-4 lines):** The error page prints the SQL, showing that the password field comes first. Bypass with `' OR 1=1--`, then UNION-enumerate sqlite_master to find the hidden table.

## picoCTF 2023 — Java Code Analysis!?! (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2023/Web_Exploitation/Java_Code_Analysis.md
**Technique keywords:** JWT forging, hardcoded secret in source, Spring Boot, role claim admin, jwt.io
**Key trick (own words, 2-4 lines):** The supplied source shows how the JWT signing secret is derived. Forge a token with an admin role to read the restricted book.

## picoCTF 2023 — findme / MatchTheRegex (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2023/Web_Exploitation/findme.md
**Technique keywords:** redirect chain, DevTools Network Preserve log, base64 id parameters, regex ^p.....F!?
**Key trick (own words, 2-4 lines):** Flag pieces sit in the ids of intermediate redirects, so enable Preserve log. In MatchTheRegex the JS source shows the regex to satisfy.

## picoCTF 2022 — SQLiLite (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2022/Web_Exploitation/SQLiLite.md
**Technique keywords:** login SQLi admin'--, comment out password, flag in HTML hidden
**Key trick (own words, 2-4 lines):** Classic: `admin' -- -` as the username comments out the password check. The flag is hidden in the response source.

## picoCTF 2022 — Forbidden Paths (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2022/Web_Exploitation/Forbidden_Paths.md
**Technique keywords:** path traversal, relative path ../../../../flag.txt, absolute path filter
**Key trick (own words, 2-4 lines):** Absolute paths are blocked but relative traversal is not. Climb from the web root with `../`.

## picoCTF 2022 — Roboto Sans / Secrets / Search source / Includes / Inspect HTML (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2022/Web_Exploitation/Roboto_Sans.md
**Technique keywords:** robots.txt, base64 Disallow entries, hidden directories, CSS/JS comments, view-source, wget -r mirror
**Key trick (own words, 2-4 lines):** The beginner recon checklist: robots.txt, sitemap, comments in HTML, CSS and JS, guessable folders (`secret/`, `hidden/`), and mirroring the site to grep it.

## picoCTF 2022 — Power Cookie / Local Authority (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2022/Web_Exploitation/Power_Cookie.md
**Technique keywords:** cookie isAdmin=1, client-side auth, secure.js credentials, DevTools
**Key trick (own words, 2-4 lines):** Flip a boolean cookie, or read credentials hardcoded in a client JS file. Any auth decision made on the client can be tampered with.

## picoCTF 2021 — Most Cookies (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Web_Exploitation/Most_Cookies.md
**Technique keywords:** Flask session cookie, secret key brute force, flask-unsign, wordlist from source, very_auth admin
**Key trick (own words, 2-4 lines):** The secret key is picked from a short list in the source. Brute-force it with flask-unsign, then re-sign the session with admin values.

## picoCTF 2021 — More Cookies (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Web_Exploitation/More_Cookies.md
**Technique keywords:** encrypted cookie, AES-CBC bit flipping, homomorphic hint, base64 double, admin=1
**Key trick (own words, 2-4 lines):** Without the key, flipping single bits in the CBC ciphertext changes predictable plaintext bits. Brute-force each position until admin is set.

## picoCTF 2021 — Who are you? / GET aHEAD (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Web_Exploitation/Who_are_you.md
**Technique keywords:** HTTP headers, User-Agent, Referer, Date, DNT, X-Forwarded-For, Accept-Language, HEAD method, curl -I
**Key trick (own words, 2-4 lines):** Each error names the next header to forge (UA, Referer, Date, DNT, XFF with a Swedish IP, language). For GET aHEAD, send a HEAD request and read the response headers.

## picoCTF 2021 — It is my Birthday (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Web_Exploitation/It_is_my_Birthday.md
**Technique keywords:** MD5 collision, two different PDFs same hash, Marc Stevens collision files, PHP == check
**Key trick (own words, 2-4 lines):** Upload two different files with the same MD5, using the well-known public collision pairs renamed to .pdf.

## picoCTF 2021 — Some Assembly Required 1/2 (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Web_Exploitation/Some_Assembly_Required_1.md
**Technique keywords:** WebAssembly .wasm, wasm2wat, strings, XOR in wasm, obfuscated JS loader
**Key trick (own words, 2-4 lines):** The JS loads a wasm module. Download it and run strings, or convert it with wasm2wat. Part 2 XORs the flag bytes with a single key.

## picoCTF 2021 — Scavenger Hunt / Cookies (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2021/Web_Exploitation/Scavenger_Hunt.md
**Technique keywords:** .htaccess, .DS_Store, robots.txt, HTML comments, cookie name enumeration, curl loop
**Key trick (own words, 2-4 lines):** Flag parts hide in dotfiles (.htaccess, .DS_Store) and robots.txt. In Cookies, iterate the cookie value 0..N with curl until one returns the flag.

## picoCTF 2026 — Old Sessions (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoCTF_2026/Web_Exploitation/Old_Sessions.md
**Technique keywords:** session hijacking, exposed /sessions page, Flask session cookie replay, never-expiring sessions
**Key trick (own words, 2-4 lines):** A message mentions a debug page that lists live session cookies. Replace your cookie with the admin's. Read every message or post in the app for hidden paths.

## picoCTF Library — JAuth (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/Challenge_Library_Exclusive/Web_Exploitation/JAuth.md
**Technique keywords:** JWT alg none, unsigned token, role admin, trailing dot signature
**Key trick (own words, 2-4 lines):** Change the header to `"alg":"none"`, set role=admin, and leave the signature empty (keep the trailing dot). Always test alg:none and weak HS256 secrets on JWTs.

## picoMini by redpwn — login / caas (web)
**Link:** https://github.com/Cajac/picoCTF-Writeups/blob/main/picoMini_by_redpwn/Web_Exploitation/caas.md
**Technique keywords:** client-side JS login base64, cowsay command injection via URL path, ; ls
**Key trick (own words, 2-4 lines):** In login, the JS compares against base64 strings. In caas, the URL path goes into a shell cowsay command, so `;cat flag` works.
