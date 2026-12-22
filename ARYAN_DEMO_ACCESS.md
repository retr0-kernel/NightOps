# NightOps — full access for Aryan (demo + deploy)

**Email:** `aryanempire26@gmail.com`  
**Krish:** run the steps below once, then send Aryan the **“Ready to record”** block at the end.

---

## 1. Forge app — Developer (deploy, tunnel, install) **REQUIRED TO SEE “DEV” NIGHTOPS**

NightOps on **one-atlas** is installed from the **development** environment (`forge deploy -e development`). That shows a **Dev** badge for you (app owner).

**Only Forge app contributors** (plus owners/admins in practice) can see or open a **development** install. Normal site users **will not** see NightOps under **Apps**, even if they are Site admin on Jira.

**Fix for Aryan:**

1. [Developer Console → NightOps](https://developer.atlassian.com/console/myapps/81abfb23-cb2b-4896-978c-98d1aa157ea9)
2. **Contributors → Add** → `aryanempire26@gmail.com`
3. Role: **Developer** (or Deployer)
4. Enable **View production logs** if offered
5. Aryan accepts the contributor email, then `forge login` with **that same Atlassian account**
6. Hard refresh Jira → **Apps → NightOps** (or **Manage apps** → NightOps with DEV)

If he still can’t see it: confirm **Jira product access** on one-atlas and that he’s not logged into a different Atlassian email.

**Judges / everyone on site (no DEV):** deploy to **production**, enable **Distribution → Sharing**, install production on the site ([Forge distribute docs](https://developer.atlassian.com/platform/forge/distribute-your-apps/)).

Aryan: API token https://go.atlassian.com/forge-cli-api-token · **Never** `forge register`.

---

## 2. Atlassian site — **Site admin** + Jira + Confluence

**Site:** `one-atlas-m9n5q.atlassian.net`

1. [admin.atlassian.com](https://admin.atlassian.com/) → select site **one-atlas-m9n5q**
2. **Directory → Users → Invite users** → `aryanempire26@gmail.com`
3. **Product access:** Jira **and** Confluence (both required)
4. **Role on this site:** **Site admin** (so he can open NightOps, upgrade apps, manage connected apps, run `forge install --upgrade`)

### NightOps app on site

1. Jira: **Settings (gear) → Apps → Manage apps** → find **NightOps** → ensure **Enabled** for Aryan’s group (default: all licensed users).
2. If **Update available** on NightOps → **Update** (or Aryan can after site admin).
3. Confluence: same **Manage apps** → NightOps updated for macro.

### Open NightOps (recording)

- **Jira → Apps → NightOps** (global console)  
- Or **Project → NightOps** (project page)  
- URL pattern: `https://one-atlas-m9n5q.atlassian.net/jira/apps/81abfb23-cb2b-4896-978c-98d1aa157ea9/...`

---

## 3. GitHub

Repo: https://github.com/retr0-kernel/NightOps

1. **Settings → Collaborators and teams** (or org) → invite Aryan’s GitHub account
2. Role: **Admin** (full) or **Maintain** (enough for merge + settings)

```bash
git clone https://github.com/retr0-kernel/NightOps.git
cd NightOps && git pull origin main
```

Demo script (in repo clone): see `docs/DEMO_SCRIPT.md` locally on Krish’s machine; use **this file** + README for URLs.

---

## 4. Cloudflare Worker (optional)

Only if Aryan deploys Worker changes.

1. [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **nightops-demo**
2. Invite `aryanempire26@gmail.com` → **Admin** or **Editor**

Worker URL: `https://nightops-demo.krish22092003.workers.dev`

---

## 5. Aryan — machine setup

```bash
# Node for Forge CLI
cd forge-app && nvm install 24.22.1 && nvm use

npm install -g @forge/cli@latest
forge login

# Repo
git clone https://github.com/retr0-kernel/NightOps.git
cd NightOps
npm run preflight   # optional sanity
```

### If NightOps UI is blank (handshake timeout)

Corporate DNS often blocks `*.cdn.prod.atlassian-dev.net`:

```bash
nslookup 81abfb23-cb2b-4896-978c-98d1aa157ea9.cdn.prod.atlassian-dev.net
# REFUSED → fix Wi‑Fi DNS: 8.8.8.8 + 1.1.1.1, flush cache, incognito Chrome
```

**Tunnel fallback (Chrome/Firefox):**

```bash
# Terminal 1
cd forge-app/static/nightops-ui && npm ci && npm run dev

# Terminal 2
cd forge-app && nvm use && forge tunnel
# Open the URL Forge prints, then Apps → NightOps
```

### Setup + record (5 min)

1. Setup wizard: Jira project + Confluence space → **Seed runbooks**
2. **Connect Worker:** `https://nightops-demo.krish22092003.workers.dev` → header **Live**
3. **Crash payment-worker** → issue panel → **Bad deploy** → **Approve** → **Unknown**
4. **Generate tonight's forecast** → **Close night shift → handover**

Current Forge deploy: **development 5.0.0+** (Worker allowlist fix included).

---

## 6. Krish verify checklist

| Done? | Check |
|-------|--------|
| ☐ | Forge Contributors: Aryan = Developer |
| ☐ | Site: Aryan = **Site admin**, Jira + Confluence |
| ☐ | GitHub: collaborator **Admin/Maintain** |
| ☐ | Aryan logged into site and opened **Apps → NightOps** |
| ☐ | (Optional) Cloudflare Worker invite |

---

## Ready to record — paste to Aryan

```
You're on NightOps demo site admin + Forge Developer.

Site: https://one-atlas-m9n5q.atlassian.net
App: Apps → NightOps
Worker (setup step 4): https://nightops-demo.krish22092003.workers.dev
Repo: https://github.com/retr0-kernel/NightOps — read ARYAN_DEMO_ACCESS.md on main

forge login with aryanempire26@gmail.com; Node 24.22.1 in forge-app (nvm use).
Do not forge register.

If blank UI: DNS 8.8.8.8 or forge tunnel + npm run dev in static/nightops-ui.
Record: setup → connect worker → 3 chaos buttons → forecast → handover.
```