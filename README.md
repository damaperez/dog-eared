# Dogeared Plush Repair Co.

Marketing website, contact-form API, and admin portal for [dogearedplush.com](https://dogearedplush.com), hosted on Cloudflare Workers with Static Assets.

## Repository layout

```
.
├── site/                  Public marketing site (served at /)
│   ├── index.html         Homepage
│   ├── 404.html           Not-found page
│   ├── assets/
│   │   ├── css/main.css
│   │   ├── js/main.js
│   │   └── images/        Web-optimized images (brand/, about/, restorations/)
│   ├── _headers           Security and cache headers
│   ├── _redirects         Redirects from old asset URLs
│   ├── robots.txt, sitemap.xml, site.webmanifest
├── admin/                 Admin portal UI (served at /admin, login required)
├── src/                   Cloudflare Worker
│   ├── index.js           Router
│   ├── routes/contact.js  POST /api/contact → emails contact@dogearedplush.com
│   ├── routes/admin.js    /admin and /api/admin/* authentication
│   └── lib/               Shared helpers (Access JWT verification, JSON responses)
├── test/                  Worker tests (node --test)
├── scripts/
│   ├── build.mjs          Builds dist/ from site/, admin/, and docs/business/
│   └── html-to-pdf.mjs    Converts HTML documents to PDF (form controls become fillable fields)
├── design/                Full-resolution source artwork and photos (not deployed)
├── docs/
│   ├── admin-portal.md    How to set up and extend the admin portal
│   └── business/          Agreements, flyers, guides (deployed to /admin/documents only)
└── wrangler.toml          Worker, assets, email, and admin settings
```

## Development

Requires Node.js 20 or later.

```sh
npm install
cp .dev.vars.example .dev.vars   # enables /admin on localhost without logging in
npm run build                    # builds dist/
npm run dev                      # http://localhost:8787
npm test
```

`npm run dev` runs the build automatically. Rebuild or restart it after you edit files in `site/` or `admin/`.

## Deployment

Pushing to `main` deploys the site. Cloudflare Workers Builds runs `npx wrangler deploy`, which runs `node scripts/build.mjs` and uploads `dist/`. You don't need to deploy manually.

## Common tasks

- **Edit homepage copy or pricing:** `site/index.html`
- **Change styles:** `site/assets/css/main.css`
- **Add a restoration photo:** put the full-size original in `design/photos/restorations/`, export a web copy to `site/assets/images/restorations/` (about 800px, under 250 KB), then add a `toy-card` to `site/index.html` with `width`, `height`, and `loading="lazy"` on the image. On macOS:
  ```sh
  sips -s format jpeg -s formatOptions 60 -Z 800 design/photos/restorations/NAME.jpg \
    --out site/assets/images/restorations/NAME.jpg
  ```
- **Add a page:** create `site/<page>/index.html` (served at `/<page>/`) and add the URL to `site/sitemap.xml`.
- **Add a business document:** put it in `docs/business/<category>/`. It will appear in the admin portal's Documents list after the next deploy.
- **Make or update a PDF from an HTML document:** edit the `.html` file, then run `npm run pdf -- docs/business/templates/additional-work-authorization.html`. The repair agreement, additional work authorization, and drop-off instructions are all built this way and share the same header, fonts, and colors; keep them matching when you change one. The PDF is written next to the HTML file (or to `--out <file.pdf>`), and you can pass several HTML files at once. Every `<input>`, `<textarea>`, and checkbox becomes a fillable PDF field named after its `name` attribute. It needs Google Chrome installed; set `CHROME_PATH` to use another Chromium-based browser.
- **Add an admin feature:** see [docs/admin-portal.md](docs/admin-portal.md).
