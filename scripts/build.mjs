import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { VEHICLES, PACKAGES_DATA, OUTSTATION_TOURS_DATA, FAQ_DATA, state as initialState } from '../src/js/data.js';
import {
  renderLocalGridHtml,
  renderOutstationGridHtml,
  renderFleetCategoriesHtml,
  renderPackagesTabsHtml,
  renderPackageDetailsHtml,
  renderPackagesGridHtml,
  renderOutstationToursStripHtml,
  renderFaqsHtml
} from '../src/js/render-shared.js';
import { SEO_SERVICE_PAGES, renderServicePageHtml } from '../src/js/seo-pages-data.js';
import { renderReviewsSsrHtml } from '../src/js/reviews.js';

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
  } else {
    lines.push('  <meta name="robots" content="index, follow, max-image-preview:large" />');
  }
  lines.push('  <meta property="og:type" content="website" />');
  lines.push('  <meta property="og:site_name" content="Sree Ganesh Travels" />');
  lines.push('  <meta property="og:title" content="Sree Ganesh Travels — Car, Tempo &amp; Bus Rental Hyderabad" />');
  lines.push('  <meta property="og:description" content="Chauffeur-driven car, Innova Crysta, Tempo Traveller, Urbania &amp; bus rental in Hyderabad from ₹1,599. 24/7 airport, local &amp; outstation cabs with GST bills." />');
  if (siteUrl) {
    lines.push(`  <link rel="canonical" href="${siteUrl}/" />`);
    lines.push(`  <meta property="og:url" content="${siteUrl}/" />`);
    lines.push(`  <meta property="og:image" content="${siteUrl}/assets/images/og-share.jpg" />`);
    lines.push(`  <meta property="og:image:secure_url" content="${siteUrl}/assets/images/og-share.jpg" />`);
    lines.push('  <meta property="og:image:type" content="image/jpeg" />');
    lines.push('  <meta property="og:image:alt" content="Sree Ganesh Travels Hyderabad premium car, Innova Crysta and Urbania rentals — Local Rentals, Outstation Trips and Airport Transfers" />');
    lines.push('  <meta property="og:image:width" content="1200" />');
    lines.push('  <meta property="og:image:height" content="630" />');
    lines.push('  <meta name="twitter:card" content="summary_large_image" />');
    lines.push('  <meta name="twitter:title" content="Sree Ganesh Travels — Car, Tempo &amp; Bus Rental Hyderabad" />');
    lines.push('  <meta name="twitter:description" content="Chauffeur-driven car, Innova Crysta, Tempo Traveller, Urbania &amp; bus rental in Hyderabad from ₹1,599. 24/7 airport, local &amp; outstation cabs with GST bills." />');
    lines.push(`  <meta name="twitter:image" content="${siteUrl}/assets/images/og-share.jpg" />`);
  }
  return lines.join('\n');
}

function buildLegalSeoHead({ siteUrl, indexing }, slug, title, description) {
  const lines = [];
  if (indexing !== 'production') {
    lines.push('  <meta name="robots" content="noindex, nofollow" />');
  } else {
    lines.push('  <meta name="robots" content="index, follow, max-image-preview:large" />');
  }
  lines.push('  <meta property="og:type" content="website" />');
  lines.push('  <meta property="og:site_name" content="Sree Ganesh Travels" />');
  lines.push(`  <meta property="og:title" content="${title}" />`);
  lines.push(`  <meta property="og:description" content="${description}" />`);
  if (siteUrl) {
    const pageUrl = `${siteUrl}/${slug}`;
    lines.push(`  <link rel="canonical" href="${pageUrl}" />`);
    lines.push(`  <meta property="og:url" content="${pageUrl}" />`);
    lines.push(`  <meta property="og:image" content="${siteUrl}/assets/images/og-share.jpg" />`);
    lines.push(`  <meta property="og:image:secure_url" content="${siteUrl}/assets/images/og-share.jpg" />`);
    lines.push('  <meta property="og:image:type" content="image/jpeg" />');
    lines.push('  <meta property="og:image:alt" content="Sree Ganesh Travels Hyderabad vehicle rentals" />');
    lines.push('  <meta property="og:image:width" content="1200" />');
    lines.push('  <meta property="og:image:height" content="630" />');
    lines.push('  <meta name="twitter:card" content="summary_large_image" />');
    lines.push(`  <meta name="twitter:title" content="${title}" />`);
    lines.push(`  <meta name="twitter:description" content="${description}" />`);
    lines.push(`  <meta name="twitter:image" content="${siteUrl}/assets/images/og-share.jpg" />`);
  }
  return lines.join('\n');
}

