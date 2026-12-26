import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const notFound = fs.readFileSync(path.join(DIST, '404.html'), 'utf8');
const privacy = fs.readFileSync(path.join(DIST, 'privacy-policy.html'), 'utf8');
const terms = fs.readFileSync(path.join(DIST, 'terms-of-service.html'), 'utf8');
const headers = fs.readFileSync(path.join(DIST, '_headers'), 'utf8');
const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
const wranglerRaw = fs.readFileSync(path.join(ROOT, 'wrangler.jsonc'), 'utf8');

const SERVICE_SLUGS = [
  'local-car-rental-hyderabad',
  'outstation-cabs-hyderabad',
  'innova-crysta-rental-hyderabad',
  'tempo-traveller-rental-hyderabad',
  'urbania-rental-hyderabad',
  'bus-rental-hyderabad',
  'car-rental-nallagandla',
  'airport-taxi-hyderabad',
  'car-rental-gachibowli',
  'car-rental-tellapur',
  'corporate-cab-financial-district',
  'hyderabad-to-srisailam-cab',
  'hyderabad-to-tirupati-cab'
];

// 0. Validate wrangler.jsonc static assets config
const wranglerCfg = JSON.parse(wranglerRaw.replace(/^\s*\/\/.*$/gm, ''));
assert.equal(wranglerCfg.assets?.directory, './dist', 'wrangler.jsonc assets.directory must be ./dist');
assert.equal(wranglerCfg.assets?.not_found_handling, '404-page', 'wrangler.jsonc must enable genuine 404 pages');
assert.equal(wranglerCfg.assets?.html_handling, 'drop-trailing-slash', 'wrangler.jsonc html_handling must match canonical URLs');
assert.equal(wranglerCfg.workers_dev, false, 'wrangler.jsonc must disable workers_dev');
assert.equal(wranglerCfg.preview_urls, false, 'wrangler.jsonc must disable preview_urls');

// 1. Zero runtime CDN scripts/styles, no placeholder domains, no pre-WhatsApp review popup, no unverified stats
for (const forbidden of [
  'cdn.tailwindcss.com',
  'unpkg.com/lucide',
  'unpkg.com/leaflet',
  'fonts.googleapis.com',
  'localhost',
  'sriganeshtravels2.vercel.app',
  'yourdomain.com',
  'wa-rate-modal',
  'bw-google-rate-card',
  '4.9 / 155',
  'Sri Ganesh',
  'ganesh-logo.png',
  '9666143733',
  'Custom Quote',
  'road-page-loader',
  'pkg-left-group-btn',
  'Multi-Vehicle Fleet',
  '{{'
]) {
  const checkTarget = forbidden === 'Sri Ganesh'
    ? html.replace(/<div id="rev-track"[^>]*>[\s\S]*?<\/div>\s*<\/div>\s*<\/section>/, '')
    : html;
  assert.ok(!checkTarget.includes(forbidden), `Forbidden token found in dist/index.html: ${forbidden}`);
}

// 2. Duplicate IDs check
const ids = [...html.matchAll(/(?:\s)id="([^"]+)"/g)].map(m => m[1]);
const dups = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
assert.equal(dups.length, 0, `Duplicate HTML IDs: ${dups.join(', ')}`);

