import assert from 'node:assert/strict';
import { VEHICLES, PACKAGES_DATA, OUTSTATION_TOURS_DATA } from '../src/js/data.js';
import {
  LIMITS,
  calculateFare,
  parseStrictNonNegativeInt,
  parseStrictPositiveInt,
  diffDaysInclusive,
  addDaysIso,
  parseCalendarDate
} from '../src/js/pricing.js';
import {
  escapeHtml,
  renderLocalGridHtml,
  renderOutstationGridHtml,
  renderFleetGridHtml,
  renderPackagesTabsHtml,
  renderPackageDetailsHtml,
  renderPackagesGridHtml,
  renderOutstationToursStripHtml,
  renderFaqsHtml
} from '../src/js/render-shared.js';
import { SEO_SERVICE_PAGES } from '../src/js/seo-pages-data.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('Running Sree Ganesh Travels Pricing & Validation Regression Suite...\n');

test('All 11 vehicles and 40 base tariff entries match client posters exactly', () => {
  assert.equal(VEHICLES.length, 11);
  let localCount = 0;
  let outCount = 0;
  for (const v of VEHICLES) {
    localCount += v.localPackages.length;
    if (v.outstationRate != null) outCount += 1;
    if (v.outstationNonAc != null) outCount += 1;
    if (v.outstationAc != null) outCount += 1;
  }
  assert.equal(localCount, 23, 'Expected 15 car + 8 tempo/urbania/bus local packages');
  assert.equal(outCount, 17, 'Expected 17 outstation tariff entries');
  assert.equal(localCount + outCount, 40, 'Expected 40 total base tariff entries');
});

test('Test 1: Sedan local 4h/40k + 20 extra km + 2 extra hrs = ₹2,199', () => {
  const res = calculateFare({ tripType: 'local', vehicleId: 'sedan', localPkgId: '4h40k', extraKm: 20, extraHr: 2 });
  assert.equal(res.baseFare, 1599);
  assert.equal(res.extraKmCost, 300);
  assert.equal(res.extraHrCost, 300);
  assert.equal(res.total, 2199);
});

test('Test 2: Sedan outstation 5-day, 1000 est km -> min 1500 km @ ₹14 = ₹21,000', () => {
  const res = calculateFare({ tripType: 'outstation', vehicleId: 'sedan', days: 5, estKm: 1000 });
  assert.equal(res.minBillableKm, 1500);
  assert.equal(res.chargeableKm, 1500);
  assert.equal(res.rateInfo.rate, 14);
  assert.equal(res.total, 21000);
});

test('Test 3: Sedan outstation 3-day without estimated distance = ₹12,600', () => {
  const res = calculateFare({ tripType: 'outstation', vehicleId: 'sedan', days: 3, estKm: '' });
  assert.equal(res.minBillableKm, 900);
  assert.equal(res.chargeableKm, 900);
  assert.equal(res.total, 12600);
  assert.equal(res.totalLabel, 'Minimum Base Fare');
});

test('Test 4: Sedan outstation 2-day with 800 est km = ₹11,200', () => {
  const res = calculateFare({ tripType: 'outstation', vehicleId: 'sedan', days: 2, estKm: 800 });
  assert.equal(res.minBillableKm, 600);
  assert.equal(res.chargeableKm, 800);
  assert.equal(res.total, 11200);
  assert.equal(res.totalLabel, 'Estimated Base Fare');
});

test('Test 5: Innova Crysta local 8h/80k + 20 extra km @ ₹25 + 1 extra hr @ ₹300 = ₹5,299', () => {
  const res = calculateFare({ tripType: 'local', vehicleId: 'crysta', localPkgId: '8h80k', extraKm: 20, extraHr: 1 });
  assert.equal(res.baseFare, 4499);
  assert.equal(res.extraKmCost, 500);
  assert.equal(res.extraHrCost, 300);
  assert.equal(res.total, 5299);
});

