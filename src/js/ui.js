import { VEHICLES, PACKAGES_DATA, OUTSTATION_TOURS_DATA, state } from './data.js';
import { getVehicle } from './pricing.js';
import { syncAndOpenBooking } from './booking.js';
import { setRentalMode, syncNavbarActive } from './loader.js';
import { trackEvent } from './analytics.js';
import {
  renderLocalGridHtml,
  renderOutstationGridHtml,
  renderFleetCategoriesHtml,
  renderPackagesTabsHtml,
  renderPackageDetailsHtml,
  renderPackagesGridHtml,
  renderOutstationToursStripHtml,
  renderFaqsHtml
} from './render-shared.js';

const delegatedRoots = new WeakSet();
function bindDelegatedOnce(el, onClick, onChange) {
  if (!el || delegatedRoots.has(el)) return;
  delegatedRoots.add(el);
  if (onClick) el.addEventListener('click', onClick);
  if (onChange) el.addEventListener('change', onChange);
}

function renderLocalGrid({ hydrate = false } = {}) {
  const grid = document.getElementById('local-grid');
  if (!grid) return;

  bindDelegatedOnce(
    grid,
    (e) => {
      const btn = e.target.closest('.local-book-btn');
      if (!btn) return;
      const vid = btn.dataset.localBookV;
      const v = getVehicle(vid);
      if (!v) return;
      const pkgId = state.localSelectedPkg[vid] || v.localPackages[0].id;
      trackEvent('vehicle_selected', { vehicle_id: v.id, vehicle_category: v.category, seats: v.capacity, trip_type: 'local', selection_source: 'local_card' });
      trackEvent('booking_started', { trip_type: 'local', start_source: 'local_card' });
      syncAndOpenBooking({ tripType: 'local', vehicleId: vid, localPkgId: pkgId, extraKm: '0', extraHr: '0' });
    },
    (e) => {
      const sel = e.target.closest('.local-card-pkg-sel');
      if (!sel) return;
      state.localSelectedPkg[sel.dataset.localPkgVehicle] = sel.value;
      const restoreId = sel.id;
      renderLocalGrid();
      document.getElementById(restoreId)?.focus();
    }
  );

  if (hydrate && grid.dataset.ssr === '1' && grid.children.length > 0) return;
  const filterIds = grid.dataset.filterIds ? grid.dataset.filterIds.split(',').map(s => s.trim()).filter(Boolean) : null;
  grid.innerHTML = renderLocalGridHtml(state.localCat, state.localSelectedPkg, filterIds);
}

function renderOutstationGrid({ hydrate = false } = {}) {
  const grid = document.getElementById('outstation-grid');
  if (!grid) return;

  bindDelegatedOnce(
    grid,
    (e) => {
      const acBtn = e.target.closest('.out-ac-btn');
      if (acBtn) {
        const vid = acBtn.dataset.outAcV;
        const val = acBtn.dataset.outAcVal;
        state.outSelectedAc[vid] = val;
        renderOutstationGrid();
        const nextBtn = Array.from(grid.querySelectorAll('.out-ac-btn'))
          .find(b => b.dataset.outAcV === vid && b.dataset.outAcVal === val);
        nextBtn?.focus();
        return;
      }
      const bookBtn = e.target.closest('.out-book-btn');
      if (!bookBtn) return;
      const vid = bookBtn.dataset.outBookV;
      const v = getVehicle(vid);
      if (!v) return;
      const acPref = v.outstationMode === 'dual' ? (state.outSelectedAc[vid] || 'ac') : 'ac';
      trackEvent('vehicle_selected', { vehicle_id: v.id, vehicle_category: v.category, seats: v.capacity, trip_type: 'outstation', selection_source: 'outstation_card' });
      trackEvent('booking_started', { trip_type: 'outstation', start_source: 'outstation_card' });
      syncAndOpenBooking({ tripType: 'outstation', vehicleId: vid, acPref, days: '1', estDist: '' });
    }
  );

  if (hydrate && grid.dataset.ssr === '1' && grid.children.length > 0) return;
  const filterIds = grid.dataset.filterIds ? grid.dataset.filterIds.split(',').map(s => s.trim()).filter(Boolean) : null;
  grid.innerHTML = renderOutstationGridHtml(state.outCat, state.outSelectedAc, filterIds);
}