// 3. Pre-rendered SSR content checks
assert.equal([...html.matchAll(/class="local-book-btn\b/g)].length, 11, 'Expected 11 pre-rendered local vehicles');
assert.equal([...html.matchAll(/class="out-book-btn\b/g)].length, 11, 'Expected 11 pre-rendered outstation vehicles');
assert.equal([...html.matchAll(/class="fleet-cat-card\b/g)].length, 4, 'Expected 4 pre-rendered fleet category cards');
assert.equal([...html.matchAll(/class="pkg-deck-card\b/g)].length, 5, 'Expected 5 pre-rendered featured tour packages');
assert.equal([...html.matchAll(/class="pkg-tab\b/g)].length, 5, 'Expected 5 pre-rendered package quick tabs');
assert.equal([...html.matchAll(/class="pkg-out11-card\b/g)].length, 28, 'Expected 14 outstation tour cards (x2 marquee loop)');
assert.equal([...html.matchAll(/class="faq-toggle-btn\b/g)].length, 5, 'Expected 5 pre-rendered FAQs');
assert.ok(html.includes('sgt-logo.'), 'Expected new hashed SGT logo in index.html');
assert.ok(html.includes('sgt-real-map.'), 'Expected real street map WebP in index.html');
assert.ok(html.includes('sgt-satellite-map.'), 'Expected real satellite map WebP in index.html');
assert.ok(/<div data-nosnippet>\s*<noscript>/.test(html) && !html.includes('<noscript data-nosnippet>'), 'Expected booking noscript fallback wrapped inside <div data-nosnippet>');

// 4. Every asset referenced across HTML and main JS bundle exists in dist/ and images are content-hashed
const allPages = [
  ['index.html', html, 'https://sreeganeshtravels.in/'],
  ['404.html', notFound, null],
  ['privacy-policy.html', privacy, 'https://sreeganeshtravels.in/privacy-policy'],
  ['terms-of-service.html', terms, 'https://sreeganeshtravels.in/terms-of-service'],
  ...SERVICE_SLUGS.map(slug => [
    `${slug}.html`,
    fs.readFileSync(path.join(DIST, `${slug}.html`), 'utf8'),
    `https://sreeganeshtravels.in/${slug}`
  ])
];

for (const [label, doc, expectedCanonical] of allPages) {
  assert.ok(!doc.includes('{{'), `Unreplaced template token in ${label}`);
  const pIds = [...doc.matchAll(/(?:\s)id="([^"]+)"/g)].map(m => m[1]);
  const pDups = [...new Set(pIds.filter((id, i) => pIds.indexOf(id) !== i))];
  assert.equal(pDups.length, 0, `Duplicate HTML IDs in ${label}: ${pDups.join(', ')}`);

  const localRefs = [...doc.matchAll(/(?:href|src|poster|data-video-src)="(\/?assets\/[^"]+)"/g)].map(m => m[1].replace(/^\//, ''));
  for (const ref of localRefs) {
    assert.ok(fs.existsSync(path.join(DIST, ref)), `Broken asset reference in ${label}: ${ref}`);
  }
  const mediaRefs = [...doc.matchAll(/assets\/images\/[a-z0-9-]+\.[a-f0-9]{8}\.(?:webp|png|jpg|mp4)/g)].map(m => m[0]);
  for (const ref of new Set(mediaRefs)) {
    assert.ok(fs.existsSync(path.join(DIST, ref)), `Missing versioned media/image file in ${label}: ${ref}`);
  }
  const unhashedMedia = [...doc.matchAll(/assets\/images\/[a-z0-9-]+\.(?:webp|png|jpg|mp4)/g)];
  assert.equal(unhashedMedia.length, 0, `Unhashed asset reference found in ${label}: ${unhashedMedia.map(m => m[0]).join(', ')}`);

  const unhashedFonts = [...doc.matchAll(/assets\/fonts\/[a-z0-9-]+\.woff2/g)];
  assert.equal(unhashedFonts.length, 0, `Unhashed font reference found in ${label}: ${unhashedFonts.map(m => m[0]).join(', ')}`);

  if (expectedCanonical) {
    assert.ok(doc.includes(`<link rel="canonical" href="${expectedCanonical}" />`), `Missing canonical on ${label}`);
    assert.ok(sitemap.includes(`<loc>${expectedCanonical}</loc>`), `Sitemap missing ${expectedCanonical}`);
  }
}

// Verify hashed fonts in CSS
const cssDir = path.join(DIST, 'assets', 'css');
const cssFile = fs.readdirSync(cssDir).find(f => f.endsWith('.css'));
assert.ok(cssFile, 'Missing CSS bundle in dist/assets/css');
const cssContent = fs.readFileSync(path.join(cssDir, cssFile), 'utf8');
const unhashedCssFonts = [...cssContent.matchAll(/assets\/fonts\/[a-z0-9-]+\.woff2/g)];
assert.equal(unhashedCssFonts.length, 0, `Unhashed font in CSS: ${unhashedCssFonts.map(m => m[0]).join(', ')}`);
const hashedCssFonts = [...cssContent.matchAll(/assets\/fonts\/[a-z0-9-]+\.[a-f0-9]{8}\.woff2/g)].map(m => m[0]);
assert.equal(hashedCssFonts.length, 9, 'Expected 9 hashed WOFF2 font references in CSS');
for (const fRef of hashedCssFonts) {
  assert.ok(fs.existsSync(path.join(DIST, fRef)), `Missing hashed font file referenced in CSS: ${fRef}`);
}

// 5. Verify JS bundles (main + GA4 init), no eval/new Function, and no unhashed image refs in JS
const jsDir = path.join(DIST, 'assets', 'js');
const jsFiles = fs.readdirSync(jsDir).filter(f => f.endsWith('.js'));
const appJsName = jsFiles.find(f => f.startsWith('app.'));
const ga4JsName = jsFiles.find(f => f.startsWith('ga4.'));
assert.ok(appJsName, 'Missing app.<hash>.min.js bundle');
assert.ok(ga4JsName, 'Missing self-hosted ga4.<hash>.min.js bundle');
const appJsContent = fs.readFileSync(path.join(jsDir, appJsName), 'utf8');
const ga4JsContent = fs.readFileSync(path.join(jsDir, ga4JsName), 'utf8');
assert.ok(ga4JsContent.includes('G-SSXZ4C7SMV') && ga4JsContent.includes('allow_google_signals') && ga4JsContent.includes('allow_ad_personalization_signals'), 'ga4 bundle missing measurement ID or privacy flags');
assert.equal([...appJsContent.matchAll(/assets\/images\/[a-z0-9-]+\.(?:webp|png|jpg|mp4)/g)].length, 0, 'Unhashed image reference found in app.min.js');
for (const f of jsFiles) {
  const code = fs.readFileSync(path.join(jsDir, f), 'utf8');
  assert.ok(!/\beval\s*\(/.test(code) && !/\bnew\s+Function\s*\(/.test(code), `Forbidden dynamic code execution in ${f}`);
}
for (const [label, doc] of allPages) {
  assert.ok(doc.includes(ga4JsName), `${label} must load hashed ${ga4JsName}`);
  const internalHrefs = [...doc.matchAll(/href="(\/[^"#?]*)(?:[#?][^"]*)?"/g)].map(m => m[1]);
  for (const route of internalHrefs) {
    if (route === '/') continue;
    const clean = route.replace(/^\//, '');
    const candidates = [
      path.join(DIST, clean),
      path.join(DIST, `${clean}.html`)
    ];
    assert.ok(candidates.some(c => fs.existsSync(c)), `Broken internal route ${route} linked in ${label}`);
  }
}

// 6. Every <img> has alt attribute (and content photos have non-empty alt)
const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map(m => m[0]);
for (const img of imgs) {
  assert.ok(/\balt="[^"]*"/.test(img), `Missing alt attribute on img: ${img.slice(0, 80)}`);
  if (!img.includes('/assets/images/cat-')) {
    assert.ok(/\balt="[^"]+"/.test(img), `Empty alt on non-decorative img: ${img.slice(0, 80)}`);
  }
}

// 7. All target="_blank" have rel="noopener noreferrer"
const blanks = [...html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map(m => m[0]);
for (const a of blanks) {
  assert.ok(a.includes('rel="noopener noreferrer"'), `Missing rel="noopener noreferrer" on: ${a}`);
}

// 8. Canonical links, crawlable legal links, sitemap, manifest, llms.txt, security.txt, icons & JSON-LD
assert.ok(html.includes('id="post-booking-rate-modal"'), 'Missing post-booking return review modal');
assert.ok(html.includes('href="https://sreeganeshtravels.in/"'), 'Missing canonical link on index.html');
assert.ok(html.includes('href="/privacy-policy"') && html.includes('href="/terms-of-service"'), 'Missing crawlable footer links to legal pages');
assert.ok(html.includes('rel="manifest" href="/manifest.webmanifest"'), 'Missing manifest link on index.html');
assert.ok(html.includes('rel="apple-touch-icon"'), 'Missing apple-touch-icon on index.html');
assert.ok(privacy.includes('<link rel="canonical" href="https://sreeganeshtravels.in/privacy-policy" />'), 'Missing canonical on privacy-policy.html');
assert.ok(terms.includes('<link rel="canonical" href="https://sreeganeshtravels.in/terms-of-service" />'), 'Missing canonical on terms-of-service.html');
assert.ok(sitemap.includes('https://sreeganeshtravels.in/') && sitemap.includes('/privacy-policy') && sitemap.includes('/terms-of-service'));

assert.ok(fs.existsSync(path.join(DIST, 'favicon.ico')), 'Missing root favicon.ico');
const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.webmanifest'), 'utf8'));
assert.ok(manifest.name && Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'Invalid manifest.webmanifest');
for (const ic of manifest.icons) {
  assert.ok(fs.existsSync(path.join(DIST, ic.src.replace(/^\//, ''))), `Missing manifest icon: ${ic.src}`);
}
const llmsTxt = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8');
const llmsLinks = [...llmsTxt.matchAll(/\[[^\]]+\]\((https:\/\/[^)\s]+)\)/g)].map(m => m[1]);
assert.ok(llmsTxt.includes('# Sree Ganesh Travels'), 'llms.txt missing H1 heading');
assert.ok(llmsLinks.includes('https://sreeganeshtravels.in/'), 'llms.txt missing Markdown link to homepage');
for (const slug of SERVICE_SLUGS) {
  assert.ok(llmsLinks.includes(`https://sreeganeshtravels.in/${slug}`), `llms.txt missing Markdown link for /${slug}`);
}
for (const extraUrl of [
  'https://sreeganeshtravels.in/privacy-policy',
  'https://sreeganeshtravels.in/terms-of-service',
  'https://sreeganeshtravels.in/sitemap.xml'
]) {
  assert.ok(llmsLinks.includes(extraUrl), `llms.txt missing Markdown link for ${extraUrl}`);
}
const llmsWithoutMdLinks = llmsTxt.replace(/\[[^\]]+\]\(https:\/\/[^)\s]+\)/g, '');
assert.ok(!/https?:\/\//.test(llmsWithoutMdLinks), 'llms.txt contains bare unlinked URL(s) outside Markdown link syntax');
const secTxt = fs.readFileSync(path.join(DIST, '.well-known', 'security.txt'), 'utf8');
assert.ok(secTxt.includes('Canonical: https://sreeganeshtravels.in/.well-known/security.txt') && secTxt.includes('Expires:'), 'Invalid security.txt');

const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert.ok(ldMatch, 'Missing JSON-LD structured data');
const ld = JSON.parse(ldMatch[1]);
const graph = Array.isArray(ld['@graph']) ? ld['@graph'] : [ld];
const autoRental = graph.find(n => n['@type'] === 'AutoRental');
assert.ok(autoRental, 'Missing AutoRental node in JSON-LD');
assert.equal(autoRental.name, 'Sree Ganesh Travels');
assert.equal(autoRental.legalName, 'SRI GANESH TRAVELS SERVICES');
assert.equal(autoRental.alternateName, 'Sree Ganesh Travels Services');
assert.equal(autoRental.address?.postalCode, '500019');
assert.ok(!llmsTxt.includes('500046') && llmsTxt.includes('500019'), 'llms.txt must use confirmed postal code 500019');
for (const [label, doc] of allPages) {
  assert.ok(!doc.includes('500046'), `Obsolete postal code 500046 found in ${label}`);
}
assert.ok(autoRental.image && /\.[a-f0-9]{8}\.jpg$/.test(autoRental.image), 'JSON-LD image must reference versioned asset');
assert.ok(autoRental.logo?.url && /\.[a-f0-9]{8}\.png$/.test(autoRental.logo.url), 'JSON-LD logo ImageObject must reference versioned PNG');
assert.ok(!JSON.stringify(ld).includes('aggregateRating'), 'Must not include fabricated aggregateRating');
assert.ok(!graph.some(n => n['@type'] === 'BreadcrumbList'), 'Homepage must not emit single-item BreadcrumbList');
assert.ok(autoRental.geo?.latitude && autoRental.openingHoursSpecification && autoRental.priceRange, 'Homepage AutoRental missing geo, openingHoursSpecification, or priceRange');
assert.ok(!headers.includes('sgtHeroSmoothIn') && !appJsContent.includes('lottie-web') && !appJsContent.includes('__sgtRoadLottie'), 'Dead Lottie/legacy hero animation must not appear in dist');
assert.ok(headers.includes('Content-Type: text/html; charset=utf-8') && headers.includes('/llms.txt'), '_headers missing explicit UTF-8 charset for HTML or /llms.txt');

for (const slug of SERVICE_SLUGS) {
  const sDoc = fs.readFileSync(path.join(DIST, `${slug}.html`), 'utf8');
  const sLdMatch = sDoc.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(sLdMatch, `Missing JSON-LD on ${slug}`);
  const sLd = JSON.parse(sLdMatch[1]);
  assert.ok(Array.isArray(sLd['@graph']) && sLd['@graph'].some(n => n['@type'] === 'BreadcrumbList'), `Missing BreadcrumbList on ${slug}`);
  assert.ok(sLd['@graph'].some(n => n['@type'] === 'FAQPage'), `Missing FAQPage on ${slug}`);
  assert.ok(!JSON.stringify(sLd).includes('aggregateRating'), `Must not include fabricated aggregateRating on ${slug}`);
  assert.ok(sDoc.includes('data-ga-wa-channel="hero_cta"'), `Missing hero_cta GA4 tracking attr on ${slug}`);
}

// Regression checks for preserved homepage title/H1, Urbania 30/35 extra km, local SEO targeting, and marquee touch-pause CSS
assert.ok(html.includes('<title>Sree Ganesh Travels — Car, Tempo &amp; Bus Rental Hyderabad</title>'), 'Homepage title must be strictly preserved');
assert.ok(/Car, Tempo &amp; Bus Rental[\s\S]{0,120}in Hyderabad\./.test(html), 'Homepage H1 must be strictly preserved');
assert.ok(html.includes('12 Seater Urbania (Rs.30/-)') && html.includes('15 Seater Urbania (Rs.35/-)'), 'NOTE banner must include Urbania 30/35 extra km');
assert.ok(html.includes('12 Seater Urbania') && html.includes('₹30/km') && html.includes('15 Seater Urbania') && html.includes('₹35/km'), 'Local modal must include Urbania 30/35 extra km');
assert.ok(!html.includes('Contact for details'), 'Urbania extra km must no longer show Contact for details on homepage');

const nallaDoc = fs.readFileSync(path.join(DIST, 'car-rental-nallagandla.html'), 'utf8');
assert.ok(nallaDoc.includes('<title>Car Rental Nallagandla &amp; Gopanapally | Sree Ganesh Travels</title>'), 'Nallagandla title must target Nallagandla & Gopanapally');
assert.ok(!nallaDoc.match(/<h1[^>]*>[\s\S]*?Gachibowli[\s\S]*?<\/h1>/i), 'Nallagandla H1 must not target Gachibowli');
const gachiDoc = fs.readFileSync(path.join(DIST, 'car-rental-gachibowli.html'), 'utf8');
assert.ok(gachiDoc.match(/<h1[^>]*>[\s\S]*?Gachibowli[\s\S]*?<\/h1>/i), 'Gachibowli H1 must target Gachibowli');
assert.ok(cssContent.includes('.pkg-out11-marquee.is-paused'), 'CSS must support touch-pause on outstation marquee');
assert.ok(cssContent.includes('#packages{contain-intrinsic-size:auto 1460px}'), 'Packages must use accurate mobile intrinsic height (not 620px guess)');

// 9. No inline event handlers or extra static scripts (JSON-LD + deferred ga4 + deferred app)
assert.equal([...html.matchAll(/\bon[a-z]+="/g)].length, 0, 'Found inline event handler');
const scriptTags = [...html.matchAll(/<script\b[^>]*>/g)].map(m => m[0]);
assert.equal(scriptTags.length, 3, `Expected 3 static script tags (JSON-LD + ga4 + app), found ${scriptTags.length}`);
assert.ok(scriptTags.filter(t => t.includes('defer')).length === 2, 'Both external scripts must use defer');

// 10. Cloudflare _headers & zero stray dev/secret files in dist/
const cspLine = headers.split(/\r?\n/).find(l => l.includes('Content-Security-Policy:')) || '';
assert.ok(cspLine, 'Missing CSP');
assert.ok(cspLine.includes("script-src 'self' https://www.googletagmanager.com"), 'CSP script-src must allow only self + googletagmanager.com');
assert.ok(cspLine.includes('https://www.google-analytics.com') && cspLine.includes('https://region1.google-analytics.com'), 'CSP connect-src must include GA4 endpoints');
assert.ok(!cspLine.includes('*') && !cspLine.includes("'unsafe-eval'") && !/script-src[^;]*'unsafe-inline'/.test(cspLine), 'CSP must not contain wildcards, unsafe-eval, or script-src unsafe-inline');
assert.ok(headers.includes('Strict-Transport-Security: max-age=31536000; includeSubDomains'), 'Missing production HSTS header');
assert.ok(headers.includes('X-Content-Type-Options: nosniff'));
assert.ok(headers.includes('X-Frame-Options: DENY'));
assert.ok(headers.includes('Cache-Control: public, max-age=0, must-revalidate'));
assert.ok(headers.includes('Cache-Control: public, max-age=31536000, immutable'));
assert.ok(headers.includes('! Cross-Origin-Resource-Policy'), 'Missing header detach before cross-origin CORP rule');
assert.ok(html.includes('name="robots" content="index, follow, max-image-preview:large"'), 'Missing production index/max-image-preview meta');
assert.ok(robots.includes('User-agent: *') && robots.includes('Sitemap: https://sreeganeshtravels.in/sitemap.xml'));

function walkDist(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      assert.ok(!['.git', 'node_modules', 'src'].includes(entry.name), `Forbidden dir in dist/: ${entry.name}`);
      walkDist(full);
    } else {
      assert.ok(!/\.(?:json|jsonc|md|map|env)$/i.test(entry.name) && !entry.name.startsWith('.'), `Forbidden config/dev file in dist/: ${entry.name}`);
    }
  }
}
walkDist(DIST);

console.log(`STATIC AUDIT PASSED: ${ids.length} unique IDs, ${imgs.length} images with alt, SSR pre-rendering (11/11/4/5/5/14), hashed assets, new SGT logo & maps, canonicals, Wrangler config, strict CSP & HSTS!`);
