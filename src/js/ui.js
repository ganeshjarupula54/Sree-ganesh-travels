import { VEHICLES, PACKAGES_DATA, state } from './data.js';
import { getVehicle } from './pricing.js';
import { syncAndOpenBooking } from './booking.js';
import { setRentalMode, syncNavbarActive } from './loader.js';
import { trackEvent } from './analytics.js';
import {
  renderLocalGridHtml,
  renderOutstationGridHtml,
  renderFleetGridHtml,
  renderPackagesGridHtml,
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
      const ratesBtn = e.target.closest('.fl-rates-btn');
      if (ratesBtn) {
        setRentalMode('local');
        syncNavbarActive('local-rentals');
        setLocalFilter(ratesBtn.dataset.flRates);
        const localSec = document.getElementById('local-rentals');
        if (localSec) localSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const bookBtn = e.target.closest('.fl-book-btn');
      if (bookBtn) {
        const v = getVehicle(bookBtn.dataset.flBook);
        if (v) {
          trackEvent('vehicle_selected', { vehicle_id: v.id, vehicle_category: v.category, seats: v.capacity, trip_type: 'local', selection_source: 'fleet_card' });
          trackEvent('booking_started', { trip_type: 'local', start_source: 'fleet_card' });
        }
        syncAndOpenBooking({ tripType: 'local', vehicleId: bookBtn.dataset.flBook });
      }
    }
  );

  if (hydrate && grid.dataset.ssr === '1' && grid.children.length > 0) return;
  grid.innerHTML = renderFleetGridHtml(state.fleetCat);
}

function renderPackages({ hydrate = false } = {}) {
  const grid = document.getElementById('packages-grid');
  if (!grid) return;

  bindDelegatedOnce(
    grid,
    (e) => {
      const btn = e.target.closest('.pkg-enq-btn');
      if (!btn) return;
      const pkg = PACKAGES_DATA.find(item => item.id === btn.dataset.pkgId);
      if (!pkg) return;
      const pkgTrip = pkg.tripType || 'outstation';
      trackEvent('tour_package_selected', { package_id: pkg.id, package_region: pkg.region, trip_type: pkgTrip });
      trackEvent('booking_started', { trip_type: pkgTrip, start_source: 'tour_package' });
      syncAndOpenBooking({
        tripType: pkgTrip,
        vehicleId: 'ertiga',
        destination: pkg.name,
        days: pkg.defaultDays || '1',
        way: 'Round Trip'
      });
    }
  );

  if (hydrate && grid.dataset.ssr === '1' && grid.children.length > 0) return;
  grid.innerHTML = renderPackagesGridHtml(state.pkgRegion);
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
  const vh = window.innerHeight || document.documentElement.clientHeight || 800;
  reveals.forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.top < vh * 0.98) {
      el.classList.add('is-visible');
    }
  });
  document.documentElement.classList.add('sgt-js');

  window.addEventListener('pagehide', () => {
    document.body.style.overflow = '';
    if (activeModalEl) closeDialog(activeModalEl);
  });

  if ('IntersectionObserver' in window) {
    const revObs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          revObs.unobserve(en.target);
        }
      });
    }, { threshold: 0.05 });
    reveals.forEach(el => {
      if (!el.classList.contains('is-visible')) revObs.observe(el);
    });

    const sections = ['home', 'local-rentals', 'fleet', 'packages', 'contact'];
    const navObs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          syncNavbarActive(en.target.id);
        }
      });
    }, { rootMargin: '-30% 0px -55% 0px' });
    sections.forEach(id => {
      const el = document.getElementById(id);
      if (el) navObs.observe(el);
    });
  } else {
    reveals.forEach(el => el.classList.add('is-visible'));
  }
}

export {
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
};
