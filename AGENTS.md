# Project guidance

## Site structure

- See `README.md` for the full repository layout.
- Public marketing site source lives in `site/`. The homepage is `site/index.html`. Styles are in `site/assets/css/main.css` and scripts in `site/assets/js/main.js`. Don't inline large CSS or JS back into the HTML.
- Web-optimized images live in `site/assets/images/` (`brand/`, `about/`, `restorations/`). Full-resolution originals live in `design/` and are not deployed. When adding a restoration photo, keep the original in `design/photos/restorations/`, export a web copy of about 800px and under 250 KB to `site/assets/images/restorations/`, and give the `<img>` `width`, `height`, `loading="lazy"`, and descriptive `alt` text.
- New public pages go in `site/<page>/index.html` and must be added to `site/sitemap.xml`.
- The admin portal UI lives in `admin/` and is served at `/admin/`. Business documents in `docs/business/` are published only under `/admin/documents/`.
- `scripts/build.mjs` assembles `dist/` from `site/`, `admin/`, and `docs/business/`. You don't need to register new files with it.
- The site is hosted on Cloudflare using Workers Static Assets. `wrangler.toml` runs `node scripts/build.mjs` before deploy and serves the resulting `dist/` directory. Cloudflare Workers Builds is connected to this GitHub repository and automatically deploys pushes to `main`; pushing to GitHub is the deployment step. Workers Builds runs `npx wrangler deploy`. Do not run a separate manual deploy after pushing unless the user explicitly asks for one or the automatic deployment failed and a retry is needed.

## Website changes

- Keep the layout usable at phone widths from 320px, tablet widths, and desktop widths.
- Preserve readable contrast, visible keyboard focus, associated form labels, and correct expanded/hidden/pressed states for interactive controls.
- Respect `prefers-reduced-motion` when adding animations or transitions.
- The contact form posts to the same-origin `/api/contact` Worker endpoint (`src/routes/contact.js`), which sends to `contact@dogearedplush.com`. Keep the recipient fixed, use the toy name/description as the subject, and set the visitor's email as reply-to.
- `src/index.js` routes requests. `/api/*`, `/admin`, and `/admin/*` run the Worker first (`run_worker_first` in `wrangler.toml`), and all other paths are served directly from the `ASSETS` binding. The `EMAIL` send binding is restricted to the fixed recipient and the verified `contact@dogearedplush.com` sender.

## Admin portal

- `/admin` and `/api/admin/*` are protected by Cloudflare Access, and the Worker also verifies the Access JWT (`src/lib/access.js`, `src/routes/admin.js`). Keep this fail-closed behavior: never serve admin content when `ACCESS_TEAM_DOMAIN` or `ACCESS_AUD` is unset, and never widen the localhost-only `ADMIN_DEV_EMAIL` bypass.
- Never commit customer data (completed agreements, contact details, customer photos) to this public repository. Use an access-controlled store such as D1 instead.
- See `docs/admin-portal.md` for setup and extension notes.

## Checks

- Run `npm test` after changing anything in `src/`.
- Run `npm run build` to confirm `dist/` builds.

## Saving work

- When the user explicitly says “save” about project work, stage the intended changes, create a descriptive Git commit, and push it to `origin/main` without asking again.
- Verify that the push succeeded and report the commit.
- Do not commit or push unrelated changes.
