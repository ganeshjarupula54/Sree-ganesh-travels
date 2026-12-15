import { VEHICLES, PACKAGES_DATA, FAQ_DATA, state } from './data.js';
import { fmtINR, getOutstationRateInfo, calculateFare, getVehicle } from './pricing.js';
import { syncAndOpenBooking } from './booking.js';
import { setRentalMode, syncNavbarActive } from './loader.js';
import { renderIcons } from './icons.js';

function renderLocalGrid() {
  const grid = document.getElementById('local-grid');
  if (!grid) return;
  const items = state.localCat === 'all'
    ? VEHICLES
    : (state.localCat === 'featured'
      ? VEHICLES.filter(v => v.category === 'cars' || v.category === 'tempo' || v.category === 'urbania')
      : VEHICLES.filter(v => v.category === state.localCat));

  grid.innerHTML = items.map(v => {
    const selectedPkgId = state.localSelectedPkg[v.id] || v.localPackages[0].id;
    const fare = calculateFare({ tripType: 'local', vehicleId: v.id, localPkgId: selectedPkgId, extraKm: 0, extraHr: 0 });
    const hasMultiple = v.localPackages.length > 1;
    const extraParts = [];
    extraParts.push(`Extra km: ${fare.hasExtraKm ? '₹' + fare.extraKmRate + '/km' : 'Contact for details'}`);
    if (fare.hasExtraHr) extraParts.push(`Extra hr: ₹${fare.extraHrRate}/hr`);

    return `
      <article class="group bg-white rounded-md border border-slate-200/90 overflow-hidden flex flex-col">
        <div class="aspect-[16/10] bg-slate-100 overflow-hidden">
          <img src="${v.image}" alt="${v.alt}" width="720" height="450" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-display text-base sm:text-lg font-bold text-navy-900 leading-tight">${v.name}</h3>
                <div class="text-xs font-medium text-muted mt-0.5">${v.seatingLabel}</div>
              </div>
              <div class="text-right shrink-0">
                <div class="font-display text-xl font-extrabold text-navy-900 tabular-nums">${fmtINR(fare.baseFare)}</div>
                <div class="text-[11px] text-muted">${fare.pkg.label}</div>
              </div>
            </div>

            ${hasMultiple ? `
              <div class="mt-3">
                <label for="local-pkg-sel-${v.id}" class="sr-only">Choose package for ${v.name}</label>
                <select id="local-pkg-sel-${v.id}" data-local-pkg-vehicle="${v.id}" class="local-card-pkg-sel w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs sm:text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-gold-500">
                  ${v.localPackages.map(p => `<option value="${p.id}" ${p.id === fare.pkg.id ? 'selected' : ''}>${p.label} — ${fmtINR(p.price)}</option>`).join('')}
                </select>
              </div>
            ` : `
              <div class="mt-2.5 text-xs text-ink font-medium">
                Min. package: <strong class="font-semibold">8 Hrs / 80 Km</strong>
              </div>
            `}

            <p class="mt-2.5 pt-2.5 border-t border-slate-200/80 text-xs text-muted leading-snug">
              ${extraParts.join(' · ')}
            </p>
          </div>

          <button type="button" data-local-book-v="${v.id}" class="local-book-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs sm:text-sm transition-colors">
            Book Now <i data-lucide="arrow-right" class="w-3.5 h-3.5 text-gold-500" aria-hidden="true"></i>
          </button>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.local-card-pkg-sel').forEach(sel => {
    sel.addEventListener('change', (e) => {
      state.localSelectedPkg[sel.dataset.localPkgVehicle] = e.target.value;
      renderLocalGrid();
    });
  });

  grid.querySelectorAll('.local-book-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const vid = btn.dataset.localBookV;
      const pkgId = state.localSelectedPkg[vid] || getVehicle(vid).localPackages[0].id;
      syncAndOpenBooking({ tripType: 'local', vehicleId: vid, localPkgId: pkgId, extraKm: '0', extraHr: '0' });
    });
  });

  renderIcons();
}

function renderOutstationGrid() {
  const grid = document.getElementById('outstation-grid');
  if (!grid) return;
  const items = state.outCat === 'all'
    ? VEHICLES
    : (state.outCat === 'featured'
      ? VEHICLES.filter(v => v.category === 'cars' || v.category === 'tempo' || v.category === 'urbania')
      : VEHICLES.filter(v => v.category === state.outCat));

  grid.innerHTML = items.map(v => {
    const acPref = state.outSelectedAc[v.id] || 'ac';
    const fare = calculateFare({ tripType: 'outstation', vehicleId: v.id, acPref, days: 1, estKm: '' });

    return `
      <article class="group bg-white rounded-md border border-slate-200/90 overflow-hidden flex flex-col">
        <div class="aspect-[16/10] bg-slate-100 overflow-hidden">
          <img src="${v.outImage || v.image}" alt="${v.alt}" width="720" height="450" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-display text-base sm:text-lg font-bold text-navy-900 leading-tight">${v.name}</h3>
                <div class="text-xs font-medium text-muted mt-0.5">${v.seatingLabel}</div>
              </div>
              <div class="text-right shrink-0">
                <div class="font-display text-xl font-extrabold text-navy-900 tabular-nums">₹${fare.rateInfo.rate}<span class="text-xs font-medium text-muted">/km</span></div>
                <div class="text-[11px] text-muted">${fare.rateInfo.acText ? fare.rateInfo.acText : 'AC · Min. 300 km/day'}</div>
              </div>
            </div>

            ${v.outstationMode === 'dual' ? `
              <div class="mt-3 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
                <button type="button" data-out-ac-v="${v.id}" data-out-ac-val="non_ac" class="out-ac-btn py-1.5 rounded text-xs font-semibold transition-colors ${acPref === 'non_ac' ? 'bg-navy-900 text-white' : 'text-navy-900 hover:bg-white'}">Non-AC (₹${v.outstationNonAc})</button>
                <button type="button" data-out-ac-v="${v.id}" data-out-ac-val="ac" class="out-ac-btn py-1.5 rounded text-xs font-semibold transition-colors ${acPref === 'ac' ? 'bg-navy-900 text-white' : 'text-navy-900 hover:bg-white'}">AC (₹${v.outstationAc})</button>
              </div>
            ` : v.outstationMode === 'ac_only' ? `
              <div class="mt-2.5 text-xs text-ink font-medium">AC tariff only &middot; Min. 300 km/day</div>
            ` : `
              <div class="mt-2.5 text-xs text-ink font-medium">All AC &middot; Min. 300 km/day billing</div>
            `}

            <p class="mt-2.5 pt-2.5 border-t border-slate-100 text-xs text-muted leading-snug">
              Min. daily base: <strong class="text-ink">${fmtINR(fare.total)}/day</strong> &middot; Tolls, parking &amp; batta extra
            </p>
          </div>

          <button type="button" data-out-book-v="${v.id}" class="out-book-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs sm:text-sm transition-colors">
            Book Now <i data-lucide="arrow-right" class="w-3.5 h-3.5 text-gold-500" aria-hidden="true"></i>
          </button>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.out-ac-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.outSelectedAc[btn.dataset.outAcV] = btn.dataset.outAcVal;
      renderOutstationGrid();
    });
  });

  grid.querySelectorAll('.out-book-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const vid = btn.dataset.outBookV;
      const v = getVehicle(vid);
      const acPref = v.outstationMode === 'dual' ? (state.outSelectedAc[vid] || 'ac') : 'ac';
      syncAndOpenBooking({ tripType: 'outstation', vehicleId: vid, acPref, days: '1', estDist: '' });
    });
  });

  renderIcons();
}

