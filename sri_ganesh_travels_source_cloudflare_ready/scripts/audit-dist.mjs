import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST = path.resolve(__dirname, '..', 'dist');

const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
const notFound = fs.readFileSync(path.join(DIST, '404.html'), 'utf8');
const headers = fs.readFileSync(path.join(DIST, '_headers'), 'utf8');
const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');

// 1. Zero runtime CDN scripts/styles
for (const forbidden of ['cdn.tailwindcss.com', 'unpkg.com/lucide', 'unpkg.com/leaflet', 'fonts.googleapis.com', 'localhost', 'sriganeshtravels2.vercel.app', 'yourdomain.com']) {
  assert.ok(!html.includes(forbidden), `Forbidden external/placeholder URL found in dist/index.html: ${forbidden}`);
}

// 2. Duplicate IDs check
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const dups = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
assert.equal(dups.length, 0, `Duplicate HTML IDs: ${dups.join(', ')}`);

// 3. Every local asset referenced in index.html & 404.html exists in dist/
const localRefs = [...html.matchAll(/(?:href|src)="(\/?assets\/[^"]+)"/g)].map(m => m[1].replace(/^\//, ''));
for (const ref of localRefs) {
  assert.ok(fs.existsSync(path.join(DIST, ref)), `Broken asset reference in index.html: ${ref}`);
}
const srcsetRefs = [...html.matchAll(/assets\/images\/[a-z0-9-]+\.(?:webp|png|jpg|mp4)/g)].map(m => m[0]);
for (const ref of new Set(srcsetRefs)) {
  assert.ok(fs.existsSync(path.join(DIST, ref)), `Missing media/image file: ${ref}`);
}
const nfRefs = [...notFound.matchAll(/(?:href|src)="(\/?assets\/[^"]+)"/g)].map(m => m[1].replace(/^\//, ''));
for (const ref of nfRefs) {
  assert.ok(fs.existsSync(path.join(DIST, ref)), `Broken asset reference in 404.html: ${ref}`);
}

// 4. Every <img> has alt attribute
const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map(m => m[0]);
for (const img of imgs) {
  assert.ok(/\balt="[^"]+"/.test(img), `Missing/empty alt on img: ${img.slice(0, 80)}`);
}

// 5. All target="_blank" have rel="noopener noreferrer"
const blanks = [...html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].map(m => m[0]);
for (const a of blanks) {
  assert.ok(a.includes('rel="noopener noreferrer"'), `Missing rel="noopener noreferrer" on: ${a}`);
}

// 6. Valid JSON-LD syntax
const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert.ok(ldMatch, 'Missing JSON-LD structured data');
const ld = JSON.parse(ldMatch[1]);
assert.equal(ld['@type'], 'AutoRental');
assert.equal(ld.name, 'Sree Ganesh Travels');

// 7. No inline event handlers or inline JS scripts (excluding JSON-LD)
assert.equal([...html.matchAll(/\bon[a-z]+="/g)].length, 0, 'Found inline event handler');
const scriptTags = [...html.matchAll(/<script\b[^>]*>/g)].map(m => m[0]);
assert.equal(scriptTags.length, 2, `Expected exactly 2 script tags (JSON-LD + deferred app.min.js), found ${scriptTags.length}`);
assert.ok(scriptTags.some(t => t.includes('defer')), 'App script must use defer');

// 8. Cloudflare _headers checks
assert.ok(headers.includes('Content-Security-Policy:'), 'Missing CSP');
assert.ok(headers.includes("script-src 'self'"), 'CSP script-src must be self-only');
assert.ok(headers.includes('X-Content-Type-Options: nosniff'));
assert.ok(headers.includes('Cache-Control: public, max-age=0, must-revalidate'));
assert.ok(headers.includes('Cache-Control: public, max-age=31536000, immutable'));
assert.ok(robots.includes('User-agent: *'));

console.log(`STATIC AUDIT PASSED: ${ids.length} unique IDs, ${imgs.length} images with alt, ${new Set(localRefs).size} verified assets, valid JSON-LD, strict CSP & Cloudflare headers!`);
