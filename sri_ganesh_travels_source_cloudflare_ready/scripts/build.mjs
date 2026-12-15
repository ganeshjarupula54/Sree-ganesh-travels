import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

function sha256Short(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8);
}

function normalizeSiteUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/.*)?$/i.test(trimmed)) return '';
  return trimmed;
}

function loadConfig() {
  const cfgPath = path.join(ROOT, 'site.config.json');
  const fileCfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {};
  const siteUrl = normalizeSiteUrl(process.env.SITE_URL ?? fileCfg.siteUrl ?? '');
  const indexingRaw = (process.env.INDEXING ?? fileCfg.indexing ?? 'preview').toLowerCase();
  const indexing = siteUrl && indexingRaw === 'production' ? 'production' : 'preview';
  return { siteUrl, indexing };
}

function buildSeoHead({ siteUrl, indexing }) {
  const lines = [];
  if (indexing !== 'production') {
    lines.push('  <meta name="robots" content="noindex, nofollow" />');
  }
  lines.push('  <meta property="og:type" content="website" />');
  lines.push('  <meta property="og:site_name" content="Sree Ganesh Travels" />');
  lines.push('  <meta property="og:title" content="Sree Ganesh Travels — Hyderabad Car, Tempo, Urbania &amp; Bus Rentals" />');
  lines.push('  <meta property="og:description" content="Transparent local and outstation rentals from Nallagandla, Gachibowli, Hyderabad. 5 to 50 seater fleet with GST invoices available." />');
  if (siteUrl) {
    lines.push(`  <link rel="canonical" href="${siteUrl}/" />`);
    lines.push(`  <meta property="og:url" content="${siteUrl}/" />`);
    lines.push(`  <meta property="og:image" content="${siteUrl}/assets/images/og-share.jpg" />`);
    lines.push('  <meta property="og:image:alt" content="Sree Ganesh Travels Hyderabad fleet along Durgam Cheruvu Cable Bridge" />');
    lines.push('  <meta property="og:image:width" content="1200" />');
    lines.push('  <meta property="og:image:height" content="630" />');
    lines.push('  <meta name="twitter:card" content="summary_large_image" />');
    lines.push('  <meta name="twitter:title" content="Sree Ganesh Travels — Hyderabad Car, Tempo, Urbania &amp; Bus Rentals" />');
    lines.push('  <meta name="twitter:description" content="Transparent local and outstation rentals from Nallagandla, Gachibowli, Hyderabad. 5 to 50 seater fleet with GST invoices available." />');
    lines.push(`  <meta name="twitter:image" content="${siteUrl}/assets/images/og-share.jpg" />`);
  }
  return lines.join('\n');
}

function buildStructuredData({ siteUrl }) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'AutoRental',
    name: 'Sree Ganesh Travels',
    description: 'Local city packages, outstation rentals, airport and railway station transfers, and group transportation across Hyderabad with cars, Tempo Travellers, Urbania vans, and charter buses.',
    telephone: ['+91-88974-75573', '+91-96661-43733'],
    email: 'ganeshjarupula54@gmail.com',
    areaServed: [
      { '@type': 'Place', name: 'Nallagandla, Hyderabad' },
      { '@type': 'Place', name: 'Gachibowli, Hyderabad' },
      { '@type': 'City', name: 'Hyderabad, Telangana, India' }
    ],
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Nallagandla, Gachibowli, Hyderabad',
      addressRegion: 'Telangana',
      addressCountry: 'IN'
    },
    hasMap: 'https://maps.google.com/maps?cid=2464036631670611677',
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Vehicle Rental Services',
      itemListElement: [
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Local Car & SUV Rentals in Hyderabad (4 Hrs / 40 Km to 12 Hrs / 120 Km)' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Outstation Car, Tempo Traveller, Urbania & Bus Rentals (Min. 300 Km / Day)' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Airport & Railway Station Pickup and Drop in Hyderabad' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Group & Corporate Transportation (5 to 50 Seater Fleet)' } }
      ]
    }
  };
  if (siteUrl) {
    schema.url = `${siteUrl}/`;
    schema.logo = `${siteUrl}/assets/images/ganesh-logo.png`;
    schema.image = `${siteUrl}/assets/images/og-share.jpg`;
  }
  return `  <script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n  </script>`;
}

