# Team SOP: competition day

How the team runs a jeopardy CTF (for example on CTFd) with this hub. Read it once before the event, then keep it open.

## T-minus 1 day: setup

- [ ] Start the hub on one laptop: `start.ps1 -NoBuild`, then confirm every check on [Settings → Toolbox](#/settings) is ✓.
- [ ] Share the LAN address and the team passphrase with teammates privately, never in a public channel.
- [ ] On [Settings](#/settings), set the **team name** and the **flag regex**. Use the event's real format, for example `CTF\{[^}]+\}`, so that tool output highlights flags automatically.
- [ ] Set **Hub LAN URL** to the laptop's venue-network address, if a challenge needs the request catcher. Never use a public tunnel.
- [ ] Every teammate installs the extension (Settings → Browser extension) and connects it. Submit flags on the platform with **your own account**: individual scores decide the Wildcard slot.
- [ ] No AI tools during the competition (FAQ 15), including on the hub laptop.
- [ ] Connect the CTF platform on **Settings → CTF platform** so challenges import and flags can be submitted from the hub. For CTFd, create a token in *CTFd → Settings → Access Tokens*, or paste your `session` cookie.
- [ ] Everyone logs in once and opens the [Terminal](#/terminal) to check that it works.
- [ ] Agree on who covers which categories, with two people on the big ones (web, crypto, pwn).
- [ ] Read the event rules. Note in particular whether automated scanners are allowed, the flag-sharing policy, and the infrastructure that is out of scope.
- [ ] Sleep. A rested brain beats a cram session.

## T+0: the first 30 minutes

1. **Connect the platform once** (Settings → CTF platform, the host's own token). The hub saves every challenge, its attachments and a one-time archive of linked pages in the background; none of it is shown on screen.
2. **Sweep the platform.** Each person opens every challenge in their categories on the platform. Each one you open becomes a [Notebook](#/board) entry with its category SOP checklist.
3. **Claim before you start.** Set the challenge to *Working* so your avatar shows on it. The sidebar shows who is viewing what.
4. **Do the easy ones first.** Early points build momentum and expose the event's flag format and quirks.

## Working a challenge

- Platform attachments are already downloaded to `/ctf/<challenge>/` in the terminal (archived link pages are in `/ctf/<challenge>/_archive/`). Drop your own files on [Files](#/files).
- Follow the [first 15 minutes](#/guides/triage) checklist before reaching for anything clever.
- **Write as you go in Live notes.** Record what you tried, what failed and your current hypothesis. Notes are shared live, so a teammate can pick up exactly where you left off.
- Paste useful intermediate values (keys, creds, offsets, URLs) into the [Clipboard](#/clipboard) with the right *kind* so nobody re-derives them.
- **Timebox: about 45 minutes with no progress means stop.** Mark the challenge *Stuck*, write a three-line status in the notes and press *Ask for help* for a fresh pair of eyes. Rotating people unblocks more challenges than grinding does.

## Flag hygiene

- Copy flags exactly. Watch for trailing spaces, newlines, and look-alike characters (`0/O`, `1/l/I`) in screenshots.
- Submit on the CTF platform with your own account. The extension checks the hub first (it warns if a teammate already tried that exact flag), records the result, and marks the notebook entry *Solved* for everyone.
- If a flag "doesn't work", check the wrapper format, the case, decoys (fake flags are common in stego and forensics), and whether the challenge needs `flag{...}` added around a raw value.
- Never brute-force flag submission. Most platforms rate-limit or penalize it.

## Communication

- Give short status updates out loud, such as *"pwn/heapster: leaked libc, working on tcache"*, and keep the challenge status (*Working*, *Stuck*) current. Put the details in the challenge notes.
- Share your terminal for pair debugging: `tmux attach -t <nick>`. The `team` session is shared by default.
- When you solve one, write the one-line trick at the top of its notes. Similar challenges often reuse it.

## End of event

- [ ] In the last hour, sweep every *Stuck* challenge for partial progress worth one more push.
- [ ] Export writeups: **Settings → Export writeups.md**, which collects every challenge's notes and flags.
- [ ] Back up the data volume: `backup.ps1`.
- [ ] Stop the hub (`start.ps1 -Stop`) and remove the firewall rule if this laptop is going back on an untrusted network.

## Rules of engagement

- Attack only the challenge infrastructure you are given, and only within the event's scope. Never attack the CTF platform, other teams or the network.
- Don't share flags or hints with other teams.
- If a challenge looks broken, ask the organizers through the official channel. Don't hammer it.