function renderFleetShowcase({ hydrate = false } = {}) {
  const grid = document.getElementById('fleet-grid');
  if (!grid) return;

  bindDelegatedOnce(
    grid,
    (e) => {
      const catCard = e.target.closest('[data-fleet-cat-jump]');
      if (!catCard) return;
      const cat = catCard.dataset.fleetCatJump;
      setRentalMode(state.rentalMode === 'outstation' ? 'outstation' : 'local');
      if (state.rentalMode === 'outstation') {
        setOutFilter(cat);
      } else {
        setLocalFilter(cat);
      }
      syncNavbarActive(state.rentalMode === 'outstation' ? 'outstation-rentals' : 'local-rentals');
      const localSec = document.getElementById('local-rentals');
      if (localSec) localSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  );

  if (hydrate && grid.dataset.ssr === '1' && grid.children.length > 0) return;
  grid.innerHTML = renderFleetCategoriesHtml();
}

function setOutstationTourFilter(cat) {
  const nextCat = cat || 'all';
  state.outTourCat = nextCat;
  document.querySelectorAll('.optB-pill').forEach((btn) => {
    const active = btn.dataset.optbCat === nextCat;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  const track = document.getElementById('pkg-out11-track');
  if (!track) return;
  track.innerHTML = renderOutstationToursStripHtml(nextCat);
  track.style.animation = 'none';
  void track.offsetWidth;
  track.style.animation = '';
}

let pkgAutoTimer = null;
let pkgHoldUntil = 0;
let pkgHoverPaused = false;
let pkgInView = true;
let pkgViewObserver = null;
let pkgResizeObserver = null;
let pkgLastMeasuredWidth = 0;
let pkgMeasureRaf = 0;
let out11PauseTimer = null;
const pkgCanHover = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

function syncPackagePanelMinHeight(force = false) {
  const detailEl = document.getElementById('pkg-left-detail');
  if (!detailEl || !detailEl.parentElement) return;
  const host = detailEl.parentElement;
  const w = Math.round(detailEl.getBoundingClientRect().width || host.getBoundingClientRect().width);
  if (w < 100) return;
  if (!force && pkgLastMeasuredWidth === w) return;
  pkgLastMeasuredWidth = w;

  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = `position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;width:${w}px;z-index:-1;overflow:visible;`;
  host.appendChild(probe);

  let maxH = 0;
  try {
    for (const pkg of PACKAGES_DATA) {
      const defTrip = (pkg.trips && pkg.trips[0]) || null;
      const defRate = (defTrip && defTrip.rates && defTrip.rates[0]) || null;
      const rawHtml = renderPackageDetailsHtml(pkg, defTrip ? defTrip.id : null, defRate ? defRate.vehicleId : null);
      probe.innerHTML = rawHtml.replace(/\bid="[^"]*"/g, '');
      const panel = probe.querySelector('.pkg-detail-panel');
      if (panel) {
        panel.style.animation = 'none';
        panel.style.minHeight = '0px';
        const h = panel.getBoundingClientRect().height;
        if (h > maxH) maxH = h;
      }
    }
  } finally {
    probe.remove();
  }

  if (maxH > 0) {
    detailEl.style.setProperty('--pkg-panel-min-h', `${Math.ceil(maxH)}px`);
  }
}

function pauseOut11MarqueeTemporarily(ms = 8000) {
  const mq = document.querySelector('.pkg-out11-marquee');
  if (!mq) return;
  mq.classList.add('is-paused');
  if (out11PauseTimer) clearTimeout(out11PauseTimer);
  out11PauseTimer = window.setTimeout(() => {
    out11PauseTimer = null;
    mq.classList.remove('is-paused');
  }, ms);
}

function getCircularOrbitPos(idx, activeIdx, len) {
  let diff = ((idx - activeIdx) % len + len) % len;
  if (diff > len / 2) diff -= len;
  return diff;
}

function getSelectedPkgTripAndRate(pkg) {
  if (!pkg || !pkg.trips || !pkg.trips.length) return { trip: null, rate: null };
  const trip = pkg.trips.find(t => t.id === state.pkgSelectedTripId) || pkg.trips[0];
  const rate = trip.rates.find(r => r.vehicleId === state.pkgSelectedVehicleId) || trip.rates[0];
  state.pkgSelectedTripId = trip.id;
  state.pkgSelectedVehicleId = rate.vehicleId;
  return { trip, rate };
}

function syncPackageDetailBox() {
  const detailEl = document.getElementById('pkg-left-detail');
  if (!detailEl) return;
  const pkg = PACKAGES_DATA[state.pkgDeckIndex] || PACKAGES_DATA[0];
  if (!pkg) return;
  getSelectedPkgTripAndRate(pkg);
  detailEl.innerHTML = renderPackageDetailsHtml(pkg, state.pkgSelectedTripId, state.pkgSelectedVehicleId);
}

function syncPackageTabsState() {
  const tabsEl = document.getElementById('pkg-tabs');
  if (!tabsEl) return;
  tabsEl.querySelectorAll('.pkg-tab').forEach((tab) => {
    const idx = Number(tab.dataset.pkgTabIdx);
    const active = idx === state.pkgDeckIndex;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
    tab.setAttribute('tabindex', active ? '0' : '-1');
  });
}

function syncPackageDeckVisuals(grid, { resetRate = false } = {}) {
  if (!grid) return;
  const cards = Array.from(grid.querySelectorAll('.pkg-deck-card'));
  const len = cards.length;
  if (!len) return;
  const active = ((Number(state.pkgDeckIndex) % len) + len) % len;
  state.pkgDeckIndex = active;
  if (resetRate) {
    state.pkgSelectedTripId = null;
    state.pkgSelectedVehicleId = null;
  }

  cards.forEach((card, idx) => {
    const orbit = getCircularOrbitPos(idx, active, len);
    card.dataset.orbit = String(orbit);
    card.setAttribute('aria-hidden', orbit === 0 ? 'false' : 'true');
  });

  syncPackageTabsState();
  syncPackageDetailBox();
}

function stepPackageDeck(deltaOrIndex, { absolute = false, userAction = false } = {}) {
  const grid = document.getElementById('packages-grid');
  if (!grid) return;
  const cards = grid.querySelectorAll('.pkg-deck-card');
  const len = cards.length;
  if (len <= 1) return;
  if (userAction) pkgHoldUntil = Date.now() + 8000;
  const next = absolute ? Number(deltaOrIndex) : state.pkgDeckIndex + Number(deltaOrIndex);
  const safeNext = ((next % len) + len) % len;
  if (safeNext === state.pkgDeckIndex) return;
  state.pkgDeckIndex = safeNext;
  syncPackageDeckVisuals(grid, { resetRate: true });
}

function ensurePkgAutoRotate() {
  const sec = document.getElementById('packages');
  if (sec && !pkgViewObserver && typeof window.IntersectionObserver === 'function') {
    pkgViewObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        pkgInView = entry.isIntersecting;
        if (pkgInView) syncPackagePanelMinHeight(false);
      });
    }, { threshold: 0.05 });
    pkgViewObserver.observe(sec);
  }
  if (pkgAutoTimer) return;
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;
  pkgAutoTimer = window.setInterval(() => {
    if (!pkgInView || pkgHoverPaused || document.hidden || Date.now() < pkgHoldUntil) return;
    const pkgSec = document.getElementById('packages');
    if (!pkgSec) return;
    const active = document.activeElement;
    let hasKeyboardFocus = false;
    try {
      hasKeyboardFocus = Boolean(active && pkgSec.contains(active) && active.matches && active.matches(':focus-visible'));
    } catch (_) {
      hasKeyboardFocus = false;
    }
    if (hasKeyboardFocus) return;
    stepPackageDeck(1, { userAction: false });
  }, 4500);
}

