(function initSreeGaneshGA4() {
  const GA4_ID = 'G-SSXZ4C7SMV';
  const CONSENT_KEY = 'sgt_analytics_consent';

  const ALLOWED_VEHICLES = new Set([
    'sedan', 'ertiga', 'crysta',
    'tempo_12', 'tempo_16',
    'urbania_12', 'urbania_15',
    'bus_22', 'bus_28', 'bus_40', 'bus_50'
  ]);
  const ALLOWED_CATEGORIES = new Set(['cars', 'tempo', 'urbania', 'buses']);
  const ALLOWED_TRIP_TYPES = new Set(['local', 'outstation', 'airport', 'railway', 'corporate']);
  const ALLOWED_MODES = new Set(['local', 'outstation']);
  const ALLOWED_LOCAL_PKGS = new Set(['4h40k', '6h60k', '8h80k', '10h100k', '12h120k']);
  const ALLOWED_TOUR_PKGS = new Set([
    'srisailam', 'yadagirigutta', 'hyderabad-city-tour', 'ramoji-film-city', 'wonderla',
    'tirupati', 'hampi', 'arunachalam', 'kerala-munnar', 'maredumilly', 'visakhapatnam',
    'chirala', 'vijayawada-durga', 'rameshwaram', 'triyambakeshwar', 'chikballapur',
    'goa', 'gokarna', 'maharashtra'
  ]);
  const ALLOWED_REGIONS = new Set(['Pilgrimage', 'City & Attractions', 'Outstation']);
  const ALLOWED_AC = new Set(['ac', 'non_ac']);
  const ALLOWED_CHANNELS = new Set(['booking_review', 'floating_button', 'hero_cta']);
  const ALLOWED_PHONE_SLOTS = new Set(['primary', 'secondary']);
  const ALLOWED_PLACEMENTS = new Set(['header', 'mobile_menu', 'footer', 'page_link', 'contact_map_card']);
  const ALLOWED_SOURCES = new Set([
    'rental_tabs', 'navbar', 'hero', 'hero_cta', 'header_cta', 'nav_link', 'mobile_menu',
    'local_card', 'outstation_card', 'fleet_card', 'service_card', 'booking_dropdown',
    'booking_form', 'tour_package', 'service_page'
  ]);
  const ALLOWED_UTM = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']);

  const EVENT_SCHEMAS = {
    whatsapp_booking_click: {
      booking_channel: (v) => ALLOWED_CHANNELS.has(v),
      trip_type: (v) => ALLOWED_TRIP_TYPES.has(v),
      vehicle_id: (v) => ALLOWED_VEHICLES.has(v),
      has_estimated_fare: (v) => typeof v === 'boolean',
      estimated_fare_inr: (v) => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= 5000000,
      currency: (v) => v === 'INR',
      gst_requested: (v) => typeof v === 'boolean'
    },
    phone_click: {
      phone_slot: (v) => ALLOWED_PHONE_SLOTS.has(v),
      link_placement: (v) => ALLOWED_PLACEMENTS.has(v)
    },
    fare_calculated: {
      trip_type: (v) => ALLOWED_TRIP_TYPES.has(v),
      vehicle_id: (v) => ALLOWED_VEHICLES.has(v),
      package_id: (v) => ALLOWED_LOCAL_PKGS.has(v) || ALLOWED_TOUR_PKGS.has(v),
      ac_preference: (v) => ALLOWED_AC.has(v),
      days: (v) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 90,
      chargeable_km: (v) => typeof v === 'number' && Number.isInteger(v) && v >= 300 && v <= 50000,
      estimated_fare_inr: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 100 && v <= 5000000,
      currency: (v) => v === 'INR'
    },
    vehicle_selected: {
      vehicle_id: (v) => ALLOWED_VEHICLES.has(v),
      vehicle_category: (v) => ALLOWED_CATEGORIES.has(v),
      seats: (v) => typeof v === 'number' && Number.isInteger(v) && v >= 4 && v <= 60,
      trip_type: (v) => ALLOWED_TRIP_TYPES.has(v),
      selection_source: (v) => ALLOWED_SOURCES.has(v)
    },
    rental_type_selected: {
      rental_mode: (v) => ALLOWED_MODES.has(v),
      ui_source: (v) => ALLOWED_SOURCES.has(v)
    },
    booking_started: {
      trip_type: (v) => ALLOWED_TRIP_TYPES.has(v),
      start_source: (v) => ALLOWED_SOURCES.has(v)
    },
    directions_click: {
      location_name: (v) => v === 'Nallagandla_Gachibowli',
      link_placement: (v) => ALLOWED_PLACEMENTS.has(v)
    },
    tour_package_selected: {
      package_id: (v) => ALLOWED_TOUR_PKGS.has(v),
      package_region: (v) => ALLOWED_REGIONS.has(v),
      trip_type: (v) => ALLOWED_TRIP_TYPES.has(v)
    }
  };

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    try {
      window.dataLayer.push(arguments);
    } catch (_) {}
  }

  const initialDenied = getStoredConsent() === 'denied';
  gtag('consent', 'default', {
    analytics_storage: initialDenied ? 'denied' : 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500
  });
  gtag('set', 'allow_google_signals', false);
  gtag('set', 'allow_ad_personalization_signals', false);

  let gtagScriptRequested = false;
  let gtagConfigured = false;
  let pendingLoadTimer = null;
  let pendingIdleHandle = null;
  let bannerEl = null;
  let bookingStartedSent = false;
  let lastFareSignature = '';
  const cooldownMap = new Map();
  const revokeListeners = new Set();

  function getStoredConsent() {
    try {
      const val = window.localStorage.getItem(CONSENT_KEY);
      if (val === 'granted' || val === 'denied') return val;
    } catch (_) {}
    try {
      const sVal = window.sessionStorage ? window.sessionStorage.getItem(CONSENT_KEY) : null;
      return sVal === 'granted' || sVal === 'denied' ? sVal : null;
    } catch (_) {
      return null;
    }
  }

  function setStoredConsent(val) {
    try { window.localStorage.setItem(CONSENT_KEY, val); } catch (_) {}
    try { if (window.sessionStorage) window.sessionStorage.setItem(CONSENT_KEY, val); } catch (_) {}
  }

  function cancelPendingLoad() {
    if (pendingLoadTimer !== null) {
      window.clearTimeout(pendingLoadTimer);
      pendingLoadTimer = null;
    }
    if (pendingIdleHandle !== null && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(pendingIdleHandle);
      pendingIdleHandle = null;
    }
  }

  function purgeGaCookies() {
    try {
      const raw = document.cookie || '';
      if (!raw) return;
      const names = raw.split(';').map(part => part.split('=')[0].trim()).filter(name => /^_ga|^_gid$|^_gat/.test(name));
      if (!names.length) return;
      const host = (window.location && window.location.hostname) || '';
      const domains = ['', host];
      const parts = host.split('.');
      if (parts.length >= 2) domains.push('.' + parts.slice(-2).join('.'));
      for (const name of names) {
        for (const dom of domains) {
          const domAttr = dom ? `; domain=${dom}` : '';
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domAttr}; SameSite=Lax`;
        }
      }
    } catch (_) {}
  }

  function sanitizePageLocation() {
    try {
      const u = new URL(window.location.href);
      const cleanParams = new URLSearchParams();
      for (const [k, v] of u.searchParams.entries()) {
        if (ALLOWED_UTM.has(k) && v && v.length <= 64 && !/@|https?:\/\/|\d{8,}/i.test(v)) {
          cleanParams.set(k, v);
        }
      }
      const q = cleanParams.toString();
      return `${u.origin}${u.pathname}${q ? '?' + q : ''}`;
    } catch (_) {
      return 'https://sreeganeshtravels.in/';
    }
  }

  function isAnalyticsEnabled() {
    return getStoredConsent() !== 'denied';
  }

  function loadGtagIfConsented() {
    if (!isAnalyticsEnabled()) return;
    window[`ga-disable-${GA4_ID}`] = false;

    if (!gtagConfigured) {
      gtagConfigured = true;
      gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
      gtag('js', new Date());
      gtag('config', GA4_ID, {
        anonymize_ip: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        send_page_view: true,
        page_location: sanitizePageLocation(),
        cookie_flags: window.location.protocol === 'https:' ? 'SameSite=Lax;Secure' : 'SameSite=Lax'
      });
    } else {
      gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
    }

    if (gtagScriptRequested) return;

    const inject = () => {
      pendingLoadTimer = null;
      pendingIdleHandle = null;
      if (!isAnalyticsEnabled() || gtagScriptRequested) return;
      gtagScriptRequested = true;
      try {
        const s = document.createElement('script');
        s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_ID)}`;
        s.async = true;
        s.onerror = () => {};
        document.head.appendChild(s);
      } catch (_) {}
    };

    cancelPendingLoad();
    if (typeof window.requestIdleCallback === 'function') {
      pendingIdleHandle = window.requestIdleCallback(inject, { timeout: 1500 });
    } else {
      pendingLoadTimer = window.setTimeout(inject, 150);
    }
  }

  function revokeConsent() {
    setStoredConsent('denied');
    cancelPendingLoad();
    window[`ga-disable-${GA4_ID}`] = true;
    gtag('consent', 'update', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    purgeGaCookies();
    cooldownMap.clear();
    lastFareSignature = '';
    for (const cb of revokeListeners) {
      try { cb(); } catch (_) {}
    }
  }

  function validateEventParams(eventName, rawParams) {
    const schema = EVENT_SCHEMAS[eventName];
    if (!schema || !rawParams || typeof rawParams !== 'object') return null;

    const clean = {};
    for (const key of Object.keys(rawParams)) {
      const validator = Object.prototype.hasOwnProperty.call(schema, key) ? schema[key] : null;
      if (!validator) continue;
      const val = rawParams[key];
      if (val === undefined || val === null || val === '') continue;
      if (validator(val)) {
        clean[key] = typeof val === 'string' ? val.trim() : val;
      }
    }
    return clean;
  }

  function isDuplicate(eventName, cleanParams) {
    const now = Date.now();
    if (eventName === 'booking_started') {
      if (bookingStartedSent) return true;
      bookingStartedSent = true;
      return false;
    }

    if (eventName === 'fare_calculated') {
      const sig = [
        cleanParams.trip_type || '',
        cleanParams.vehicle_id || '',
        cleanParams.package_id || '',
        cleanParams.ac_preference || '',
        cleanParams.days || '',
        cleanParams.chargeable_km || '',
        cleanParams.estimated_fare_inr || ''
      ].join('|');
      if (sig === lastFareSignature) return true;
      lastFareSignature = sig;
      return false;
    }

    const sig = `${eventName}:${JSON.stringify(cleanParams)}`;
    const prev = cooldownMap.get(sig) || 0;
    const windowMs = eventName === 'rental_type_selected' ? 600 : 1200;
    if (now - prev < windowMs) return true;
    cooldownMap.set(sig, now);
    return false;
  }

  function track(eventName, rawParams) {
    try {
      if (!isAnalyticsEnabled() || window[`ga-disable-${GA4_ID}`] === true) return;
      if (!EVENT_SCHEMAS[eventName]) return;
      const cleanParams = validateEventParams(eventName, rawParams);
      if (!cleanParams || !Object.keys(cleanParams).length) return;
      if (isDuplicate(eventName, cleanParams)) return;
      gtag('event', eventName, cleanParams);
    } catch (_) {}
  }

  function hideBanner() {
    if (bannerEl) bannerEl.classList.add('hidden');
  }

  function buildConsentBanner() {
    if (bannerEl || !document.body) return bannerEl;
    const card = document.createElement('aside');
    card.id = 'sgt-consent-banner';
    card.className = 'sgt-consent-card hidden';
    card.setAttribute('role', 'region');
    card.setAttribute('aria-label', 'Analytics privacy consent');

    const title = document.createElement('p');
    title.className = 'sgt-consent-title';
    title.textContent = 'Privacy & Analytics Preferences';

    const copy = document.createElement('p');
    copy.className = 'sgt-consent-copy';
    copy.textContent = 'Allow anonymous Google Analytics to help us improve our fleet & booking experience. Personal trip details are never shared.';

    const actions = document.createElement('div');
    actions.className = 'sgt-consent-actions';

    const acceptBtn = document.createElement('button');
    acceptBtn.type = 'button';
    acceptBtn.id = 'sgt-consent-accept';
    acceptBtn.className = 'sgt-consent-btn-accept';
    acceptBtn.textContent = 'Accept Analytics';
    acceptBtn.addEventListener('click', () => {
      setStoredConsent('granted');
      hideBanner();
      loadGtagIfConsented();
    });

    const declineBtn = document.createElement('button');
    declineBtn.type = 'button';
    declineBtn.id = 'sgt-consent-decline';
    declineBtn.className = 'sgt-consent-btn-decline';
    declineBtn.textContent = 'Decline';
    declineBtn.addEventListener('click', () => {
      revokeConsent();
      hideBanner();
    });

    actions.appendChild(acceptBtn);
    actions.appendChild(declineBtn);

    const policyLink = document.createElement('a');
    policyLink.href = '/privacy-policy';
    policyLink.className = 'sgt-consent-link';
    policyLink.textContent = 'Privacy Policy';

    const row = document.createElement('div');
    row.className = 'sgt-consent-footer';
    row.appendChild(actions);
    row.appendChild(policyLink);

    card.appendChild(title);
    card.appendChild(copy);
    card.appendChild(row);
    document.body.appendChild(card);
    bannerEl = card;
    return card;
  }

  function openConsent() {
    const el = buildConsentBanner();
    if (el) el.classList.remove('hidden');
  }

  function bindGlobalClicks() {
    document.addEventListener('click', (e) => {
      const consentTrigger = e.target.closest('[data-consent-open]');
      if (consentTrigger) {
        e.preventDefault();
        openConsent();
        return;
      }

      const link = e.target.closest('a[href]');
      if (!link) return;
      const href = link.getAttribute('href') || '';

      if (href.startsWith('tel:')) {
        const slot = href.includes('8897475573') ? 'primary' : 'secondary';
        let placement = 'page_link';
        if (link.closest('#site-header')) {
          placement = link.closest('#mobile-menu') ? 'mobile_menu' : 'header';
        } else if (link.closest('footer')) {
          placement = 'footer';
        }
        track('phone_click', { phone_slot: slot, link_placement: placement });
        return;
      }

      if (href.startsWith('https://maps.google.com')) {
        track('directions_click', {
          location_name: 'Nallagandla_Gachibowli',
          link_placement: 'contact_map_card'
        });
        return;
      }

      if (link.id === 'bw-whatsapp-send-link') {
        const tripType = link.dataset.gaTrip || 'local';
        const vehicleId = link.dataset.gaVehicle || '';
        const fareNum = Number(link.dataset.gaFare || '');
        const hasFare = Number.isFinite(fareNum) && fareNum > 0;
        track('whatsapp_booking_click', {
          booking_channel: 'booking_review',
          trip_type: tripType,
          vehicle_id: vehicleId,
          has_estimated_fare: hasFare,
          estimated_fare_inr: hasFare ? fareNum : undefined,
          currency: hasFare ? 'INR' : undefined,
          gst_requested: link.dataset.gaGst === '1'
        });
        return;
      }

      if (link.id === 'floating-wa-btn') {
        track('whatsapp_booking_click', {
          booking_channel: 'floating_button',
          has_estimated_fare: false
        });
        return;
      }

      if (link.dataset && link.dataset.gaWaChannel === 'hero_cta') {
        track('whatsapp_booking_click', {
          booking_channel: 'hero_cta',
          has_estimated_fare: false
        });
      }
    });
  }

  window.__sgtAnalytics = {
    track,
    openConsent,
    revokeConsent,
    getConsent: getStoredConsent,
    onRevoke: (cb) => {
      if (typeof cb === 'function') revokeListeners.add(cb);
    }
  };

  function boot() {
    bindGlobalClicks();
    if (isAnalyticsEnabled()) {
      loadGtagIfConsented();
    } else {
      window[`ga-disable-${GA4_ID}`] = true;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
