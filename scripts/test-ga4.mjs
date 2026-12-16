import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const GA4_SRC = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'js', 'ga4-init.js'), 'utf8');

function createHarness(initialConsent = null) {
  const store = new Map();
  if (initialConsent !== null) store.set('sgt_analytics_consent', initialConsent);

  const appendedScripts = [];
  const docListeners = new Map();
  const createdElements = [];

  const mockBody = {
    children: [],
    appendChild(el) {
      this.children.push(el);
    }
  };
  const mockHead = {
    appendChild(el) {
      appendedScripts.push(el);
    }
  };

  function makeEl(tag) {
    const classes = new Set();
    const listeners = new Map();
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      type: '',
      href: '',
      textContent: '',
      attributes: {},
      children: [],
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        contains: (x) => classes.has(x)
      },
      set className(v) {
        classes.clear();
        String(v).split(/\s+/).filter(Boolean).forEach(x => classes.add(x));
      },
      get className() {
        return Array.from(classes).join(' ');
      },
      setAttribute(k, v) { this.attributes[k] = String(v); },
      appendChild(child) { this.children.push(child); },
      addEventListener(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      dispatch(ev, eventObj = {}) {
        (listeners.get(ev) || []).forEach(fn => fn(eventObj));
      }
    };
    createdElements.push(el);
    return el;
  }

  const sandbox = {
    URL,
    Date,
    Set,
    Map,
    Math,
    Number,
    String,
    Boolean,
    JSON,
    encodeURIComponent,
    setTimeout,
    clearTimeout,
    requestIdleCallback: (fn) => fn(),
    console
  };
  sandbox.window = sandbox;
  sandbox.location = { protocol: 'https:' };
  sandbox.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };
  sandbox.document = {
    readyState: 'complete',
    head: mockHead,
    body: mockBody,
    createElement: (tag) => makeEl(tag),
    addEventListener: (ev, fn) => {
      if (!docListeners.has(ev)) docListeners.set(ev, []);
      docListeners.get(ev).push(fn);
    }
  };

  vm.runInNewContext(GA4_SRC, sandbox);

  const eventEntries = () =>
    sandbox.dataLayer
      .map(args => Array.from(args))
      .filter(args => args[0] === 'event');

  return {
    sandbox,
    store,
    appendedScripts,
    createdElements,
    eventEntries
  };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

console.log('Running GA4 Privacy, Consent & Event Sanitization Suite...\n');

test('Sets Consent Mode v2 default-denied and disables Google Signals & ad personalization before consent', () => {
  const { sandbox, appendedScripts } = createHarness(null);
  const calls = sandbox.dataLayer.map(a => Array.from(a));
  const consentDefault = calls.find(c => c[0] === 'consent' && c[1] === 'default');
  assert.ok(consentDefault, 'Missing consent default');
  assert.equal(consentDefault[2].analytics_storage, 'denied');
  assert.equal(consentDefault[2].ad_storage, 'denied');
  assert.equal(consentDefault[2].ad_user_data, 'denied');
  assert.equal(consentDefault[2].ad_personalization, 'denied');

  assert.ok(calls.some(c => c[0] === 'set' && c[1] === 'allow_google_signals' && c[2] === false));
  assert.ok(calls.some(c => c[0] === 'set' && c[1] === 'allow_ad_personalization_signals' && c[2] === false));
  assert.equal(appendedScripts.length, 0, 'Must NOT load gtag.js before consent is granted');
});

test('Drops all events when consent is unset or declined and keeps API non-throwing', () => {
  const h = createHarness('denied');
  assert.equal(h.appendedScripts.length, 0);
  h.sandbox.__sgtAnalytics.track('whatsapp_booking_click', { trip_type: 'local' });
  h.sandbox.__sgtAnalytics.track('unknown_event', { trip_type: 'local' });
  assert.equal(h.eventEntries().length, 0);
});

