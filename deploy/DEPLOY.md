# Deploying Court Check

Court Check shares a server with Calorie Atlas. The server itself (user `abu`, SSH
hardening, firewall, Node 24, nginx, swap, Cloudflare IP script) was set up by
Calorie Atlas's `deploy/DEPLOY.md`, steps 1 to 4 and 9. This file covers only what
Court Check adds.

Server: Ubuntu 24.04, 8 GB, 4 cores, ~96 GB disk, `77.216.236.13`.
Domain: `courtcheck.co.uk`, behind Cloudflare. The apex is canonical; `www` redirects to it.

| Project       | Folder                    | Port | Service         | Domain                    |
|---------------|---------------------------|------|-----------------|---------------------------|
| caloriecalcuk | `/srv/apps/caloriecalcuk` | 3001 | `caloriecalcuk` | `www.calorieatlas.co.uk`  |
| courtcheck    | `/srv/apps/courtcheck`    | 3002 | `courtcheck`    | `courtcheck.co.uk`        |

Keep this table in step with the one in Calorie Atlas's DEPLOY.md (next port: 3003).

```
visitor → Cloudflare (HTTPS) → nginx :443 (origin certificate)
        → 127.0.0.1:3002 (next start, systemd service courtcheck, user abu)
```

Folders on the server:

```
/srv/apps/courtcheck/
  repo.git/      bare clone of the GitHub repo            (step 1)
  releases/      one folder per deploy, last 3 kept       (deploy.sh)
  current        symlink to the live release              (deploy.sh)
  deploy.sh      copy of deploy/deploy.sh                 (step 1)
  pipeline/      data pipeline + MoJ downloads in .cache/ (refresh-data.sh)
  data/          JSON the pipeline writes, copied back to the repo
```

The site reads its statistics from `data/*.json` in the repo at build time, so a
deploy never runs the pipeline. Commands marked **local** run on your computer;
everything else runs on the server as `abu`.

---

## Statistics refresh

The MoJ files are too big for a home connection (the sentencing CSVs unpack to
about 5 GB), so the pipeline runs on the server and only the small JSON comes back.

**Local**, from the repo root:

```bash
deploy/refresh-data.sh          # all data sets
deploy/refresh-data.sh ccsq     # court statistics only
```

It syncs `pipeline/` to the server, downloads anything new at low priority (the
server is shared), rebuilds `data/*.json` and copies them back. Review the diff,
commit, push, then deploy. The server needs `unzip`: MoJ's transparency zip uses Deflate64, which Python can't
read. It is installed for the `abu` user in `~/.local/bin` (from `apt-get download unzip`,
unpacked with `dpkg-deb -x`), and `refresh-data.sh` puts that on the PATH.

**Automatic check.** `.github/workflows/data-refresh.yml` runs every Monday. When MoJ
has published a newer release (found by `pipeline/check_releases.py`), it updates the
release slugs in `pipeline/fetch.py`, rebuilds `data/` on a GitHub runner and opens a
pull request. It also re-checks the Sentencing Council guidelines. Review the PR, merge,
then deploy. It never deploys by itself.

A failed run is the signal to look: a release overdue or renamed (`check_releases.py`
exits 2), or an MoJ file that changed shape so a build stopped. GitHub emails the repo
owner on failure. If the run opens an issue instead of a PR, allow Actions to create pull
requests in Settings › Actions › General, or open the PR from the link in the issue.

