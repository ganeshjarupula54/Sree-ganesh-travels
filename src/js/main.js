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
  resetBookingForm
} from './booking.js';
import {
  renderLocalGrid,
  renderOutstationGrid,
  renderFleetShowcase,
  renderPackages,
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

function initApp() {
  if (window.__SGT_INIT__) return;
  window.__SGT_INIT__ = true;

  const header = document.getElementById('site-header');
  window.addEventListener('scroll', () => {
    if (header) header.classList.toggle('shadow-sm', window.scrollY > 12);
  }, { passive: true });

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

  // Lazy-activate single responsive hero ambient video after LCP when motion & data preferences permit
  const heroVideo = document.getElementById('hero-bg-video');
  const heroToggleBtn = document.getElementById('hero-video-toggle');
  const heroToggleLabel = document.getElementById('hero-video-toggle-label');
  if (heroVideo && heroVideo.dataset.videoSrc) {
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const saveData = Boolean(conn && (conn.saveData || (conn.effectiveType && /^(slow-2g|2g)$/.test(conn.effectiveType))));
    let userPausedHero = false;
    let heroInViewport = true;

    const updateHeroToggleUi = () => {
      if (!heroToggleBtn) return;
      const isPaused = userPausedHero || heroVideo.paused;
      heroToggleBtn.setAttribute('aria-pressed', String(isPaused));
      heroToggleBtn.setAttribute('aria-label', isPaused ? 'Play video' : 'Pause video');
      if (heroToggleLabel) heroToggleLabel.textContent = isPaused ? 'Play video' : 'Pause video';
    };

    const syncHeroPlayback = () => {
      if (!heroVideo.dataset.loaded) return;
      if (userPausedHero || !heroInViewport || document.visibilityState !== 'visible' || reducedMotion || saveData) {
        if (!heroVideo.paused) heroVideo.pause();
      } else if (heroVideo.paused) {
        heroVideo.play().catch(() => {});
      }
      updateHeroToggleUi();
    };

    if (!reducedMotion && !saveData) {
      const startHeroVideo = () => {
        if (heroVideo.dataset.loaded) return;
        heroVideo.dataset.loaded = '1';
        heroVideo.src = heroVideo.dataset.videoSrc;
        heroVideo.addEventListener('canplay', () => {
          heroVideo.classList.remove('hidden');
          if (heroToggleBtn) heroToggleBtn.classList.remove('hidden');
          syncHeroPlayback();
        }, { once: true });
        heroVideo.load();
      };

      const scheduleHeroVideo = () => {
        setTimeout(() => {
          if ('requestIdleCallback' in window) {
            window.requestIdleCallback(startHeroVideo, { timeout: 2200 });
          } else {
            startHeroVideo();
          }
        }, 900);
      };

      if (document.readyState === 'complete') {
        scheduleHeroVideo();
      } else {
        window.addEventListener('load', scheduleHeroVideo, { once: true });
      }

      if (heroToggleBtn) {
        heroToggleBtn.addEventListener('click', () => {
          userPausedHero = !userPausedHero;
          syncHeroPlayback();
        });
      }

      const heroSec = document.getElementById('home');
      if (heroSec && 'IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            heroInViewport = en.isIntersecting;
            syncHeroPlayback();
          });
        }, { threshold: 0.05 }).observe(heroSec);
      }

      document.addEventListener('visibilitychange', syncHeroPlayback);
    }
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

  // Category & Region filters
  const localFilters = document.getElementById('local-filters');
  if (localFilters) {
    localFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.local-filter-btn');
      if (btn) setLocalFilter(btn.dataset.localCat);
    });
  }

  const outFilters = document.getElementById('outstation-filters');
  if (outFilters) {
    outFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.out-filter-btn');
      if (btn) setOutFilter(btn.dataset.outCat);
    });
  }

  document.querySelectorAll('.fleet-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.fleetCat = btn.dataset.fleetCat;
      document.querySelectorAll('.fleet-filter-btn').forEach(b => {
        const active = b.dataset.fleetCat === state.fleetCat;
        b.setAttribute('aria-pressed', String(active));
        b.className = active
          ? 'fleet-filter-btn inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-navy-900 text-white shadow-sm transition-all'
          : 'fleet-filter-btn inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-white text-navy-900 border border-slate-200 hover:border-navy-900 shadow-sm transition-all';
      });
      renderFleetShowcase();
    });
  });

  document.querySelectorAll('.pkg-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.pkgRegion = btn.dataset.pkgRegion;
      document.querySelectorAll('.pkg-filter-btn').forEach(b => {
        const active = b.dataset.pkgRegion === state.pkgRegion;
        b.setAttribute('aria-pressed', String(active));
        b.className = active
          ? 'pkg-filter-btn px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold bg-navy-900 text-white transition-colors'
          : 'pkg-filter-btn px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold bg-white text-navy-900 border border-slate-200 hover:border-navy-900 transition-colors';
      });
      renderPackages();
    });
  });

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
    syncBookingFields({ preserveDays: true });
  });

  document.getElementById('bw-category')?.addEventListener('change', () => {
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

  document.getElementById('bw-local-pkg')?.addEventListener('change', updateLiveSummary);
  document.getElementById('bw-ac')?.addEventListener('change', () => syncBookingFields({ preserveDays: true }));
  ['bw-extra-km', 'bw-extra-hr', 'bw-est-distance'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateLiveSummary);
  });
  document.getElementById('bw-way')?.addEventListener('change', () => syncBookingFields({ preserveDays: true }));
  document.getElementById('bw-date')?.addEventListener('change', () => syncOutstationFromDates('pickup'));
  document.getElementById('bw-return-date')?.addEventListener('change', () => syncOutstationFromDates('return'));
  document.getElementById('bw-days')?.addEventListener('input', syncOutstationReturnFromDays);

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

  renderLocalGrid({ hydrate: true });
  renderOutstationGrid({ hydrate: true });
  renderFleetShowcase({ hydrate: true });
  renderPackages({ hydrate: true });
  renderFaqs({ hydrate: true });
  initObservers();
  initLoaderAndTabs();
  renderIcons();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
