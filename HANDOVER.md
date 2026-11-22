# Handover note

Last updated 7 Nov 2026. Read `CLAUDE.md` first (the rules), then this. Open owner items: `docs/progress.md`.

## What it is

A static site: Next.js with `output: "export"`. `npm run build` writes plain HTML to `out/`; serve that folder. The one piece of server code is the scan reader for the free invoice check (`server/scan-reader/`, see "The server").

- Copy: `src/content/*.ts`. Pages: `src/app/`. Components: `src/components/`.
- Brand tokens: `src/app/globals.css`, `src/lib/tokens.ts`, checked by the contrast gate.
- Illustrations: `src/components/product/`, rules in `docs/product-visuals/README.md`.

## Build

Node 22 LTS and npm. The build needs internet once (it downloads the font, then serves it from the site).

```bash
npm ci
```

```bash
npm run build
```

The build runs the contrast gate first. Never bypass it. `.github/workflows/ci.yml` has the checks worth keeping.

## The server

The site went live on 7 Nov 2026 at `https://www.algomotiveai.com`, on one Ubuntu 24.04 LTS VM. Every config file on it is in this repo under `server/`; the paths below are where each one goes.

What runs there:

| Part | What it does | Files |
| --- | --- | --- |
| nginx | Serves `out/` from `/var/www/algomotive`. `www` is the site; the bare domain redirects to it; the bare IP serves the site over plain HTTP. Old live-site addresses redirect. | `server/nginx/algomotive.conf` → `/etc/nginx/sites-available/algomotive` (linked into `sites-enabled`, default site removed); `server/nginx/algomotive-site.conf` → `/etc/nginx/snippets/` |
| HTTPS | certbot certificate for both names, HTTP redirects to HTTPS, renews by itself (`certbot.timer`). | added by certbot to the site file |
| WAF | ModSecurity with the OWASP Core Rule Set, in blocking mode, on every request. Blocked requests are logged. | `server/nginx/modsecurity-algomotive.conf` → `/etc/nginx/`; `server/logrotate/modsecurity` → `/etc/logrotate.d/` |
| Scan reader | Reads scanned PDFs for the free invoice check, only when the visitor ticks the option (`CLAUDE.md` §2). The browser posts one page image to `/api/scan-text`; nginx passes it to a local service, which sends it to the cloud AI service and returns the text. It keeps nothing. Limits: 4 MB a page, 12 pages a minute per visitor, 2 pages read at a time. | `server/scan-reader/` (service and systemd unit); `server/nginx/algomotive-scan-reader.conf` → `/etc/nginx/conf.d/`; key in `/etc/algomotive/ollama.env` |
| Firewall | ufw: SSH, HTTP and HTTPS in from anywhere, everything else blocked, except the host's private network interface, where its monitoring and backup agents connect. | `sudo ufw status` |
| Also on | fail2ban (SSH), unattended security upgrades. | |

### Deploy a new version

```bash
npm ci
NEXT_PUBLIC_SITE_URL=https://www.algomotiveai.com npm run build
sudo rsync -a --delete out/ /var/www/algomotive/
```

Leave `NEXT_PUBLIC_BASE_PATH` unset. Search engines are allowed only when `NEXT_PUBLIC_SITE_URL` is `https://www.algomotiveai.com` (`indexable` in `src/content/site.ts`); every other build, the GitHub Pages demo and test domains included, stays noindex. No code change is needed for that.

If `server/scan-reader/server.mjs` changed, also: `sudo install -m 644 server/scan-reader/server.mjs /opt/algomotive-scan-reader/ && sudo systemctl restart algomotive-scan-reader`.

### Build a new server from scratch

1. **Ubuntu 24.04 LTS** (`lsb_release -a`; not 24.10, which no longer gets security updates). Install:
   ```bash
   sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx libnginx-mod-http-modsecurity modsecurity-crs ufw fail2ban unattended-upgrades git rsync
   ```
   Node 22, for the build and the scan reader:
   ```bash
   curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash && . ~/.nvm/nvm.sh && nvm install 22
   sudo install -m 755 "$(command -v node)" /usr/local/bin/node   # the service cannot read a home folder
   ```
2. **Site:** build and copy as in "Deploy a new version".
3. **WAF:**
   ```bash
   sudo install -d -o www-data -g www-data -m 750 /var/cache/modsecurity
   sudo install -d -o www-data -g adm -m 750 /var/log/modsecurity
   sudo cp server/nginx/modsecurity-algomotive.conf /etc/nginx/
   sudo cp server/logrotate/modsecurity /etc/logrotate.d/
   ```
4. **Scan reader:**
   ```bash
   sudo install -d -m 700 /etc/algomotive
   sudo install -m 600 /dev/null /etc/algomotive/ollama.env
   sudo nano /etc/algomotive/ollama.env    # one line: OLLAMA_API_KEY=<team API key>
   sudo install -d /opt/algomotive-scan-reader
   sudo install -m 644 server/scan-reader/server.mjs /opt/algomotive-scan-reader/
   sudo cp server/scan-reader/scan-reader.service /etc/systemd/system/algomotive-scan-reader.service
   sudo systemctl daemon-reload && sudo systemctl enable --now algomotive-scan-reader
   ```
   Set `OLLAMA_MODEL=<model>` on a second line of the key file to choose the vision model. Never put the key in the repo or the page: the repo is public.
