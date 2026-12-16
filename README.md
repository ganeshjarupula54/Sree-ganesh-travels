# Sree Ganesh Travels — Production Static Website (Cloudflare Pages)

Static, zero-framework, zero-CDN commercial travel website for **Sree Ganesh Travels** (Nallagandla, Gachibowli, Hyderabad), engineered for fast, secure deployment on **Cloudflare Pages**.

## Project Structure

```text
sri-ganesh-travels/
├── site.config.json          # Single domain & indexing config (siteUrl, indexing)
├── package.json              # Build, dev, test, and static audit scripts
├── package-lock.json         # Reproducible dependency lockfile
├── tailwind.config.js        # Brand palette, fonts, content scan & safelist
├── src/
│   ├── index.html            # Main HTML template
│   ├── 404.html              # Branded custom 404 page
│   ├── css/main.css          # Tailwind directives + self-hosted WOFF2 fonts + Leaflet CSS + custom styles
│   ├── js/
│   │   ├── data.js           # Authoritative 11 vehicles, 40 tariffs, 10 tour packages, 5 FAQs
│   │   ├── pricing.js        # Shared calculateFare() engine & IST date helpers
│   │   ├── booking.js        # Booking state, validation, live summary, safe DOM review & WhatsApp builder
│   │   ├── ui.js             # Grids, category filters, FAQ accordion, focus-trapping modals, observers
│   │   ├── map.js            # Lazy-initialized local Leaflet map (Esri tiles + Directions fallback)
│   │   ├── icons.js          # Local tree-shaken 14-icon Lucide SVG subset
│   │   └── main.js           # Single-init entry point
│   └── images/               # Optimised WebP photos, responsive hero sizes, PNG logo/favicon, JPEG og-share
├── scripts/
│   ├── build.mjs             # Production build script (Tailwind + esbuild + hashes + SEO + _headers)
│   ├── test-pricing.mjs      # Pricing & validation regression suite (40 tariffs + 10 test suites)
│   └── audit-dist.mjs        # Static HTML, asset, alt, JSON-LD, and CSP audit
└── dist/                     # Deployment-ready static output for Cloudflare Pages
```

## Windows Quick Start (PowerShell or Command Prompt)

**Prerequisites:** Node.js 18+ (https://nodejs.org/)

### 1. Install Dependencies
```powershell
npm ci
```

### 2. Run Locally for Development Preview
```powershell
npm run dev
```
Opens a local static server serving `dist/` at `http://localhost:4173`.

### 3. Build & Verify Everything (Build + Pricing Tests + Static Audit)
```powershell
npm run verify
```

## Deploying to Cloudflare Pages

### Option A: Direct Upload (Fastest)
1. Upload the extracted contents of `sri_ganesh_travels_production_dist.zip` (or your `dist/` folder) directly in **Cloudflare Dashboard → Workers & Pages → Create → Pages → Upload assets**.
2. Ensure `index.html`, `404.html`, `_headers`, `robots.txt`, and `assets/` are at the root of the upload.

### Option B: GitHub + Cloudflare Pages Auto-Deploy
1. Push the source project (without `node_modules/`) to a GitHub repository.
2. In Cloudflare Pages, connect the repository with:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Node version:** `18` (or `20`)

## Temporary Preview vs. Final Custom Domain Cutover

By default, `site.config.json` is set to **preview mode** (`"siteUrl": ""`, `"indexing": "preview"`):
- Adds `<meta name="robots" content="noindex, nofollow" />` and `X-Robots-Tag: noindex, nofollow` so temporary `*.pages.dev` preview URLs are not prematurely indexed by search engines.
- Omits incomplete canonical/OG image URLs and `sitemap.xml` so no broken placeholder links appear.

### Step 1: Testing on a Temporary Cloudflare Pages URL (Optional Social Preview)
Update `site.config.json` with your temporary `*.pages.dev` URL while keeping `"indexing": "preview"`, then run `npm run build`:
```json
{
  "siteUrl": "https://your-project.pages.dev",
  "indexing": "preview"
}
```

### Step 2: Going Live on Your Custom Domain (Enable Search Indexing)
Once your custom domain is connected in Cloudflare Pages and approved by the client, update `site.config.json`:
```json
{
  "siteUrl": "https://yourdomain.com",
  "indexing": "production"
}
```
Or pass environment variables directly in PowerShell:
```powershell
$env:SITE_URL="https://yourdomain.com"; $env:INDEXING="production"; npm run verify
```
This automatically:
- Removes all `noindex` directives.
- Generates absolute `canonical`, `og:url`, `og:image`, `twitter:image`, and JSON-LD `url`/`logo` URLs.
- Generates `dist/sitemap.xml` (canonical root URL only) and updates `dist/robots.txt` with `Sitemap: https://yourdomain.com/sitemap.xml`.

## Updating Prices or Images Later

- **Tariffs / Vehicles / FAQs:** Edit `src/js/data.js` (and the crawlable tariff tables in `src/index.html` if base tariffs change), then run `npm run verify`.
- **Images:** Replace the corresponding file inside `src/images/` keeping the same lowercase filename, then run `npm run verify` and redeploy `dist/`.

## Security Policy Notes

- `dist/_headers` enforces strict CSP (`script-src 'self'`, `font-src 'self'`, `frame-ancestors 'none'`).
- `style-src 'self' 'unsafe-inline'` is retained strictly because Leaflet applies inline `transform` styles to map panes and markers at runtime.
- HSTS is intentionally left to Cloudflare Dashboard (**SSL/TLS → Edge Certificates → HSTS**) once the final HTTPS custom domain is verified.
