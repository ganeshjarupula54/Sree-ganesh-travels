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
  syncAndOpenBooking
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

  // Service launchers
  document.querySelectorAll('.service-launch-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const svc = btn.dataset.serviceLaunch;
      if (svc === 'airport') syncAndOpenBooking({ tripType: 'airport', vehicleId: 'sedan', destination: 'Hyderabad Airport (RGIA)' });
      else if (svc === 'railway') syncAndOpenBooking({ tripType: 'railway', vehicleId: 'ertiga', destination: 'Hyderabad Railway Station' });
      else if (svc === 'corporate') syncAndOpenBooking({ tripType: 'corporate', vehicleId: 'crysta', needGst: true });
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
        b.setAttribute('aria-selected', String(active));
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
        b.setAttribute('aria-selected', String(active));
        b.className = active
          ? 'pkg-filter-btn px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold bg-navy-900 text-white transition-colors'
          : 'pkg-filter-btn px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold bg-white text-navy-900 border border-slate-200 hover:border-navy-900 transition-colors';
      });
      renderPackages();
    });
  });

  // Booking Form bindings
  populateVehicleDropdown(false);
  syncBookingFields({ preserveDays: true });

  document.getElementById('bw-trip-type')?.addEventListener('change', () => {
    syncBookingFields({ preserveDays: true });
  });

  document.getElementById('bw-category')?.addEventListener('change', () => {
    populateVehicleDropdown(true);
    syncBookingFields({ preserveDays: true });
  });

  document.getElementById('bw-vehicle')?.addEventListener('change', (e) => {
    state.booking.vehicleSelected = Boolean(e.target.value && getVehicle(e.target.value));
    if (state.booking.vehicleSelected) setFieldError('bw-vehicle', '');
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
  bindStarGroup('.rate-star-btn', 'bw-rate-caption', 'bw-rate-go-btn');
  bindStarGroup('.wa-modal-star-btn', 'wa-rate-modal-caption', 'wa-modal-google-link');

  // Pre-WhatsApp Rating Popup
  const waSendLink = document.getElementById('bw-whatsapp-send-link');
  const waRateModal = document.getElementById('wa-rate-modal');
  const closeWaRateBtn = document.getElementById('close-wa-rate-modal');
  const waContinueLink = document.getElementById('wa-rate-continue-link');
  if (waSendLink && waRateModal) {
    waSendLink.addEventListener('click', (e) => {
      e.preventDefault();
      openDialog(waRateModal, closeWaRateBtn, e.currentTarget);
    });
    closeWaRateBtn?.addEventListener('click', () => closeDialog(waRateModal));
    waContinueLink?.addEventListener('click', () => {
      setTimeout(() => closeDialog(waRateModal), 120);
    });
    waRateModal.addEventListener('click', (e) => {
      if (e.target === waRateModal) closeDialog(waRateModal);
    });
  }

  // Accessible Modals (Tariff, Outstation Tariff, Privacy Notice, Rental Terms)
  const modalPairs = [
    ['open-local-tariff-btn', 'tariff-modal', 'close-tariff-modal'],
    ['open-outstation-tariff-btn', 'outstation-tariff-modal', 'close-outstation-modal'],
    ['open-privacy-modal-btn', 'privacy-modal', 'close-privacy-modal'],
    ['open-terms-modal-btn', 'terms-modal', 'close-terms-modal']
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

  renderLocalGrid();
  renderOutstationGrid();
  renderFleetShowcase();
  renderPackages();
  renderFaqs();
  initObservers();
  initLoaderAndTabs();
  renderIcons();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
