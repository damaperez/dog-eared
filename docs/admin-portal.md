# Admin portal

The admin portal is served at `https://dogearedplush.com/admin/`. It currently includes:

- **Documents:** every PDF and HTML file in `docs/business/`, grouped by folder
- **Quick links:** the public site, Instagram, Cloudflare, and Search Console
- **Placeholders** for the planned Inquiries and Repair queue modules (see `docs/business/roadmap/automation-ideas.md`)

## How access works

Access is checked twice:

1. **Cloudflare Access (Zero Trust)** sits in front of `/admin` and `/api/admin`. Visitors sign in with a one-time email code (or Google) before their request reaches the site.
2. **The Worker** (`src/routes/admin.js`) verifies the Access JWT on every request, including requests for static admin files. If Access is ever misconfigured or removed, the portal stays locked.

The portal **fails closed**: if `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` is empty, every `/admin` and `/api/admin/*` request returns `503`.

## One-time setup

1. In the Cloudflare dashboard, open **Zero Trust**. If prompted, pick a team name (for example `dogeared`). Your team domain is then `dogeared.cloudflareaccess.com`. The Free plan covers up to 50 users.
2. Go to **Access → Applications → Add an application → Self-hosted**.
   - Application domain: `dogearedplush.com`, path `admin`
   - Add a second destination: `dogearedplush.com`, path `api/admin`
   - Policy: **Allow** → Include → **Emails** → the owner email addresses
   - Login method: One-time PIN (default), or add Google
3. Copy the application's **Audience (AUD) tag** from its overview page.
4. Set these values in `wrangler.toml` under `[vars]`:
   ```toml
   ACCESS_TEAM_DOMAIN = "dogeared.cloudflareaccess.com"
   ACCESS_AUD = "<audience tag>"
   ADMIN_EMAILS = "owner@example.com"   # optional extra allow list
   ```
5. Push to `main`, then open `https://dogearedplush.com/admin/`.

The team domain and AUD tag are identifiers, not secrets, so they can be committed.

## Local development

Copy `.dev.vars.example` to `.dev.vars`. With `ADMIN_DEV_EMAIL` set, `npm run dev` serves `/admin/` on `localhost` without signing in. The bypass applies only to `localhost`, `127.0.0.1`, and `[::1]`, and `.dev.vars` is git-ignored.

## Adding features

- **UI:** `admin/index.html`, `admin/assets/admin.css`, `admin/assets/admin.js`. To add a page, create `admin/<page>/index.html`.
- **API:** add routes in `handleAdminApi` in `src/routes/admin.js`. They're authenticated before your code runs, and `auth.email` identifies the admin.
- **Data:** the planned Inquiries and Repair queue modules need storage. **Cloudflare D1** (SQLite) is the natural fit. Add a `[[d1_databases]]` binding in `wrangler.toml` and query it from the admin routes. Store customer data there, never in this public repository.