function buildHeaders({ indexing }) {
  const cspParts = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "media-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src 'self' https://maps.google.com https://www.google.com",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ];
  if (indexing === 'production') {
    cspParts.push('upgrade-insecure-requests');
  }
  const csp = cspParts.join('; ');

  const common = [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  X-Frame-Options: DENY',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Cross-Origin-Opener-Policy: same-origin-allow-popups',
    '  Cross-Origin-Resource-Policy: same-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()',
    `  Content-Security-Policy: ${csp}`
  ];
  if (indexing === 'production') {
    common.push('  Strict-Transport-Security: max-age=31536000; includeSubDomains');
  }
  if (indexing !== 'production') {
    common.push('  X-Robots-Tag: noindex, nofollow');
  }

  return `${common.join('\n')}

/
  Cache-Control: public, max-age=0, must-revalidate

/*.html
  Cache-Control: public, max-age=0, must-revalidate

/assets/css/*
  Cache-Control: public, max-age=31536000, immutable

/assets/js/*
  Cache-Control: public, max-age=31536000, immutable

/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/assets/images/*
  Cache-Control: public, max-age=2592000
`;
}

function buildRobots({ siteUrl, indexing }) {
  if (indexing !== 'production') {
    return 'User-agent: *\nDisallow: /\n';
  }
  const lines = ['User-agent: *', 'Allow: /'];
  if (siteUrl) {
    lines.push('', `Sitemap: ${siteUrl}/sitemap.xml`);
  }
  return lines.join('\n') + '\n';
}