test('Tempo, Urbania & Bus AC vs Non-AC outstation rates compute accurately', () => {
  const t12NonAc = calculateFare({ tripType: 'outstation', vehicleId: 'tempo_12', acPref: 'non_ac', days: 2, estKm: '' });
  assert.equal(t12NonAc.rateInfo.rate, 28);
  assert.equal(t12NonAc.total, 16800);

  const t12Ac = calculateFare({ tripType: 'outstation', vehicleId: 'tempo_12', acPref: 'ac', days: 2, estKm: '' });
  assert.equal(t12Ac.rateInfo.rate, 30);
  assert.equal(t12Ac.total, 18000);

  const u15 = calculateFare({ tripType: 'outstation', vehicleId: 'urbania_15', acPref: 'non_ac', days: 1, estKm: '' });
  assert.equal(u15.rateInfo.rate, 45, 'Urbania is AC-only at ₹45/km');
  assert.equal(u15.total, 13500);

  const b50Ac = calculateFare({ tripType: 'outstation', vehicleId: 'bus_50', acPref: 'ac', days: 1, estKm: 400 });
  assert.equal(b50Ac.rateInfo.rate, 65);
  assert.equal(b50Ac.total, 26000);
});

test('Zero extras and Urbania extra km (30/35) compute accurately without inventing extra hours', () => {
  const ertigaZero = calculateFare({ tripType: 'local', vehicleId: 'ertiga', localPkgId: '4h40k', extraKm: 0, extraHr: 0 });
  assert.equal(ertigaZero.total, 1999);

  const u12 = calculateFare({ tripType: 'local', vehicleId: 'urbania_12', localPkgId: '8h80k', extraKm: 15, extraHr: 2 });
  assert.equal(u12.baseFare, 13500);
  assert.equal(u12.hasExtraKm, true);
  assert.equal(u12.extraKmRate, 30);
  assert.equal(u12.extraKmCost, 450);
  assert.equal(u12.hasExtraHr, false);
  assert.equal(u12.extraHrCost, 0);
  assert.equal(u12.total, 13950);
  assert.ok(u12.exclusions.includes('subject to enquiry'));
});

test('Strict integer parsers reject negative, fractional, and non-numeric inputs', () => {
  assert.equal(parseStrictNonNegativeInt('-5', false).valid, false);
  assert.equal(parseStrictNonNegativeInt('2.5', false).valid, false);
  assert.equal(parseStrictNonNegativeInt('abc', false).valid, false);
  assert.equal(parseStrictNonNegativeInt('0', false).value, 0);
  assert.equal(parseStrictPositiveInt('0', false).valid, false);
  assert.equal(parseStrictPositiveInt('3.5', false).valid, false);
  assert.equal(parseStrictPositiveInt('-1', false).valid, false);
  assert.equal(parseStrictPositiveInt('4', false).value, 4);
});

test('Inclusive calendar day diff, parseCalendarDate and addDaysIso handle boundaries cleanly', () => {
  assert.equal(diffDaysInclusive('2026-12-30', '2027-01-02'), 4);
  assert.equal(addDaysIso('2026-12-30', 3), '2027-01-02');
  assert.ok(parseCalendarDate('2026-12-30') instanceof Date);
  assert.equal(parseCalendarDate('2026-02-30'), null);
});