function renderFleetShowcase() {
  const grid = document.getElementById('fleet-grid');
  if (!grid) return;
  const items = state.fleetCat === 'all' ? VEHICLES : VEHICLES.filter(v => v.category === state.fleetCat);

  grid.innerHTML = items.map(v => `
    <article class="group bg-white rounded-md border border-slate-200/80 overflow-hidden flex flex-col">
      <div class="aspect-[16/10] bg-slate-100 overflow-hidden">
        <img src="${v.fleetImage || v.image}" alt="${v.alt}" width="720" height="450" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
      </div>
      <div class="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="font-display text-sm sm:text-base font-bold text-navy-900">${v.name}</h3>
            <span class="text-[11px] font-semibold text-gold-600 shrink-0">${v.seatingLabel}</span>
          </div>
          <p class="text-xs text-muted mt-1 leading-snug">${v.useCase}</p>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80">
          <button type="button" data-fl-rates="${v.category}" class="fl-rates-btn py-1.5 px-2 rounded bg-white hover:border-navy-900 text-navy-900 border border-slate-300 text-xs font-semibold transition-colors">View Rates</button>
          <button type="button" data-fl-book="${v.id}" class="fl-book-btn py-1.5 px-2 rounded bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors">Book Now</button>
        </div>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.fl-rates-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      setRentalMode('local');
      syncNavbarActive('local-rentals');
      setLocalFilter(btn.dataset.flRates);
      const localSec = document.getElementById('local-rentals');
      if (localSec) localSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  grid.querySelectorAll('.fl-book-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      syncAndOpenBooking({ tripType: 'local', vehicleId: btn.dataset.flBook });
    });
  });
}

function renderPackages() {
  const grid = document.getElementById('packages-grid');
  if (!grid) return;
  const items = state.pkgRegion === 'all' ? PACKAGES_DATA : PACKAGES_DATA.filter(p => p.region === state.pkgRegion);

  grid.innerHTML = items.map(p => `
    <article class="group flex flex-col bg-white rounded-md border border-slate-200/80 overflow-hidden p-2.5">
      <div class="relative aspect-[4/3] rounded overflow-hidden bg-slate-200">
        <img src="${p.image}" alt="${p.alt}" width="720" height="540" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
        <div class="tour-scrim absolute inset-0"></div>
        <div class="absolute inset-x-0 bottom-0 p-3 text-white">
          <div class="text-[10px] font-semibold tracking-wide text-gold-500">${p.region}</div>
          <h3 class="font-display text-base font-bold leading-tight">${p.name}</h3>
        </div>
      </div>
      <div class="pt-2.5 flex-1 flex flex-col justify-between gap-2">
        <p class="text-xs text-muted leading-snug">${p.desc}</p>
        <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
          <span class="text-[11px] font-medium text-muted">Custom quote</span>
          <button type="button" data-pkg-id="${p.id}" class="pkg-enq-btn inline-flex items-center gap-1 text-xs font-bold text-navy-900 hover:text-gold-600 transition-colors">
            Plan Trip <i data-lucide="arrow-right" class="w-3.5 h-3.5" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.pkg-enq-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const pkg = PACKAGES_DATA.find(item => item.id === btn.dataset.pkgId);
      if (!pkg) return;
      syncAndOpenBooking({
        tripType: pkg.tripType || 'outstation',
        vehicleId: 'ertiga',
        destination: pkg.name,
        days: pkg.defaultDays || '1',
        way: 'Round Trip'
      });
    });
  });

  renderIcons();
}

