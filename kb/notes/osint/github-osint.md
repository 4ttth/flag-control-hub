---
title: GitHub and Git OSINT (commit emails, deleted data, gists, keys)
category: osint
tags: [github, git, commit email, .patch, .diff, events api, gist, ssh keys, gpg keys, noreply, dangling commit, force push, deleted fork, cfor, gh archive, trufflehog, gitleaks, git log, git fsck, reflog, gitlab, code search, osgint, git2mail]
sources: [https://trufflesecurity.com/blog/anyone-can-access-deleted-and-private-repo-data-github, https://trufflesecurity.com/blog/how-to-scan-force-pushed-commits-for-secrets, https://neodyme.io/de/blog/github_secrets, https://github.com/hippiiee/osgint, https://github.com/exti0p/git2mail, https://docs.github.com/en/rest/activity/events, https://www.gharchive.org/, https://ctftime.org/writeup/29132]
---
# GitHub and Git OSINT (commit emails, deleted data, gists, keys)

## Commit author email via .patch / .diff
**When you see:** A GitHub username or repo in the challenge, "find the developer's email", "contact the author", a persona that "codes".
**Try:** Open any commit the person authored and append `.patch`. The `From:` line carries the author name and email used in `git config`. Also check every repo, including forks where they pushed commits.
```text
https://github.com/USER/REPO/commit/<sha>.patch
https://github.com/USER/REPO/commit/<sha>.diff
https://github.com/USER/REPO/pull/<n>.patch          # PR patches list each commit's author
https://github.com/USER/REPO/commits?author=USER
```
```bash
git clone https://github.com/USER/REPO && cd REPO
git log --all --format='%H %an <%ae> | %cn <%ce> | %ad' | sort -u -k2
git shortlog -sne --all
```
**Pitfalls:** `ID+user@users.noreply.github.com` means the user enabled email privacy; the number before `+` is the numeric account ID (useful for tracking renamed accounts). Authors can set any name/email, so emails can be spoofed. Committer and author can differ: check both `%ae` and `%ce`.
**Sources:** https://github.com/exti0p/git2mail , https://github.com/hippiiee/osgint

## GitHub REST API user and events endpoints
**When you see:** You need a user's numeric ID, creation date, recent pushes, or emails without cloning.
**Try:** No token is needed for light use (60 requests/hour unauthenticated).
```bash
curl -s https://api.github.com/users/USER              # id, created_at, bio, blog, company, location, twitter_username
curl -s https://api.github.com/user/12345678           # look up by numeric ID (survives renames)
curl -s https://api.github.com/users/USER/events/public | grep -Eo '"email": *"[^"]+"' | sort -u
curl -s https://api.github.com/users/USER/repos?per_page=100
curl -s https://api.github.com/users/USER/gists
curl -s https://api.github.com/users/USER/followers ; curl -s https://api.github.com/users/USER/following
curl -s https://api.github.com/users/USER/orgs
curl -s "https://api.github.com/search/commits?q=author-email:someone@example.com"
```
**Pitfalls:** The public events feed only covers roughly the last 90 days / 300 events. Search API has its own lower rate limit. Users can hide email in events if they use noreply.
**Sources:** https://docs.github.com/en/rest/activity/events

## SSH and GPG public keys (.keys / .gpg)
**When you see:** "Which other services does this person use", a key fingerprint in the challenge, a GPG-signed message, or an SSH key you must match.
**Try:** GitHub (and GitLab) publish user public keys. GPG keys contain UIDs with name and email.
```bash
curl https://github.com/USER.keys
curl https://github.com/USER.gpg | gpg --list-packets      # shows user IDs and emails
curl https://gitlab.com/USER.keys ; curl https://gitlab.com/USER.gpg
ssh-keygen -lf <(curl -s https://github.com/USER.keys)      # fingerprints to compare
curl -s https://api.github.com/users/USER/gpg_keys
```
**Pitfalls:** Same SSH key on two accounts strongly links them. GPG UIDs may contain an older email than the commit history.
**Sources:** https://github.com/hippiiee/osgint

## Force-pushed / dangling commits still reachable on GitHub
**When you see:** "I removed the secret and force-pushed", "the history was rewritten", repo history looks too clean, a commit count that does not match.
**Try:** GitHub keeps objects from force pushes. Find old SHAs in the repo events (PushEvent `before` field, especially push events with zero commits), then open them directly. Short SHAs (as few as 4 to 7 hex chars) resolve in the web UI if unique.
```bash
curl -s https://api.github.com/repos/OWNER/REPO/events | grep -Eo '"(before|head|sha)": *"[0-9a-f]{40}"' | sort -u
# open: https://github.com/OWNER/REPO/commit/<sha>   (and add .patch)
curl -s https://api.github.com/repos/OWNER/REPO/commits/<sha>
# Activity view shows force pushes in the UI:
# https://github.com/OWNER/REPO/activity?activity_type=force_push
```
**Pitfalls:** Events API only goes back ~90 days; for older events use GH Archive (BigQuery or hourly JSON dumps). GitHub may show a banner "This commit does not belong to any branch" which is exactly what you want.
**Sources:** https://trufflesecurity.com/blog/how-to-scan-force-pushed-commits-for-secrets , https://neodyme.io/de/blog/github_secrets , https://ctftime.org/writeup/29132

## Deleted forks and private-repo data (Cross Fork Object Reference, CFOR)
**When you see:** A fork that was deleted, "they made the repo private", but the upstream repo is still public.
**Try:** Commits pushed to any fork in a fork network can be fetched through any other repository in the same network by SHA. If you know/guess the SHA (from events, GH Archive, links, issue comments), browse `https://github.com/UPSTREAM_OWNER/REPO/commit/<sha>`. TruffleHog has an experimental mode that brute-forces short SHAs across a fork network.
```bash
trufflehog github-experimental --repo https://github.com/OWNER/REPO.git --object-discovery
```
**Pitfalls:** Slow, rate-limited. GitHub says this is intended behaviour of fork networks.
**Sources:** https://trufflesecurity.com/blog/anyone-can-access-deleted-and-private-repo-data-github

## GH Archive (historical public GitHub events)
**When you see:** You need events older than 90 days: who pushed what, a repo that no longer exists, a renamed user.
**Try:** Download hourly event files from gharchive.org (JSON lines, gzip) or query the public BigQuery dataset `githubarchive`.
```bash
wget https://data.gharchive.org/2023-05-01-15.json.gz
zcat 2023-05-01-15.json.gz | grep '"login":"USER"' | head
```
```sql
SELECT type, repo.name, created_at, payload FROM `githubarchive.day.20230501`
WHERE actor.login = 'USER'
```
**Pitfalls:** You need the approximate date/hour. BigQuery requires a Google Cloud account (free tier has a quota).
**Sources:** https://www.gharchive.org/

## Local git forensics on a cloned repo (secrets in history)
**When you see:** A repo or a `.git` folder is provided; "check the history"; a file was removed; a branch/tag/stash exists.
**Try:**
```bash
git log --all --oneline --graph --decorate
git log -p --all -S 'flag{'            # pickaxe: commits that added/removed the string
git log -p --all -G 'CTF\{|flag'       # regex pickaxe
git grep -i flag $(git rev-list --all)
git branch -a ; git tag -l ; git stash list ; git stash show -p stash@{0}
git reflog ; git fsck --lost-found --unreachable --dangling
git cat-file -p <sha>
git show <sha>:path/to/file
git notes list ; git log --show-notes
# scanners
trufflehog git file://. ; gitleaks detect -s . -v
```
**Pitfalls:** Notes, tags, stashes and orphan branches are commonly overlooked. Exposed `.git/` folders on websites can be dumped with `git-dumper`.
**Sources:** https://ctftime.org/writeup/29132 , https://trufflesecurity.com/blog/how-to-scan-force-pushed-commits-for-secrets

## Gists, issues, PR comments, wiki and Actions logs
**When you see:** User profile seems empty but the challenge insists they are a developer.
**Try:** Check `gist.github.com/USER` (gists have their own revision history: click Revisions), issue/PR comments they wrote, repo wikis (`/wiki` is its own git repo: clone `REPO.wiki.git`), GitHub Pages sites (`USER.github.io`), Actions run logs and artifacts, releases and their assets, discussions, and the `README` of the special profile repo `USER/USER`.
```text
https://gist.github.com/USER
https://gist.github.com/USER/<id>/revisions
git clone https://github.com/OWNER/REPO.wiki.git
https://github.com/search?q=commenter:USER&type=issues
https://github.com/search?q=involves:USER&type=issues
https://github.com/OWNER/REPO/actions
```
**Pitfalls:** Secret gists are unlisted but accessible if you have the URL. Edited issue comments keep an edit history (click "edited").
**Sources:** https://docs.github.com/en/rest/activity/events

## GitHub code search and dorks
**When you see:** You have a unique string, API key prefix, email domain, or project name and want to find where it appears in public code.
**Try:**
```text
"example.com" password                         # code search
org:ORGNAME filename:.env
user:USER extension:json api_key
path:**/config/*.yml "secret"
"flag{" repo:OWNER/REPO
```
Also search via search engines: `site:github.com "uniquestring"`, `site:gist.github.com "uniquestring"`, `site:gitlab.com`, `site:bitbucket.org`, `site:pastebin.com`.
**Pitfalls:** GitHub code search requires login and only indexes default branches; old commits are not indexed, so combine with cloning and git log.
**Sources:** https://neodyme.io/de/blog/github_secrets

## Linking GitHub accounts to other identities
**When you see:** Need to pivot from a GitHub handle to other platforms.
**Try:** Profile fields (blog, twitter_username, company, location), README badges/links, `.patch` emails, GPG UIDs, `CNAME` files in GitHub Pages repos (custom domain to WHOIS/DNS), `package.json`/`setup.py` author fields, npm/PyPI maintainer pages, Docker Hub, avatar image (reverse search, or compare identicons). Tools: osgint, git2mail, github-recon.
```bash
python3 osgint.py -u USER          # hippiiee/osgint
curl -s https://registry.npmjs.org/-/user/org.couchdb.user:USER
curl -s https://pypi.org/user/USER/
```
**Pitfalls:** Avatars hosted at `avatars.githubusercontent.com/u/<id>` include the numeric ID: useful for identifying renamed users from old screenshots.
**Sources:** https://github.com/hippiiee/osgint , https://github.com/exti0p/git2mail
