import assert from 'node:assert/strict';
import {
  REVIEW_DONE_KEY,
  REVIEW_PENDING_KEY,
  MIN_RETURN_DELAY_MS,
  MAX_PENDING_AGE_MS,
  createReviewPromptManager
} from '../src/js/review-prompt.js';

function makeMemoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

function makeThrowingStorage() {
  return {
    getItem() { throw new Error('SecurityError'); },
    setItem() { throw new Error('QuotaExceededError'); },
    removeItem() { throw new Error('SecurityError'); }
  };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('Running Review Prompt Lifecycle Regression Suite...\n');

test('Does not trigger without WhatsApp launch or before minimum return delay', () => {
  let t = 1_000_000;
  const ls = makeMemoryStorage();
  const ss = makeMemoryStorage();
  const mgr = createReviewPromptManager({ window: { localStorage: ls, sessionStorage: ss }, now: () => t });

  assert.equal(mgr.consumeIfEligible(), false);
  mgr.recordWhatsAppLaunch();
  assert.equal(mgr.consumeIfEligible(), false, 'Should not fire immediately at 0ms elapsed');

  t += MIN_RETURN_DELAY_MS - 1;
  assert.equal(mgr.consumeIfEligible(), false, 'Should not fire before MIN_RETURN_DELAY_MS');
});

test('Fires strictly once after eligible return and suppresses concurrent focus/visibilitychange duplicates', () => {
  let t = 5_000_000;
  const ls = makeMemoryStorage();
  const ss = makeMemoryStorage();
  const mgr = createReviewPromptManager({ window: { localStorage: ls, sessionStorage: ss }, now: () => t });

  mgr.recordWhatsAppLaunch();
  t += MIN_RETURN_DELAY_MS + 500;

  assert.equal(mgr.consumeIfEligible(), true, 'First eligible return should show modal');
  assert.equal(ls.getItem(REVIEW_PENDING_KEY), null, 'Pending timestamp must be cleared once consumed');
  assert.equal(ls.getItem(REVIEW_DONE_KEY), 'shown', 'Permanent suppression flag must be set immediately');

  assert.equal(mgr.consumeIfEligible(), false, 'Second visibilitychange/focus check must not re-open');
  mgr.recordWhatsAppLaunch();
  t += 10_000;
  assert.equal(mgr.consumeIfEligible(), false, 'New WhatsApp launch must not re-open after shown once');
});

test('Expires stale pending launches older than MAX_PENDING_AGE_MS without showing popup', () => {
  let t = 10_000_000;
  const ls = makeMemoryStorage();
  const mgr = createReviewPromptManager({ window: { localStorage: ls, sessionStorage: makeMemoryStorage() }, now: () => t });

  mgr.recordWhatsAppLaunch();
  t += MAX_PENDING_AGE_MS + 1000;

  assert.equal(mgr.consumeIfEligible(), false, 'Stale pending trigger (>24h) must expire silently');
  assert.equal(ls.getItem(REVIEW_PENDING_KEY), null, 'Expired pending key must be cleaned up');
  assert.equal(mgr.isSuppressed(), false, 'Expired unused prompt should not poison future valid trip returns');

  mgr.recordWhatsAppLaunch();
  t += 3000;
  assert.equal(mgr.consumeIfEligible(), true, 'Fresh return after stale cleanup works cleanly');
});

test('markDismissed and markClicked persist suppression across fresh instances', () => {
  let t = 2_000_000;
  const ls = makeMemoryStorage();
  const ss = makeMemoryStorage();

  const mgr1 = createReviewPromptManager({ window: { localStorage: ls, sessionStorage: ss }, now: () => t });
  mgr1.recordWhatsAppLaunch();
  mgr1.markDismissed();
  assert.equal(ls.getItem(REVIEW_DONE_KEY), 'dismissed');
  assert.equal(ls.getItem(REVIEW_PENDING_KEY), null);

  const mgr2 = createReviewPromptManager({ window: { localStorage: ls, sessionStorage: ss }, now: () => t });
  t += 5000;
  assert.equal(mgr2.consumeIfEligible(), false, 'Dismissal persists on fresh page load');

  const ls2 = makeMemoryStorage();
  const mgr3 = createReviewPromptManager({ window: { localStorage: ls2, sessionStorage: makeMemoryStorage() }, now: () => t });
  mgr3.recordWhatsAppLaunch();
  mgr3.markClicked();
  assert.equal(ls2.getItem(REVIEW_DONE_KEY), 'clicked');
});

test('Blocked localStorage & sessionStorage degrade safely to in-memory fallback without errors', () => {
  let t = 8_000_000;
  const mgr = createReviewPromptManager({
    window: { localStorage: makeThrowingStorage(), sessionStorage: makeThrowingStorage() },
    now: () => t
  });

  mgr.recordWhatsAppLaunch();
  t += 2000;
  assert.equal(mgr.consumeIfEligible(), true, 'In-memory fallback allows single prompt in session');
  assert.equal(mgr.consumeIfEligible(), false, 'In-memory fallback suppresses repeat calls');
});

console.log(`\nALL ${passed} REVIEW PROMPT TESTS PASSED!`);
