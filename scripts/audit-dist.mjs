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

// 0. Validate wrangler.jsonc static assets config
const wranglerCfg = JSON.parse(wranglerRaw.replace(/^\s*\/\/.*$/gm, ''));
assert.equal(wranglerCfg.assets?.directory, './dist', 'wrangler.jsonc assets.directory must be ./dist');
assert.equal(wranglerCfg.assets?.not_found_handling, '404-page', 'wrangler.jsonc must enable genuine 404 pages');
assert.equal(wranglerCfg.assets?.html_handling, 'drop-trailing-slash', 'wrangler.jsonc html_handling must match canonical URLs');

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
  '{{'
]) {
  assert.ok(!html.includes(forbidden), `Forbidden token found in dist/index.html: ${forbidden}`);
}

// 2. Duplicate IDs check
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const dups = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
assert.equal(dups.length, 0, `Duplicate HTML IDs: ${dups.join(', ')}`);

// 3. Pre-rendered SSR content checks
assert.equal([...html.matchAll(/class="local-book-btn\b/g)].length, 11, 'Expected 11 pre-rendered local vehicles');
assert.equal([...html.matchAll(/class="out-book-btn\b/g)].length, 11, 'Expected 11 pre-rendered outstation vehicles');
assert.equal([...html.matchAll(/class="fl-book-btn\b/g)].length, 11, 'Expected 11 pre-rendered fleet vehicles');
assert.equal([...html.matchAll(/class="pkg-enq-btn\b/g)].length, 5, 'Expected 5 pre-rendered tour packages');
assert.equal([...html.matchAll(/class="faq-toggle-btn\b/g)].length, 5, 'Expected 5 pre-rendered FAQs');

// 4. Every asset referenced across HTML and main JS bundle exists in dist/ and images are content-hashed
for (const [label, doc] of [
  ['index.html', html],
  ['404.html', notFound],
  ['privacy-policy.html', privacy],
  ['terms-of-service.html', terms]
]) {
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
}

// 5. Verify JS bundles (main + lazy Lottie + GA4 init), no eval/new Function, and no unhashed image refs in JS
const jsDir = path.join(DIST, 'assets', 'js');
const jsFiles = fs.readdirSync(jsDir).filter(f => f.endsWith('.js'));
const appJsName = jsFiles.find(f => f.startsWith('app.'));
const lottieJsName = jsFiles.find(f => f.startsWith('road-lottie.'));
const ga4JsName = jsFiles.find(f => f.startsWith('ga4.'));
assert.ok(appJsName, 'Missing app.<hash>.min.js bundle');
assert.ok(lottieJsName, 'Missing lazy road-lottie.<hash>.min.js bundle');
assert.ok(ga4JsName, 'Missing self-hosted ga4.<hash>.min.js bundle');
const appJsContent = fs.readFileSync(path.join(jsDir, appJsName), 'utf8');
const ga4JsContent = fs.readFileSync(path.join(jsDir, ga4JsName), 'utf8');
assert.ok(appJsContent.includes(lottieJsName), 'app.min.js must reference exact hashed lazy Lottie filename');
assert.ok(ga4JsContent.includes('G-SSXZ4C7SMV') && ga4JsContent.includes('allow_google_signals') && ga4JsContent.includes('allow_ad_personalization_signals'), 'ga4 bundle missing measurement ID or privacy flags');
assert.equal([...appJsContent.matchAll(/assets\/images\/[a-z0-9-]+\.(?:webp|png|jpg|mp4)/g)].length, 0, 'Unhashed image reference found in app.min.js');
for (const f of jsFiles) {
  const code = fs.readFileSync(path.join(jsDir, f), 'utf8');
  assert.ok(!/\beval\s*\(/.test(code) && !/\bnew\s+Function\s*\(/.test(code), `Forbidden dynamic code execution in ${f}`);
}
for (const [label, doc] of [['index.html', html], ['404.html', notFound], ['privacy-policy.html', privacy], ['terms-of-service.html', terms]]) {
  assert.ok(doc.includes(ga4JsName), `${label} must load hashed ${ga4JsName}`);
}

// 6. Every <img> has alt attribute
const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map(m => m[0]);
for (const img of imgs) {
  assert.ok(/\balt="[^"]+"/.test(img), `Missing/empty alt on img: ${img.slice(0, 80)}`);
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
assert.ok(llmsTxt.includes('Sree Ganesh Travels') && llmsTxt.includes('https://sreeganeshtravels.in/'), 'Invalid llms.txt');
const secTxt = fs.readFileSync(path.join(DIST, '.well-known', 'security.txt'), 'utf8');
assert.ok(secTxt.includes('Canonical: https://sreeganeshtravels.in/.well-known/security.txt') && secTxt.includes('Expires:'), 'Invalid security.txt');

const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert.ok(ldMatch, 'Missing JSON-LD structured data');
const ld = JSON.parse(ldMatch[1]);
assert.equal(ld['@type'], 'AutoRental');
assert.equal(ld.name, 'Sree Ganesh Travels');
assert.ok(ld.image && /\.[a-f0-9]{8}\.jpg$/.test(ld.image), 'JSON-LD image must reference versioned asset');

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

console.log(`STATIC AUDIT PASSED: ${ids.length} unique IDs, ${imgs.length} images with alt, SSR pre-rendering (11/11/11/5/5), hashed assets, canonicals, Wrangler config, strict CSP & HSTS!`);