function renderPackages({ hydrate = false } = {}) {
  const grid = document.getElementById('packages-grid');
  const tabsEl = document.getElementById('pkg-tabs');
  const detailEl = document.getElementById('pkg-left-detail');
  const out11TrackEl = document.getElementById('pkg-out11-track');
  if (!grid) return;

  if (tabsEl && !delegatedRoots.has(tabsEl)) {
    delegatedRoots.add(tabsEl);
    tabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.pkg-tab');
      if (!btn) return;
      pkgHoldUntil = Date.now() + 8000;
      const idx = Number(btn.dataset.pkgTabIdx);
      if (idx === state.pkgDeckIndex) {
        syncPackageDetailBox();
        return;
      }
      stepPackageDeck(idx, { absolute: true, userAction: true });
    });
    tabsEl.addEventListener('keydown', (e) => {
      const len = PACKAGES_DATA.length;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepPackageDeck((state.pkgDeckIndex + 1) % len, { absolute: true, userAction: true });
        tabsEl.querySelector(`[data-pkg-tab-idx="${state.pkgDeckIndex}"]`)?.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPackageDeck((state.pkgDeckIndex - 1 + len) % len, { absolute: true, userAction: true });
        tabsEl.querySelector(`[data-pkg-tab-idx="${state.pkgDeckIndex}"]`)?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        stepPackageDeck(0, { absolute: true, userAction: true });
        tabsEl.querySelector('[data-pkg-tab-idx="0"]')?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        stepPackageDeck(len - 1, { absolute: true, userAction: true });
        tabsEl.querySelector(`[data-pkg-tab-idx="${len - 1}"]`)?.focus();
      }
    });
  }

  if (detailEl && !delegatedRoots.has(detailEl)) {
    delegatedRoots.add(detailEl);
    detailEl.addEventListener('mouseenter', () => { if (pkgCanHover()) pkgHoverPaused = true; });
    detailEl.addEventListener('mouseleave', () => { pkgHoverPaused = false; });
    detailEl.addEventListener('pointerdown', () => { pkgHoldUntil = Date.now() + 8000; }, { passive: true });
    detailEl.addEventListener('click', (e) => {
      const rateBtn = e.target.closest('[data-pkg-rate-trip]');
      if (rateBtn) {
        pkgHoldUntil = Date.now() + 8000;
        state.pkgSelectedTripId = rateBtn.dataset.pkgRateTrip;
        state.pkgSelectedVehicleId = rateBtn.dataset.pkgRateVehicle;
        syncPackageDetailBox();
        return;
      }

      const bookBtn = e.target.closest('#pkg-left-book-btn');
      if (bookBtn) {
        pkgHoldUntil = Date.now() + 12000;
        const pkg = PACKAGES_DATA.find(item => item.id === bookBtn.dataset.pkgId) || PACKAGES_DATA[state.pkgDeckIndex];
        if (!pkg) return;
        const { trip, rate } = getSelectedPkgTripAndRate(pkg);
        const pkgTrip = pkg.tripType || 'outstation';
        trackEvent('tour_package_selected', { package_id: pkg.id, package_region: pkg.region, trip_type: pkgTrip });
        trackEvent('booking_started', { trip_type: pkgTrip, start_source: 'tour_package' });
        syncAndOpenBooking({
          tripType: pkgTrip,
          vehicleId: rate.vehicleId,
          destination: pkg.trips.length > 1 ? `${pkg.name} (${trip.label})` : pkg.name,
          days: String(trip.days || 1),
          way: 'Round Trip',
          tourPackage: {
            kind: 'fixed',
            pkgId: pkg.id,
            name: pkg.name,
            tripId: trip.id,
            tripLabel: trip.label,
            vehicleId: rate.vehicleId,
            vehicleName: rate.vehicle,
            seats: rate.seats,
            price: rate.price,
            days: trip.days || 1,
            image: pkg.image,
            alt: pkg.alt,
            itinerary: pkg.itinerary || null,
            note: pkg.note,
            customGroup: false
          }
        });
        return;
      }
    });
  }

  if (out11TrackEl && !delegatedRoots.has(out11TrackEl)) {
    delegatedRoots.add(out11TrackEl);
    out11TrackEl.addEventListener('touchstart', () => pauseOut11MarqueeTemporarily(8000), { passive: true });
    out11TrackEl.addEventListener('pointerdown', () => pauseOut11MarqueeTemporarily(8000), { passive: true });
    out11TrackEl.addEventListener('click', (e) => {
      pauseOut11MarqueeTemporarily(8000);
      const card = e.target.closest('[data-out11-id]');
      if (!card) return;
      const item = OUTSTATION_TOURS_DATA.find(d => d.id === card.dataset.out11Id);
      if (!item) return;
      trackEvent('tour_package_selected', { package_id: item.id, package_region: 'Outstation', trip_type: 'outstation' });
      trackEvent('booking_started', { trip_type: 'outstation', start_source: 'tour_package' });
      syncAndOpenBooking({
        tripType: 'outstation',
        vehicleId: 'ertiga',
        destination: `${item.name} (${item.state})`,
        days: item.days || '3',
        way: 'Round Trip',
        tourPackage: {
          kind: 'outstation11',
          pkgId: item.id,
          name: item.name,
          stateName: item.state,
          tripLabel: 'Outstation Tour Package',
          vehicleId: 'ertiga',
          vehicleName: 'Ertiga',
          seats: '7 Seater',
          price: null,
          days: Number(item.days || 3),
          image: item.image,
          alt: item.alt,
          note: 'Route-based custom quotation confirmed directly by Sree Ganesh Travels.',
          customGroup: true
        }
      });
    });
  }

  if (!delegatedRoots.has(grid)) {
    delegatedRoots.add(grid);
    let touchStartX = null;
    let touchStartY = null;
    grid.addEventListener('mouseenter', () => { if (pkgCanHover()) pkgHoverPaused = true; });
    grid.addEventListener('mouseleave', () => { pkgHoverPaused = false; });
    grid.addEventListener('pointerdown', () => { pkgHoldUntil = Date.now() + 8000; }, { passive: true });
    grid.addEventListener('touchstart', (ev) => {
      pkgHoldUntil = Date.now() + 8000;
      if (ev.touches && ev.touches.length === 1) {
        touchStartX = ev.touches[0].clientX;
        touchStartY = ev.touches[0].clientY;
      }
    }, { passive: true });
    grid.addEventListener('touchend', (ev) => {
      if (touchStartX === null || !ev.changedTouches || !ev.changedTouches.length) return;
      const dx = ev.changedTouches[0].clientX - touchStartX;
      const dy = ev.changedTouches[0].clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
        stepPackageDeck(dx < 0 ? 1 : -1, { userAction: true });
      }
    }, { passive: true });

    grid.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        stepPackageDeck(1, { userAction: true });
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        stepPackageDeck(-1, { userAction: true });
      }
    });

    grid.addEventListener('click', (e) => {
      const card = e.target.closest('.pkg-deck-card');
      if (!card) return;
      pkgHoldUntil = Date.now() + 12000;
      const idx = Number(card.dataset.pkgIdx);
      if (idx !== state.pkgDeckIndex) {
        stepPackageDeck(idx, { absolute: true, userAction: true });
      } else {
        document.getElementById('pkg-left-book-btn')?.focus();
      }
    });
  }

  ensurePkgAutoRotate();

  if (detailEl && !pkgResizeObserver && typeof window.ResizeObserver === 'function' && detailEl.parentElement) {
    pkgResizeObserver = new ResizeObserver(() => {
      if (pkgMeasureRaf) return;
      pkgMeasureRaf = window.requestAnimationFrame(() => {
        pkgMeasureRaf = 0;
        syncPackagePanelMinHeight(false);
      });
    });
    pkgResizeObserver.observe(detailEl.parentElement);
    window.addEventListener('resize', () => {
      if (pkgMeasureRaf) return;
      pkgMeasureRaf = window.requestAnimationFrame(() => {
        pkgMeasureRaf = 0;
        syncPackagePanelMinHeight(false);
      });
    }, { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => syncPackagePanelMinHeight(true)).catch(() => {});
    }
  }

  if (hydrate && grid.children.length > 0 && tabsEl && tabsEl.children.length > 0 && detailEl && detailEl.children.length > 0) {
    syncPackageDeckVisuals(grid, { resetRate: false });
    syncPackagePanelMinHeight(true);
    return;
  }

  state.pkgDeckIndex = 0;
  state.pkgSelectedTripId = null;
  state.pkgSelectedVehicleId = null;
  if (tabsEl) tabsEl.innerHTML = renderPackagesTabsHtml(0);
  grid.innerHTML = renderPackagesGridHtml(0);
  if (out11TrackEl && out11TrackEl.children.length === 0) out11TrackEl.innerHTML = renderOutstationToursStripHtml(state.outTourCat || 'all');
  syncPackageDeckVisuals(grid, { resetRate: true });
  syncPackagePanelMinHeight(true);
}