The court statistics come out about every three months (late March, June, September and
December); the sentencing statistics about a month or two later. Downloads are kept in
`/srv/apps/courtcheck/pipeline/.cache/`, and `fetch.py` downloads again when a release
changes (it records each file's source in `.cache/sources.json`).

---

## First deploy of the website (not done yet)

### 1. Code and deploy key

GitHub needs a deploy key for this repo (read-only; GitHub won't reuse Calorie Atlas's):

```bash
ssh-keygen -t ed25519 -N "" -f ~/.ssh/deploy_courtcheck -C "deploy courtcheck"
cat ~/.ssh/deploy_courtcheck.pub
```

On GitHub: repo **aksamoei/courtcheck** → Settings → Deploy keys → Add deploy key →
paste it, leave "Allow write access" **off**.

```bash
cat >> ~/.ssh/config <<'EOF'

Host github-courtcheck
  HostName github.com
  User git
  IdentityFile ~/.ssh/deploy_courtcheck
  IdentitiesOnly yes
EOF
ssh -T github-courtcheck      # expect "successfully authenticated"

mkdir -p /srv/apps/courtcheck/releases
git clone --bare github-courtcheck:aksamoei/courtcheck.git /srv/apps/courtcheck/repo.git
cd /srv/apps/courtcheck
git --git-dir=repo.git show main:deploy/deploy.sh > deploy.sh && chmod +x deploy.sh
```

### 2. The service

```bash
git --git-dir=/srv/apps/courtcheck/repo.git show main:deploy/courtcheck.service \
  | sudo tee /etc/systemd/system/courtcheck.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable courtcheck

echo 'abu ALL=(root) NOPASSWD: /usr/bin/systemctl restart courtcheck' \
  | sudo tee /etc/sudoers.d/courtcheck
sudo chmod 440 /etc/sudoers.d/courtcheck && sudo visudo -c
```

### 3. First build

```bash
/srv/apps/courtcheck/deploy.sh
```

It ends with `==> Live: <release>`. The build uses a few hundred MB of memory and
about a minute; Calorie Atlas keeps running throughout.

**Check:**

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3002/                               # 200
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3002/courts/snaresbrook-crown-court  # 200
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3002/courts/no-such-court            # 404
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3001/                               # 200 (Calorie Atlas untouched)
```

### 4. Cloudflare

In the Cloudflare dashboard for `courtcheck.co.uk` (add the site first if needed, and
point the registrar's nameservers at Cloudflare):

1. **DNS:** `A` record `courtcheck.co.uk` → `77.216.236.13`, and `A` record `www` →
   `77.216.236.13`. Both **Proxied** (orange cloud).
2. **SSL/TLS → Overview:** mode **Full (strict)**.
3. **SSL/TLS → Edge Certificates:** Always Use HTTPS **on**, Minimum TLS **1.2**.
4. **SSL/TLS → Origin Server → Create Certificate:** hostnames `courtcheck.co.uk` and
   `*.courtcheck.co.uk`, RSA, 15 years.
5. **Speed → Optimization:** Rocket Loader **off**.

```bash
sudo nano /etc/ssl/cloudflare/courtcheck.co.uk.pem    # paste "Origin Certificate"
sudo nano /etc/ssl/cloudflare/courtcheck.co.uk.key    # paste "Private Key"
sudo chmod 600 /etc/ssl/cloudflare/courtcheck.co.uk.key
```

Court Check sets no cookies of its own. If you turn on Bot Fight Mode or challenges,
Cloudflare adds its own security cookies, so add a short privacy page saying so first.

### 5. nginx

The firewall and Cloudflare real-IP config are already in place from Calorie Atlas
(`/usr/local/sbin/cloudflare-ips.sh`, weekly cron), and they cover every site.

```bash
git --git-dir=/srv/apps/courtcheck/repo.git show main:deploy/nginx/courtcheck.co.uk.conf \
  | sudo tee /etc/nginx/sites-available/courtcheck.co.uk.conf >/dev/null
sudo ln -s /etc/nginx/sites-available/courtcheck.co.uk.conf /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

`nginx -t` fails until the certificate files from step 4 exist.

### 6. Check the live site

**Local:**

```bash
curl -sI https://courtcheck.co.uk/ | head -1                                   # HTTP/2 200
curl -sI https://www.courtcheck.co.uk/ | grep -i location                      # → https://courtcheck.co.uk/
curl -sI https://courtcheck.co.uk/courts/no-such-court | head -1               # 404
curl -s  https://courtcheck.co.uk/robots.txt
curl -sI https://www.calorieatlas.co.uk/ | head -1                             # still 200
```

Open a few court pages, then submit `https://courtcheck.co.uk/sitemap.xml` in Google
Search Console.

---

## Day to day

**Local**, after pushing to `main`:

```bash
ssh abu@77.216.236.13 /srv/apps/courtcheck/deploy.sh             # deploy
ssh abu@77.216.236.13 /srv/apps/courtcheck/deploy.sh rollback    # back to the previous release
```

If the new release doesn't answer on port 3002, `deploy.sh` switches back by itself.

Logs and status:

```bash
journalctl -u courtcheck -f
sudo tail -f /var/log/nginx/courtcheck.error.log
systemctl status courtcheck
ls /srv/apps/courtcheck/releases
```

If `deploy/deploy.sh`, `deploy/courtcheck.service` or the nginx file change in the
repo, copy them to the server again as in steps 1, 2 and 5.

## Sharing the server

- Builds and pipeline runs use `nice`/`ionice` or run briefly; don't run both
  projects' builds at the same time if memory is tight (`free -h`).
- Disk: MoJ downloads are the largest thing Court Check keeps (about 500 MB per
  release). Check with `du -sh /srv/apps/*`.
- Never edit Calorie Atlas's files, service or nginx config from this project.