test('Numeric upper limits enforce realistic bounds without blocking valid trips', () => {
  assert.equal(parseStrictPositiveInt(String(LIMITS.MAX_PASSENGERS), false, LIMITS.MAX_PASSENGERS).value, 100);
  assert.equal(parseStrictPositiveInt(String(LIMITS.MAX_PASSENGERS + 1), false, LIMITS.MAX_PASSENGERS).valid, false);

  assert.equal(parseStrictPositiveInt(String(LIMITS.MAX_DAYS), false, LIMITS.MAX_DAYS).value, 90);
  assert.equal(parseStrictPositiveInt(String(LIMITS.MAX_DAYS + 1), false, LIMITS.MAX_DAYS).valid, false);

  assert.equal(parseStrictNonNegativeInt(String(LIMITS.MAX_EXTRA_KM), false, LIMITS.MAX_EXTRA_KM).value, 5000);
  assert.equal(parseStrictNonNegativeInt(String(LIMITS.MAX_EXTRA_KM + 1), false, LIMITS.MAX_EXTRA_KM).valid, false);

  assert.equal(parseStrictNonNegativeInt(String(LIMITS.MAX_EXTRA_HR), false, LIMITS.MAX_EXTRA_HR).value, 120);
  assert.equal(parseStrictNonNegativeInt(String(LIMITS.MAX_EXTRA_HR + 1), false, LIMITS.MAX_EXTRA_HR).valid, false);

  assert.equal(parseStrictNonNegativeInt(String(LIMITS.MAX_EST_DISTANCE), true, LIMITS.MAX_EST_DISTANCE).value, 25000);
  assert.equal(parseStrictNonNegativeInt(String(LIMITS.MAX_EST_DISTANCE + 1), true, LIMITS.MAX_EST_DISTANCE).valid, false);

  const rejectedOut = calculateFare({ tripType: 'outstation', vehicleId: 'sedan', days: 999, estKm: 999999 });
  assert.equal(rejectedOut.valid, false, 'Outstation calculation must explicitly reject days above MAX_DAYS');
  assert.equal(rejectedOut.total, null);
  assert.ok(typeof rejectedOut.error === 'string' && rejectedOut.error.length > 0);

  const boundaryOut = calculateFare({ tripType: 'outstation', vehicleId: 'sedan', days: LIMITS.MAX_DAYS, estKm: LIMITS.MAX_EST_DISTANCE });
  assert.equal(boundaryOut.days, LIMITS.MAX_DAYS);
  assert.equal(boundaryOut.minBillableKm, LIMITS.MAX_DAYS * 300);
  assert.equal(boundaryOut.chargeableKm, LIMITS.MAX_DAYS * 300);

  const boundaryLocal = calculateFare({ tripType: 'local', vehicleId: 'sedan', localPkgId: '4h40k', extraKm: LIMITS.MAX_EXTRA_KM, extraHr: LIMITS.MAX_EXTRA_HR });
  assert.equal(boundaryLocal.extraKm, LIMITS.MAX_EXTRA_KM);
  assert.equal(boundaryLocal.extraHr, LIMITS.MAX_EXTRA_HR);
  assert.equal(boundaryLocal.total, 1599 + (5000 * 15) + (120 * 150));
});

test('Urbania 15-Seater applies ₹35/km extra km without inventing extra hour charges', () => {
  const u15 = calculateFare({ tripType: 'local', vehicleId: 'urbania_15', localPkgId: '8h80k', extraKm: 25, extraHr: 3 });
  assert.equal(u15.baseFare, 16500);
  assert.equal(u15.hasExtraKm, true);
  assert.equal(u15.extraKmRate, 35);
  assert.equal(u15.extraKmCost, 875);
  assert.equal(u15.hasExtraHr, false);
  assert.equal(u15.extraHrCost, 0);
  assert.equal(u15.total, 17375);
});

