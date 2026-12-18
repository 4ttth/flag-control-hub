<p align="center">
  <img src="docs/banner.svg" alt="Flag Control Hub - A CTF Team Platform" width="100%">
</p>

<p align="center">
  <a href="https://github.com/4ttth/flag-control-hub/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/4ttth/flag-control-hub/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/4ttth/flag-control-hub/pkgs/npm/flag-control-hub-extension"><img alt="Extension package" src="https://img.shields.io/badge/extension-GitHub%20Packages-22c55e?logo=github"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-eef1f6"></a>
  <img alt="Docker Compose" src="https://img.shields.io/badge/runs%20on-Docker%20Compose-2496ED?logo=docker&logoColor=white">
  <img alt="Works offline" src="https://img.shields.io/badge/works-offline-4fd1a5">
  <img alt="Platforms" src="https://img.shields.io/badge/syncs%20with-CTFd%20%C2%B7%20rCTF%20%C2%B7%20GZCTF-338ced">
</p>

<p align="center">
  <b>One laptop runs it. The whole team opens it in a browser.</b><br>
  A self-hosted workspace for jeopardy CTFs: a shared notebook of every challenge, live collaborative notes,<br>
  a Kali toolbox in the browser, a searchable offline knowledge base, and a browser extension that logs every flag attempt.
</p>

---

## Contents