function renderFaqs() {
  const list = document.getElementById('faq-list');
  if (!list) return;
  list.innerHTML = FAQ_DATA.map((item, idx) => {
    const isOpen = state.openFaqIndex === idx;
    return `
      <div class="faq-item" data-open="${isOpen}">
        <button type="button" data-faq-idx="${idx}" aria-expanded="${isOpen}" aria-controls="faq-panel-${idx}" class="faq-toggle-btn w-full py-3.5 text-left flex items-center justify-between gap-4 font-display font-bold text-navy-900 text-sm sm:text-base hover:text-gold-600 transition-colors">
          <span>${item.q}</span>
          <span class="faq-plus-icon" aria-hidden="true"></span>
        </button>
        <div id="faq-panel-${idx}" class="faq-body">
          <div class="faq-inner">
            <p class="pb-3.5 text-xs sm:text-sm text-muted leading-relaxed">${item.a}</p>
          </div>
        </div>
      </div>
    `;
  }).join('');

  list.querySelectorAll('.faq-toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.faqIdx);
      const nextIndex = state.openFaqIndex === idx ? null : idx;
      state.openFaqIndex = nextIndex;
      list.querySelectorAll('.faq-item').forEach((itemEl, itemIdx) => {
        const open = itemIdx === nextIndex;
        itemEl.setAttribute('data-open', String(open));
        const b = itemEl.querySelector('.faq-toggle-btn');
        if (b) b.setAttribute('aria-expanded', String(open));
      });
    });
  });
}

function setLocalFilter(cat) {
  state.localCat = cat;
  document.querySelectorAll('.local-filter-btn').forEach(b => {
    const active = b.dataset.localCat === state.localCat;
    b.setAttribute('aria-selected', String(active));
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
    b.setAttribute('aria-selected', String(active));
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
  if ('IntersectionObserver' in window) {
    const revObs = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          revObs.unobserve(en.target);
        }
      });
    }, { threshold: 0.05 });
    reveals.forEach(el => revObs.observe(el));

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
