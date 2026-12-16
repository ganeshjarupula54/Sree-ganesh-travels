(function initSreeGaneshGA4() {
  const GA4_ID = 'G-SSXZ4C7SMV';
  const CONSENT_KEY = 'sgt_analytics_consent';

  const ALLOWED_EVENTS = new Set([
    'whatsapp_booking_click',
    'phone_click',
    'fare_calculated',
    'vehicle_selected',
    'rental_type_selected',
    'booking_started',
    'directions_click',
    'tour_package_selected'
  ]);

  const ALLOWED_PARAM_KEYS = new Set([
    'rental_mode',
    'ui_source',
    'vehicle_id',
    'vehicle_category',
    'seats',
    'trip_type',
    'selection_source',
    'package_id',
    'package_region',
    'ac_preference',
    'days',
    'chargeable_km',
    'estimated_fare_inr',
    'currency',
    'gst_requested',
    'has_estimated_fare',
    'phone_slot',
    'link_placement',
    'location_name',
    'start_source',
    'booking_channel'
  ]);

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    try {
      window.dataLayer.push(arguments);
    } catch (_) {}
  }

  // Strict privacy & Consent Mode v2 defaults before any tag load
  gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500
  });
  gtag('set', 'allow_google_signals', false);
  gtag('set', 'allow_ad_personalization_signals', false);

  let gtagScriptRequested = false;
  let gtagConfigured = false;
  let bannerEl = null;
  let bookingStartedSent = false;
  let lastFareSignature = '';
  const cooldownMap = new Map();

  function getStoredConsent() {
    try {
      const val = window.localStorage.getItem(CONSENT_KEY);
      return val === 'granted' || val === 'denied' ? val : null;
    } catch (_) {
      return null;
    }
  }

  function setStoredConsent(val) {
    try {
      window.localStorage.setItem(CONSENT_KEY, val);
    } catch (_) {}
  }

  function loadGtagIfConsented() {
    if (getStoredConsent() !== 'granted') return;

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
        cookie_flags: window.location.protocol === 'https:' ? 'SameSite=Lax;Secure' : 'SameSite=Lax'
      });
    }

    if (gtagScriptRequested) return;
    gtagScriptRequested = true;

    const inject = () => {
      try {
        const s = document.createElement('script');
        s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_ID)}`;
        s.async = true;
        s.onerror = () => {};
        document.head.appendChild(s);
      } catch (_) {}
    };

    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(inject, { timeout: 1500 });
    } else {
      window.setTimeout(inject, 150);
    }
  }

  function sanitizeParams(rawParams) {
    const clean = {};
    if (!rawParams || typeof rawParams !== 'object') return clean;

    for (const key of Object.keys(rawParams)) {
      if (!ALLOWED_PARAM_KEYS.has(key)) continue;
      const val = rawParams[key];
      if (val === undefined || val === null || val === '') continue;

      if (typeof val === 'number') {
        if (Number.isFinite(val)) clean[key] = val;
      } else if (typeof val === 'boolean') {
        clean[key] = val;
      } else if (typeof val === 'string') {
        const safeStr = val.trim().slice(0, 64);
        // Defense-in-depth PII filter: drop emails, URLs, or long digit sequences
        if (/@|https?:\/\/|wa\.me|\d{6,}/i.test(safeStr)) continue;
        clean[key] = safeStr;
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
      if (getStoredConsent() !== 'granted') return;
      if (!ALLOWED_EVENTS.has(eventName)) return;
      const cleanParams = sanitizeParams(rawParams);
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
    copy.textContent = 'We use privacy-safe Google Analytics to measure anonymous page visits and booking actions. Personal trip details are never shared.';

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
      setStoredConsent('denied');
      gtag('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied'
      });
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
      }
    });
  }

  window.__sgtAnalytics = {
    track,
    openConsent,
    getConsent: getStoredConsent
  };

  function boot() {
    bindGlobalClicks();
    const consent = getStoredConsent();
    if (consent === 'granted') {
      loadGtagIfConsented();
    } else if (consent === null) {
      openConsent();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
