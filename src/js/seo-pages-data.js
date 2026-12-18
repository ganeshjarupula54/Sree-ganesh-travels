import { VEHICLES, PACKAGES_DATA, state as defaultState } from './data.js';
import { fmtINR, calculateFare } from './pricing.js';
import {
  escapeHtml,
  renderLocalGridHtml,
  renderOutstationGridHtml,
  renderFaqsHtml
} from './render-shared.js';

function byId(id) {
  return VEHICLES.find(v => v.id === id);
}

function getVehicleOutstationRateLabel(v) {
  if (v.outstationMode === 'dual') {
    return `Non-AC ₹${v.outstationNonAc}/km · AC ₹${v.outstationAc}/km`;
  }
  if (v.outstationMode === 'ac_only') {
    return `AC only ₹${v.outstationAc}/km`;
  }
  return `AC ₹${v.outstationRate}/km`;
}

function renderLocalCarsMatrixHtml() {
  const cars = ['sedan', 'ertiga', 'crysta'].map(byId).filter(Boolean);
  const pkgIds = cars[0].localPackages.map(p => p.id);
  return `
    <div class="overflow-x-auto border border-slate-200 rounded-lg bg-white shadow-sm">
      <table class="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
        <thead class="bg-navy-900 text-white">
          <tr>
            <th class="px-4 py-3 font-semibold">Local Slab</th>
            ${cars.map(c => `<th class="px-4 py-3 font-semibold text-right">${escapeHtml(c.name)} (${escapeHtml(c.seatingLabel)})</th>`).join('')}
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          ${pkgIds.map(pid => {
            const label = cars[0].localPackages.find(p => p.id === pid).label;
            return `
              <tr class="hover:bg-slate-50">
                <td class="px-4 py-3 font-medium text-navy-900">${escapeHtml(label)}</td>
                ${cars.map(c => {
                  const p = c.localPackages.find(x => x.id === pid);
                  return `<td class="px-4 py-3 text-right font-semibold text-navy-900">${escapeHtml(fmtINR(p.price))}</td>`;
                }).join('')}
              </tr>
            `;
          }).join('')}
          <tr class="bg-slate-50">
            <td class="px-4 py-3 font-medium text-muted">Extra KM Rate</td>
            ${cars.map(c => `<td class="px-4 py-3 text-right font-semibold text-navy-900">₹${escapeHtml(c.extraKm)}/km</td>`).join('')}
          </tr>
          <tr class="bg-slate-50">
            <td class="px-4 py-3 font-medium text-muted">Extra Hour Rate</td>
            ${cars.map(c => `<td class="px-4 py-3 text-right font-semibold text-navy-900">₹${escapeHtml(c.extraHr)}/hr</td>`).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderVehicleSubsetTableHtml(vehicleIds, mode = 'full') {
  const rows = vehicleIds.map(byId).filter(Boolean);
  return `
    <div class="overflow-x-auto border border-slate-200 rounded-lg bg-white shadow-sm">
      <table class="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
        <thead class="bg-navy-900 text-white">
          <tr>
            <th class="px-4 py-3 font-semibold">Vehicle &amp; Capacity</th>
            <th class="px-4 py-3 font-semibold text-right">Local Base</th>
            <th class="px-4 py-3 font-semibold text-right">Extra Usage</th>
            ${mode === 'outstation_split'
              ? '<th class="px-4 py-3 font-semibold text-right">Outstation Non-AC</th><th class="px-4 py-3 font-semibold text-right">Outstation with AC</th><th class="px-4 py-3 font-semibold text-right">Min. 300 Km/Day Base</th>'
              : '<th class="px-4 py-3 font-semibold text-right">Outstation (Min. 300 Km/Day)</th>'}
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          ${rows.map(v => {
            const baseLocal = v.localPackages[0];
            const extraTxt = v.extraKm !== null
              ? `₹${v.extraKm}/km${v.extraHr !== null ? ` · ₹${v.extraHr}/hr` : ' (hr on enquiry)'}`
              : 'Subject to enquiry';
            const fareAc = calculateFare({ tripType: 'outstation', vehicleId: v.id, acPref: 'ac', days: 1, estKm: '' });
            const nonAcCell = v.outstationMode === 'dual' ? `₹${escapeHtml(v.outstationNonAc)}/km` : (v.outstationMode === 'ac_only' ? 'AC only' : 'All AC');
            const acCell = v.outstationMode === 'single' ? `₹${escapeHtml(v.outstationRate)}/km` : `₹${escapeHtml(v.outstationAc)}/km`;
            return `
              <tr class="hover:bg-slate-50">
                <td class="px-4 py-3">
                  <div class="font-semibold text-navy-900">${escapeHtml(v.name)}</div>
                  <div class="text-xs text-muted">${escapeHtml(v.seatingLabel)}</div>
                </td>
                <td class="px-4 py-3 text-right">
                  <div class="font-semibold text-navy-900">${escapeHtml(fmtINR(baseLocal.price))}</div>
                  <div class="text-[11px] text-muted">${escapeHtml(baseLocal.label)}</div>
                </td>
                <td class="px-4 py-3 text-right text-xs text-ink">${escapeHtml(extraTxt)}</td>
                ${mode === 'outstation_split'
                  ? `<td class="px-4 py-3 text-right font-medium text-ink">${nonAcCell}</td><td class="px-4 py-3 text-right font-semibold text-navy-900">${acCell}</td><td class="px-4 py-3 text-right font-semibold text-navy-900">${escapeHtml(fmtINR(fareAc.total))}</td>`
                  : `<td class="px-4 py-3 text-right font-semibold text-navy-900">${escapeHtml(getVehicleOutstationRateLabel(v))}</td>`}
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderInteractiveVehicleCardsSection(cardConfig) {
  if (!cardConfig) return '';
  const { gridMode, vehicleIds, heading, sub } = cardConfig;
  const idAttr = gridMode === 'outstation' ? 'outstation-grid' : 'local-grid';
  const cardsHtml = gridMode === 'outstation'
    ? renderOutstationGridHtml('all', defaultState.outSelectedAc, vehicleIds)
    : renderLocalGridHtml('all', defaultState.localSelectedPkg, vehicleIds);
  const colsClass = vehicleIds.length <= 2
    ? 'grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-4xl'
    : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4';

  return `
    <div class="space-y-4">
      <div>
        <h3 class="font-display text-lg sm:text-xl font-extrabold text-navy-900">${escapeHtml(heading)}</h3>
        <p class="text-xs sm:text-sm text-muted mt-0.5">${escapeHtml(sub)}</p>
      </div>
      <div id="${idAttr}" data-ssr="1" data-filter-ids="${escapeHtml(vehicleIds.join(','))}" class="${colsClass}">
        ${cardsHtml}
      </div>
    </div>
  `;
}

function renderSingleVehicleDetailHtml(vehicleId) {
  const v = byId(vehicleId);
  if (!v) return '';
  const fareOut = calculateFare({ tripType: 'outstation', vehicleId: v.id, acPref: 'ac', days: 1, estKm: '' });
  return `
    <div class="space-y-8">
      <div class="grid lg:grid-cols-12 gap-6 items-start">
        <div class="min-w-0 lg:col-span-5">
          <div id="local-grid" data-ssr="1" data-filter-ids="${escapeHtml(vehicleId)}">
            ${renderLocalGridHtml('all', defaultState.localSelectedPkg, [vehicleId])}
          </div>
        </div>

        <div class="min-w-0 lg:col-span-7 space-y-5">
          <div class="overflow-x-auto border border-slate-200 rounded-lg bg-white shadow-sm">
            <div class="px-4 py-3 bg-navy-900 text-white flex items-center justify-between gap-2">
              <h3 class="font-display font-bold text-sm sm:text-base">${escapeHtml(v.name)} All 5 Local Slabs</h3>
              <span class="text-xs text-gold-500 font-semibold">${escapeHtml(v.seatingLabel)}</span>
            </div>
            <table class="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
              <thead class="bg-slate-50 text-navy-900 border-b border-slate-200">
                <tr>
                  <th class="px-4 py-2.5 font-semibold">Package Duration &amp; Distance</th>
                  <th class="px-4 py-2.5 font-semibold text-right">Base Tariff</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                ${v.localPackages.map(p => `
                  <tr class="hover:bg-slate-50">
                    <td class="px-4 py-2.5 font-medium text-ink">${escapeHtml(p.label)}</td>
                    <td class="px-4 py-2.5 text-right font-bold text-navy-900">${escapeHtml(fmtINR(p.price))}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
            <div class="px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-muted">
              Extra km: ₹${escapeHtml(v.extraKm)}/km &middot; Extra hr: ₹${escapeHtml(v.extraHr)}/hr.
            </div>
          </div>

          <div class="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-3">
            <div class="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <h3 class="font-display font-bold text-base text-navy-900">${escapeHtml(v.name)} Outstation Tariff</h3>
                <p class="text-xs text-muted mt-0.5">Highway &amp; multi-day chauffeur service from Hyderabad</p>
              </div>
              <span class="font-display text-xl font-extrabold text-navy-900 tabular-nums">₹${escapeHtml(v.outstationRate)}<span class="text-xs font-medium text-muted">/km</span></span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
              <div class="bg-slate-50 rounded-md p-3 border border-slate-200/80">
                <div class="text-muted text-[11px]">Cabin Type</div>
                <div class="font-semibold text-navy-900 mt-0.5">AC Vehicle</div>
              </div>
              <div class="bg-slate-50 rounded-md p-3 border border-slate-200/80">
                <div class="text-muted text-[11px]">Minimum Daily Rule</div>
                <div class="font-semibold text-navy-900 mt-0.5">300 Km / Day</div>
              </div>
              <div class="bg-slate-50 rounded-md p-3 border border-slate-200/80">
                <div class="text-muted text-[11px]">1-Day Base (300 Km)</div>
                <div class="font-bold text-navy-900 mt-0.5 tabular-nums">${escapeHtml(fmtINR(fareOut.total))}</div>
              </div>
            </div>
            <p class="text-xs text-muted leading-relaxed">
              Tolls, border tax, parking &amp; driver batta are additional. Seating is advertised as ${escapeHtml(v.seatingLabel)}; luggage &amp; passenger comfort confirmation is shared directly on WhatsApp.
            </p>
          </div>
        </div>
      </div>
    </div>
  `;
}

const CARS_POSTER_NOTE = {
  point1Title: '(i) Cars Local Extra Charges:',
  point1Text: 'Extra km: Sedan ₹15, Ertiga (SUV) ₹20, Innova Crysta ₹25 · Extra hr: Sedan ₹150, Ertiga (SUV) ₹200, Crysta ₹300.',
  point2Title: '(ii) Cars Outstation (Min. 300 Km/Day):',
  point2Text: 'Sedan ₹14/km, Ertiga ₹18/km, Innova Crysta ₹25/km (AC) · Tolls, border tax, parking & driver batta are additional.'
};

const TEMPO_BUS_POSTER_NOTE = {
  point1Title: '(i) Tempo, Urbania & Bus Local (Min. 8 Hrs/80 Km):',
  point1Text: 'Extra km: 12S ₹30, 16S ₹35, 22S ₹45, 28S ₹50, 40S ₹60, 50S ₹65 (Urbania extra km/hr on enquiry).',
  point2Title: '(ii) Tempo, Urbania & Bus Outstation (Min. 300 Km/Day):',
  point2Text: 'Non-AC / with AC: 12S ₹28/₹30, 16S ₹33/₹35, 22S ₹43/₹45, 28S ₹45/₹50, 40S ₹55/₹60, 50S ₹60/₹65/km; 12S/15S Urbania ₹40/₹45 (with AC) · Tolls, border tax, parking & driver allowance apply additionally for both Local & Outstation.'
};

const SEO_SERVICE_PAGES = [
  {
    slug: 'local-car-rental-hyderabad',
    shortLabel: 'Local Car Rental Hyderabad',
    title: 'Local Car Rental in Hyderabad | Hourly Packages & Fleet — Sree Ganesh Travels',
    metaDescription: 'Book local car rental in Hyderabad from 4 Hrs / 40 Km to 12 Hrs / 120 Km for Sedan, Ertiga and Innova Crysta, plus 8 Hrs / 80 Km Tempo Traveller, Urbania and Buses from Sree Ganesh Travels.',
    eyebrow: 'Hyderabad Hourly City Packages',
    h1: 'Local Car Rental in Hyderabad',
    heroBadge: 'Starts ₹1,599 · 4 Hrs / 40 Km',
    heroWidth: 720,
    heroHeight: 450,
    lead: 'Chauffeur-driven city packages from 4 Hrs / 40 Km up to 12 Hrs / 120 Km for meetings, family errands, hospital visits, airport runs and city sightseeing across Hyderabad.',
    heroImage: '/assets/images/fleet-sedan.webp',
    heroAlt: 'White Ford Aspire executive sedan available for hourly local car rental in Hyderabad',
    bookingDefaults: { trip: 'local', cat: 'cars', vehicle: 'sedan', localPkg: '8h80k' },
    roadNote: CARS_POSTER_NOTE,
    tariffHeading: 'Hyderabad Local Car & Group Rental Tariffs',
    tariffSub: 'Compare package slabs interactively on any vehicle card or check the complete verified city tariff schedule below.',
    renderTariffHtml: () => `
      <div class="space-y-8">
        ${renderInteractiveVehicleCardsSection({
          gridMode: 'local',
          vehicleIds: ['sedan', 'ertiga', 'crysta'],
          heading: 'Choose Your Car or SUV Package',
          sub: 'Select 4 Hrs / 40 Km up to 12 Hrs / 120 Km and tap Book Now to pre-fill your live fare below.'
        })}
        <div class="space-y-3">
          <h3 class="font-display text-lg font-bold text-navy-900">Complete Car Local Package Matrix</h3>
          ${renderLocalCarsMatrixHtml()}
        </div>
        <div class="space-y-3">
          <h3 class="font-display text-lg font-bold text-navy-900">Local Group Fleet (Minimum 8 Hrs / 80 Km Package)</h3>
          ${renderVehicleSubsetTableHtml(['tempo_12', 'tempo_16', 'urbania_12', 'urbania_15', 'bus_22', 'bus_28', 'bus_40', 'bus_50'], 'full')}
        </div>
      </div>
    `,
    highlightsTitle: 'When Customers Choose Local Hourly Rentals',
    highlights: [
      { title: 'Short 4h–6h Business Errands', body: '4 Hrs / 40 Km and 6 Hrs / 60 Km packages suit Gachibowli, Financial District, Hitec City, Madhapur, Banjara Hills and Jubilee Hills office visits or shopping trips.' },
      { title: 'Full-Day 8h–12h Hyderabad Tours', body: '8 Hrs / 80 Km to 12 Hrs / 120 Km slabs cover Charminar, Golconda Fort, Ramoji Film City, Wonderla, corporate delegations and wedding errands.' },
      { title: 'Transparent Extra Km & Hour Rules', body: 'Extra km charges (₹15/km Sedan, ₹20/km Ertiga, ₹25/km Crysta; ₹30–₹65/km on Tempo & Buses) apply strictly beyond your selected package.' },
      { title: 'GST Tax Invoices Available', body: 'GST bills (GSTIN: 36CNRPG1515J1ZV) are available for corporate and office expense claims upon request in the booking calculator below.' }
    ],
    relatedSlugs: ['outstation-cabs-hyderabad', 'innova-crysta-rental-hyderabad', 'car-rental-nallagandla'],
    faqs: [
      {
        q: 'Which local rental packages are offered for Hyderabad cars?',
        a: 'Sedan (5 Seater), Ertiga (7 Seater) and Innova Crysta (8 Seater) are offered in five slabs: 4 Hrs / 40 Km, 6 Hrs / 60 Km, 8 Hrs / 80 Km, 10 Hrs / 100 Km and 12 Hrs / 120 Km.'
      },
      {
        q: 'How are extra hours and kilometres billed in Hyderabad local packages?',
        a: 'Beyond your selected package limits, extra kilometres are billed at ₹15/km (Sedan), ₹20/km (Ertiga) or ₹25/km (Innova Crysta), and extra hours at ₹150/hr, ₹200/hr or ₹300/hr respectively.'
      },
      {
        q: 'Are tolls and parking charges included in the local package price?',
        a: 'No. Applicable parking, tolls and driver food allowance (tempo, Urbania and buses) are additional to the base package fare.'
      },
      {
        q: 'Can I book a Force Urbania or Tempo Traveller for a full day in Hyderabad?',
        a: 'Yes. 12 Seater Tempo, 16 Seater Tempo, 12/15 Seater Urbania and 22–50 Seater Buses start from an 8 Hrs / 80 Km local city package.'
      }
    ]
  },
  {
    slug: 'outstation-cabs-hyderabad',
    shortLabel: 'Outstation Cabs Hyderabad',
    title: 'Outstation Cabs in Hyderabad | Highway & Multi-Day Tariffs — Sree Ganesh Travels',
    metaDescription: 'Outstation cab rental from Hyderabad across Sedan, Ertiga, Innova Crysta, 12–16 Seater Tempo Travellers, Urbania and 22–50 Seater Buses with minimum 300 km/day billing.',
    eyebrow: 'Highway & Multi-Day Chauffeur Travel',
    h1: 'Outstation Cabs & Group Fleet from Hyderabad',
    heroBadge: 'From ₹14/km · Min. 300 Km/Day',
    heroWidth: 960,
    heroHeight: 600,
    lead: 'Per-kilometre outstation tariffs with minimum 300 km per calendar day billing across Telangana, Andhra Pradesh, Karnataka, Maharashtra and pan-South India routes.',
    heroImage: '/assets/images/fleet-ertiga.webp',
    heroAlt: 'White 7-seater Maruti Ertiga highway cab ready for outstation trips from Hyderabad',
    bookingDefaults: { trip: 'outstation', cat: 'all', vehicle: 'ertiga' },
    roadNote: TEMPO_BUS_POSTER_NOTE,
    tariffHeading: 'Outstation Per-Kilometre Fleet Tariffs (Min. 300 Km / Day)',
    tariffSub: 'Compare Cars, Tempo Travellers, Force Urbania and Buses live below—toggle AC / Non-AC on group vehicles.',
    renderTariffHtml: () => `
      <div class="space-y-8">
        ${renderInteractiveVehicleCardsSection({
          gridMode: 'outstation',
          vehicleIds: ['sedan', 'ertiga', 'crysta', 'tempo_12', 'urbania_12', 'bus_22'],
          heading: 'Popular Outstation Vehicles from Hyderabad',
          sub: 'Check per-km tariff and 1-day (300 km) minimum base estimate, then click Book Now to customize your dates.'
        })}
        <div class="space-y-3">
          <h3 class="font-display text-lg font-bold text-navy-900">All 11 Vehicles Outstation Rate Matrix (Min. 300 Km/Day)</h3>
          ${renderVehicleSubsetTableHtml(VEHICLES.map(v => v.id), 'outstation_split')}
        </div>
      </div>
    `,
    highlightsTitle: 'Outstation Billing Rules & Popular Trips',
    highlights: [
      { title: '300 Km/Day Minimum Rule', body: 'Every outstation vehicle bills at least 300 km per travel day. Longer trips bill estimated highway km × your chosen vehicle’s per-km tariff.' },
      { title: 'Srisailam & Yadagirigutta Departures', body: 'Popular weekend temple and family routes from Hyderabad include Srisailam Mallikarjuna Temple and Yadagirigutta Sri Lakshmi Narasimha Swamy Temple.' },
      { title: 'Clear Highway Additions', body: 'Highway tolls, state border taxes, parking fees and daily driver allowance (batta) are additional and clarified transparently before dispatch.' },
      { title: 'AC & Non-AC Group Flexibility', body: 'All Cars and Force Urbania vans operate as AC vehicles, while Tempo Travellers and Buses offer both Non-AC and with AC per-km options.' }
    ],
    relatedSlugs: ['local-car-rental-hyderabad', 'tempo-traveller-rental-hyderabad', 'innova-crysta-rental-hyderabad'],
    faqs: [
      {
        q: 'How does the 300 km per day minimum outstation billing work?',
        a: 'Each calendar travel day carries a minimum billable distance of 300 km. For example, a 2-day outstation trip has a minimum billable distance of 600 km multiplied by your chosen vehicle per-km rate.'
      },
      {
        q: 'Can I choose between AC and Non-AC for Tempo Travellers and Buses?',
        a: 'Yes. 12 & 16 Seater Tempo Travellers and 22, 28, 40 & 50 Seater Buses offer both Non-AC and AC outstation tariffs. Cars and Urbania vans are offered with AC.'
      },
      {
        q: 'Are inter-state permit fees and driver batta included in outstation per-km rates?',
        a: 'No. Highway tolls, state border taxes, parking fees and daily driver allowance (batta) are additional and clarified on WhatsApp before confirming your trip.'
      },
      {
        q: 'How is the final outstation fare confirmed?',
        a: 'Use the calculator below to view your base estimate and send your itinerary via WhatsApp. Sree Ganesh Travels verifies availability and shares your final quote directly.'
      }
    ]
  },
  {
    slug: 'innova-crysta-rental-hyderabad',
    shortLabel: 'Innova Crysta Rental',
    title: 'Innova Crysta Rental in Hyderabad | 8-Seater Tariff — Sree Ganesh Travels',
    metaDescription: 'Rent a chauffeur-driven 8-seater Toyota Innova Crysta in Hyderabad. Local packages from ₹3,499 and AC outstation tariff at ₹25/km (min. 300 km/day). GST billing available.',
    eyebrow: '8-Seater Executive MPV',
    h1: 'Innova Crysta Rental in Hyderabad',
    heroBadge: 'Local from ₹3,499 · Outstation ₹25/km AC',
    heroWidth: 960,
    heroHeight: 600,
    lead: 'Chauffeur-driven Toyota Innova Crysta (8 Seater) for executive guest transfers, RGIA airport pickups, corporate roadshows and comfortable multi-day highway journeys.',
    heroImage: '/assets/images/fleet-innova-crysta.webp',
    heroAlt: 'Pearl white Toyota Innova Crysta 8-seater executive MPV in Hyderabad',
    bookingDefaults: { trip: 'local', cat: 'cars', vehicle: 'crysta', localPkg: '8h80k' },
    roadNote: CARS_POSTER_NOTE,
    tariffHeading: 'Innova Crysta Verified Tariff Card',
    tariffSub: 'Interactive 8-seater Crysta package card alongside all 5 local slabs and AC highway per-km breakdown.',
    renderTariffHtml: () => renderSingleVehicleDetailHtml('crysta'),
    highlightsTitle: 'Ideal Journeys for Toyota Innova Crysta',
    highlights: [
      { title: 'Executive & Corporate Travel', body: 'Preferred for Gachibowli, Financial District and Hitec City leadership visits with GST tax invoice support (GSTIN: 36CNRPG1515J1ZV).' },
      { title: 'RGIA Airport & Railway Transfers', body: 'Dedicated Shamshabad Airport arrivals and Secunderabad station pickups with spacious cabin legroom and luggage boot capacity.' },
      { title: 'Multi-Day Highway Comfort', body: 'Available at ₹25/km AC (minimum 300 km/day = ₹7,500/day base) for Srisailam, temple circuits and outstation business travel.' },
      { title: 'Confirmed Seating Guidance', body: 'Advertised as 8 Seater. When carrying 7+ adults with large suitcases, share luggage details in the form below so dispatch confirms comfort.' }
    ],
    relatedSlugs: ['local-car-rental-hyderabad', 'outstation-cabs-hyderabad', 'urbania-rental-hyderabad'],
    faqs: [
      {
        q: 'What is the starting local rental price for an Innova Crysta in Hyderabad?',
        a: 'Local packages start at ₹3,499 for 4 Hrs / 40 Km and scale up to ₹6,499 for 12 Hrs / 120 Km. Extra usage is ₹25/km and ₹300/hr.'
      },
      {
        q: 'What is the Innova Crysta outstation rate per km in Hyderabad?',
        a: 'Outstation AC tariff for Innova Crysta is ₹25/km with a minimum billable distance of 300 km per travel day. Tolls, border tax, parking and driver batta are extra.'
      },
      {
        q: 'Can we get a GST invoice for corporate Innova Crysta bookings?',
        a: 'Yes. Select "GST Invoice Required" in the booking form below, and our team issues GST bills under GSTIN 36CNRPG1515J1ZV.'
      },
      {
        q: 'Does Innova Crysta support RGIA airport pickup and drop?',
        a: 'Yes. Choose Airport Pickup & Drop in the booking calculator and enter your flight number for direct arrival coordination.'
      }
    ]
  },
  {
    slug: 'tempo-traveller-rental-hyderabad',
    shortLabel: 'Tempo Traveller Rental',
    title: 'Tempo Traveller Rental in Hyderabad | 12 & 16 Seater — Sree Ganesh Travels',
    metaDescription: '12 seater and 16 seater Tempo Traveller rental in Hyderabad for family trips, weddings and corporate offsites. Local 8h/80km packages and AC/Non-AC outstation rates.',
    eyebrow: '12 & 16 Seater Group Travel',
    h1: '12 & 16 Seater Tempo Traveller Rental in Hyderabad',
    heroBadge: 'Local from ₹8,500 · Outstation ₹28–₹35/km',
    heroWidth: 720,
    heroHeight: 450,
    lead: 'Well-maintained 12 Seater and 16 Seater Tempo Travellers with AC and Non-AC outstation choices for family pilgrimages, wedding guest transport and weekend group tours.',
    heroImage: '/assets/images/out-tempo-16.webp',
    heroAlt: 'White 16-seater Tempo Traveller ready for group outstation journeys from Hyderabad',
    bookingDefaults: { trip: 'outstation', cat: 'tempo', vehicle: 'tempo_12' },
    roadNote: TEMPO_BUS_POSTER_NOTE,
    tariffHeading: '12 & 16 Seater Tempo Traveller Tariffs',
    tariffSub: 'Toggle Non-AC and AC on either Tempo Traveller card below, or review both local and highway slabs side by side.',
    renderTariffHtml: () => `
      <div class="space-y-8">
        ${renderInteractiveVehicleCardsSection({
          gridMode: 'outstation',
          vehicleIds: ['tempo_12', 'tempo_16'],
          heading: 'Select 12 Seater or 16 Seater Tempo Traveller',
          sub: 'Switch between Non-AC and AC tariffs right on the card and click Book Now to configure your dates.'
        })}
        ${renderVehicleSubsetTableHtml(['tempo_12', 'tempo_16'], 'outstation_split')}
      </div>
    `,
    highlightsTitle: 'Tempo Traveller Booking Highlights',
    highlights: [
      { title: '12 Seater Verified Tariffs', body: '₹8,500 local (8 Hrs / 80 Km, extra km ₹30/km), or ₹28/km Non-AC and ₹30/km AC for outstation travel (min. 300 km/day).' },
      { title: '16 Seater Verified Tariffs', body: '₹11,500 local (8 Hrs / 80 Km, extra km ₹35/km), or ₹33/km Non-AC and ₹35/km AC for outstation travel (min. 300 km/day).' },
      { title: 'Group Tours & Pilgrimages', body: 'Suited for Srisailam, Yadagirigutta, Ramoji Film City, family wedding guest movements and corporate team outings together in one vehicle.' },
      { title: 'Honest Extra-Hour Confirmation', body: 'Local extra-hour charges depend on total trip duration and are shared openly by our fleet team on WhatsApp before confirming.' }
    ],
    relatedSlugs: ['urbania-rental-hyderabad', 'bus-rental-hyderabad', 'outstation-cabs-hyderabad'],
    faqs: [
      {
        q: 'What are the 12 seater Tempo Traveller rates in Hyderabad?',
        a: 'Local hire is ₹8,500 for 8 Hrs / 80 Km (extra km ₹30/km). Outstation travel is ₹28/km Non-AC or ₹30/km AC with a minimum 300 km/day billing rule.'
      },
      {
        q: 'What is the cost of a 16 seater Tempo Traveller in Hyderabad?',
        a: 'Local hire is ₹11,500 for 8 Hrs / 80 Km (extra km ₹35/km). Outstation travel is ₹33/km Non-AC or ₹35/km AC (min. 300 km/day).'
      },
      {
        q: 'How are extra hour charges calculated for Tempo Travellers?',
        a: 'While local extra km rates (₹30/km and ₹35/km) are fixed on our tariff card, extra hour charges depend on itinerary duration and are confirmed on enquiry before booking.'
      },
      {
        q: 'Can we switch between AC and Non-AC in the booking estimator?',
        a: 'Yes. Select either 12 Seater Tempo or 16 Seater Tempo under Outstation Rental in the calculator below and toggle AC Preference to compare your live base fare.'
      }
    ]
  },
  {
    slug: 'urbania-rental-hyderabad',
    shortLabel: 'Force Urbania Rental',
    title: 'Force Urbania Rental in Hyderabad | 12 & 15 Seater Luxury Van — Sree Ganesh Travels',
    metaDescription: '12 seater and 15 seater Force Urbania luxury passenger van rental in Hyderabad. AC-only outstation travel from ₹40/km and local 8h/80km packages from Sree Ganesh Travels.',
    eyebrow: 'Premium Luxury Passenger Vans',
    h1: '12 & 15 Seater Force Urbania Rental in Hyderabad',
    heroBadge: 'Local from ₹13,500 · Outstation ₹40–₹45/km AC',
    heroWidth: 720,
    heroHeight: 450,
    lead: 'Next-generation Force Urbania 12 Seater and 15 Seater AC vans designed for VIP delegations, corporate leadership offsites, luxury family holidays and destination events.',
    heroImage: '/assets/images/fleet-urbania-12.webp',
    heroAlt: 'Metallic grey 12-seater Force Urbania luxury passenger van in Hyderabad',
    bookingDefaults: { trip: 'local', cat: 'urbania', vehicle: 'urbania_12' },
    roadNote: TEMPO_BUS_POSTER_NOTE,
    tariffHeading: 'Force Urbania 12 & 15 Seater Verified Tariffs',
    tariffSub: 'Force Urbania runs strictly with AC for outstation journeys. Local extra km/hr beyond 8 Hrs / 80 Km are confirmed directly on enquiry.',
    renderTariffHtml: () => `
      <div class="space-y-8">
        ${renderInteractiveVehicleCardsSection({
          gridMode: 'outstation',
          vehicleIds: ['urbania_12', 'urbania_15'],
          heading: '12 Seater & 15 Seater Force Urbania Options',
          sub: 'Both models shown below—tap Book Now on either Urbania to calculate Local 8h/80km or Outstation AC rates.'
        })}
        ${renderVehicleSubsetTableHtml(['urbania_12', 'urbania_15'], 'outstation_split')}
      </div>
    `,
    highlightsTitle: 'Force Urbania Service Details',
    highlights: [
      { title: '12 Seater Force Urbania', body: '₹13,500 local package (8 Hrs / 80 Km) or ₹40/km with AC for outstation travel (min. 300 km/day = ₹12,000/day base).' },
      { title: '15 Seater Force Urbania', body: '₹16,500 local package (8 Hrs / 80 Km) or ₹45/km with AC for outstation travel (min. 300 km/day = ₹13,500/day base).' },
      { title: 'Executive Group Cabin', body: 'Wide panoramic windows, tall standing headroom and refined suspension suited for VIP airport transfers, Financial District delegations and multi-day tours.' },
      { title: 'Transparent Enquiry Extras', body: 'Per our verified tariff poster, Urbania extra km/hr charges beyond 8 Hrs / 80 Km are confirmed directly by the owner rather than guessed.' }
    ],
    relatedSlugs: ['tempo-traveller-rental-hyderabad', 'innova-crysta-rental-hyderabad', 'bus-rental-hyderabad'],
    faqs: [
      {
        q: 'What seating options are available for Force Urbania in Hyderabad?',
        a: 'Sree Ganesh Travels offers both the 12 Seater Urbania (metallic grey) and the 15 Seater Urbania (deep blue) in Hyderabad.'
      },
      {
        q: 'Is Force Urbania available with a Non-AC tariff?',
        a: 'No. Both 12 Seater Urbania (₹40/km) and 15 Seater Urbania (₹45/km) are offered strictly as AC vehicles.'
      },
      {
        q: 'Why do extra km and extra hours say Contact for details on Urbania local packages?',
        a: 'Local Force Urbania 8 Hrs / 80 Km base packages (₹13,500 and ₹16,500) are fixed; any usage beyond 8 Hrs / 80 Km is quoted transparently by the owner upon itinerary confirmation rather than guessed.'
      },
      {
        q: 'Can corporate teams request GST invoices for Force Urbania charters?',
        a: 'Yes. Check "GST Invoice Required" in the booking calculator below before sending your request on WhatsApp.'
      }
    ]
  },
  {
    slug: 'bus-rental-hyderabad',
    shortLabel: 'Bus Rental Hyderabad',
    title: 'Bus & Coach Rental in Hyderabad | 22 to 50 Seater — Sree Ganesh Travels',
    metaDescription: 'Rent 22, 28, 40 and 50 seater buses and mini-coaches in Hyderabad for weddings, corporate events and outstation group charters with AC and Non-AC tariffs.',
    eyebrow: '22, 28, 40 & 50 Seater Charter Coaches',
    h1: '22 to 50 Seater Bus & Mini-Coach Rental in Hyderabad',
    heroBadge: 'Local from ₹13,500 · Outstation ₹43–₹65/km',
    heroWidth: 720,
    heroHeight: 450,
    lead: 'Dependable mini-buses and full-size charter coaches with both AC and Non-AC outstation pricing for Hyderabad weddings, college outings, conferences and institutional group travel.',
    heroImage: '/assets/images/fl-bus-50.webp',
    heroAlt: 'Modern white 50-seater full-size tourist charter bus in Hyderabad',
    bookingDefaults: { trip: 'outstation', cat: 'buses', vehicle: 'bus_22' },
    roadNote: TEMPO_BUS_POSTER_NOTE,
    tariffHeading: 'Charter Bus Tariff Schedule (22 to 50 Seater)',
    tariffSub: 'Compare Non-AC vs with AC options across all 4 coach capacities below, or book directly for weddings and group events.',
    renderTariffHtml: () => `
      <div class="space-y-8">
        ${renderInteractiveVehicleCardsSection({
          gridMode: 'outstation',
          vehicleIds: ['bus_22', 'bus_28', 'bus_40', 'bus_50'],
          heading: '22, 28, 40 & 50 Seater Coach Fleet',
          sub: 'Toggle Non-AC and AC directly on each bus card to view live 300 km/day base estimates.'
        })}
        ${renderVehicleSubsetTableHtml(['bus_22', 'bus_28', 'bus_40', 'bus_50'], 'outstation_split')}
      </div>
    `,
    highlightsTitle: 'Group & Charter Coach Planning',
    highlights: [
      { title: '4 Verified Coach Capacities', body: '22 Seater Mini Bus (₹13,500 local), 28 Seater Coach (₹15,500 local), 40 Seater Bus (₹19,000 local) and 50 Seater Coach (₹21,500 local).' },
      { title: 'Dual Non-AC & AC Highway Pricing', body: 'Local extra km ranges from ₹45/km to ₹65/km; outstation runs from ₹43/km (Non-AC) up to ₹65/km (AC) with 300 km/day billing.' },
      { title: 'Weddings, Colleges & IT Offsites', body: 'Ideal for multi-venue Hyderabad wedding guest shuttles, Gachibowli employee outings, academic field trips and convention transport.' },
      { title: 'Clear Route & Permit Confirmation', body: 'Toll taxes, inter-state border permits, parking and driver allowance are additional; route access is confirmed prior to dispatch.' }
    ],
    relatedSlugs: ['tempo-traveller-rental-hyderabad', 'urbania-rental-hyderabad', 'car-rental-nallagandla'],
    faqs: [
      {
        q: 'What bus capacities can I hire from Sree Ganesh Travels in Hyderabad?',
        a: 'We provide 22 Seater, 28 Seater, 40 Seater and 50 Seater buses for both local Hyderabad city packages (8 Hrs / 80 Km) and outstation charters.'
      },
      {
        q: 'How much does a 50 seater bus cost in Hyderabad?',
        a: 'A 50 Seater Bus is ₹21,500 for an 8 Hrs / 80 Km local package (extra km ₹65/km), or ₹60/km Non-AC and ₹65/km AC for outstation travel with a 300 km/day minimum.'
      },
      {
        q: 'Can we book multiple buses for wedding guest shuttles or corporate events?',
        a: 'Yes. Select Group & Corporate Transportation in the booking calculator below and mention your vehicle count and venues in Special Requirements.'
      },
      {
        q: 'Are GST bills available for corporate or college bus bookings?',
        a: 'Yes. GST invoices (GSTIN: 36CNRPG1515J1ZV) are available for institutional and corporate bookings.'
      }
    ]
  },
  {
    slug: 'car-rental-nallagandla',
    shortLabel: 'Car Rental Nallagandla',
    title: 'Car Rental in Nallagandla, Gopanapally & Gachibowli | Sree Ganesh Travels',
    metaDescription: 'Trusted local car rental in Nallagandla and Gopanapally near Tellapur, Gachibowli and Financial District. Sedans, Ertiga, Innova Crysta, Tempo & Buses by SRI GANESH TRAVELS SERVICES.',
    eyebrow: 'SRI GANESH TRAVELS SERVICES · Nallagandla & Gopanapally Hub',
    h1: 'Car & Tempo Rental in Nallagandla, Gopanapally & Gachibowli',
    heroBadge: 'Local Dispatch · West Hyderabad',
    heroWidth: 1280,
    heroHeight: 720,
    lead: 'Operating directly from Nallagandla and Gopanapally, Hyderabad — serving Tellapur, Financial District, Lingampally railway station, Gachibowli and fast Outer Ring Road (ORR) airport transfers.',
    heroImage: '/assets/images/hero-hyderabad-fleet-1280.webp',
    heroAlt: 'Sree Ganesh Travels white sedan, Ertiga and Innova Crysta fleet in Hyderabad near Gachibowli and Durgam Cheruvu',
    bookingDefaults: { trip: 'local', cat: 'cars', vehicle: 'sedan', localPkg: '4h40k' },
    roadNote: CARS_POSTER_NOTE,
    tariffHeading: 'Nallagandla & Gachibowli Local Car Tariffs',
    tariffSub: 'Fast local dispatch from our Nallagandla & Gopanapally base—choose Sedan, Ertiga or Innova Crysta hourly slabs below.',
    renderTariffHtml: () => `
      <div class="space-y-8">
        ${renderInteractiveVehicleCardsSection({
          gridMode: 'local',
          vehicleIds: ['sedan', 'ertiga', 'crysta'],
          heading: 'Local Cars Ready Near Nallagandla & Gachibowli',
          sub: 'Choose 4h/40k to 12h/120k directly on any car card or tap Book Now to open your trip summary.'
        })}
        ${renderLocalCarsMatrixHtml()}
        <div class="bg-navy-900 text-white border border-gold-500/30 rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
          <div>
            <div class="text-xs font-bold uppercase tracking-widest text-gold-500">Verified Local Garage &amp; Dispatch Point</div>
            <h3 class="font-display font-bold text-lg text-white mt-1">SRI GANESH TRAVELS SERVICES</h3>
            <p class="text-xs sm:text-sm text-slate-300 mt-1">Nallagandla, Gopanapally, Hyderabad, Telangana</p>
            <p class="text-xs text-slate-200 font-medium mt-1.5">
              Phones: <a href="tel:+918897475573" class="underline hover:text-gold-500">+91 88974 75573</a> &middot; <a href="tel:+919666143733" class="underline hover:text-gold-500">+91 96661 43733</a>
            </p>
          </div>
          <a href="https://maps.google.com/maps?cid=2464036631670611677" target="_blank" rel="noopener noreferrer" class="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-gold-500 hover:bg-gold-600 text-navy-900 font-bold text-xs sm:text-sm transition-colors">
            <span>Get Directions on Google Maps</span>
          </a>
        </div>
      </div>
    `,
    highlightsTitle: 'West Hyderabad Areas & Services Covered',
    highlights: [
      { title: 'Nallagandla & Gopanapally Home Base', body: 'Direct dispatch serving gated communities across Nallagandla, Gopanapally, Tellapur, Kokapet, Gachibowli, Financial District and Chandanagar.' },
      { title: 'ORR Airport & Lingampally Pickups', body: 'Dedicated RGIA Shamshabad Airport drops via Outer Ring Road plus Lingampally and Secunderabad railway station pickups.' },
      { title: 'Hourly Cars to 50-Seater Coaches', body: 'Start with a 4 Hrs / 40 Km Sedan at ₹1,599 or hire 12/16 Tempo Travellers, Urbania luxury vans and up to 50-seater charter buses.' },
      { title: 'Direct Owner WhatsApp & GST Billing', body: 'Instant enquiry routing via WhatsApp (+91 88974 75573) with official GST invoices (36CNRPG1515J1ZV) on request.' }
    ],
    relatedSlugs: ['local-car-rental-hyderabad', 'innova-crysta-rental-hyderabad', 'outstation-cabs-hyderabad'],
    faqs: [
      {
        q: 'Where is Sree Ganesh Travels (SRI GANESH TRAVELS SERVICES) located?',
        a: 'Our local base is at Nallagandla, Gopanapally, Hyderabad, serving Gachibowli, Tellapur, Financial District and surrounding West Hyderabad areas.'
      },
      {
        q: 'Do you pick up from gated communities in Nallagandla, Tellapur and Gopanapally?',
        a: 'Yes. Enter your community or pickup landmark in the booking form below, and our team coordinates gate entry and chauffeur details directly on WhatsApp.'
      },
      {
        q: 'Can I book an early-morning RGIA Airport cab or Lingampally Railway pickup?',
        a: 'Yes. Select Airport Pickup & Drop or Railway Station Pickup & Drop in the form below and provide your flight or train number for synchronized arrival tracking.'
      },
      {
        q: 'Are outstation Tempo Travellers and Urbania vans also available from Nallagandla?',
        a: 'Yes. All 11 vehicles in our fleet (5-seater Sedan up to 50-seater Bus) can be picked up from Nallagandla, Gopanapally or anywhere in Hyderabad.'
      }
    ]
  }
];

function renderServicePageHtml(page, { cfg, cssFilename, ga4Filename, jsFilename, bookingHtml, footerHtml, overlaysHtml }) {
  const canonicalUrl = cfg.siteUrl ? `${cfg.siteUrl}/${page.slug}` : `/${page.slug}`;
  const relatedLinksHtml = page.relatedSlugs
    .map(slug => SEO_SERVICE_PAGES.find(p => p.slug === slug))
    .filter(Boolean)
    .map(rel => `
      <a href="/${escapeHtml(rel.slug)}" class="group bg-[#12161F] border border-white/15 hover:border-gold-500 rounded-md p-4 transition-all flex items-center justify-between gap-3">
        <div>
          <div class="text-[11px] font-semibold text-gold-500">${escapeHtml(rel.eyebrow)}</div>
          <div class="font-display text-sm sm:text-base font-bold text-white mt-0.5">${escapeHtml(rel.shortLabel)}</div>
        </div>
        <span class="text-gold-500 group-hover:text-white font-bold text-sm" aria-hidden="true">&rarr;</span>
      </a>
    `).join('');

  const faqHtml = renderFaqsHtml(null, page.faqs);
  const bAttrs = [
    `data-default-trip="${escapeHtml(page.bookingDefaults.trip)}"`,
    page.bookingDefaults.cat ? `data-default-cat="${escapeHtml(page.bookingDefaults.cat)}"` : '',
    page.bookingDefaults.vehicle ? `data-default-vehicle="${escapeHtml(page.bookingDefaults.vehicle)}"` : '',
    page.bookingDefaults.localPkg ? `data-default-local-pkg="${escapeHtml(page.bookingDefaults.localPkg)}"` : ''
  ].filter(Boolean).join(' ');

  const configuredBookingHtml = bookingHtml.replace('{{BOOKING_SECTION_ATTRS}}', bAttrs);

  const seoHeadLines = [];
  if (cfg.indexing !== 'production') {
    seoHeadLines.push('  <meta name="robots" content="noindex, nofollow" />');
  } else {
    seoHeadLines.push('  <meta name="robots" content="index, follow, max-image-preview:large" />');
  }
  seoHeadLines.push(
    '  <meta property="og:type" content="website" />',
    '  <meta property="og:site_name" content="Sree Ganesh Travels" />',
    `  <meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `  <meta property="og:description" content="${escapeHtml(page.metaDescription)}" />`
  );
  if (cfg.siteUrl) {
    seoHeadLines.push(
      `  <link rel="canonical" href="${canonicalUrl}" />`,
      `  <meta property="og:url" content="${canonicalUrl}" />`,
      `  <meta property="og:image" content="${cfg.siteUrl}/assets/images/og-share.jpg" />`,
      `  <meta property="og:image:secure_url" content="${cfg.siteUrl}/assets/images/og-share.jpg" />`,
      '  <meta property="og:image:type" content="image/jpeg" />',
      `  <meta property="og:image:alt" content="${escapeHtml(page.heroAlt)}" />`,
      '  <meta property="og:image:width" content="1200" />',
      '  <meta property="og:image:height" content="630" />',
      '  <meta name="twitter:card" content="summary_large_image" />',
      `  <meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
      `  <meta name="twitter:description" content="${escapeHtml(page.metaDescription)}" />`,
      `  <meta name="twitter:image" content="${cfg.siteUrl}/assets/images/og-share.jpg" />`
    );
  }

  const businessId = `${cfg.siteUrl || 'https://sreeganeshtravels.in'}/#business`;
  const siteId = `${cfg.siteUrl || 'https://sreeganeshtravels.in'}/#website`;
  const graph = [
    {
      '@type': 'AutoRental',
      '@id': businessId,
      name: 'Sree Ganesh Travels',
      legalName: 'SRI GANESH TRAVELS SERVICES',
      alternateName: 'SRI GANESH TRAVELS SERVICES',
      url: `${cfg.siteUrl || 'https://sreeganeshtravels.in'}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${cfg.siteUrl || 'https://sreeganeshtravels.in'}/assets/images/icon-512.png`,
        contentUrl: `${cfg.siteUrl || 'https://sreeganeshtravels.in'}/assets/images/icon-512.png`,
        width: 512,
        height: 512,
        caption: 'Sree Ganesh Travels Logo'
      },
      image: `${cfg.siteUrl || 'https://sreeganeshtravels.in'}/assets/images/og-share.jpg`,
      telephone: ['+91-88974-75573', '+91-96661-43733'],
      email: 'ganeshjarupula54@gmail.com',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Nallagandla, Gopanapally',
        addressLocality: 'Nallagandla, Gachibowli, Hyderabad',
        addressRegion: 'Telangana',
        addressCountry: 'IN'
      },
      hasMap: 'https://maps.google.com/maps?cid=2464036631670611677',
      areaServed: [
        { '@type': 'Place', name: 'Nallagandla, Hyderabad' },
        { '@type': 'Place', name: 'Gopanapally, Hyderabad' },
        { '@type': 'Place', name: 'Tellapur, Hyderabad' },
        { '@type': 'Place', name: 'Gachibowli, Hyderabad' },
        { '@type': 'City', name: 'Hyderabad, Telangana, India' }
      ]
    },
    {
      '@type': 'WebSite',
      '@id': siteId,
      url: `${cfg.siteUrl || 'https://sreeganeshtravels.in'}/`,
      name: 'Sree Ganesh Travels'
    },
    {
      '@type': 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: page.h1,
      description: page.metaDescription,
      isPartOf: { '@id': siteId },
      about: { '@id': `${canonicalUrl}#service` }
    },
    {
      '@type': 'Service',
      '@id': `${canonicalUrl}#service`,
      name: page.h1,
      description: page.lead,
      provider: { '@id': businessId },
      areaServed: { '@type': 'City', name: 'Hyderabad, Telangana, India' }
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${cfg.siteUrl || 'https://sreeganeshtravels.in'}/` },
        { '@type': 'ListItem', position: 2, name: page.shortLabel, item: canonicalUrl }
      ]
    },
    {
      '@type': 'FAQPage',
      mainEntity: page.faqs.map(f => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a }
      }))
    }
  ];

  const jsonLd = `  <script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n  </script>`;

  const imgW = page.heroWidth || 720;
  const imgH = page.heroHeight || 450;

  return `<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(page.title)}</title>
  <meta name="description" content="${escapeHtml(page.metaDescription)}" />
  <meta name="theme-color" content="#0B1424" />
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" type="image/png" sizes="192x192" href="/assets/images/icon-192.png" />
  <link rel="icon" type="image/png" sizes="64x64" href="/assets/images/favicon.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/images/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/playfair-display-latin-700-normal.woff2" crossorigin />
  <link rel="preload" as="font" type="font/woff2" href="/assets/fonts/inter-latin-400-normal.woff2" crossorigin />
  <link rel="preload" as="image" href="${escapeHtml(page.heroImage)}" fetchpriority="high" />
${seoHeadLines.join('\n')}
  <link rel="stylesheet" href="/assets/css/${cssFilename}" />
${jsonLd}
</head>
<body class="antialiased bg-white text-ink selection:bg-gold-100 selection:text-navy-900 overflow-x-hidden">
  <a href="#main-content" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-navy-900 focus:text-white focus:font-semibold focus:shadow-lg">Skip to main content</a>

  <header id="site-header" class="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200 transition-shadow duration-200">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex items-center justify-between h-16 lg:h-[70px] gap-4">
        <a href="/" class="flex items-center gap-2.5 min-w-0">
          <div class="w-10 h-10 rounded-md bg-navy-900 overflow-hidden shrink-0 border border-gold-500/35">
            <img src="/assets/images/ganesh-logo.png" alt="Sree Ganesh Travels emblem" width="40" height="40" decoding="async" class="w-full h-full object-cover" />
          </div>
          <div class="min-w-0">
            <div class="font-display font-extrabold text-navy-900 text-sm sm:text-base tracking-tight leading-tight truncate">
              Sree Ganesh Travels
            </div>
            <div class="text-[11px] font-medium text-muted truncate">
              Nallagandla &middot; Gopanapally
            </div>
          </div>
        </a>

        <nav class="hidden lg:flex items-center gap-6 text-sm font-medium text-muted" aria-label="Primary">
          <a href="/" class="nav-link hover:text-navy-900 transition-colors">Home</a>
          <a href="/#local-rentals" class="nav-link hover:text-navy-900 transition-colors">Local Rentals</a>
          <a href="/#outstation-rentals" class="nav-link hover:text-navy-900 transition-colors">Outstation Rentals</a>
          <a href="/#fleet" class="nav-link hover:text-navy-900 transition-colors">Our Fleet</a>
          <a href="/#packages" class="nav-link hover:text-navy-900 transition-colors">Tour Packages</a>
          <a href="/#contact" class="nav-link hover:text-navy-900 transition-colors">Contact</a>
        </nav>

        <div class="hidden sm:flex items-center gap-4 shrink-0">
          <a href="tel:+918897475573" class="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 hover:text-gold-600 transition-colors">
            <i data-lucide="phone" class="w-4 h-4 text-gold-600" aria-hidden="true"></i>
            <span>88974 75573</span>
          </a>
          <a href="#booking-section" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold transition-colors">
            <span>Book Now</span>
            <i data-lucide="arrow-right" class="w-4 h-4 text-gold-500" aria-hidden="true"></i>
          </a>
        </div>

        <button id="mobile-menu-btn" type="button" aria-label="Toggle navigation menu" aria-expanded="false" aria-controls="mobile-menu" class="lg:hidden inline-flex items-center justify-center p-2.5 rounded-md text-navy-900 hover:bg-slate-100 transition-colors">
          <i data-lucide="menu" class="w-6 h-6" aria-hidden="true"></i>
        </button>
      </div>
    </div>

    <div id="mobile-menu" class="hidden lg:hidden border-t border-slate-200 bg-white px-4 pt-2.5 pb-4 space-y-0.5 shadow-md">
      <a href="/" class="mobile-nav-link block px-3 py-2.5 rounded-md text-navy-900 hover:bg-slate-100 font-medium text-sm">Home</a>
      <a href="/#local-rentals" class="mobile-nav-link block px-3 py-2.5 rounded-md text-navy-900 hover:bg-slate-100 font-medium text-sm">Local Rentals</a>
      <a href="/#outstation-rentals" class="mobile-nav-link block px-3 py-2.5 rounded-md text-navy-900 hover:bg-slate-100 font-medium text-sm">Outstation Rentals</a>
      <a href="/#fleet" class="mobile-nav-link block px-3 py-2.5 rounded-md text-navy-900 hover:bg-slate-100 font-medium text-sm">Our Fleet</a>
      <a href="/#packages" class="mobile-nav-link block px-3 py-2.5 rounded-md text-navy-900 hover:bg-slate-100 font-medium text-sm">Tour Packages</a>
      <a href="#booking-section" class="mobile-nav-link block px-3 py-2.5 rounded-md bg-navy-900 text-white font-semibold text-sm text-center mt-2">Calculate Fare &amp; Book</a>
    </div>
  </header>

  <main id="main-content">
    <!-- Homepage-Matched Dark Editorial Hero with Crisp Vehicle Showcase -->
    <section class="relative overflow-hidden bg-navy-900 text-white py-9 sm:py-12 lg:py-16 border-b border-navy-800">
      <div class="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" class="mb-5 text-xs text-slate-300 flex items-center gap-2">
          <a href="/" class="hover:text-gold-500 transition-colors">Home</a>
          <span aria-hidden="true">/</span>
          <span class="text-gold-500 font-semibold">${escapeHtml(page.shortLabel)}</span>
        </nav>

        <div class="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div class="lg:col-span-6 space-y-4">
            <div class="inline-flex items-center gap-2 text-xs font-semibold tracking-widest uppercase text-gold-500 hero-text-shadow">
              <span class="w-1.5 h-1.5 rounded-full bg-gold-500" aria-hidden="true"></span>
              <span>${escapeHtml(page.eyebrow)}</span>
            </div>
            <h1 class="font-editorial text-3xl sm:text-4xl lg:text-[2.85rem] font-bold text-white leading-[1.1] tracking-tight hero-text-shadow">
              ${escapeHtml(page.h1)}
            </h1>
            <p class="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
              ${escapeHtml(page.lead)}
            </p>
            <div class="flex flex-wrap items-center gap-3 pt-1">
              <a href="#booking-section" class="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-gold-500 hover:bg-gold-600 text-navy-900 font-bold text-sm shadow-lg transition-colors">
                <span>Calculate Fare &amp; Book</span>
                <i data-lucide="arrow-right" class="w-4 h-4" aria-hidden="true"></i>
              </a>
              <a href="tel:+918897475573" class="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md border border-white/30 bg-white/10 hover:bg-white/15 text-white font-semibold text-sm backdrop-blur-sm transition-colors">
                <i data-lucide="phone" class="w-4 h-4 text-gold-500" aria-hidden="true"></i>
                <span>Call 88974 75573</span>
              </a>
            </div>
            <div class="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
              <span>Nallagandla &middot; Gachibowli, Hyderabad</span>
              <span class="text-gold-500 font-semibold">GST Invoices: 36CNRPG1515J1ZV</span>
            </div>
          </div>

          <div class="lg:col-span-6">
            <div class="relative rounded-xl overflow-hidden border border-gold-500/35 bg-navy-800 shadow-2xl">
              <div class="aspect-[16/10] bg-navy-800 overflow-hidden">
                <img src="${escapeHtml(page.heroImage)}" alt="${escapeHtml(page.heroAlt)}" width="${imgW}" height="${imgH}" fetchpriority="high" decoding="async" class="w-full h-full object-cover" />
              </div>
              <div class="px-4 py-2.5 bg-navy-900/95 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                <span class="font-semibold text-white truncate">${escapeHtml(page.shortLabel)}</span>
                <span class="text-gold-500 font-bold shrink-0">${escapeHtml(page.heroBadge)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Vehicles & Transparent Tariffs -->
    <section class="py-10 sm:py-14 bg-white scroll-mt-20">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div class="max-w-2xl">
          <h2 class="font-display text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">${escapeHtml(page.tariffHeading)}</h2>
          <p class="text-xs sm:text-sm text-muted mt-1">${escapeHtml(page.tariffSub)}</p>
        </div>
        ${page.renderTariffHtml()}
      </div>
    </section>

    <!-- Signature Full-Bleed Animated Highway NOTE Strip -->
    <div class="road-note-banner py-4 sm:py-4.5 border-y border-neutral-900" role="note" aria-label="Service tariff notes">
      <div class="road-center-track" aria-hidden="true">
        <div class="road-center-line"></div>
      </div>
      <div class="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4">
        <span class="road-sign-note self-start sm:self-center inline-flex items-center justify-center px-3 py-1 rounded text-xs sm:text-sm font-display font-extrabold tracking-wider uppercase shrink-0">
          NOTE:
        </span>
        <div class="road-note-text space-y-1 text-xs lg:text-[13px] text-white font-medium leading-snug">
          <p><strong class="text-gold-500 font-bold">${escapeHtml(page.roadNote.point1Title)}</strong> ${escapeHtml(page.roadNote.point1Text)}</p>
          <p><strong class="text-gold-500 font-bold">${escapeHtml(page.roadNote.point2Title)}</strong> ${escapeHtml(page.roadNote.point2Text)}</p>
        </div>
      </div>
    </div>

    <!-- Sleek Black Canvas Highlights & Related Services (Matching "Travel Your Way" Section) -->
    <section class="py-10 sm:py-14 bg-black text-white border-b border-white/10">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-8 items-start">
        <div class="lg:col-span-7 space-y-4">
          <h2 class="font-display text-2xl font-extrabold text-white tracking-tight">${escapeHtml(page.highlightsTitle)}</h2>
          <div class="grid sm:grid-cols-2 gap-3.5">
            ${page.highlights.map((item, i) => `
              <div class="bg-[#12161F] rounded-md border border-white/15 p-4 space-y-1.5">
                <div class="text-[11px] font-bold text-gold-500 uppercase tracking-wider">0${i + 1} &middot; Verified Service</div>
                <h3 class="font-display text-sm sm:text-base font-bold text-white leading-snug">${escapeHtml(item.title)}</h3>
                <p class="text-xs text-slate-300 leading-relaxed">${escapeHtml(item.body)}</p>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="lg:col-span-5 space-y-3.5">
          <h2 class="font-display text-xl font-bold text-white">Related Hyderabad Services</h2>
          <p class="text-xs text-slate-400">Browse direct tariff calculators for other Sree Ganesh Travels categories.</p>
          <div class="grid gap-3">
            ${relatedLinksHtml}
          </div>
        </div>
      </div>
    </section>

${configuredBookingHtml}

    <section class="py-10 sm:py-14 bg-white border-b border-slate-200">
      <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 class="font-display text-2xl font-extrabold text-navy-900 tracking-tight mb-4">Frequently Asked Questions</h2>
        <div id="faq-list" data-ssr="1" class="divide-y divide-slate-200 border-y border-slate-200">${faqHtml}</div>
      </div>
    </section>
  </main>

${footerHtml}
${overlaysHtml}
  <script src="/assets/js/${ga4Filename}" defer></script>
  <script src="/assets/js/${jsFilename}" defer></script>
</body>
</html>`;
}

export { SEO_SERVICE_PAGES, renderServicePageHtml };