5. **nginx:**
   ```bash
   sudo cp server/nginx/algomotive.conf /etc/nginx/sites-available/algomotive
   sudo cp server/nginx/algomotive-site.conf /etc/nginx/snippets/
   sudo cp server/nginx/algomotive-scan-reader.conf /etc/nginx/conf.d/
   sudo ln -s /etc/nginx/sites-available/algomotive /etc/nginx/sites-enabled/ && sudo rm /etc/nginx/sites-enabled/default
   sudo nginx -t && sudo systemctl reload nginx
   ```
6. **DNS:** A records for `algomotiveai.com` and `www` to the server's public IP. Leave the MX records alone: they carry the company email.
7. **HTTPS**, once DNS resolves:
   ```bash
   sudo certbot --nginx -d www.algomotiveai.com -d algomotiveai.com --redirect
   ```
8. **Firewall.** First run `sudo ss -ltnp` and look for agents the host runs (monitoring, backup): blocking them stops monitoring and backups without any error. Allow SSH and web, plus the private network interface if the agents connect over it (check with `ss -tn` which address they come from):
   ```bash
   sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full'
   sudo ufw allow in on <private interface>    # only if agents connect there
   sudo ufw enable
   sudo systemctl enable ufw    # `ufw enable` alone does not start it after a reboot
   ```
   Check after the next reboot that `sudo ufw status` still says active: on 7 Nov 2026 the firewall was lost at a reboot this way and stayed off until 23 Nov.
9. **Check:** every page loads over HTTPS; `http://` and the bare domain end at `https://www.`; the four old addresses redirect; the form on `/contact` draws; Book a demo opens; the free check reads a PDF, and a scanned PDF with the option ticked.

### Running it

- **Logs:** nginx in `/var/log/nginx/`; WAF blocks in `/var/log/modsecurity/audit.log` (the matching rule id is in each entry); scan reader with `journalctl -u algomotive-scan-reader` (outcome and timing only, never the image or text).
- **A visitor gets a 403 page:** find the request in the WAF audit log and the rule id that fired. If it is a false positive, add an exclusion in `/etc/modsecurity/crs/REQUEST-900-EXCLUSION-RULES-BEFORE-CRS.conf`, not by switching the WAF off. Rules set inside an nginx `location` add to the site's rules (`modsecurity_rules`); a second `modsecurity_rules_file` there loads the whole rule set twice and fails.
- **Scans come back "Not readable":** `journalctl -u algomotive-scan-reader`. `no-key` means the key file is missing; `failed 502 upstream 403` means the AI service refused the key (on 7 Nov 2026 it answered "your team does not have an active subscription"; the team admin has to fix that on the provider's side).
- **Certificates** renew by themselves; `sudo certbot renew --dry-run` checks that renewal works.
- **No Content-Security-Policy yet.** Adding one must allow the form provider, its spam check and the meetings scheduler, or the contact form and Book a demo stop drawing.

## After launch

- **Form:** in the CRM, add `www.algomotiveai.com` as a site domain (otherwise enquiries go to spam). The CRM account belongs to the company. On the paid plan, set the button to cyan `#38BDF8` with navy `#031522` text.
- **Search Console:** verify the domain and submit `/sitemap.xml`. Then set up the Google Business Profile.
- **Analytics:** none in the demo. Add one tool (the CRM's tracking or GA4, not both) behind a cookie banner, at the slot in `src/app/layout.tsx`, and update the cookie table in `src/content/privacy.ts`.
- **Blog:** set `BLOG_API_TOKEN` (and `BLOG_ID` if more than one blog) in the build environment. Posts appear on the next build.
- **Legal:** `/privacy` and `/terms` are drafts until the CEO approves. Then delete the `draft` block and set `updated` in both content files, and remove the draft check in `ci.yml`.

## Open placeholders

`grep -rn "PLACEHOLDER" src`, 28 Oct 2026:

| Where | What replaces it |
| --- | --- |
| `src/content/site.ts:91` | Demo fallback for the site address; the live build sets `NEXT_PUBLIC_SITE_URL` |
| `src/content/site.ts:147`, `src/components/layout/Footer.tsx:67` | Public profiles (LinkedIn first) |
| `src/content/site.ts:151` | Footer legal name |
| `src/content/privacy.ts:26`, `src/content/terms.ts:16` | Remove the draft notice on approval |
| `src/content/privacy.ts:40`, `src/content/terms.ts:30` | Registered address |
| `src/content/terms.ts:103` | Governing law and courts |
| `src/content/privacy.ts:57` | The form's exact fields |
| `src/content/privacy.ts:112` | Legal basis for transfers |
| `src/content/privacy.ts:134` | Form cookies, checked on the live site |
| `src/content/privacy.ts:178` | Privacy contact and response time |

## Quality, 28 Oct 2026

- Lighthouse on the export: desktop performance 100, mobile 91 to 97. Accessibility 100, except 96 on home and AlgoPO, where faint sample text sits inside the illustrations (owner kept it; WCAG exempts it). SEO 63 only because the demo is noindex. Contact best practices 77, from the form provider's cookies.
- Clean at 360 / 768 / 1280 / 1920 in both themes. Clickable illustrations are static below 640px.

## Licences

Plus Jakarta Sans: SIL Open Font License 1.1. Icons (`Icon.tsx`): Apache 2.0. Logo, mark and social card: Algomotive's own. No stock, AI-generated or people photos.