- [Why](#why)
- [Features](#features)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [How teammates connect](#how-teammates-connect)
- [Browser extension](#browser-extension)
- [Connecting your CTF platform](#connecting-your-ctf-platform)
- [Knowledge base](#knowledge-base)
- [Architecture](#architecture)
- [Tips](#tips)
- [Backups and offline installs](#backups-and-offline-installs)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [License](#license)

## Why

At a LAN CTF, a team's real enemy is coordination: two people grinding the same challenge, a flag someone already tried, a useful command lost in a chat scroll, venue Wi-Fi that drops right when you need a tool. Flag Control Hub puts the whole team's state in one place that keeps working with no internet.

There is deliberately **no chat**. Talk in person, and put the details where they belong: in the challenge's notes.

## Features

| | |
|---|---|
| 📓 **Notebook** | Every challenge, grouped by category, with status (to do · working · stuck · solved), priority, who is on it, and who is looking at it right now. Entries appear on their own when a teammate opens a challenge on the platform. |
| 📝 **Live notes** | Markdown notes per challenge that several people edit at once (Yjs + CodeMirror), plus a writeups export after the event. |
| 🔄 **Platform sync** | Imports challenges, files, hints and solves from **CTFd**, **rCTF** and **GZCTF**, downloads attachments, and mirrors solves. Or add challenges by hand or bulk paste. |
| 🧩 **Browser extension** | Records every flag submission, view and hint unlock on the platform, **warns before a repeated flag**, and searches the knowledge base from highlighted text. |
| 🧰 **Kali toolbox** | Stego and file analysis (Aperisolve-style: exiftool, binwalk, zsteg, steghide, stegseek, bit planes…), crypto (ciphers, auto-decode, RSA quick-solve, RsaCtfTool, hash ID, john/hashcat), web (request catcher, JWT), pwn (checksec, ROP gadgets, disassembly, cyclic, exploit template), pcap forensics. |
| ⌨️ **Shared terminal** | A tmux session per person plus a shared `team` session, in the browser. Click a teammate to pair in their shell. |
| 📚 **Knowledge base** | Offline full-text search over curated technique notes, mirrored cheat-sheet repos and your own PDFs. Per-category SOP checklists keep the team methodical. |
| 📋 **Clipboard & files** | Shared clipboard (paste text or screenshots anywhere) and a shared file drop with hex, text and image preview. |
| 🧪 **CyberChef** | Bundled and served offline; one click updates it when the internet is up. |
| 🔔 **Activity alerts** | Toasts, sound and title flash for solves, new challenges and help requests. |

## Screenshots

<p align="center"><img src="docs/screenshots/notebook.png" alt="Notebook: every challenge with status and who is on it" width="100%"></p>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/knowledge.png" alt="Knowledge base search"><br><sub><b>Knowledge base:</b> offline search across notes, mirrored repos and PDFs.</sub></td>
    <td width="50%"><img src="docs/screenshots/guides.png" alt="Guides"><br><sub><b>Guides:</b> per-category playbooks and the team's SOP.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/settings.png" alt="Settings"><br><sub><b>Settings:</b> platform connection, flag regex, extension download and knowledge-base sources.</sub></td>
  </tr>
</table>

<sub>Screenshots use a demo team with made-up challenges.</sub>

## Quick start

**You need:** Docker Desktop (Windows 10/11 with WSL2) or Docker on Linux/macOS, about **10 GB** of disk for the images (around 7 GB without SecLists), 4 GB+ RAM for Docker, and internet **for the first build only**.

```powershell
git clone https://github.com/4ttth/flag-control-hub
cd flag-control-hub
powershell -ExecutionPolicy Bypass -File start.ps1
```

The script starts Docker Desktop if needed, creates `.env` with a random **team passphrase** and session secret, adds a Windows Firewall rule for the hub port (one admin prompt), builds and starts the containers, and prints the URLs and passphrase to share.

> The first build takes **15–40 minutes**: the toolbox image is several GB.

Open `http://localhost:8080`, enter the passphrase, pick a nickname, and you're in.

**Linux / macOS:** `./start.sh` (or `./start.sh --no-build`). Open the port in your firewall yourself.

| What | Command |
|---|---|
| Start again later (no rebuild) | `powershell -ExecutionPolicy Bypass -File start.ps1 -NoBuild` |
| Stop (data is kept) | `powershell -ExecutionPolicy Bypass -File start.ps1 -Stop` |
| Rebuild after `git pull` | `powershell -ExecutionPolicy Bypass -File start.ps1` |
| Logs | `docker compose logs -f hub` |
| Back up everything | `powershell -ExecutionPolicy Bypass -File backup.ps1` |

### Configuration (`.env`)

| Variable | Default | Meaning |
|---|---|---|
| `TEAM_PASSPHRASE` | random | The shared login. Changing it logs everyone out. If empty, the hub generates one and prints it in `docker compose logs hub`. |
| `SESSION_SECRET` | random | Signs session cookies. |
| `HUB_PORT` | `8080` | The port teammates connect to. |
| `INSTALL_SECLISTS` | `true` | Adds SecLists (~1.5 GB) to the toolbox. Set `false` for a smaller build. |

After editing `.env`, run `start.ps1` again.

## How teammates connect

1. Everyone joins the same network as the host laptop: venue Wi-Fi, a phone hotspot or a travel router.
2. They open the URL the start script printed, for example `http://192.168.1.23:8080`. Use the address of the adapter on the shared network, not a `vEthernet` one.
3. They enter the team passphrase and a nickname (letters, digits, `_`, `-`).

The hub serves plain HTTP on the LAN, so copy buttons use a fallback, alerts are in-app, and reading the clipboard works by pasting (Ctrl+V). It is designed for teams of up to about five people.

## Browser extension

The extension lives in [`extension/`](extension) and is published to **GitHub Packages** as [`@4ttth/flag-control-hub-extension`](https://github.com/4ttth/flag-control-hub/pkgs/npm/flag-control-hub-extension). Every [release](https://github.com/4ttth/flag-control-hub/releases) also carries a ready-to-load zip.

What it does on the CTF platform:

- logs each **flag submission, challenge view and hint unlock** to the hub, so the notebook fills itself;
- **stops you before a repeat**: it warns when you or a teammate already tried that exact flag, or when the challenge is already solved;
- shows a 📚 knowledge-base tooltip on highlighted text, and adds right-click **Search Flag Control KB** and **Save this page to the Flag Control KB**.

**Install**

1. Get the zip: in the hub under **Settings → Browser extension**, from a [release](https://github.com/4ttth/flag-control-hub/releases), or with `npm pack @4ttth/flag-control-hub-extension` (with `@4ttth:registry=https://npm.pkg.github.com` in your `.npmrc`).
2. Unzip it, open `chrome://extensions` (or `edge://extensions`), turn on **Developer mode**, and click **Load unpacked**.
3. Click the icon, enter the hub URL, the passphrase, your nickname and the platform URL, then **Connect**.

Teammates keep submitting with their own platform accounts as usual; the hub only records what happened.

## Connecting your CTF platform

Go to **Settings → CTF platform**, choose the type, fill in the fields, then **Test connection → Save → Sync now**. After that the hub syncs every 120 s: new challenges show up with an alert, files download into each challenge's folder, and platform solves are mirrored.

<details>
<summary><b>CTFd</b></summary>

- **URL:** the CTF's base URL, e.g. `https://ctf.example.com`.
- **Access token (recommended):** CTFd → **Settings → Access Tokens** → generate and paste.
- **Or session cookie:** copy the `session` cookie from DevTools. The hub fetches the CSRF nonce itself when submitting.
</details>

<details>
<summary><b>rCTF</b></summary>

- **URL:** the CTF's base URL.
- **Team login link (recommended):** paste the whole `https://ctf.example.com/login?token=…` link, or just the token.
- **Or auth token:** the `token` value from the site's local storage.
</details>

<details>
<summary><b>GZCTF</b></summary>

- **URL:** the platform's base URL.
- **Game ID:** the number in `https://ctf.example.com/games/<id>`.
- **Auth:** the `GZCTF_Token` cookie, or your username and password.
</details>

> rCTF and GZCTF support is best-effort and hasn't been tested against a live instance yet. Sync errors show under **Settings → Last error** and in `docker compose logs hub`.

- **Self-signed HTTPS** on a LAN platform: tick **ignore TLS errors** (it only affects the hub's connection to the platform).
- **No platform access?** Use **Settings → Bulk import**: one line per challenge, `category | name | points | description`, or a JSON array.

## Knowledge base

The hub indexes three sources into one offline keyword search (no AI and no embeddings, since many events ban AI tools during play):

| Source | Where | Notes |
|---|---|---|
| Curated notes | [`kb/notes/`](kb/notes) | Practical technique notes: detection signs, exact commands, pitfalls. Each `##` section is one search result. Included in this repo. |
| Mirrored repos | `kb/mirrors/` | Clone cheat-sheet repos here (for example awesome-ctf or ctf-wiki). Not committed. |
| Your PDFs | `kb/local/` | Drop cheat sheets and handouts here. Not committed. |

New notes appear without a rebuild, because the `kb/` folder is mounted into the hub. Click **Re-index** on the Knowledge base page after adding files. [`kb/RESEARCH.md`](kb/RESEARCH.md) is a brief for researching and posting new notes through the API.

## Architecture

```mermaid
flowchart LR
  subgraph Team["Teammates' browsers"]
    B["Hub web app<br/>(React + Vite)"]
    X["Extension<br/>(MV3)"]
  end
  P[("CTF platform<br/>CTFd · rCTF · GZCTF")]
  subgraph Host["Host laptop · Docker Compose"]
    H["hub · Node<br/>Express · Socket.IO · Yjs<br/>SQLite · port 8080"]
    T["toolbox · Kali<br/>FastAPI tools · ttyd + tmux"]
    V[("hubdata volume<br/>db · files · CyberChef")]
    K[["kb/ (bind mount)"]]
  end
  B -- "HTTP / WebSocket" --> H
  X -- "attempts, KB search" --> H
  X -. "you submit flags" .-> P
  H -- "sync" --> P
  H -- "/api/tools, /term proxy" --> T
  H --- V
  T --- V
  H --- K
```

Only the hub's port is published; the toolbox is reachable only through the hub. Both containers share the `hubdata` volume, so challenge files are at `/ctf/<id>-<name>/` in the terminal.

## Tips

<details>
<summary><b>Terminal and tmux pairing</b></summary>

- **Terminal → Mine** opens your own tmux session; **Team (shared)** is one session everyone types in; clicking a teammate's name joins *their* session.
- The **Path** button next to any file copies its terminal path.
- The terminal user has passwordless `sudo`. Anything installed with `apt` is lost when the toolbox image is rebuilt.
</details>

<details>
<summary><b>Request catcher</b></summary>

- Hook URLs look like `http://<laptop-ip>:8080/hook/<id>` and are **public** (no login) so challenge servers can call them.
- A target can only reach the hook if it can route to the laptop, which works for challenges on the venue LAN. **Do not expose the hub to the internet with a tunnel**: most events ban unauthorized external systems. If a challenge needs a public callback, ask the organizers.
</details>

<details>
<summary><b>Flag format</b></summary>

Set the team's **flag regex** in Settings (e.g. `picoCTF\{[^}]+\}`). It highlights flags in all tool output, warns about typos before you submit, and drives Crypto → Auto-decode.
</details>

<details>
<summary><b>After the event</b></summary>

**Settings → Export writeups.md** collects every challenge's notes into one Markdown file for the team's review. Many events forbid publishing competition data without the organizers' clearance, so check the rules before sharing it.
</details>

## Backups and offline installs

```powershell
powershell -ExecutionPolicy Bypass -File backup.ps1
```

This writes `backup-<timestamp>\data\` with the database, challenge files, tool output and CyberChef updates. `hub-snapshot.db` is a consistent copy taken while the hub runs. To restore into a fresh install:

```powershell
docker compose up -d
docker compose stop hub
copy backup-XXXX\data\hub-snapshot.db backup-XXXX\data\hub.db
del backup-XXXX\data\hub.db-wal, backup-XXXX\data\hub.db-shm -ErrorAction SilentlyContinue
docker compose cp backup-XXXX\data\. hub:/data
docker compose start hub
```

All data lives in the Compose volume `hubdata` (Docker names it `<folder>_hubdata`). `docker compose down` keeps it; `docker compose down -v` **deletes it**.

**Another laptop with no internet:** on a machine that already built the images, run `pack-offline.ps1` (it writes `ctf-hub-images.tar`, several GB). Copy the folder and the `.tar` over, then:

```powershell
docker load -i ctf-hub-images.tar
powershell -ExecutionPolicy Bypass -File start.ps1 -NoBuild
```

## Troubleshooting

| Problem | Fix |
|---|---|
| Teammates can't open the URL | Check the firewall rule: `Get-NetFirewallRule -DisplayName "CTF Hub*"`. Make sure Windows treats the network as **Private**, and that the Wi-Fi doesn't isolate clients (a phone hotspot rules that out). |
| Wrong IP printed | Use the adapter on the shared network (`ipconfig`), not `vEthernet (WSL)`. |
| "Toolbox unreachable" | `docker compose logs toolbox`, then `docker compose restart toolbox`. |
| Terminal is blank | Click **Reconnect**, or check `docker compose logs toolbox` for ttyd errors. |
| Platform sync errors | Read **Settings → Last error**. `401/403`: the token or cookie expired. "got HTML instead of JSON": use the base URL. Self-signed certificate: tick **ignore TLS errors**. |
| Platform on the same laptop | Use `http://host.docker.internal:<port>`; `localhost` inside the container is the container itself. |
| Forgot the passphrase | It's in `.env`, or run `docker compose exec hub cat /data/passphrase.txt`. |
| Build fails on a package | Optional tools only warn if missing. A failure in the first `apt-get` block or in `pip` stops the build; run it again, since Kali mirrors are sometimes flaky. |
| Out of disk space | `docker system prune`, and set `INSTALL_SECLISTS=false`. |

## Development

```bash
cd hub
npm install
DATA_DIR=./data TEAM_PASSPHRASE=dev node --watch server/index.js   # backend on :8080 (Node >= 22.13; 24 recommended)
npm run dev                                                        # Vite dev server, proxies to :8080
npm run build                                                      # production build -> hub/dist
```

Without the toolbox running, `/api/tools/*` returns 502.

```
hub/         Node backend (server/) and React frontend (web/)
toolbox/     Kali image: FastAPI tools API, ttyd + tmux, supervisord
extension/   Chromium MV3 extension (published to GitHub Packages)
kb/          Knowledge base notes and research brief
```

**CI** runs on every pull request and push to `main`: the web build, server and extension checks, and toolbox syntax, with one aggregate **CI passed** check. Publishing a GitHub release runs **Publish extension**, which pushes the extension to GitHub Packages and attaches the zip to the release.

## Acknowledgements

Built on [CyberChef](https://github.com/gchq/CyberChef), [Yjs](https://github.com/yjs/yjs), [CodeMirror](https://codemirror.net/), [ttyd](https://github.com/tsl0922/ttyd), [Kali Linux](https://www.kali.org/), [RsaCtfTool](https://github.com/RsaCtfTool/RsaCtfTool), [SecLists](https://github.com/danielmiessler/SecLists) and the [Arcanum](https://github.com/Arcanum-Sec) prompt-injection taxonomy. Knowledge-base notes list their sources at the top of each file.

## License

[MIT](LICENSE). Third-party tools and content keep their own licenses: CyberChef, the tools installed in the toolbox image, the Arcanum taxonomy, and the sources cited in the knowledge-base notes.
