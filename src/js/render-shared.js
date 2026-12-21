import { VEHICLES, PACKAGES_DATA, OUTSTATION_TOURS_DATA, FAQ_DATA } from './data.js';
import { fmtINR, calculateFare } from './pricing.js';

const ARROW_RIGHT_GOLD = '<svg class="w-3.5 h-3.5 text-gold-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
const ARROW_RIGHT_CURRENT = '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function filterVehiclesByCat(cat, vehicleIds = null) {
  let list = VEHICLES;
  if (Array.isArray(vehicleIds) && vehicleIds.length > 0) {
    const idSet = new Set(vehicleIds);
    list = VEHICLES.filter(v => idSet.has(v.id));
  }
  if (cat === 'all') return list;
  if (cat === 'featured') {
    return list.filter(v => v.category === 'cars' || v.category === 'tempo' || v.category === 'urbania');
  }
  return list.filter(v => v.category === cat);
}

function renderLocalGridHtml(localCat = 'all', localSelectedPkg = {}, vehicleIds = null) {
  const items = filterVehiclesByCat(localCat, vehicleIds);
  return items.map(v => {
    const selectedPkgId = localSelectedPkg[v.id] || v.localPackages[0].id;
    const fare = calculateFare({ tripType: 'local', vehicleId: v.id, localPkgId: selectedPkgId, extraKm: 0, extraHr: 0 });
    const hasMultiple = v.localPackages.length > 1;
    const extraParts = [];
    extraParts.push(`Extra km: ${fare.hasExtraKm ? '₹' + fare.extraKmRate + '/km' : 'Contact for details'}`);
    if (fare.hasExtraHr) extraParts.push(`Extra hr: ₹${fare.extraHrRate}/hr`);

    return `
      <article class="group bg-white rounded-md border border-slate-200/90 overflow-hidden flex flex-col">
        <div class="aspect-[16/10] bg-slate-100 overflow-hidden">
          <img src="${escapeHtml(v.image)}" alt="${escapeHtml(v.alt)}" width="720" height="450" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-display text-base sm:text-lg font-bold text-navy-900 leading-tight">${escapeHtml(v.name)}</h3>
                <div class="text-xs font-medium text-muted mt-0.5">${escapeHtml(v.seatingLabel)}</div>
              </div>
              <div class="text-right shrink-0">
                <div class="font-display text-xl font-extrabold text-navy-900 tabular-nums">${escapeHtml(fmtINR(fare.baseFare))}</div>
                <div class="text-[11px] text-muted">${escapeHtml(fare.pkg.label)}</div>
              </div>
            </div>

            ${hasMultiple ? `
              <div class="mt-3">
                <label for="local-pkg-sel-${escapeHtml(v.id)}" class="sr-only">Choose package for ${escapeHtml(v.name)}</label>
                <select id="local-pkg-sel-${escapeHtml(v.id)}" name="local_pkg_${escapeHtml(v.id)}" data-local-pkg-vehicle="${escapeHtml(v.id)}" class="local-card-pkg-sel w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-base sm:text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-gold-500">
                  ${v.localPackages.map(p => `<option value="${escapeHtml(p.id)}" ${p.id === fare.pkg.id ? 'selected' : ''}>${escapeHtml(p.label)} — ${escapeHtml(fmtINR(p.price))}</option>`).join('')}
                </select>
              </div>
            ` : `
              <div class="mt-2.5 text-xs text-ink font-medium">
                Min. package: <strong class="font-semibold">8 Hrs / 80 Km</strong>
              </div>
            `}

            <p class="mt-2.5 pt-2.5 border-t border-slate-200/80 text-xs text-muted leading-snug">
              ${escapeHtml(extraParts.join(' · '))}
            </p>
          </div>

          <button type="button" data-local-book-v="${escapeHtml(v.id)}" class="local-book-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs sm:text-sm transition-colors">
            Book Now ${ARROW_RIGHT_GOLD}
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function renderOutstationGridHtml(outCat = 'all', outSelectedAc = {}, vehicleIds = null) {
  const items = filterVehiclesByCat(outCat, vehicleIds);
  return items.map(v => {
    const acPref = outSelectedAc[v.id] || 'ac';
    const fare = calculateFare({ tripType: 'outstation', vehicleId: v.id, acPref, days: 1, estKm: '' });
    const cardImg = (v.outstationMode === 'dual' && acPref === 'non_ac' && v.outNonAcImage)
      ? v.outNonAcImage
      : (v.outImage || v.image);

    return `
      <article class="group bg-white rounded-md border border-slate-200/90 overflow-hidden flex flex-col">
        <div class="aspect-[16/10] bg-slate-100 overflow-hidden">
          <img src="${escapeHtml(cardImg)}" alt="${escapeHtml(v.alt)}" width="720" height="450" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
        </div>
        <div class="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-display text-base sm:text-lg font-bold text-navy-900 leading-tight">${escapeHtml(v.name)}</h3>
                <div class="text-xs font-medium text-muted mt-0.5">${escapeHtml(v.seatingLabel)}</div>
              </div>
              <div class="text-right shrink-0">
                <div class="font-display text-xl font-extrabold text-navy-900 tabular-nums">₹${escapeHtml(fare.rateInfo.rate)}<span class="text-xs font-medium text-muted">/km</span></div>
                <div class="text-[11px] text-muted">${escapeHtml(fare.rateInfo.acText ? fare.rateInfo.acText : 'AC · Min. 300 km/day')}</div>
              </div>
            </div>

            ${v.outstationMode === 'dual' ? `
              <div class="mt-3 grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
                <button type="button" data-out-ac-v="${escapeHtml(v.id)}" data-out-ac-val="non_ac" class="out-ac-btn py-1.5 rounded text-xs font-semibold transition-colors ${acPref === 'non_ac' ? 'bg-navy-900 text-white' : 'text-navy-900 hover:bg-white'}">Non-AC (₹${escapeHtml(v.outstationNonAc)})</button>
                <button type="button" data-out-ac-v="${escapeHtml(v.id)}" data-out-ac-val="ac" class="out-ac-btn py-1.5 rounded text-xs font-semibold transition-colors ${acPref === 'ac' ? 'bg-navy-900 text-white' : 'text-navy-900 hover:bg-white'}">AC (₹${escapeHtml(v.outstationAc)})</button>
              </div>
            ` : v.outstationMode === 'ac_only' ? `
              <div class="mt-2.5 text-xs text-ink font-medium">AC tariff only &middot; Min. 300 km/day</div>
            ` : `
              <div class="mt-2.5 text-xs text-ink font-medium">All AC &middot; Min. 300 km/day billing</div>
            `}

            <p class="mt-2.5 pt-2.5 border-t border-slate-100 text-xs text-muted leading-snug">
              Min. daily base: <strong class="text-ink">${escapeHtml(fmtINR(fare.total))}/day</strong> &middot; Tolls, parking &amp; batta extra
            </p>
          </div>

          <button type="button" data-out-book-v="${escapeHtml(v.id)}" class="out-book-btn w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs sm:text-sm transition-colors">
            Book Now ${ARROW_RIGHT_GOLD}
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function renderFleetGridHtml(fleetCat = 'all') {
  const items = fleetCat === 'all' ? VEHICLES : VEHICLES.filter(v => v.category === fleetCat);
  return items.map(v => {
    const showRightSeat = v.category === 'cars' && !/\bseater\b/i.test(v.name);
    return `
    <article class="group bg-white rounded-md border border-slate-200/80 overflow-hidden flex flex-col">
      <div class="aspect-[16/10] bg-slate-100 overflow-hidden">
        <img src="${escapeHtml(v.fleetImage || v.image)}" alt="${escapeHtml(v.alt)}" width="720" height="450" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
      </div>
      <div class="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="font-display text-sm sm:text-base font-bold text-navy-900">${escapeHtml(v.name)}</h3>
            ${showRightSeat ? `<span class="text-[11px] font-semibold text-gold-600 shrink-0">${escapeHtml(v.seatingLabel)}</span>` : ''}
          </div>
          <p class="text-xs text-muted mt-1 leading-snug">${escapeHtml(v.useCase)}</p>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80">
          <button type="button" data-fl-rates="${escapeHtml(v.category)}" class="fl-rates-btn py-1.5 px-2 rounded bg-white hover:border-navy-900 text-navy-900 border border-slate-300 text-xs font-semibold transition-colors">View Rates</button>
          <button type="button" data-fl-book="${escapeHtml(v.id)}" class="fl-book-btn py-1.5 px-2 rounded bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors">Book Now</button>
        </div>
      </div>
    </article>
  `;
  }).join('');
}

const FLEET_CATEGORIES = [
  { id: 'cars', title: 'Cars & SUVs', subtitle: '5–8 Seater · Sedan, Ertiga & Crysta', count: '3 Vehicles', image: '/assets/images/fleet-innova-crysta.webp', width: 960, height: 600, alt: 'Pearl white Toyota Innova Crysta representing Cars and SUVs fleet' },
  { id: 'tempo', title: 'Tempo Travellers', subtitle: '12 & 16 Seater · AC & Non-AC', count: '2 Vehicles', image: '/assets/images/loc-tempo-16.webp', width: 720, height: 450, alt: 'White 16-seater Tempo Traveller representing group Tempo fleet' },
  { id: 'urbania', title: 'Force Urbania', subtitle: '12 & 15 Seater · Luxury AC Vans', count: '2 Vehicles', image: '/assets/images/fleet-urbania-12.webp', width: 720, height: 450, alt: 'Metallic grey 12-seater Force Urbania representing luxury van fleet' },
  { id: 'buses', title: 'Charter Buses', subtitle: '22–50 Seater · Weddings & Events', count: '4 Vehicles', image: '/assets/images/loc-bus-50.webp', width: 720, height: 450, alt: 'Modern white 50-seater charter coach representing bus fleet' }
];

function renderFleetCategoriesHtml() {
  return FLEET_CATEGORIES.map(c => `
    <button type="button" data-fleet-cat-jump="${escapeHtml(c.id)}" class="fleet-cat-card group text-left">
      <div class="fleet-cat-media">
        <img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.alt)}" width="${c.width}" height="${c.height}" loading="eager" decoding="async" class="w-full h-full object-cover img-zoom" />
        <span class="fleet-cat-count">${escapeHtml(c.count)}</span>
      </div>
      <div class="fleet-cat-body">
        <div class="font-display font-bold text-navy-900 text-sm sm:text-base leading-tight">${escapeHtml(c.title)}</div>
        <div class="text-[11px] sm:text-xs text-muted mt-1 leading-snug">${escapeHtml(c.subtitle)}</div>
        <div class="fleet-cat-cta mt-2.5 text-[11px] sm:text-xs font-semibold text-navy-900 inline-flex items-center gap-1">
          <span>View Rates</span>
          ${ARROW_RIGHT_CURRENT}
        </div>
      </div>
    </button>
  `).join('');
}

function getCircularOrbitPos(idx, activeIdx, len) {
  let diff = ((idx - activeIdx) % len + len) % len;
  if (diff > len / 2) diff -= len;
  return diff;
}

function renderPackagesTabsHtml(activeIndex = 0) {
  const len = PACKAGES_DATA.length || 1;
  const safeActive = ((Number(activeIndex) % len) + len) % len;
  return PACKAGES_DATA.map((p, i) => {
    const on = i === safeActive;
    return `
      <button type="button" role="tab" aria-selected="${on ? 'true' : 'false'}" tabindex="${on ? '0' : '-1'}" data-pkg-tab-idx="${i}" class="pkg-tab ${on ? 'is-active' : ''}">
        <span>${escapeHtml(p.name)}</span>
      </button>
    `;
  }).join('');
}

function renderPackageDetailsHtml(pkg = PACKAGES_DATA[0], selectedTripId = null, selectedVehicleId = null) {
  if (!pkg) return '';
  const trip = pkg.trips.find(t => t.id === selectedTripId) || pkg.trips[0];
  const activeRate = trip.rates.find(r => r.vehicleId === selectedVehicleId) || trip.rates[0];
  const isSplit = pkg.trips.length > 1;

  const tripsHtml = isSplit
    ? `<div class="grid grid-cols-2 gap-2.5">${pkg.trips.map(t => `
        <div class="rounded-lg border border-slate-200 bg-slate-50/75 p-2.5 sm:p-3 space-y-2">
          <div class="text-[11px] sm:text-xs font-extrabold text-navy-900 uppercase tracking-wide pb-1.5 border-b border-slate-200">${escapeHtml(t.label)}</div>
          <div class="space-y-1.5">
            ${t.rates.map(r => {
              const on = trip.id === t.id && activeRate.vehicleId === r.vehicleId;
              return `<button type="button" data-pkg-rate-trip="${escapeHtml(t.id)}" data-pkg-rate-vehicle="${escapeHtml(r.vehicleId)}" class="w-full flex items-center justify-between px-2.5 py-2 rounded-md border text-left transition-colors ${on ? 'bg-navy-900 text-white border-navy-900 shadow-sm' : 'bg-white text-navy-900 border-slate-200 hover:border-navy-900'}">
                <div class="min-w-0 pr-1">
                  <div class="text-xs font-bold leading-tight truncate">${escapeHtml(r.vehicle)}</div>
                  <div class="text-[10px] ${on ? 'text-slate-300' : 'text-muted'}">${escapeHtml(r.seats)}</div>
                </div>
                <div class="font-display text-xs sm:text-sm font-extrabold tabular-nums shrink-0 ${on ? 'text-gold-400' : 'text-navy-900'}">₹${escapeHtml(r.price.toLocaleString('en-IN'))}/-</div>
              </button>`;
            }).join('')}
          </div>
        </div>
      `).join('')}</div>`
    : `<div class="space-y-2">${pkg.itinerary ? `
        <div class="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
          <div class="text-[10px] font-bold uppercase tracking-wider text-navy-900 mb-1.5">7 Sightseeing Places Covered</div>
          <div class="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] sm:text-xs text-slate-700">
            ${pkg.itinerary.map(spot => `<div>${escapeHtml(spot)}</div>`).join('')}
          </div>
        </div>
      ` : `<div class="text-xs font-bold uppercase tracking-wider text-muted">${escapeHtml(trip.label)}</div>`}
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
        ${trip.rates.map(r => {
          const on = activeRate.vehicleId === r.vehicleId;
          return `<button type="button" data-pkg-rate-trip="${escapeHtml(trip.id)}" data-pkg-rate-vehicle="${escapeHtml(r.vehicleId)}" class="flex sm:flex-col items-center sm:items-start justify-between gap-1 px-3 py-2.5 rounded-lg border text-left transition-colors ${on ? 'bg-navy-900 text-white border-navy-900 shadow-sm' : 'bg-white text-navy-900 border-slate-200 hover:border-navy-900'}">
            <div>
              <div class="text-xs font-bold leading-tight">${escapeHtml(r.vehicle)}</div>
              <div class="text-[10px] ${on ? 'text-slate-300' : 'text-muted'}">${escapeHtml(r.seats)}</div>
            </div>
            <div class="font-display text-sm sm:text-base font-extrabold tabular-nums ${on ? 'text-gold-400' : 'text-navy-900'}">₹${escapeHtml(r.price.toLocaleString('en-IN'))}/-</div>
          </button>`;
        }).join('')}
      </div></div>`;

  return `
    <div class="pkg-detail-panel bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3.5">
      <div class="flex items-start justify-between gap-3">
        <div>
          <span class="inline-block text-[10px] font-bold uppercase tracking-widest text-gold-600 mb-0.5">${escapeHtml(pkg.region)}</span>
          <h3 class="font-display text-xl sm:text-2xl font-extrabold text-navy-900 leading-tight">${escapeHtml(pkg.name)}</h3>
          <p class="text-xs sm:text-sm text-muted mt-0.5">${escapeHtml(pkg.desc)}</p>
        </div>
        <div class="text-right shrink-0">
          <div class="text-[10px] font-semibold uppercase tracking-wider text-muted">${escapeHtml(activeRate.vehicle)}</div>
          <div class="font-display text-lg sm:text-xl font-extrabold text-navy-900 tabular-nums">₹${escapeHtml(activeRate.price.toLocaleString('en-IN'))}/-</div>
        </div>
      </div>

      ${tripsHtml}

      <div class="pt-3 border-t border-slate-200 space-y-2.5">
        <div class="text-xs text-muted">
          <span>${escapeHtml(pkg.note)}</span>
        </div>
        <button type="button" id="pkg-left-book-btn" data-pkg-id="${escapeHtml(pkg.id)}" data-pkg-trip="${escapeHtml(trip.id)}" data-pkg-vehicle="${escapeHtml(activeRate.vehicleId)}" class="pkg-enq-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-navy-900 hover:bg-navy-800 text-white font-bold text-xs sm:text-sm transition-colors">
          <span>Book ${escapeHtml(pkg.name)} &mdash; ${escapeHtml(activeRate.vehicle)} (₹${escapeHtml(activeRate.price.toLocaleString('en-IN'))}/-)</span>
          ${ARROW_RIGHT_GOLD}
        </button>
      </div>
    </div>
  `;
}

function renderPackagesGridHtml(_regionOrIdx = 0, activeIndex = 0) {
  const idxVal = typeof _regionOrIdx === 'number' ? _regionOrIdx : activeIndex;
  const items = PACKAGES_DATA;
  const len = items.length || 1;
  const safeActive = ((Number(idxVal) % len) + len) % len;
  return '<div class="pkg-deck-orbit-ring" aria-hidden="true"></div>' + items.map((p, idx) => {
    const orbit = getCircularOrbitPos(idx, safeActive, len);
    return `
      <article class="pkg-deck-card" data-orbit="${orbit}" data-pkg-idx="${idx}" data-pkg-id="${escapeHtml(p.id)}" aria-hidden="${orbit === 0 ? 'false' : 'true'}">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.alt)}" width="560" height="360" loading="eager" fetchpriority="low" decoding="async" />
        <div class="pkg-deck-scrim"></div>
        <div class="pkg-deck-bottom">
          <div class="font-display text-base sm:text-xl font-extrabold tracking-tight leading-tight text-white">${escapeHtml(p.name)}</div>
          <p class="pkg-deck-desc text-xs mt-1 line-clamp-2 leading-snug text-slate-200">${escapeHtml(p.subtitle || p.desc)}</p>
        </div>
      </article>
    `;
  }).join('');
}

function renderOutstationToursStripHtml(cat = 'all') {
  const list = cat === 'all' ? OUTSTATION_TOURS_DATA : OUTSTATION_TOURS_DATA.filter(d => d.cat === cat);
  const renderCard = (item, isDup = false) => `
    <button type="button" data-out11-id="${escapeHtml(item.id)}"${isDup ? ' tabindex="-1" aria-hidden="true"' : ''} class="pkg-out11-card group">
      <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.alt)}" width="560" height="360" loading="eager" fetchpriority="low" decoding="async" />
      <div class="pkg-out11-scrim"></div>
      <div class="absolute inset-x-0 bottom-0 p-2.5 z-[2]">
        <div class="font-display text-xs sm:text-sm font-bold text-white leading-tight drop-shadow-sm">${escapeHtml(item.name)}</div>
        <div class="pkg-out11-state text-[10px] font-medium text-slate-300 mt-0.5">${escapeHtml(item.state)}</div>
      </div>
    </button>
  `;
  return list.map(d => renderCard(d, false)).join('') + list.map(d => renderCard(d, true)).join('');
}

function renderFaqsHtml(openFaqIndex = null, items = FAQ_DATA) {
  return items.map((item, idx) => {
    const isOpen = openFaqIndex === idx;
    return `
      <div class="faq-item" data-open="${isOpen}">
        <button type="button" data-faq-idx="${idx}" aria-expanded="${isOpen}" aria-controls="faq-panel-${idx}" class="faq-toggle-btn w-full py-3.5 text-left flex items-center justify-between gap-4 font-display font-bold text-navy-900 text-sm sm:text-base hover:text-gold-600 transition-colors">
          <span>${escapeHtml(item.q)}</span>
          <span class="faq-plus-icon" aria-hidden="true"></span>
        </button>
        <div id="faq-panel-${idx}" class="faq-body">
          <div class="faq-inner">
            <p class="pb-3.5 text-xs sm:text-sm text-muted leading-relaxed">${escapeHtml(item.a)}</p>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

export {
  escapeHtml,
  renderLocalGridHtml,
  renderOutstationGridHtml,
  renderFleetGridHtml,
  renderFleetCategoriesHtml,
  renderPackagesTabsHtml,
  renderPackageDetailsHtml,
  renderPackagesGridHtml,
  renderOutstationToursStripHtml,
  renderFaqsHtml
};
