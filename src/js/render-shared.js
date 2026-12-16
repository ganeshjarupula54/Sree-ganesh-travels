import { VEHICLES, PACKAGES_DATA, FAQ_DATA } from './data.js';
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
                <select id="local-pkg-sel-${escapeHtml(v.id)}" data-local-pkg-vehicle="${escapeHtml(v.id)}" class="local-card-pkg-sel w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs sm:text-sm font-medium text-ink focus:outline-none focus:ring-2 focus:ring-gold-500">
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
  return items.map(v => `
    <article class="group bg-white rounded-md border border-slate-200/80 overflow-hidden flex flex-col">
      <div class="aspect-[16/10] bg-slate-100 overflow-hidden">
        <img src="${escapeHtml(v.fleetImage || v.image)}" alt="${escapeHtml(v.alt)}" width="720" height="450" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
      </div>
      <div class="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="font-display text-sm sm:text-base font-bold text-navy-900">${escapeHtml(v.name)}</h3>
            <span class="text-[11px] font-semibold text-gold-600 shrink-0">${escapeHtml(v.seatingLabel)}</span>
          </div>
          <p class="text-xs text-muted mt-1 leading-snug">${escapeHtml(v.useCase)}</p>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/80">
          <button type="button" data-fl-rates="${escapeHtml(v.category)}" class="fl-rates-btn py-1.5 px-2 rounded bg-white hover:border-navy-900 text-navy-900 border border-slate-300 text-xs font-semibold transition-colors">View Rates</button>
          <button type="button" data-fl-book="${escapeHtml(v.id)}" class="fl-book-btn py-1.5 px-2 rounded bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition-colors">Book Now</button>
        </div>
      </div>
    </article>
  `).join('');
}

function renderPackagesGridHtml(pkgRegion = 'all') {
  const items = pkgRegion === 'all' ? PACKAGES_DATA : PACKAGES_DATA.filter(p => p.region === pkgRegion);
  return items.map(p => `
    <article class="group flex flex-col bg-white rounded-md border border-slate-200/80 overflow-hidden p-2.5">
      <div class="relative aspect-[4/3] rounded overflow-hidden bg-slate-200">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.alt)}" width="720" height="540" loading="lazy" decoding="async" class="w-full h-full object-cover img-zoom" />
        <div class="tour-scrim absolute inset-0"></div>
        <div class="absolute inset-x-0 bottom-0 p-3 text-white">
          <div class="text-[10px] font-semibold tracking-wide text-gold-500">${escapeHtml(p.region)}</div>
          <h3 class="font-display text-base font-bold leading-tight">${escapeHtml(p.name)}</h3>
        </div>
      </div>
      <div class="pt-2.5 flex-1 flex flex-col justify-between gap-2">
        <p class="text-xs text-muted leading-snug">${escapeHtml(p.desc)}</p>
        <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80">
          <span class="text-[11px] font-medium text-muted">Custom quote</span>
          <button type="button" data-pkg-id="${escapeHtml(p.id)}" class="pkg-enq-btn inline-flex items-center gap-1 text-xs font-bold text-navy-900 hover:text-gold-600 transition-colors">
            Plan Trip ${ARROW_RIGHT_CURRENT}
          </button>
        </div>
      </div>
    </article>
  `).join('');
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
  renderPackagesGridHtml,
  renderFaqsHtml
};
