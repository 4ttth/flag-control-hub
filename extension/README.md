# Flag Control Hub: browser extension

A Manifest V3 extension for Chrome, Edge, Brave and other Chromium browsers. It connects to a running [Flag Control Hub](https://github.com/4ttth/flag-control-hub) and:

- records every flag submission, challenge view and hint unlock you make on the CTF platform, so the team's notebook fills itself;
- warns you before you submit a flag that you or a teammate already tried, or on a challenge the team already solved;
- shows a 📚 knowledge-base tooltip when you highlight text, and adds right-click **Search Flag Control KB** and **Save this page to the Flag Control KB**.

## Install

**From the hub (easiest):** open the hub, go to **Settings**, find **Browser extension**, and click **Download flag-control-extension.zip**.

**From a release:** download `flag-control-hub-extension-<version>.zip` from the [Releases](https://github.com/4ttth/flag-control-hub/releases) page.

**From GitHub Packages (npm):**

```bash
# ~/.npmrc needs: @4ttth:registry=https://npm.pkg.github.com
# and a GitHub token with read:packages
npm pack @4ttth/flag-control-hub-extension
tar -xzf 4ttth-flag-control-hub-extension-*.tgz   # the extension is in ./package
```

Then load it:

1. Unzip it into a folder you'll keep.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder that contains `manifest.json`.
4. Click the extension icon, enter the hub address (for example `http://192.168.1.23:8080`), the team passphrase, your nickname and the CTF platform URL, then **Connect**.

## Permissions

`<all_urls>` is needed because every CTF runs on its own domain. The extension only reports to the hub address you enter, and only when you are logged in to it.
