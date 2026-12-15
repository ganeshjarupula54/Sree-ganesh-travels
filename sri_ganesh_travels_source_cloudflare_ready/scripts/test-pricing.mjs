import assert from 'node:assert/strict';
import { VEHICLES } from '../src/js/data.js';
import {
  calculateFare,
  parseStrictNonNegativeInt,
  parseStrictPositiveInt,
  diffDaysInclusive,
  addDaysIso
} from '../src/js/pricing.js';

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

test('Zero extras and unknown Urbania extra charges handled without inventing prices', () => {
  const ertigaZero = calculateFare({ tripType: 'local', vehicleId: 'ertiga', localPkgId: '4h40k', extraKm: 0, extraHr: 0 });
  assert.equal(ertigaZero.total, 1999);

  const u12 = calculateFare({ tripType: 'local', vehicleId: 'urbania_12', localPkgId: '8h80k', extraKm: 15, extraHr: 2 });
  assert.equal(u12.baseFare, 13500);
  assert.equal(u12.hasExtraKm, false);
  assert.equal(u12.hasExtraHr, false);
  assert.equal(u12.extraKmCost, 0);
  assert.equal(u12.extraHrCost, 0);
  assert.equal(u12.total, 13500);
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

test('Inclusive calendar day diff and addDaysIso handle month/year boundaries cleanly', () => {
  assert.equal(diffDaysInclusive('2026-12-30', '2027-01-02'), 4);
  assert.equal(addDaysIso('2026-12-30', 3), '2027-01-02');
});

console.log(`\nALL ${passed} PRICING & VALIDATION TESTS PASSED!`);