function renderFaqs({ hydrate = false } = {}) {
  const list = document.getElementById('faq-list');
  if (!list) return;

  bindDelegatedOnce(
    list,
    (e) => {
      const btn = e.target.closest('.faq-toggle-btn');
      if (!btn) return;
      const idx = Number(btn.dataset.faqIdx);
      const nextIndex = state.openFaqIndex === idx ? null : idx;
      state.openFaqIndex = nextIndex;
      list.querySelectorAll('.faq-item').forEach((itemEl, itemIdx) => {
        const open = itemIdx === nextIndex;
        itemEl.setAttribute('data-open', String(open));
        const b = itemEl.querySelector('.faq-toggle-btn');
        if (b) b.setAttribute('aria-expanded', String(open));
      });
    }
  );

  if (hydrate && list.dataset.ssr === '1' && list.children.length > 0) return;
  list.innerHTML = renderFaqsHtml(state.openFaqIndex);
}

function setLocalFilter(cat) {
  state.localCat = cat;
  document.querySelectorAll('.local-filter-btn').forEach(b => {
    const active = b.dataset.localCat === state.localCat;
    b.setAttribute('aria-pressed', String(active));
    b.className = active
      ? 'local-filter-btn inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-navy-900 text-white shadow-sm transition-all'
      : 'local-filter-btn inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-white text-navy-900 border border-slate-200 hover:border-navy-900 shadow-sm transition-all';
  });
  renderLocalGrid();
}