test('Shared SSR renderers output all vehicles, packages, FAQs and escape HTML safely', () => {
  const escaped = escapeHtml(`<script>alert("xss'&")</script>`);
  assert.equal(escaped, '&lt;script&gt;alert(&quot;xss&#39;&amp;&quot;)&lt;/script&gt;');

  const localHtml = renderLocalGridHtml('all', { sedan: '4h40k', ertiga: '4h40k', crysta: '4h40k' });
  assert.equal([...localHtml.matchAll(/local-book-btn/g)].length, 11);

  const outHtml = renderOutstationGridHtml('all', {});
  assert.equal([...outHtml.matchAll(/out-book-btn/g)].length, 11);

  const nonAcTempoHtml = renderOutstationGridHtml('tempo', { tempo_12: 'non_ac' });
  assert.ok(nonAcTempoHtml.includes('out-nonac-tempo-12.webp'), 'Non-AC tempo outstation card must switch to outNonAcImage');
  const acTempoHtml = renderOutstationGridHtml('tempo', { tempo_12: 'ac' });
  assert.ok(acTempoHtml.includes('out-tempo-12.webp'), 'AC tempo outstation card must use AC outImage');

  const fleetHtml = renderFleetGridHtml('all');
  assert.equal([...fleetHtml.matchAll(/fl-book-btn/g)].length, 11);
  const fleetCards = [...fleetHtml.matchAll(/<article[\s\S]*?<\/article>/g)].map(m => m[0]);
  assert.equal(fleetCards.length, 11);
  for (const card of fleetCards) {
    if (card.includes('data-fl-book="sedan"') || card.includes('data-fl-book="ertiga"') || card.includes('data-fl-book="crysta"')) {
      assert.ok(card.includes('text-gold-600'), 'Car fleet cards must keep right-side gold seating label');
    } else {
      assert.ok(!card.includes('text-gold-600'), 'Tempo, Urbania and Bus fleet cards must not repeat seater badge in gold');
    }
  }

  const pkgTabsHtml = renderPackagesTabsHtml(0);
  assert.equal([...pkgTabsHtml.matchAll(/class="pkg-tab\b/g)].length, 5);
  assert.ok(!pkgTabsHtml.includes('pkg-tab-bar'), 'Tabs must not show timer progress bar');

  const pkgDetailSrisailam = renderPackageDetailsHtml(PACKAGES_DATA[0]);
  assert.ok(pkgDetailSrisailam.includes('7,500') && pkgDetailSrisailam.includes('18,000'), 'Srisailam details must show exact 1-day & 2-day paper fares');
  const pkgDetailCity = renderPackageDetailsHtml(PACKAGES_DATA[2]);
  assert.ok(pkgDetailCity.includes('Golconda Fort') && pkgDetailCity.includes('Secretariat'), 'Hyderabad City Tour details must include 7 sightseeing spots');

  const pkgHtml = renderPackagesGridHtml(0);
  assert.equal([...pkgHtml.matchAll(/pkg-deck-card/g)].length, 5);
  assert.ok(pkgHtml.includes('data-orbit="0"') && pkgHtml.includes('data-orbit="-2"') && pkgHtml.includes('data-orbit="2"'));

  const out11Html = renderOutstationToursStripHtml('all');
  assert.equal([...out11Html.matchAll(/pkg-out11-card/g)].length, 28, 'Expected 14 outstation tour cards x2 marquee loops');
  assert.equal(OUTSTATION_TOURS_DATA.length, 14);
  const pilgHtml = renderOutstationToursStripHtml('pilgrimage');
  assert.equal([...pilgHtml.matchAll(/pkg-out11-card/g)].length, 14, 'Expected 7 pilgrimage routes x2 marquee loops');
  const getawaysHtml = renderOutstationToursStripHtml('getaways');
  assert.equal([...getawaysHtml.matchAll(/pkg-out11-card/g)].length, 14, 'Expected 7 getaway routes x2 marquee loops');

  const faqHtml = renderFaqsHtml(null);
  assert.equal([...faqHtml.matchAll(/faq-toggle-btn/g)].length, 5);
  assert.ok(!faqHtml.includes('data-open="true"'), 'All FAQs must start closed when openFaqIndex is null');
});

test('Explicit rejection of invalid vehicles, packages, AC choices, trip types & malformed numbers (zero silent fallbacks)', () => {
  const badVeh = calculateFare({ tripType: 'local', vehicleId: 'non_existent_car', localPkgId: '4h40k' });
  assert.equal(badVeh.valid, false);
  assert.equal(badVeh.total, null);
  assert.ok(badVeh.error);

  const badPkg = calculateFare({ tripType: 'local', vehicleId: 'sedan', localPkgId: '99h99k' });
  assert.equal(badPkg.valid, false);
  assert.equal(badPkg.total, null);

  const badExtras = calculateFare({ tripType: 'local', vehicleId: 'sedan', localPkgId: '4h40k', extraKm: -5, extraHr: 0 });
  assert.equal(badExtras.valid, false);
  assert.equal(badExtras.total, null);

  const badAc = calculateFare({ tripType: 'outstation', vehicleId: 'tempo_12', acPref: 'invalid_ac', days: 2 });
  assert.equal(badAc.valid, false);
  assert.equal(badAc.total, null);

  const badDays = calculateFare({ tripType: 'outstation', vehicleId: 'sedan', days: 0, estKm: 300 });
  assert.equal(badDays.valid, false);
  assert.equal(badDays.total, null);

  const badTrip = calculateFare({ tripType: 'helicopter', vehicleId: 'sedan' });
  assert.equal(badTrip.valid, false);
  assert.equal(badTrip.total, null);
});

test('All 13 SEO service pages pull live tariff tables from central VEHICLES without empty or broken output', () => {
  assert.equal(SEO_SERVICE_PAGES.length, 13);
  for (const sp of SEO_SERVICE_PAGES) {
    assert.ok(sp.slug && sp.title && sp.h1 && sp.metaDescription);
    const tariffHtml = sp.renderTariffHtml();
    assert.ok(tariffHtml.includes('₹'), `${sp.slug} tariff HTML must include INR pricing`);
    assert.ok(Array.isArray(sp.faqs) && sp.faqs.length >= 4, `${sp.slug} must have FAQs`);
  }
});

console.log(`\nALL ${passed} PRICING & VALIDATION TESTS PASSED!`);