test('Accepting consent updates storage, configures G-SSXZ4C7SMV with privacy flags, and loads gtag.js once', () => {
  const h = createHarness(null);
  const acceptBtn = h.createdElements.find(e => e.id === 'sgt-consent-accept');
  assert.ok(acceptBtn, 'Consent Accept button must exist');
  acceptBtn.dispatch('click');

  assert.equal(h.store.get('sgt_analytics_consent'), 'granted');
  const calls = h.sandbox.dataLayer.map(a => Array.from(a));
  const update = calls.find(c => c[0] === 'consent' && c[1] === 'update');
  assert.equal(update[2].analytics_storage, 'granted');
  assert.equal(update[2].ad_personalization, 'denied');

  const cfg = calls.find(c => c[0] === 'config' && c[1] === 'G-SSXZ4C7SMV');
  assert.ok(cfg, 'Missing gtag config for G-SSXZ4C7SMV');
  assert.equal(cfg[2].allow_google_signals, false);
  assert.equal(cfg[2].allow_ad_personalization_signals, false);
  assert.equal(cfg[2].anonymize_ip, true);
  assert.equal(h.appendedScripts.length, 1);
  assert.equal(h.appendedScripts[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-SSXZ4C7SMV');
  assert.equal(h.appendedScripts[0].async, true);
});

test('All 8 required events dispatch when consented, strip PII, and reject disallowed event names', () => {
  const h = createHarness('granted');
  const required = [
    ['whatsapp_booking_click', { booking_channel: 'booking_review', trip_type: 'local', vehicle_id: 'sedan', estimated_fare_inr: 1599, currency: 'INR', gst_requested: false }],
    ['phone_click', { phone_slot: 'primary', link_placement: 'header' }],
    ['fare_calculated', { trip_type: 'outstation', vehicle_id: 'crysta', days: 2, chargeable_km: 600, estimated_fare_inr: 15000, currency: 'INR' }],
    ['vehicle_selected', { vehicle_id: 'ertiga', vehicle_category: 'cars', seats: 7, trip_type: 'local', selection_source: 'local_card' }],
    ['rental_type_selected', { rental_mode: 'outstation', ui_source: 'rental_tabs' }],
    ['booking_started', { trip_type: 'local', start_source: 'local_card' }],
    ['directions_click', { location_name: 'Nallagandla_Gachibowli', link_placement: 'contact_map_card' }],
    ['tour_package_selected', { package_id: 'srisailam', package_region: 'Pilgrimage', trip_type: 'outstation' }]
  ];

  for (const [ev, params] of required) {
    h.sandbox.__sgtAnalytics.track(ev, {
      ...params,
      customer_name: 'Rahul Sharma',
      phone: '+919876543210',
      pickup: 'Nallagandla',
      wa_url: 'https://wa.me/918897475573?text=secret',
      trip_type: params.trip_type
    });
  }
  h.sandbox.__sgtAnalytics.track('disallowed_custom_event', { trip_type: 'local' });

  // Also test defense-in-depth regex inside an allowed string field
  h.sandbox.__sgtAnalytics.track('tour_package_selected', {
    package_id: 'user@example.com',
    package_region: 'https://wa.me/918897475573',
    ui_source: '9876543210',
    trip_type: 'outstation'
  });

  const events = h.eventEntries();
  assert.equal(events.length, 9);
  for (const [, p] of events) {
    assert.equal(p.customer_name, undefined);
    assert.equal(p.phone, undefined);
    assert.equal(p.pickup, undefined);
    assert.equal(p.wa_url, undefined);
  }
  const scrubCheck = events[8][2];
  assert.equal(scrubCheck.package_id, undefined, 'Email-like value must be scrubbed');
  assert.equal(scrubCheck.package_region, undefined, 'URL-like value must be scrubbed');
  assert.equal(scrubCheck.ui_source, undefined, 'Phone-like digits must be scrubbed');
});

test('Prevents duplicate booking_started, duplicate fare_calculated, and rapid duplicate clicks', () => {
  const h = createHarness('granted');
  h.sandbox.__sgtAnalytics.track('booking_started', { trip_type: 'local', start_source: 'local_card' });
  h.sandbox.__sgtAnalytics.track('booking_started', { trip_type: 'outstation', start_source: 'hero_cta' });
  h.sandbox.__sgtAnalytics.track('fare_calculated', { trip_type: 'local', vehicle_id: 'sedan', package_id: '4h40k', estimated_fare_inr: 1599, currency: 'INR' });
  h.sandbox.__sgtAnalytics.track('fare_calculated', { trip_type: 'local', vehicle_id: 'sedan', package_id: '4h40k', estimated_fare_inr: 1599, currency: 'INR' });
  h.sandbox.__sgtAnalytics.track('fare_calculated', { trip_type: 'local', vehicle_id: 'sedan', package_id: '8h80k', estimated_fare_inr: 2799, currency: 'INR' });
  h.sandbox.__sgtAnalytics.track('phone_click', { phone_slot: 'primary', link_placement: 'header' });
  h.sandbox.__sgtAnalytics.track('phone_click', { phone_slot: 'primary', link_placement: 'header' });

  const names = h.eventEntries().map(e => String(e[1]));
  assert.equal(JSON.stringify(names), JSON.stringify(['booking_started', 'fare_calculated', 'fare_calculated', 'phone_click']));
});

console.log(`\nALL ${passed} GA4 TESTS PASSED!`);
