import { state } from './data.js';
import { getVehicle, getNowInIST, addDaysIso } from './pricing.js';
import {
  copyText,
  setFieldError,
  setReviewMode,
  populateVehicleDropdown,
  updateSelectedVehicleBar,
  updateLiveSummary,
  syncOutstationFromDates,
  syncOutstationReturnFromDays,
  syncBookingFields,
  validateBookingForm,
  syncAndOpenBooking,
  resetBookingForm,
  setFareTrackingArmed
} from './booking.js';
import {
  renderLocalGrid,
  renderOutstationGrid,
  renderFleetShowcase,
  setOutstationTourFilter,
  renderPackages,
  stepPackageDeck,
  renderFaqs,
  setLocalFilter,
  setOutFilter,
  openDialog,
  closeDialog,
  getActiveModal,
  initObservers
} from './ui.js';
import { initLoaderAndTabs } from './loader.js';
import { renderIcons } from './icons.js';
import { trackEvent } from './analytics.js';
import { createReviewPromptManager } from './review-prompt.js';
import { initReviews } from './reviews.js';
import { initJourneyForm } from './journey-form.js';

function initApp() {
  if (window.__SGT_INIT__) return;
  window.__SGT_INIT__ = true;

  const header = document.getElementById('site-header');
  const waAnchor = document.querySelector('.wa-float-anchor');
  const heroSecForUi = document.getElementById('home') || document.querySelector('main > section');
  const bookingSecForUi = document.getElementById('booking-section');
  const contactSecForUi = document.getElementById('contact') || document.querySelector('[aria-label="Contact and dispatch details"]');
  const footerForUi = document.querySelector('footer');
  let scrollUiTick = false;
  const syncScrollChrome = () => {
    scrollUiTick = false;
    if (header) header.classList.toggle('shadow-sm', window.scrollY > 12);
    const vh = window.innerHeight || 800;
    const isNear = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.top < vh * 0.92 && r.bottom > 60;
    };
    const isMobileOrTablet = (window.innerWidth || 1280) < 1024;
    let overlapsCardBtn = false;
    if (isMobileOrTablet && waAnchor && !isNear(bookingSecForUi) && !isNear(contactSecForUi) && !isNear(footerForUi) && !isNear(heroSecForUi)) {
      const fabRect = waAnchor.getBoundingClientRect();
      if (fabRect.width > 0 && fabRect.height > 0) {
        const pad = 6;
        const fl = fabRect.left - pad;
        const fr = fabRect.right + pad;
        const ft = fabRect.top - pad;
        const fb = fabRect.bottom + pad;
        const ctaBtns = document.querySelectorAll('.local-book-btn, .out-book-btn, .fl-book-btn, .fl-rates-btn, #pkg-left-book-btn');
        for (let i = 0; i < ctaBtns.length; i++) {
          const br = ctaBtns[i].getBoundingClientRect();
          if (br.width === 0 || br.height === 0) continue;
          if (br.right > fl && br.left < fr && br.bottom > ft && br.top < fb) {
            overlapsCardBtn = true;
            break;
          }
        }
      }
    }
    const hideFab = isNear(bookingSecForUi) || isNear(contactSecForUi) || isNear(footerForUi) || (isMobileOrTablet && (isNear(heroSecForUi) || overlapsCardBtn));
    if (waAnchor) waAnchor.classList.toggle('is-auto-hidden', hideFab);
    document.body.classList.toggle('in-booking-view', isNear(bookingSecForUi));
  };
  window.addEventListener('scroll', () => {
    if (!scrollUiTick) {
      scrollUiTick = true;
      requestAnimationFrame(syncScrollChrome);
    }
  }, { passive: true });
  syncScrollChrome();

  // Release hero circular reveal GPU clip-path once animation completes (prevents scroll freeze)
  const heroMediaEl = document.getElementById('hero-media');
  if (heroMediaEl) {
    const finishHeroReveal = () => heroMediaEl.classList.add('sgt-reveal-done');
    heroMediaEl.addEventListener('animationend', finishHeroReveal, { once: true });
    setTimeout(finishHeroReveal, 1300);
  }

  // Dynamic copyright year
  const yearEl = document.getElementById('current-year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  // Default departure date = tomorrow in IST
  const istNow = getNowInIST();
  const tmrIso = addDaysIso(istNow.dateIso, 1);
  const bwDate = document.getElementById('bw-date');
  const bwRet = document.getElementById('bw-return-date');
  if (bwDate) {
    bwDate.min = istNow.dateIso;
    bwDate.value = tmrIso;
  }
  if (bwRet) {
    bwRet.min = tmrIso;
    bwRet.value = tmrIso;
  }

  // Mobile menu
  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', () => {
      const hidden = mobileMenu.classList.toggle('hidden');
      menuBtn.setAttribute('aria-expanded', String(!hidden));
    });
    mobileMenu.addEventListener('click', (e) => {
      if (e.target.closest('.mobile-nav-link')) {
        mobileMenu.classList.add('hidden');
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // Service launchers (Airport, Railway, Corporate)
  document.querySelectorAll('.service-card-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const svc = btn.dataset.serviceTrip;
      if (svc === 'airport') {
        trackEvent('vehicle_selected', { vehicle_id: 'sedan', vehicle_category: 'cars', seats: 5, trip_type: 'airport', selection_source: 'service_card' });
        trackEvent('booking_started', { trip_type: 'airport', start_source: 'service_card' });
        syncAndOpenBooking({ tripType: 'airport', vehicleId: 'sedan', destination: 'Hyderabad Airport (RGIA)' });
      } else if (svc === 'railway') {
        trackEvent('vehicle_selected', { vehicle_id: 'ertiga', vehicle_category: 'cars', seats: 7, trip_type: 'railway', selection_source: 'service_card' });
        trackEvent('booking_started', { trip_type: 'railway', start_source: 'service_card' });
        syncAndOpenBooking({ tripType: 'railway', vehicleId: 'ertiga', destination: 'Hyderabad Railway Station' });
      } else if (svc === 'corporate') {
        trackEvent('vehicle_selected', { vehicle_id: 'crysta', vehicle_category: 'cars', seats: 8, trip_type: 'corporate', selection_source: 'service_card' });
        trackEvent('booking_started', { trip_type: 'corporate', start_source: 'service_card' });
        syncAndOpenBooking({ tripType: 'corporate', vehicleId: 'crysta', needGst: true });
      }
    });
  });

  // Progressive GPU-only background shimmer (never hides images at opacity: 0)
  const attachShimmerToRoot = (root = document) => {
    const imgs = root.querySelectorAll(
      '#local-grid img, #outstation-grid img, .fleet-cat-media img, .pkg-deck-card img, .pkg-out11-card img, .service-card-btn img, #sgt-map-street-img'
    );
    imgs.forEach((img) => {
      if (img.dataset.shimmerBound === '1') return;
      img.dataset.shimmerBound = '1';
      const slot = img.parentElement;
      if (!slot) return;
      slot.classList.add('sgt-shimmer-slot');
      let done = false;
      const markReady = () => {
        if (done) return;
        done = true;
        slot.classList.add('is-img-ready');
      };
      if (img.complete && img.naturalWidth > 0) {
        markReady();
      } else {
        img.addEventListener('load', markReady, { once: true });
        img.addEventListener('error', markReady, { once: true });
      }
    });
  };
  const pulseSwapShimmer = (el) => {
    if (!el) return;
    el.classList.remove('sgt-swap-shimmer');
    void el.offsetWidth;
    el.classList.add('sgt-swap-shimmer');
    setTimeout(() => el.classList.remove('sgt-swap-shimmer'), 620);
  };

  // Category & Region filters
  const localFilters = document.getElementById('local-filters');
  if (localFilters) {
    localFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.local-filter-btn');
      if (btn) {
        setLocalFilter(btn.dataset.localCat);
        const grid = document.getElementById('local-grid');
        attachShimmerToRoot(grid);
        pulseSwapShimmer(grid);
      }
    });
  }

  const outFilters = document.getElementById('outstation-filters');
  if (outFilters) {
    outFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.out-filter-btn');
      if (btn) {
        setOutFilter(btn.dataset.outCat);
        const grid = document.getElementById('outstation-grid');
        attachShimmerToRoot(grid);
        pulseSwapShimmer(grid);
      }
    });
  }

  // Option B Outstation Route Filter Pills
  const optBFilters = document.getElementById('optb-filters');
  if (optBFilters) {
    optBFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.optB-pill');
      if (btn) {
        setOutstationTourFilter(btn.dataset.optbCat);
        const track = document.getElementById('pkg-out11-track');
        attachShimmerToRoot(track);
        pulseSwapShimmer(track?.parentElement);
      }
    });
  }

  // Real Street <-> Satellite Map Toggle (self-hosted dual WebP layers, instant cross-fade)
  const mapToggleBtn = document.getElementById('sgt-map-toggle');
  if (mapToggleBtn) {
    const streetImg = document.getElementById('sgt-map-street-img');
    const satImg = document.getElementById('sgt-map-sat-img');
    const toggleLabel = document.getElementById('sgt-map-toggle-label');
    const creditEl = document.getElementById('sgt-map-credit');
    let isSat = false;
    mapToggleBtn.addEventListener('click', () => {
      isSat = !isSat;
      mapToggleBtn.setAttribute('aria-pressed', String(isSat));
      if (streetImg) streetImg.classList.toggle('is-visible', !isSat);
      if (satImg) satImg.classList.toggle('is-visible', isSat);
      if (toggleLabel) toggleLabel.textContent = isSat ? 'Street View' : 'Satellite View';
      if (creditEl) creditEl.textContent = isSat ? 'Imagery © Esri, Maxar' : '© OpenStreetMap';
    });
  }

  // Booking Form bindings
  populateVehicleDropdown(false);
  const bookingSecEl = document.getElementById('booking-section');
  if (bookingSecEl && (bookingSecEl.dataset.defaultTrip || bookingSecEl.dataset.defaultVehicle)) {
    syncAndOpenBooking({
      tripType: bookingSecEl.dataset.defaultTrip || 'local',
      category: bookingSecEl.dataset.defaultCat || 'all',
      vehicleId: bookingSecEl.dataset.defaultVehicle || '',
      localPkgId: bookingSecEl.dataset.defaultLocalPkg || undefined,
      silent: true
    });
  } else {
    syncBookingFields({ preserveDays: true });
  }

  document.getElementById('btn-reset-booking')?.addEventListener('click', resetBookingForm);

  const bookingFormEl = document.getElementById('booking-form');
  if (bookingFormEl) {
    bookingFormEl.addEventListener('submit', (e) => {
      e.preventDefault();
      if (validateBookingForm()) setReviewMode(true);
    });
    bookingFormEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target) {
        const tag = e.target.tagName;
        if (tag === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'button' && e.target.type !== 'submit') {
          e.preventDefault();
          if (validateBookingForm()) setReviewMode(true);
        }
      }
    });
  }

  document.getElementById('bw-trip-type')?.addEventListener('change', () => {
    setFareTrackingArmed(true);
    state.booking.tourPackage = null;
    syncBookingFields({ preserveDays: true });
  });

  document.getElementById('bw-category')?.addEventListener('change', () => {
    setFareTrackingArmed(true);
    populateVehicleDropdown(true);
    syncBookingFields({ preserveDays: true });
  });

  document.getElementById('booking-form')?.addEventListener('focusin', () => {
    trackEvent('booking_started', {
      trip_type: document.getElementById('bw-trip-type')?.value || 'local',
      start_source: 'booking_form'
    });
  }, { once: true });

  document.getElementById('bw-vehicle')?.addEventListener('change', (e) => {
    setFareTrackingArmed(true);
    const selectedV = getVehicle(e.target.value);
    state.booking.vehicleSelected = Boolean(e.target.value && selectedV);
    if (state.booking.vehicleSelected) {
      setFieldError('bw-vehicle', '');
      trackEvent('vehicle_selected', {
        vehicle_id: selectedV.id,
        vehicle_category: selectedV.category,
        seats: selectedV.capacity,
        trip_type: document.getElementById('bw-trip-type')?.value || 'local',
        selection_source: 'booking_dropdown'
      });
    }
    syncBookingFields({ preserveDays: true });
  });

  document.getElementById('bw-change-vehicle-btn')?.addEventListener('click', () => {
    state.booking.choosingVehicle = true;
    updateSelectedVehicleBar();
    document.getElementById('bw-vehicle')?.focus();
  });

  document.getElementById('bw-local-pkg')?.addEventListener('change', () => {
    setFareTrackingArmed(true);
    updateLiveSummary();
  });
  document.getElementById('bw-ac')?.addEventListener('change', () => {
    setFareTrackingArmed(true);
    syncBookingFields({ preserveDays: true });
  });
  ['bw-extra-km', 'bw-extra-hr', 'bw-est-distance'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => {
      setFareTrackingArmed(true);
      updateLiveSummary();
    });
  });
  document.getElementById('bw-way')?.addEventListener('change', () => {
    setFareTrackingArmed(true);
    syncBookingFields({ preserveDays: true });
  });
  document.getElementById('bw-date')?.addEventListener('change', () => {
    setFareTrackingArmed(true);
    syncOutstationFromDates('pickup');
  });
  document.getElementById('bw-return-date')?.addEventListener('change', () => {
    setFareTrackingArmed(true);
    syncOutstationFromDates('return');
  });
  document.getElementById('bw-days')?.addEventListener('input', () => {
    setFareTrackingArmed(true);
    syncOutstationReturnFromDays();
  });

  ['bw-name', 'bw-phone', 'bw-pickup', 'bw-destination', 'bw-date', 'bw-time', 'bw-return-date', 'bw-days', 'bw-passengers', 'bw-extra-km', 'bw-extra-hr', 'bw-est-distance'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const evt = el.type === 'date' || el.type === 'time' ? 'change' : 'input';
    el.addEventListener(evt, () => setFieldError(id, ''));
  });

  const handleReviewClick = () => {
    if (validateBookingForm()) setReviewMode(true);
  };
  document.getElementById('btn-review-desktop')?.addEventListener('click', handleReviewClick);
  document.getElementById('btn-review-mobile')?.addEventListener('click', handleReviewClick);
  document.getElementById('btn-review-sticky-mobile')?.addEventListener('click', () => {
    if (validateBookingForm()) setReviewMode(true);
    else document.getElementById('booking-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.getElementById('btn-edit-summary')?.addEventListener('click', () => setReviewMode(false));
  document.getElementById('bw-copy-msg-btn')?.addEventListener('click', () => copyText(state.lastWhatsAppMessage, 'Booking message copied'));

  // Interactive 3D 5-Star Google Rating Prompt (shown in booking review + pre-WhatsApp popup)
  const rateCaptions = {
    1: '1.0 · Tell us how we can improve',
    2: '2.0 · Share your feedback on Google',
    3: '3.0 · Good! Share your experience',
    4: '4.0 · Great! Rate us on Google',
    5: '5.0 · Excellent! Ready for Google Review'
  };
  function bindStarGroup(selector, captionId, linkId) {
    const stars = Array.from(document.querySelectorAll(selector));
    if (!stars.length) return;
    let selected = 0;
    const renderPreview = (hoverVal) => {
      stars.forEach(star => {
        const val = Number(star.dataset.rate);
        star.classList.toggle('is-preview', hoverVal > 0 && val <= hoverVal);
      });
    };
    stars.forEach(btn => {
      const rating = Number(btn.dataset.rate);
      btn.addEventListener('mouseenter', () => renderPreview(rating));
      btn.addEventListener('mouseleave', () => renderPreview(0));
      btn.addEventListener('click', () => {
        selected = rating;
        stars.forEach(star => {
          const val = Number(star.dataset.rate);
          const lit = val <= selected;
          star.classList.toggle('is-lit', lit);
          star.classList.remove('is-pop');
          if (lit) {
            void star.offsetWidth;
            star.classList.add('is-pop');
          }
        });
        const captionEl = document.getElementById(captionId);
        const linkEl = document.getElementById(linkId);
        if (captionEl) captionEl.textContent = rateCaptions[selected] || '';
        if (linkEl) linkEl.classList.remove('hidden');
      });
    });
  }
  bindStarGroup('.post-rate-star-btn', 'post-rate-caption', 'post-rate-go-btn');

  // Record WhatsApp booking dispatch & prompt Google Review ONLY once when user returns to site
  const waSendLink = document.getElementById('bw-whatsapp-send-link');
  const postRateModal = document.getElementById('post-booking-rate-modal');
  const closePostRateBtn = document.getElementById('close-post-rate-modal');
  const laterPostRateBtn = document.getElementById('post-rate-later-btn');
  const postRateGoBtn = document.getElementById('post-rate-go-btn');

  const reviewPrompt = createReviewPromptManager();

  if (waSendLink) {
    waSendLink.addEventListener('click', () => {
      reviewPrompt.recordWhatsAppLaunch();
    });
  }

  function maybeShowReturnReview() {
    if (!postRateModal || getActiveModal()) return;
    if (reviewPrompt.consumeIfEligible()) {
      openDialog(postRateModal, closePostRateBtn, document.activeElement);
    }
  }

  if (postRateModal) {
    closePostRateBtn?.addEventListener('click', () => {
      reviewPrompt.markDismissed();
      closeDialog(postRateModal);
    });
    laterPostRateBtn?.addEventListener('click', () => {
      reviewPrompt.markDismissed();
      closeDialog(postRateModal);
    });
    postRateGoBtn?.addEventListener('click', () => {
      reviewPrompt.markClicked();
      setTimeout(() => closeDialog(postRateModal), 120);
    });
    postRateModal.addEventListener('click', (e) => {
      if (e.target === postRateModal) {
        reviewPrompt.markDismissed();
        closeDialog(postRateModal);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && getActiveModal() === postRateModal) {
        reviewPrompt.markDismissed();
      }
    }, true);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') maybeShowReturnReview();
    });
    window.addEventListener('focus', maybeShowReturnReview);
    setTimeout(maybeShowReturnReview, 700);
  }

  // Accessible Modals (Local Tariff, Outstation Tariff)
  const modalPairs = [
    ['open-local-tariff-btn', 'tariff-modal', 'close-tariff-modal'],
    ['open-outstation-tariff-btn', 'outstation-tariff-modal', 'close-outstation-modal']
  ];
  modalPairs.forEach(([openId, modalId, closeId]) => {
    const openBtn = document.getElementById(openId);
    const modalEl = document.getElementById(modalId);
    const closeBtn = document.getElementById(closeId);
    if (!modalEl) return;
    if (openBtn) openBtn.addEventListener('click', (e) => openDialog(modalEl, closeBtn, e.currentTarget));
    if (closeBtn) closeBtn.addEventListener('click', () => closeDialog(modalEl));
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeDialog(modalEl);
    });
  });

  // Escape closes mobile menu when no modal is active
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !getActiveModal() && mobileMenu && !mobileMenu.classList.contains('hidden')) {
      mobileMenu.classList.add('hidden');
      menuBtn?.setAttribute('aria-expanded', 'false');
      menuBtn?.focus();
    }
  });

  // Yield non-critical below-the-fold initialization into separate macrotasks to cut mobile main-thread blocking
  // (SSR HTML already renders all grids, FAQs and 7 reviews visibly before JS hydration!)
  const runIdle = typeof window.requestIdleCallback === 'function'
    ? (fn) => window.requestIdleCallback(fn, { timeout: 900 })
    : (fn) => setTimeout(fn, 60);

  initJourneyForm();
  initLoaderAndTabs();
  setTimeout(() => {
    renderLocalGrid({ hydrate: true });
    renderOutstationGrid({ hydrate: true });
    renderFleetShowcase({ hydrate: true });
    renderPackages({ hydrate: true });
    renderFaqs({ hydrate: true });
  }, 0);
  setTimeout(() => {
    renderIcons();
    initObservers();
    attachShimmerToRoot(document);
  }, 30);
  runIdle(() => {
    initReviews();
  });

  // Keep shimmer attached when Outstation AC/Non-AC toggles swap card image src
  document.getElementById('outstation-grid')?.addEventListener('click', (e) => {
    if (e.target.closest('.out-ac-btn')) {
      requestAnimationFrame(() => attachShimmerToRoot(document.getElementById('outstation-grid')));
    }
  });
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