function rewriteAssetRefs(text, assetMap) {
  return text.replace(/\/?assets\/(?:images|fonts)\/[a-zA-Z0-9_.-]+/g, (match) => assetMap.get(match) || match);
}

function getGitLastMod(relPaths) {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...relPaths], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : '';
  } catch (_) {
    return '';
  }
}

function buildStructuredData({ siteUrl }) {
  const base = siteUrl || 'https://sreeganeshtravels.in';
  const businessId = `${base}/#business`;
  const siteId = `${base}/#website`;

  const business = {
    '@type': 'AutoRental',
    '@id': businessId,
    name: 'Sree Ganesh Travels',
    legalName: 'SRI GANESH TRAVELS SERVICES',
    alternateName: 'Sree Ganesh Travels Services',
    description: 'Local city packages, outstation rentals, airport and railway station transfers, and group transportation across Hyderabad with cars, Tempo Travellers, Urbania vans, and charter buses.',
    telephone: ['+91-88974-75573', '+91-85550-55322'],
    email: 'ganeshjarupula54@gmail.com',
    priceRange: '₹1,599 - ₹21,500',
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 17.456959,
      longitude: 78.3060202
    },
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: '00:00',
      closes: '23:59'
    },
    areaServed: [
      { '@type': 'Place', name: 'Nallagandla, Hyderabad' },
      { '@type': 'Place', name: 'Gopanapally, Hyderabad' },
      { '@type': 'Place', name: 'Tellapur, Hyderabad' },
      { '@type': 'Place', name: 'Gachibowli, Hyderabad' },
      { '@type': 'Place', name: 'Financial District, Hyderabad' },
      { '@type': 'Place', name: 'Kondapur, Hyderabad' },
      { '@type': 'Place', name: 'Kokapet, Hyderabad' },
      { '@type': 'Place', name: 'Madhapur, Hyderabad' },
      { '@type': 'Place', name: 'HITEC City, Hyderabad' },
      { '@type': 'City', name: 'Hyderabad, Telangana, India' }
    ],
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Nallagandla, Gopanapally, Serilingampally',
      addressLocality: 'Hyderabad',
      postalCode: '500019',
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
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Group & Corporate Transportation (5 to 50 Seater Fleet)' } },
        { '@type': 'Offer', itemOffered: { '@type': 'Service', name: 'Hyderabad Sightseeing & Outstation Pilgrimage Tour Packages' } }
      ]
    }
  };
  if (siteUrl) {
    business.url = `${siteUrl}/`;
    business.logo = {
      '@type': 'ImageObject',
      url: `${siteUrl}/assets/images/icon-512.png`,
      contentUrl: `${siteUrl}/assets/images/icon-512.png`,
      width: 512,
      height: 512,
      caption: 'Sree Ganesh Travels Logo'
    };
    business.image = `${siteUrl}/assets/images/og-share.jpg`;
  }

  const graph = [
    business,
    {
      '@type': 'WebSite',
      '@id': siteId,
      url: `${base}/`,
      name: 'Sree Ganesh Travels',
      alternateName: 'Sree Ganesh Travels Services',
      publisher: { '@id': businessId }
    },
    {
      '@type': 'WebPage',
      '@id': `${base}/#webpage`,
      url: `${base}/`,
      name: 'Sree Ganesh Travels — Car, Tempo & Bus Rental Hyderabad',
      isPartOf: { '@id': siteId },
      about: { '@id': businessId }
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQ_DATA.map(f => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a }
      }))
    }
  ];

  return `  <script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n  </script>`;
}