function setOutFilter(cat) {
  state.outCat = cat;
  document.querySelectorAll('.out-filter-btn').forEach(b => {
    const active = b.dataset.outCat === state.outCat;
    b.setAttribute('aria-pressed', String(active));
    b.className = active
      ? 'out-filter-btn inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-navy-900 text-white shadow-sm transition-all'
      : 'out-filter-btn inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold bg-white text-navy-900 border border-slate-200 hover:border-navy-900 shadow-sm transition-all';
  });
  renderOutstationGrid();
}

let activeModalEl = null;

function getFocusableElements(container) {
  return Array.from(container.querySelectorAll(
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter(el => el.offsetParent !== null);
}

function handleModalKeydown(e) {
  if (!activeModalEl) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeDialog(activeModalEl);
    return;
  }
  if (e.key === 'Tab') {
    const focusables = getFocusableElements(activeModalEl);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}

function openDialog(modalEl, closeBtnEl, triggerEl) {
  if (!modalEl) return;
  state.lastModalTrigger = triggerEl || document.activeElement;
  activeModalEl = modalEl;
  modalEl.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', handleModalKeydown);
  if (closeBtnEl) closeBtnEl.focus();
}

function closeDialog(modalEl) {
  if (!modalEl) return;
  modalEl.classList.add('hidden');
  document.body.style.overflow = '';
  document.removeEventListener('keydown', handleModalKeydown);
  activeModalEl = null;
  if (state.lastModalTrigger && typeof state.lastModalTrigger.focus === 'function') {
    state.lastModalTrigger.focus();
  }
}

function getActiveModal() {
  return activeModalEl;
}

function initObservers() {
  const reveals = document.querySelectorAll('.reveal');
  const revealAboveFold = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    reveals.forEach(el => {
      if (el.classList.contains('is-visible')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 1.15) {
        el.classList.add('is-visible');
      }
    });
  };
  revealAboveFold();
  document.documentElement.classList.add('sgt-js');

  window.addEventListener('pagehide', () => {
    document.body.style.overflow = '';
    if (activeModalEl) closeDialog(activeModalEl);
  });

  if ('IntersectionObserver' in window) {
    const revObs = new IntersectionObserver((entries) => {
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      entries.forEach(en => {
        if (en.isIntersecting || en.boundingClientRect.top < vh) {
          en.target.classList.add('is-visible');
          revObs.unobserve(en.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px 200px 0px' });
    reveals.forEach(el => {
      if (!el.classList.contains('is-visible')) revObs.observe(el);
    });
    // Fail-safe sweep after smooth scroll jumps / direct hash landings
    window.addEventListener('scroll', revealAboveFold, { passive: true });
    setTimeout(() => reveals.forEach(el => el.classList.add('is-visible')), 1800);

    const scrollSpyIds = ['home', 'local-rentals', 'fleet', 'packages', 'customer-reviews', 'booking-section', 'faq', 'contact'];
    const mapToNavKey = (id) => {
      if (id === 'customer-reviews' || id === 'packages') return 'packages';
      if (id === 'booking-section') return '';
      if (id === 'faq' || id === 'contact') return 'contact';
      return id;
    };
    let spyTick = false;
    const updateScrollSpy = () => {
      spyTick = false;
      const vh = window.innerHeight || 800;
      const doc = document.documentElement;
      const atBottom = (window.scrollY + vh) >= ((doc.scrollHeight || 0) - 60);
      if (atBottom) {
        syncNavbarActive('contact');
        return;
      }
      const probeY = Math.min(200, Math.max(120, vh * 0.25));
      let activeId = 'home';
      for (const id of scrollSpyIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY) activeId = id;
      }
      const mapped = mapToNavKey(activeId);
      if (mapped) {
        syncNavbarActive(mapped);
      } else {
        document.querySelectorAll('.nav-link, .mobile-nav-link[data-nav]').forEach(a => a.classList.remove('is-active'));
      }
    };
    window.addEventListener('scroll', () => {
      if (!spyTick) {
        spyTick = true;
        requestAnimationFrame(updateScrollSpy);
      }
    }, { passive: true });
    updateScrollSpy();
  } else {
    reveals.forEach(el => el.classList.add('is-visible'));
  }
}

export {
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
};
