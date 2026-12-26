import { VEHICLES, PACKAGES_DATA } from './data.js';
import { fmtINR } from './pricing.js';
import { escapeHtml } from './render-shared.js';

const vById = (id) => VEHICLES.find(v => v.id === id);
const pById = (id) => PACKAGES_DATA.find(p => p.id === id);

const CARS_NOTE = {
  point1Title: 'Local & Extra Charges:',
  point1Text: 'Sedan ₹15/km & ₹150/hr, Ertiga ₹20/km & ₹200/hr, Innova Crysta ₹25/km & ₹300/hr extra beyond selected slab.',
  point2Title: 'Additional Exclusions:',
  point2Text: 'Tolls, parking, state border tax and driver allowance (batta) are additional at actuals. GST bills available (36CNRPG1515J1ZV).'
};

const OUTSTATION_NOTE = {
  point1Title: 'Minimum Billing Rule:',
  point1Text: 'Outstation trips follow a minimum of 300 km per calendar travel day across all 11 vehicles.',
  point2Title: 'Additional Exclusions:',
  point2Text: 'Highway tolls, inter-state border tax/permit, parking and driver allowance (batta) are additional at actuals.'
};

function renderQuickLocalTable(ids, pkgIds = ['4h40k', '8h80k']) {
  const rows = ids.map(vById).filter(Boolean);
  return `
    <div class="overflow-x-auto border border-slate-200 rounded-lg bg-white shadow-sm">
      <table class="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
        <thead class="bg-navy-900 text-white">
          <tr>
            <th class="px-4 py-3 font-semibold">Vehicle</th>
            ${pkgIds.map(pid => {
              const sample = vById('sedan').localPackages.find(p => p.id === pid);
              return `<th class="px-4 py-3 font-semibold text-right">${escapeHtml(sample.label)}</th>`;
            }).join('')}
            <th class="px-4 py-3 font-semibold text-right">Outstation AC</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          ${rows.map(v => `
            <tr class="hover:bg-slate-50">
              <td class="px-4 py-3 font-medium text-navy-900">${escapeHtml(v.name)} <span class="text-xs text-muted">(${escapeHtml(v.seatingLabel)})</span></td>
              ${pkgIds.map(pid => {
                const pkg = v.localPackages.find(p => p.id === pid);
                return `<td class="px-4 py-3 text-right font-semibold text-navy-900">${pkg ? escapeHtml(fmtINR(pkg.price)) : '<span class="text-xs text-muted font-normal">Min. 8 Hrs</span>'}</td>`;
              }).join('')}
              <td class="px-4 py-3 text-right font-semibold text-navy-900">₹${escapeHtml(v.outstationAc ?? v.outstationRate)}/km</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderLocalCarsMatrixFromData() {
  const cars = ['sedan', 'ertiga', 'crysta'].map(vById);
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
                ${cars.map(c => `<td class="px-4 py-3 text-right font-semibold text-navy-900">${escapeHtml(fmtINR(c.localPackages.find(x => x.id === pid).price))}</td>`).join('')}
              </tr>
            `;
          }).join('')}
          <tr class="bg-slate-50">
            <td class="px-4 py-3 font-medium text-muted">Extra KM / Extra Hr</td>
            ${cars.map(c => `<td class="px-4 py-3 text-right text-xs sm:text-sm font-semibold text-navy-900">₹${c.extraKm}/km · ₹${c.extraHr}/hr</td>`).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderSrisailamTable() {
  const pkg = pById('srisailam');
  const oneDay = pkg.trips.find(t => t.id === 'one-day');
  const twoDay = pkg.trips.find(t => t.id === 'two-day');
  return `
    <div class="overflow-x-auto border border-slate-200 rounded-lg bg-white shadow-sm">
      <table class="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
        <thead class="bg-navy-900 text-white">
          <tr>
            <th class="px-4 py-3 font-semibold">Vehicle</th>
            <th class="px-4 py-3 font-semibold text-right">${escapeHtml(oneDay.label)}</th>
            <th class="px-4 py-3 font-semibold text-right">${escapeHtml(twoDay.label)}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          ${oneDay.rates.map((r, i) => `
            <tr class="hover:bg-slate-50">
              <td class="px-4 py-3 font-medium text-navy-900">${escapeHtml(r.vehicle)} <span class="text-xs text-muted">(${escapeHtml(r.seats)})</span></td>
              <td class="px-4 py-3 text-right font-semibold text-navy-900">${escapeHtml(fmtINR(r.price))}/-</td>
              <td class="px-4 py-3 text-right font-semibold text-navy-900">${escapeHtml(fmtINR(twoDay.rates[i].price))}/-</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderOutstationRateTable(ids) {
  const rows = ids.map(vById).filter(Boolean);
  return `
    <div class="overflow-x-auto border border-slate-200 rounded-lg bg-white shadow-sm">
      <table class="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
        <thead class="bg-navy-900 text-white">
          <tr>
            <th class="px-4 py-3 font-semibold">Vehicle</th>
            <th class="px-4 py-3 font-semibold text-right">Non-AC / Km</th>
            <th class="px-4 py-3 font-semibold text-right">AC / Km</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          ${rows.map(v => `
            <tr class="hover:bg-slate-50">
              <td class="px-4 py-3 font-medium text-navy-900">${escapeHtml(v.name)} <span class="text-xs text-muted">(${escapeHtml(v.seatingLabel)})</span></td>
              <td class="px-4 py-3 text-right text-muted">${v.outstationMode === 'dual' ? `₹${v.outstationNonAc}/km` : (v.outstationMode === 'ac_only' ? 'AC only' : 'All AC')}</td>
              <td class="px-4 py-3 text-right font-semibold text-navy-900">₹${v.outstationAc ?? v.outstationRate}/km</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

const SEO_EXTRA_PAGES = [
  {
    slug: 'airport-taxi-hyderabad',
    shortLabel: 'RGIA Airport Taxi',
    title: 'Hyderabad Airport Taxi & RGIA Pickup | Sree Ganesh Travels',
    metaDescription: 'Reliable RGIA Shamshabad Airport pickup & drop taxis across West Hyderabad. Sedan, Ertiga, Innova Crysta & group vans with GST bills. 24x7 dispatch.',
    eyebrow: 'RGIA Shamshabad Airport Transfers',
    h1: 'Hyderabad Airport Taxi & RGIA Transfers',
    heroBadge: 'ORR Fast Dispatch · 24/7',
    heroWidth: 720,
    heroHeight: 450,
    heroImage: '/assets/images/service-airport-pickup.webp',
    heroAlt: 'Chauffeur-driven white sedan ready for RGIA Shamshabad airport pickup and drop in Hyderabad',
    lead: 'Door-to-door Rajiv Gandhi International Airport (RGIA) pickups and drops across Nallagandla, Gopanapally, Tellapur, Gachibowli, Financial District, Kondapur, Kokapet, Madhapur and HITEC City via the Outer Ring Road (ORR).',
    bookingDefaults: { trip: 'airport', cat: 'cars', vehicle: 'sedan' },
    roadNote: CARS_NOTE,
    tariffHeading: 'Reference City Package & Outstation Rates',
    tariffSub: 'Point-to-point airport drop quotes are shared transparently on call or WhatsApp based on pickup area and flight time; city slabs start at ₹1,599 (4 Hrs / 40 Km).',
    renderTariffHtml: () => `
      <div class="space-y-6">
        ${renderQuickLocalTable(['sedan', 'ertiga', 'crysta', 'tempo_12', 'urbania_12'])}
        <div class="grid sm:grid-cols-3 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-5 text-xs sm:text-sm">
          <div><div class="font-display font-bold text-navy-900 mb-1">1. Share Flight Details</div><p class="text-muted leading-relaxed">Send pickup address, flight number, arrival/departure time, passenger count and luggage count on WhatsApp.</p></div>
          <div><div class="font-display font-bold text-navy-900 mb-1">2. Clear Fare Upfront</div><p class="text-muted leading-relaxed">We confirm your vehicle, base fare and applicable ORR tolls or airport parking fees before dispatch.</p></div>
          <div><div class="font-display font-bold text-navy-900 mb-1">3. On-Time Chauffeur</div><p class="text-muted leading-relaxed">Your driver contacts you ahead of arrival for smooth gate pickup or Shamshabad arrivals bay coordination.</p></div>
        </div>
      </div>
    `,
    highlightsTitle: 'Why Book RGIA Transfers with Us',
    highlights: [
      { title: '24/7 West Hyderabad Dispatch', body: 'Direct cabs from Nallagandla & Gopanapally with quick ORR access to Shamshabad Airport for early-morning and late-night flights.' },
      { title: 'Flight-Number Coordination', body: 'Share your flight timing via WhatsApp so pickup scheduling adjusts cleanly to early arrivals or delays.' },
      { title: 'Luggage-Matched Vehicles', body: 'Sedan fits 2–3 check-in bags; 7-seater Ertiga and 8-seater Innova Crysta comfortably carry family luggage and strollers.' },
      { title: 'Official GST Invoices', body: 'Formal GST tax bills (GSTIN: 36CNRPG1515J1ZV) provided on request for business and corporate travel claims.' }
    ],
    relatedSlugs: ['local-car-rental-hyderabad', 'innova-crysta-rental-hyderabad', 'car-rental-gachibowli', 'corporate-cab-financial-district'],
    faqs: [
      { q: 'How do I book an RGIA Shamshabad Airport pickup or drop?', a: 'Select Airport Pickup & Drop in the calculator below or message us on WhatsApp (+91 88974 75573) with your pickup address, flight number and passenger count.' },
      { q: 'Are airport parking and ORR toll charges included?', a: 'No. ORR toll charges, airport parking and entry fees are additional at actuals and clarified upfront before dispatch.' },
      { q: 'Which vehicle should I choose for heavy luggage?', a: 'A 5-seater Sedan suits 2–3 suitcases; for 4+ passengers with large bags, choose a 7-seater Ertiga or 8-seater Innova Crysta.' },
      { q: 'Do you provide GST invoices for airport transfers?', a: 'Yes. GST invoices under GSTIN 36CNRPG1515J1ZV are available for corporate and office expense claims.' }
    ]
  },
  {
    slug: 'car-rental-gachibowli',
    shortLabel: 'Car Rental Gachibowli',
    title: 'Car Rental in Gachibowli, Hyderabad | Sree Ganesh Travels',
    metaDescription: 'Chauffeur-driven car, Ertiga, Innova Crysta, Tempo & Urbania rental in Gachibowli. Fast pickups near DLF, Bio-Diversity & IIIT from ₹1,599.',
    eyebrow: 'Gachibowli Cab & Chauffeur Service',
    h1: 'Car Rental in Gachibowli, Hyderabad',
    heroBadge: 'Gachibowli Pickups from ₹1,599 · Outstation ₹14/km',
    heroWidth: 720,
    heroHeight: 450,
    heroImage: '/assets/images/fleet-sedan.webp',
    heroAlt: 'White Maruti Suzuki Dzire sedan available for chauffeur-driven car rental in Gachibowli, Hyderabad',
    lead: 'Chauffeur-driven car, SUV, Tempo Traveller and Force Urbania pickups across Gachibowli — DLF, Bio-Diversity, IIIT Junction, Kondapur, Madhapur and HITEC City — dispatched from our verified nearby Nallagandla & Gopanapally base (no separate branch claimed).',
    bookingDefaults: { trip: 'local', cat: 'cars', vehicle: 'sedan', localPkg: '4h40k' },
    roadNote: CARS_NOTE,
    tariffHeading: 'Gachibowli Local Car Rental Packages',
    tariffSub: 'All 5 hourly local slabs pulled directly from our verified tariff schedule.',
    renderTariffHtml: () => `
      <div class="space-y-6">
        ${renderLocalCarsMatrixFromData()}
        <p class="text-xs sm:text-sm text-muted">Also serving gated communities in nearby <a href="/car-rental-tellapur" class="text-navy-900 font-semibold underline decoration-gold-500">Tellapur</a> and corporate campuses in <a href="/corporate-cab-financial-district" class="text-navy-900 font-semibold underline decoration-gold-500">Financial District</a>. Tempo Travellers (12S/16S), Force Urbania (12S/15S) and 22–50 seater charter buses start at 8 Hrs / 80 Km.</p>
      </div>
    `,
    highlightsTitle: 'Popular Trips from Gachibowli',
    highlights: [
      { title: 'IT Campus & Client Meetings', body: 'Multi-stop executive travel across DLF, Bio-Diversity, Kondapur, Madhapur, HITEC City and Financial District.' },
      { title: '24/7 Airport & Railway Transfers', body: 'Direct ORR trips to RGIA Shamshabad Airport and pickups from Secunderabad, Nampally or Kacheguda stations.' },
      { title: 'Weekend Family Sightseeing', body: 'Fixed return packages to Ramoji Film City, Wonderla, Yadagirigutta and Srisailam from Gachibowli apartments.' },
      { title: 'No Fake Branch Claims', body: 'Honest single base at Nallagandla, Gopanapally, Serilingampally, Hyderabad 500019 with direct fast dispatch to Gachibowli.' }
    ],
    relatedSlugs: ['car-rental-nallagandla', 'corporate-cab-financial-district', 'airport-taxi-hyderabad', 'outstation-cabs-hyderabad'],
    faqs: [
      { q: 'Do you have a separate office in Gachibowli?', a: 'No. We operate from our verified base at Nallagandla, Gopanapally, Serilingampally, Hyderabad 500019, and dispatch vehicles directly to Gachibowli, Kondapur, Madhapur and HITEC City.' },
      { q: 'Can I book an Innova Crysta or Force Urbania for Gachibowli client visits?', a: 'Yes. 8-seater Innova Crysta starts at ₹3,499 (4 Hrs / 40 Km) and 12/15-seater Force Urbania starts at ₹13,500 (8 Hrs / 80 Km) with GST bills.' },
      { q: 'How fast can I book a cab from Gachibowli?', a: 'Call +91 88974 75573 / +91 85550 55322 or submit the booking form below via WhatsApp for direct availability confirmation.' },
      { q: 'What extra charges apply beyond the base package?', a: 'Tolls, border tax (for outstation), parking charges and driver allowance (batta) are additional at actuals.' }
    ]
  },
  {
    slug: 'car-rental-tellapur',
    shortLabel: 'Car Rental Tellapur',
    title: 'Car Rental in Tellapur, Hyderabad | Sree Ganesh Travels',
    metaDescription: 'Book clean chauffeur-driven cabs, Ertiga, Innova Crysta, Tempo & buses from Tellapur & Kollur gated communities. Local slabs from ₹1,599.',
    eyebrow: 'Tellapur & West Hyderabad',
    h1: 'Car & Family MPV Rental in Tellapur',
    heroBadge: 'Gated Community Pickups · GST Bills',
    heroWidth: 720,
    heroHeight: 450,
    heroImage: '/assets/images/fleet-ertiga.webp',
    heroAlt: 'White 7-seater Maruti Ertiga family MPV serving Tellapur gated communities in Hyderabad',
    lead: 'Chauffeur-driven sedans, family Ertiga MPVs, Innova Crysta SUVs, Tempo Travellers and charter buses serving Tellapur, Kollur, Kokapet and Osman Nagar gated communities — dispatched from our nearby Nallagandla & Gopanapally base.',
    bookingDefaults: { trip: 'local', cat: 'cars', vehicle: 'ertiga', localPkg: '4h40k' },
    roadNote: CARS_NOTE,
    tariffHeading: 'Tellapur Family & Group Tariff Reference',
    tariffSub: 'Transparent local base packages and outstation per-km rates for Tellapur pickups.',
    renderTariffHtml: () => `
      <div class="space-y-6">
        ${renderQuickLocalTable(['sedan', 'ertiga', 'crysta', 'tempo_12', 'tempo_16'])}
        <p class="text-xs sm:text-sm text-muted">Planning a pilgrimage? Explore our fixed <a href="/hyderabad-to-srisailam-cab" class="text-navy-900 font-semibold underline decoration-gold-500">Hyderabad to Srisailam cab package</a> or multi-day <a href="/hyderabad-to-tirupati-cab" class="text-navy-900 font-semibold underline decoration-gold-500">Hyderabad to Tirumala (Tirupati) trips</a>.</p>
      </div>
    `,
    highlightsTitle: 'Popular Bookings from Tellapur',
    highlights: [
      { title: 'Direct Gate Pickup', body: 'Share your gated community tower and gate instructions — chauffeurs coordinate smoothly on WhatsApp before arrival.' },
      { title: '24/7 ORR Airport Runs', body: 'Quick Outer Ring Road connectivity from Tellapur to RGIA Shamshabad Airport for early-morning family flights.' },
      { title: 'Wedding & Event Shuttles', body: '12/16 Tempo Travellers, 12/15 Force Urbania luxury vans and 22–50 seater charter buses for multi-family functions.' },
      { title: 'Honest Exclusions Upfront', body: 'No hidden charges — tolls, border tax, parking and driver allowance (batta) are always clearly disclosed.' }
    ],
    relatedSlugs: ['car-rental-nallagandla', 'hyderabad-to-srisailam-cab', 'hyderabad-to-tirupati-cab', 'airport-taxi-hyderabad'],
    faqs: [
      { q: 'Do you pick up directly inside Tellapur gated communities?', a: 'Yes. Share your community name and gate instructions in the booking form and our driver coordinates directly via WhatsApp.' },
      { q: 'What is the cost for a family trip to Srisailam or Yadagirigutta from Tellapur?', a: 'Fixed base packages are ₹4,200 (Sedan) / ₹5,400 (Ertiga) / ₹7,500 (Crysta) for Yadagirigutta, and ₹7,500 / ₹10,000 / ₹14,500 for Srisailam one-day return (tolls, parking & driver allowance extra).' },
      { q: 'Can I rent a 12 or 16 seater Tempo Traveller from Tellapur?', a: 'Yes. Local 8 Hrs / 80 Km starts at ₹8,500 (12S) and ₹11,500 (16S); outstation starts at ₹28/km Non-AC or ₹30/km AC (12S, min. 300 km/day).' },
      { q: 'Is there any hidden night charge on base tariffs?', a: 'All applicable exclusions (tolls, parking, border tax & driver allowance) are stated openly upfront before confirmation.' }
    ]
  },
  {
    slug: 'corporate-cab-financial-district',
    shortLabel: 'Financial District',
    title: 'Corporate Cab Service Financial District | Sree Ganesh',
    metaDescription: 'Executive Innova Crysta, Force Urbania & corporate bus rentals in Financial District, Hyderabad. GST invoices (36CNRPG1515J1ZV) for office claims.',
    eyebrow: 'Executive & Team Mobility',
    h1: 'Corporate Cab Service in Financial District',
    heroBadge: 'GST Invoices · 5 to 50 Seater Fleet',
    heroWidth: 720,
    heroHeight: 450,
    heroImage: '/assets/images/fleet-urbania-12.webp',
    heroAlt: 'Metallic grey Force Urbania luxury corporate van serving Financial District Hyderabad',
    lead: 'Dependable executive sedans, Toyota Innova Crysta MPVs, Force Urbania luxury vans and 22–50 seater charter coaches serving Financial District, Nanakramguda, Kokapet, Gachibowli and HITEC City — with formal GST invoices for office claims.',
    bookingDefaults: { trip: 'corporate', cat: 'urbania', vehicle: 'urbania_12' },
    roadNote: CARS_NOTE,
    tariffHeading: 'Corporate Fleet Tariff Summary',
    tariffSub: 'Live verified rates from Sedan through 50-seater coach. GSTIN: 36CNRPG1515J1ZV.',
    renderTariffHtml: () => renderQuickLocalTable(['sedan', 'crysta', 'urbania_12', 'urbania_15', 'bus_22', 'bus_28', 'bus_40', 'bus_50']),
    highlightsTitle: 'Built for IT Campuses, VIP Guests & Events',
    highlights: [
      { title: 'Leadership & Client Transfers', body: 'Clean AC Innova Crysta (8S) and Force Urbania (12S/15S) vans for airport pickups and multi-stop business roadshows.' },
      { title: 'Team Offsites & Conferences', body: '12/16 Tempo Travellers and 22–50 seater charter buses with clear AC/Non-AC highway tariffs.' },
      { title: 'Simple GST Invoice Request', body: 'Tick "GST Invoice Required" in the booking calculator so corporate billing details are captured cleanly before dispatch.' },
      { title: '24/7 Direct Owner Coordination', body: 'Immediate dispatch and multi-vehicle scheduling via +91 88974 75573 or +91 85550 55322.' }
    ],
    relatedSlugs: ['urbania-rental-hyderabad', 'bus-rental-hyderabad', 'car-rental-gachibowli', 'airport-taxi-hyderabad'],
    faqs: [
      { q: 'Do you provide GST invoices for Financial District corporate bookings?', a: 'Yes. GST invoices under GSTIN 36CNRPG1515J1ZV (Sree Ganesh Travels Services) are issued upon request.' },
      { q: 'Which vehicles are preferred for executive guests?', a: 'Our Toyota Innova Crysta (8 Seater, ₹3,499 for 4h/40km) and Force Urbania (12 Seater ₹13,500 / 15 Seater ₹16,500 for 8h/80km) are popular for executive travel.' },
      { q: 'Can we book multiple buses for a company offsite or conference?', a: 'Yes. Select Group & Corporate Transportation in the booking form below and share headcount, pickup points and schedule.' },
      { q: 'Are outstation corporate team retreats supported?', a: 'Yes. Outstation rates run per km (min. 300 km/day billing) across all 11 vehicles, with tolls, border tax, parking & batta additional.' }
    ]
  },
  {
    slug: 'hyderabad-to-srisailam-cab',
    shortLabel: 'Srisailam Cab',
    title: 'Hyderabad to Srisailam Cab — From ₹7,500 | Sree Ganesh',
    metaDescription: 'Fixed-fare Hyderabad to Srisailam Mallikarjuna Jyotirlinga cab packages. 1-day from ₹7,500 & 2-day from ₹9,000. Sedan, Ertiga & Innova Crysta.',
    eyebrow: 'Verified Pilgrimage Package',
    h1: 'Hyderabad to Srisailam Cab Package',
    heroBadge: '1-Day ₹7,500 · 2-Day ₹9,000',
    heroWidth: 720,
    heroHeight: 450,
    heroImage: '/assets/images/tour-srisailam.webp',
    heroAlt: 'Srisailam Mallikarjuna temple gopuram, Nallamala forest hills and Krishna reservoir dam',
    lead: 'Transparent fixed-fare return cab packages from Hyderabad to Sri Bhramaramba Mallikarjuna Swamy Jyotirlinga Temple in Srisailam — with experienced Nallamala highway chauffeurs and doorstep West Hyderabad pickups.',
    bookingDefaults: { trip: 'outstation', cat: 'cars', vehicle: 'sedan' },
    roadNote: OUTSTATION_NOTE,
    tariffHeading: 'Verified Srisailam Return Package Fares',
    tariffSub: 'Fixed one-day and two-day return package fares from Hyderabad.',
    renderTariffHtml: () => `
      <div class="space-y-5">
        ${renderSrisailamTable()}
        <div class="rounded-lg border border-gold-500/40 bg-gold-100/60 p-4 text-xs sm:text-sm text-navy-900 leading-relaxed space-y-1.5">
          <div class="font-display font-bold text-navy-900">Fixed Srisailam Tour Package vs General Per-Km Outstation Estimate</div>
          <p>The table above shows our <strong>fixed Srisailam return tour packages</strong> (for example, <strong>2-Day Innova Crysta = ₹18,000 fixed return</strong>). The booking calculator below uses our <strong>general outstation per-km rate</strong> (minimum 300 km/day — e.g., <strong>2-Day Innova Crysta = 600 km &times; ₹25/km = ₹15,000 base estimate</strong>). Both options exclude highway tolls, parking, state border tax (if applicable) and daily driver allowance (batta).</p>
        </div>
        <p class="text-xs sm:text-sm text-muted">Doorstep pickups across Nallagandla, Gopanapally, Gachibowli, <a href="/car-rental-tellapur" class="text-navy-900 font-semibold underline decoration-gold-500">Tellapur</a>, Kondapur, Madhapur, HITEC City and Greater Hyderabad.</p>
      </div>
    `,
    highlightsTitle: 'Planning Your Srisailam Darshan Trip',
    highlights: [
      { title: '1-Day vs 2-Day Return', body: 'Choose 1-day return for early departure and same-night return, or 2-day return for relaxed darshan, Pathala Ganga and Sakshi Ganapati.' },
      { title: 'Nallamala Ghat Experience', body: 'Drivers familiar with forest check-post timings, ghat turns and convenient family meal stops.' },
      { title: 'Group Pilgrimage Fleet', body: 'Travelling with 9+ family members? Call +91 88974 75573 for 12/16 Tempo Traveller, Urbania or bus quotes.' },
      { title: 'Clear Base Exclusions', body: 'Highway tolls, temple/forest parking fees and daily driver allowance (batta) are extra at actuals.' }
    ],
    relatedSlugs: ['hyderabad-to-tirupati-cab', 'outstation-cabs-hyderabad', 'tempo-traveller-rental-hyderabad', 'innova-crysta-rental-hyderabad'],
    faqs: [
      { q: 'What is the fare for a one-day Hyderabad to Srisailam return cab?', a: 'Verified fixed base fares are ₹7,500 (Sedan 5S), ₹10,000 (Ertiga 7S) and ₹14,500 (Innova Crysta 8S).' },
      { q: 'What is the fare for a two-day Srisailam return trip?', a: 'Two-day return base fares are ₹9,000 (Sedan), ₹12,000 (Ertiga) and ₹18,000 (Innova Crysta).' },
      { q: 'Are tolls, parking and driver allowance included in the Srisailam package?', a: 'No. Tolls, parking fees and driver allowance are additional and clarified transparently before departure.' },
      { q: 'Can we book a Tempo Traveller or bus for a large family pilgrimage to Srisailam?', a: 'Yes. Call +91 88974 75573 or +91 85550 55322 for group Tempo Traveller, Urbania or charter bus pricing.' }
    ]
  },
  {
    slug: 'hyderabad-to-tirupati-cab',
    shortLabel: 'Tirupati Cab',
    title: 'Hyderabad to Tirupati Cab & Tempo Traveller | Sree Ganesh',
    metaDescription: 'Book Hyderabad to Tirumala (Tirupati) outstation cabs, Innova Crysta, 12/16 Tempo Traveller & Urbania. Min. 300 km/day rates from ₹14/km AC.',
    eyebrow: 'Tirumala Pilgrimage Route',
    h1: 'Hyderabad to Tirumala (Tirupati) Cab & Tempo Traveller',
    heroBadge: 'From ₹14/km AC · Min. 300 Km/Day',
    heroWidth: 720,
    heroHeight: 450,
    heroImage: '/assets/images/tour-tirupati.webp',
    heroAlt: 'Tirumala Tirupati hills and temple gopuram at dawn for pilgrimage trips from Hyderabad',
    lead: 'Comfortable multi-day private cars, Innova Crysta MPVs, 12/16 seater Tempo Travellers, Force Urbania vans and charter buses from Hyderabad to Tirumala (Tirupati) — billed strictly per verified outstation per-km tariffs.',
    bookingDefaults: { trip: 'outstation', cat: 'tempo', vehicle: 'tempo_12' },
    roadNote: OUTSTATION_NOTE,
    tariffHeading: 'Verified Outstation Rates for Tirumala Trips (Min. 300 Km/Day)',
    tariffSub: 'Per-km highway rates for Hyderabad to Tirupati outstation round trips.',
    renderTariffHtml: () => `
      <div class="space-y-5">
        ${renderOutstationRateTable(['sedan', 'ertiga', 'crysta', 'tempo_12', 'tempo_16', 'urbania_12', 'urbania_15'])}
        <p class="text-xs sm:text-sm text-muted rounded-lg border border-slate-200 bg-slate-50 p-3.5 leading-relaxed"><strong>Billing clarity:</strong> Tirumala (Tirupati) trips are billed under our <strong>general per-km outstation tariff (min. 300 km/day)</strong> — not a fixed package. Highway tolls, Andhra Pradesh border permit/tax, hill parking and daily driver allowance (batta) are additional at actuals.</p>
      </div>
    `,
    highlightsTitle: 'Vehicle Guide & Pilgrimage Stops',
    highlights: [
      { title: 'Small Families (2–4)', body: 'AC Sedan (₹14/km) gives economical long-distance comfort with boot space for overnight bags.' },
      { title: 'Joint Families (5–8)', body: 'Ertiga (₹18/km) or Innova Crysta (₹25/km) keeps everyone together comfortably across multi-day darshan trips.' },
      { title: 'Large Groups (10–16+)', body: '12/16 Tempo Traveller (₹28–₹35/km) or AC Force Urbania (₹40–₹45/km) avoids splitting into multiple cars.' },
      { title: 'Optional Temple Add-Ons', body: 'Include Sri Padmavathi Ammavari Temple, Srikalahasti or Kanipakam by mentioning stops in your WhatsApp enquiry.' }
    ],
    relatedSlugs: ['hyderabad-to-srisailam-cab', 'tempo-traveller-rental-hyderabad', 'urbania-rental-hyderabad', 'outstation-cabs-hyderabad'],
    faqs: [
      { q: 'How is a Hyderabad to Tirumala (Tirupati) cab billed?', a: 'Multi-day Tirumala trips use our verified outstation per-km rate (Sedan ₹14/km, Ertiga ₹18/km, Innova Crysta ₹25/km, Tempo ₹28–₹35/km, Urbania ₹40–₹45/km) with a minimum of 300 km per travel day.' },
      { q: 'Are Andhra Pradesh state border permits and tolls included?', a: 'No. Inter-state border tax, highway tolls, parking fees and daily driver allowance (batta) are additional at actuals.' },
      { q: 'Can we include Kanipakam, Srikalahasti or Padmavathi Temple?', a: 'Yes. Mention your planned stops when sending your WhatsApp enquiry so we confirm accurate total route distance and quote.' },
      { q: 'Do you have AC Tempo Travellers and Urbania vans for big families?', a: 'Yes. We offer 12/16-seater Tempo Travellers (Non-AC & AC) and 12/15-seater Force Urbania (AC only) for Tirumala group pilgrimages.' }
    ]
  }
];

export { SEO_EXTRA_PAGES };