function buildSitemap(siteUrl) {
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${siteUrl}/privacy-policy</loc>
    <lastmod>${today}</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.4</priority>
  </url>
  <url>
    <loc>${siteUrl}/terms-of-service</loc>
    <lastmod>${today}</lastmod>
    <changefreq>yearly</changefreq>
    <priority>0.4</priority>
  </url>
</urlset>
`;
}

function resolveHtmlIncludes(html, baseDir) {
  return html.replace(/<!--\s*@include:([a-zA-Z0-9_./-]+)\s*-->/g, (_, relPath) => {
    const full = path.resolve(baseDir, relPath);
    if (!full.startsWith(path.resolve(baseDir) + path.sep)) {
      throw new Error(`Invalid include path: ${relPath}`);
    }
    return fs.readFileSync(full, 'utf8');
  });
}

async function run() {
  const cfg = loadConfig();
  console.log(`Building Sree Ganesh Travels [mode=${cfg.indexing}, siteUrl=${cfg.siteUrl || '(none)'}]...`);

  // Clean dist/
  fs.rmSync(DIST, { recursive: true, force: true });
  const cssOutDir = path.join(DIST, 'assets', 'css');
  const jsOutDir = path.join(DIST, 'assets', 'js');
  const fontsOutDir = path.join(DIST, 'assets', 'fonts');
  const imgsOutDir = path.join(DIST, 'assets', 'images');
  [cssOutDir, jsOutDir, fontsOutDir, imgsOutDir].forEach(d => fs.mkdirSync(d, { recursive: true }));

  // 1. Compile & minify Tailwind CSS
  const tmpCss = path.join(cssOutDir, 'styles.tmp.css');
  const twCli = path.join(ROOT, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
  execFileSync(process.execPath, [
    twCli,
    '-c', path.join(ROOT, 'tailwind.config.js'),
    '-i', path.join(SRC, 'css', 'main.css'),
    '-o', tmpCss,
    '--minify'
  ], { stdio: 'inherit', cwd: ROOT });

  const cssBuf = fs.readFileSync(tmpCss);
  const cssFilename = `styles.${sha256Short(cssBuf)}.min.css`;
  fs.renameSync(tmpCss, path.join(cssOutDir, cssFilename));

  // 2. Bundle & minify JS via esbuild
  const jsResult = await esbuild.build({
    entryPoints: [path.join(SRC, 'js', 'main.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false
  });
  const jsBuf = Buffer.from(jsResult.outputFiles[0].contents);
  const jsFilename = `app.${sha256Short(jsBuf)}.min.js`;
  fs.writeFileSync(path.join(jsOutDir, jsFilename), jsBuf);

  // 3. Copy self-hosted WOFF2 fonts & license notice
  const fontFiles = [
    ['@fontsource/inter/files', 'inter-latin-400-normal.woff2'],
    ['@fontsource/inter/files', 'inter-latin-500-normal.woff2'],
    ['@fontsource/inter/files', 'inter-latin-600-normal.woff2'],
    ['@fontsource/inter/files', 'inter-latin-700-normal.woff2'],
    ['@fontsource/manrope/files', 'manrope-latin-600-normal.woff2'],
    ['@fontsource/manrope/files', 'manrope-latin-700-normal.woff2'],
    ['@fontsource/manrope/files', 'manrope-latin-800-normal.woff2'],
    ['@fontsource/playfair-display/files', 'playfair-display-latin-700-normal.woff2'],
    ['@fontsource/playfair-display/files', 'playfair-display-latin-700-italic.woff2']
  ];
  for (const [pkgDir, fname] of fontFiles) {
    fs.copyFileSync(
      path.join(ROOT, 'node_modules', pkgDir, fname),
      path.join(fontsOutDir, fname)
    );
  }
  fs.writeFileSync(
    path.join(fontsOutDir, 'OFL-LICENSES.txt'),
    'Self-hosted WOFF2 fonts: Inter, Manrope, and Playfair Display.\nAll three font families are licensed under the SIL Open Font License, Version 1.1 (OFL-1.1).\nPackaged via @fontsource/*.\n'
  );

  // 4. Copy optimized images
  const srcImgDir = path.join(SRC, 'images');
  for (const fname of fs.readdirSync(srcImgDir)) {
    fs.copyFileSync(path.join(srcImgDir, fname), path.join(imgsOutDir, fname));
  }

  // 5. Render dist/index.html & dist/404.html
  const seoHead = buildSeoHead(cfg);
  const structuredData = buildStructuredData(cfg);
  let indexHtml = resolveHtmlIncludes(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'), SRC);
  indexHtml = indexHtml
    .replace('{{SEO_HEAD}}', seoHead)
    .replace('{{STRUCTURED_DATA}}', structuredData)
    .replace('{{CSS_FILE}}', cssFilename)
    .replace('{{JS_FILE}}', jsFilename);
  fs.writeFileSync(path.join(DIST, 'index.html'), indexHtml, 'utf8');

  let notFoundHtml = fs.readFileSync(path.join(SRC, '404.html'), 'utf8');
  notFoundHtml = notFoundHtml.replace('{{CSS_FILE}}', cssFilename);
  fs.writeFileSync(path.join(DIST, '404.html'), notFoundHtml, 'utf8');

  for (const staticPage of ['privacy-policy.html', 'terms-of-service.html']) {
    let pageHtml = fs.readFileSync(path.join(SRC, staticPage), 'utf8');
    pageHtml = pageHtml.replace('{{CSS_FILE}}', cssFilename);
    fs.writeFileSync(path.join(DIST, staticPage), pageHtml, 'utf8');
  }

  // 6. Write _headers, robots.txt, and optional sitemap.xml
  fs.writeFileSync(path.join(DIST, '_headers'), buildHeaders(cfg), 'utf8');
  fs.writeFileSync(path.join(DIST, 'robots.txt'), buildRobots(cfg), 'utf8');
  if (cfg.indexing === 'production' && cfg.siteUrl) {
    fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemap(cfg.siteUrl), 'utf8');
  }

  console.log(`Done! CSS=${cssFilename} (${(cssBuf.length / 1024).toFixed(1)} KB), JS=${jsFilename} (${(jsBuf.length / 1024).toFixed(1)} KB), HTML=${(Buffer.byteLength(indexHtml) / 1024).toFixed(1)} KB`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