function buildManifest(assetMap) {
  const icon192 = assetMap.get('/assets/images/icon-192.png') || '/assets/images/icon-192.png';
  const icon512 = assetMap.get('/assets/images/icon-512.png') || '/assets/images/icon-512.png';
  return JSON.stringify({
    name: 'Sree Ganesh Travels — Hyderabad Rentals',
    short_name: 'Sree Ganesh Travels',
    description: 'Local city packages, outstation rentals, airport and railway transfers across Hyderabad (5 to 50 seater fleet).',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0B1424',
    theme_color: '#0B1424',
    icons: [
      { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any' }
    ]
  }, null, 2) + '\n';
}

function buildLlmsTxt(siteUrl) {
  const base = siteUrl || 'https://sreeganeshtravels.in';
  const lines = [
    '# Sree Ganesh Travels',
    '',
    '> Hyderabad local city packages, outstation highway rentals, RGIA airport transfers, railway station pickups, and group/corporate coach charters from Nallagandla, Gopanapally, Serilingampally, Hyderabad.',
    '',
    '## Business Details',
    `- Website: [Sree Ganesh Travels](${base}/)`,
    '- Location: Nallagandla, Gopanapally, Serilingampally, Hyderabad, Telangana 500019, India',
    '- Coordinates: 17.456959, 78.3060202',
    '- Hours: Open 24/7 (Monday to Sunday)',
    '- Service Areas: Nallagandla, Gopanapally, Tellapur, Gachibowli, Financial District, Kondapur, Kokapet, Madhapur, HITEC City & Greater Hyderabad',
    '- Phones: +91 88974 75573, +91 85550 55322',
    '- Email: ganeshjarupula54@gmail.com',
    '- GSTIN: 36CNRPG1515J1ZV (GST invoices available for office claim)',
    '',
    '## Fleet & Verified Base Tariffs',
    ''
  ];

  for (const v of VEHICLES) {
    const localSummary = v.localPackages.map(p => `${p.label}: ₹${p.price}`).join(', ');
    const extraSummary = v.extraKm !== null
      ? `Extra km ₹${v.extraKm}/km${v.extraHr !== null ? `, Extra hr ₹${v.extraHr}/hr` : ''}`
      : 'Extra km/hr subject to enquiry';
    const outSummary = v.outstationMode === 'dual'
      ? `Non-AC ₹${v.outstationNonAc}/km · AC ₹${v.outstationAc}/km`
      : (v.outstationMode === 'ac_only' ? `AC only ₹${v.outstationAc}/km` : `AC ₹${v.outstationRate}/km`);
    lines.push(`- ${v.name} (${v.seatingLabel}) — Local [${localSummary}; ${extraSummary}] | Outstation (min. 300 km/day) [${outSummary}]`);
  }

  lines.push('', '## Tour Packages from Hyderabad', '');
  for (const p of PACKAGES_DATA) {
    lines.push(`- ${p.name} (${p.region}): ${p.desc}`);
  }
  lines.push('', '## Outstation Pilgrimage & Holiday Routes (Fare on Call)', '');
  for (const d of OUTSTATION_TOURS_DATA) {
    lines.push(`- ${d.name} (${d.state})`);
  }

  lines.push('', '## Service Guides', `- [Home & Live Fare Calculator](${base}/)`);
  for (const sp of SEO_SERVICE_PAGES) {
    lines.push(`- [${sp.shortLabel}](${base}/${sp.slug})`);
  }

  lines.push(
    '',
    '## Policies & Discovery',
    `- [Privacy Policy](${base}/privacy-policy)`,
    `- [Terms of Service](${base}/terms-of-service)`,
    `- [Sitemap](${base}/sitemap.xml)`,
    ''
  );
  return lines.join('\n');
}

function buildSecurityTxt(siteUrl) {
  const base = siteUrl || 'https://sreeganeshtravels.in';
  return [
    'Contact: mailto:ganeshjarupula54@gmail.com',
    'Contact: tel:+91-88974-75573',
    'Preferred-Languages: en',
    `Canonical: ${base}/.well-known/security.txt`,
    'Expires: 2027-12-31T23:59:59.000Z',
    ''
  ].join('\n');
}

function buildHeaders({ indexing }) {
  const cspParts = [
    "default-src 'self'",
    "script-src 'self' https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://www.googletagmanager.com https://www.google-analytics.com",
    "media-src 'none'",
    "font-src 'self'",
    "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://region1.analytics.google.com",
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
  Content-Type: text/html; charset=utf-8
  Cache-Control: public, max-age=0, must-revalidate

/*.html
  Content-Type: text/html; charset=utf-8
  Cache-Control: public, max-age=0, must-revalidate

/assets/css/*
  Cache-Control: public, max-age=31536000, immutable

/assets/js/*
  Cache-Control: public, max-age=31536000, immutable

/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/assets/images/*
  ! Cross-Origin-Resource-Policy
  Cache-Control: public, max-age=31536000, immutable
  Cross-Origin-Resource-Policy: cross-origin

/manifest.webmanifest
  Content-Type: application/manifest+json; charset=utf-8
  Cache-Control: public, max-age=3600

/.well-known/security.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=86400

/llms.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=86400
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
  const entries = [
    { loc: `${siteUrl}/`, srcs: ['src/index.html', 'src/sections', 'src/js/data.js'], changefreq: 'monthly', priority: '1.0' },
    ...SEO_SERVICE_PAGES.map(sp => ({
      loc: `${siteUrl}/${sp.slug}`,
      srcs: [
        ['airport-taxi-hyderabad', 'car-rental-gachibowli', 'car-rental-tellapur', 'corporate-cab-financial-district', 'hyderabad-to-srisailam-cab', 'hyderabad-to-tirupati-cab'].includes(sp.slug)
          ? 'src/js/seo-pages-extra.js'
          : 'src/js/seo-pages-data.js',
        'src/js/data.js'
      ],
      changefreq: 'monthly',
      priority: '0.85'
    })),
    { loc: `${siteUrl}/privacy-policy`, srcs: ['src/privacy-policy.html'], changefreq: 'yearly', priority: '0.3' },
    { loc: `${siteUrl}/terms-of-service`, srcs: ['src/terms-of-service.html'], changefreq: 'yearly', priority: '0.3' }
  ];

  const urlBlocks = entries.map(e => {
    const lastmod = getGitLastMod(e.srcs);
    return [
      '  <url>',
      `    <loc>${e.loc}</loc>`,
      ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
      `    <changefreq>${e.changefreq}</changefreq>`,
      `    <priority>${e.priority}</priority>`,
      '  </url>'
    ].join('\n');
  });

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlBlocks.join('\n')}\n</urlset>\n`;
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

  // 1. Copy versioned images & WOFF2 fonts (content-hashed for immutable caching & clean cache busting)
  const assetMap = new Map();
  const srcImgDir = path.join(SRC, 'images');
  for (const fname of fs.readdirSync(srcImgDir)) {
    const full = path.join(srcImgDir, fname);
    if (!fs.statSync(full).isFile()) continue;
    const buf = fs.readFileSync(full);
    const parsed = path.parse(fname);
    const hashedName = `${parsed.name}.${sha256Short(buf)}${parsed.ext}`;
    fs.copyFileSync(full, path.join(imgsOutDir, hashedName));
    assetMap.set(`assets/images/${fname}`, `assets/images/${hashedName}`);
    assetMap.set(`/assets/images/${fname}`, `/assets/images/${hashedName}`);
  }

  // 2. Copy content-hashed self-hosted WOFF2 fonts & license notice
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
    const srcFont = path.join(ROOT, 'node_modules', pkgDir, fname);
    const buf = fs.readFileSync(srcFont);
    const parsed = path.parse(fname);
    const hashedFont = `${parsed.name}.${sha256Short(buf)}${parsed.ext}`;
    fs.copyFileSync(srcFont, path.join(fontsOutDir, hashedFont));
    assetMap.set(`assets/fonts/${fname}`, `assets/fonts/${hashedFont}`);
    assetMap.set(`/assets/fonts/${fname}`, `/assets/fonts/${hashedFont}`);
  }
  fs.writeFileSync(
    path.join(fontsOutDir, 'OFL-LICENSES.txt'),
    'Self-hosted WOFF2 fonts: Inter, Manrope, and Playfair Display.\nAll three font families are licensed under the SIL Open Font License, Version 1.1 (OFL-1.1).\nPackaged via @fontsource/*.\n'
  );

  // 3. Compile & minify Tailwind CSS (rewrite font & image refs before hashing)
  const tmpCss = path.join(cssOutDir, 'styles.tmp.css');
  const twCli = path.join(ROOT, 'node_modules', 'tailwindcss', 'lib', 'cli.js');
  execFileSync(process.execPath, [
    twCli,
    '-c', path.join(ROOT, 'tailwind.config.js'),
    '-i', path.join(SRC, 'css', 'main.css'),
    '-o', tmpCss,
    '--minify'
  ], { stdio: 'inherit', cwd: ROOT });

  const cssText = rewriteAssetRefs(fs.readFileSync(tmpCss, 'utf8'), assetMap);
  fs.unlinkSync(tmpCss);
  const cssBuf = Buffer.from(cssText, 'utf8');
  const cssFilename = `styles.${sha256Short(cssBuf)}.min.css`;
  fs.writeFileSync(path.join(cssOutDir, cssFilename), cssBuf);

  // 4. Bundle & minify GA4 init chunk and core JS bundle
  const ga4Result = await esbuild.build({
    entryPoints: [path.join(SRC, 'js', 'ga4-init.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false
  });
  const ga4Buf = Buffer.from(ga4Result.outputFiles[0].contents);
  const ga4Filename = `ga4.${sha256Short(ga4Buf)}.min.js`;
  fs.writeFileSync(path.join(jsOutDir, ga4Filename), ga4Buf);

  const jsResult = await esbuild.build({
    entryPoints: [path.join(SRC, 'js', 'main.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false
  });
  const rawJsText = Buffer.from(jsResult.outputFiles[0].contents).toString('utf8');
  const finalJsText = rewriteAssetRefs(rawJsText, assetMap);
  const jsBuf = Buffer.from(finalJsText, 'utf8');
  const jsFilename = `app.${sha256Short(jsBuf)}.min.js`;
  fs.writeFileSync(path.join(jsOutDir, jsFilename), jsBuf);

  // 5. Pre-render HTML grids/FAQs + inject SEO & versioned asset URLs
  const seoHead = buildSeoHead(cfg);
  const structuredData = buildStructuredData(cfg);
  let indexHtml = resolveHtmlIncludes(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'), SRC);
  indexHtml = indexHtml
    .replace('{{SSR_LOCAL_GRID}}', renderLocalGridHtml(initialState.localCat, initialState.localSelectedPkg))
    .replace('{{SSR_OUTSTATION_GRID}}', renderOutstationGridHtml(initialState.outCat, initialState.outSelectedAc))
    .replace('{{SSR_FLEET_GRID}}', renderFleetCategoriesHtml())
    .replace('{{SSR_PACKAGES_TABS}}', renderPackagesTabsHtml(initialState.pkgDeckIndex))
    .replace('{{SSR_PACKAGE_DETAIL}}', renderPackageDetailsHtml(PACKAGES_DATA[initialState.pkgDeckIndex], initialState.pkgSelectedTripId, initialState.pkgSelectedVehicleId))
    .replace('{{SSR_PACKAGES_GRID}}', renderPackagesGridHtml(initialState.pkgDeckIndex))
    .replace('{{SSR_PACKAGES_OUT11}}', renderOutstationToursStripHtml())
    .replace('{{SSR_REVIEWS_LIST}}', renderReviewsSsrHtml())
    .replace('{{SSR_FAQ_LIST}}', renderFaqsHtml(initialState.openFaqIndex))
    .replace('{{BOOKING_SECTION_ATTRS}}', '')
    .replace('{{SEO_HEAD}}', seoHead)
    .replace('{{STRUCTURED_DATA}}', structuredData)
    .replace('{{CSS_FILE}}', cssFilename)
    .replace('{{GA4_JS_FILE}}', ga4Filename)
    .replace('{{JS_FILE}}', jsFilename);
  indexHtml = rewriteAssetRefs(indexHtml, assetMap);
  fs.writeFileSync(path.join(DIST, 'index.html'), indexHtml, 'utf8');

  let notFoundHtml = fs.readFileSync(path.join(SRC, '404.html'), 'utf8')
    .replace('{{CSS_FILE}}', cssFilename)
    .replace('{{GA4_JS_FILE}}', ga4Filename);
  notFoundHtml = rewriteAssetRefs(notFoundHtml, assetMap);
  fs.writeFileSync(path.join(DIST, '404.html'), notFoundHtml, 'utf8');

  const legalMeta = {
    'privacy-policy.html': {
      slug: 'privacy-policy',
      title: 'Privacy Policy | Sree Ganesh Travels — Hyderabad',
      desc: 'Privacy Policy for Sree Ganesh Travels, Hyderabad. Learn how booking enquiries, WhatsApp messages, and privacy-first analytics are handled.'
    },
    'terms-of-service.html': {
      slug: 'terms-of-service',
      title: 'Terms of Service | Sree Ganesh Travels — Hyderabad',
      desc: 'Terms of Service for Sree Ganesh Travels, Hyderabad covering local packages, outstation 300 km/day billing, extra charges, and GST invoices.'
    }
  };
  for (const [staticPage, meta] of Object.entries(legalMeta)) {
    let pageHtml = fs.readFileSync(path.join(SRC, staticPage), 'utf8')
      .replace('{{LEGAL_SEO_HEAD}}', buildLegalSeoHead(cfg, meta.slug, meta.title, meta.desc))
      .replace('{{CSS_FILE}}', cssFilename)
      .replace('{{GA4_JS_FILE}}', ga4Filename);
    pageHtml = rewriteAssetRefs(pageHtml, assetMap);
    fs.writeFileSync(path.join(DIST, staticPage), pageHtml, 'utf8');
  }

  // 5b. Pre-render dedicated SEO service landing pages (dist/<slug>.html)
  const bookingTemplate = fs.readFileSync(path.join(SRC, 'sections', '07-booking.html'), 'utf8');
  const footerTemplate = fs.readFileSync(path.join(SRC, 'sections', '09-footer.html'), 'utf8');
  const overlaysTemplate = fs.readFileSync(path.join(SRC, 'sections', '10-modals-overlays.html'), 'utf8');
  for (const sp of SEO_SERVICE_PAGES) {
    let spHtml = renderServicePageHtml(sp, {
      cfg,
      cssFilename,
      ga4Filename,
      jsFilename,
      bookingHtml: bookingTemplate,
      footerHtml: footerTemplate,
      overlaysHtml: overlaysTemplate
    });
    spHtml = rewriteAssetRefs(spHtml, assetMap);
    fs.writeFileSync(path.join(DIST, `${sp.slug}.html`), spHtml, 'utf8');
  }

  // 6. Write _headers, robots.txt, manifest.webmanifest, llms.txt, /.well-known/security.txt, /favicon.ico, and sitemap.xml
  fs.writeFileSync(path.join(DIST, '_headers'), buildHeaders(cfg), 'utf8');
  fs.writeFileSync(path.join(DIST, 'robots.txt'), buildRobots(cfg), 'utf8');
  fs.writeFileSync(path.join(DIST, 'manifest.webmanifest'), buildManifest(assetMap), 'utf8');
  fs.writeFileSync(path.join(DIST, 'llms.txt'), buildLlmsTxt(cfg.siteUrl), 'utf8');
  const wellKnownDir = path.join(DIST, '.well-known');
  fs.mkdirSync(wellKnownDir, { recursive: true });
  fs.writeFileSync(path.join(wellKnownDir, 'security.txt'), buildSecurityTxt(cfg.siteUrl), 'utf8');
  fs.copyFileSync(path.join(srcImgDir, 'favicon.ico'), path.join(DIST, 'favicon.ico'));
  if (cfg.indexing === 'production' && cfg.siteUrl) {
    fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemap(cfg.siteUrl), 'utf8');
  }

  console.log(`Done! CSS=${cssFilename} (${(cssBuf.length / 1024).toFixed(1)} KB), GA4=${ga4Filename} (${(ga4Buf.length / 1024).toFixed(1)} KB), JS=${jsFilename} (${(jsBuf.length / 1024).toFixed(1)} KB), HTML=${(Buffer.byteLength(indexHtml) / 1024).toFixed(1)} KB`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
