import { VEHICLES } from './data.js';

const LIMITS = Object.freeze({
  MAX_PASSENGERS: 100,
  MAX_DAYS: 90,
  MAX_EXTRA_KM: 5000,
  MAX_EXTRA_HR: 120,
  MAX_EST_DISTANCE: 25000,
  MAX_TEXT_NAME: 80,
  MAX_TEXT_PHONE: 20,
  MAX_TEXT_LOCATION: 160,
  MAX_TEXT_FLIGHT: 30,
  MAX_TEXT_TRAIN: 60,
  MAX_TEXT_NOTES: 400
});

function fmtINR(val) {
  return '₹' + Math.round(Number(val)).toLocaleString('en-IN');
}

function getVehicle(id) {
  return VEHICLES.find(v => v.id === id) || null;
}

function parseStrictNonNegativeInt(raw, allowEmpty, maxVal = Number.MAX_SAFE_INTEGER) {
  const s = String(raw === undefined || raw === null ? '' : raw).trim();
  if (s === '') return allowEmpty ? { valid: true, value: 0, empty: true, tooLarge: false } : { valid: false, value: null, empty: true, tooLarge: false };
  if (!/^\d+$/.test(s)) return { valid: false, value: null, empty: false, tooLarge: false };
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n < 0) return { valid: false, value: null, empty: false, tooLarge: false };
  if (n > maxVal) return { valid: false, value: null, empty: false, tooLarge: true };
  return { valid: true, value: n, empty: false, tooLarge: false };
}

function parseStrictPositiveInt(raw, allowEmpty, maxVal = Number.MAX_SAFE_INTEGER) {
  const res = parseStrictNonNegativeInt(raw, allowEmpty, maxVal);
  if (!res.valid) return res;
  if (res.empty) return res;
  if (res.value < 1) return { valid: false, value: null, empty: false, tooLarge: false };
  return res;
}

function getOutstationRateInfo(v, acPref) {
  if (v.outstationMode === 'single') {
    return { rate: v.outstationRate, label: `₹${v.outstationRate}/km`, acText: null };
  }
  if (v.outstationMode === 'ac_only') {
    return { rate: v.outstationAc, label: `₹${v.outstationAc}/km (AC)`, acText: 'AC' };
  }
  const isNonAc = acPref === 'non_ac';
  const r = isNonAc ? v.outstationNonAc : v.outstationAc;
  return { rate: r, label: `₹${r}/km (${isNonAc ? 'Non-AC' : 'AC'})`, acText: isNonAc ? 'Non-AC' : 'AC' };
}

function calculateFare(params) {
  const tripType = params && params.tripType ? String(params.tripType) : '';
  const v = getVehicle(params && params.vehicleId);
  if (!v) {
    return {
      valid: false,
      mode: tripType || 'local',
      vehicle: null,
      total: null,
      totalLabel: 'Select a vehicle',
      error: 'Please select a valid vehicle.'
    };
  }

  if (tripType === 'local') {
    const reqPkg = params.localPkgId !== undefined && params.localPkgId !== null && params.localPkgId !== '';
    const pkg = reqPkg
      ? v.localPackages.find(p => p.id === params.localPkgId) || null
      : v.localPackages[0];
    if (!pkg) {
      return {
        valid: false,
        mode: 'local',
        vehicle: v,
        total: null,
        totalLabel: 'Check Package',
        error: 'Selected rental package is not valid for this vehicle.'
      };
    }

    const hasExtraKm = v.extraKm !== null;
    const hasExtraHr = v.extraHr !== null;

    const kmParsed = hasExtraKm
      ? parseStrictNonNegativeInt(params.extraKm, true, LIMITS.MAX_EXTRA_KM)
      : { valid: true, value: 0, empty: true, tooLarge: false };
    if (!kmParsed.valid) {
      return {
        valid: false,
        mode: 'local',
        vehicle: v,
        pkg,
        total: null,
        totalLabel: 'Check Inputs',
        error: kmParsed.tooLarge
          ? `Maximum ${LIMITS.MAX_EXTRA_KM.toLocaleString('en-IN')} extra km.`
          : 'Enter a valid whole number (0 or more) for extra km.'
      };
    }

    const hrParsed = hasExtraHr
      ? parseStrictNonNegativeInt(params.extraHr, true, LIMITS.MAX_EXTRA_HR)
      : { valid: true, value: 0, empty: true, tooLarge: false };
    if (!hrParsed.valid) {
      return {
        valid: false,
        mode: 'local',
        vehicle: v,
        pkg,
        total: null,
        totalLabel: 'Check Inputs',
        error: hrParsed.tooLarge
          ? `Maximum ${LIMITS.MAX_EXTRA_HR} extra hours.`
          : 'Enter a valid whole number (0 or more) for extra hours.'
      };
    }

    const extraKm = kmParsed.value;
    const extraHr = hrParsed.value;
    const extraKmCost = hasExtraKm ? extraKm * v.extraKm : 0;
    const extraHrCost = hasExtraHr ? extraHr * v.extraHr : 0;
    const total = pkg.price + extraKmCost + extraHrCost;

    const exclusions = v.category === 'cars'
      ? 'Any applicable tolls, parking or unconfirmed charges will be confirmed by Sree Ganesh Travels.'
      : (hasExtraKm
        ? 'Tolls, parking and driver food allowance are additional. Extra hourly charges are subject to enquiry.'
        : 'Tolls, parking and driver food allowance are additional. Urbania extra km and extra hourly charges are subject to enquiry.');

    return {
      valid: true,
      mode: 'local',
      vehicle: v,
      pkg,
      baseFare: pkg.price,
      hasExtraKm,
      hasExtraHr,
      extraKm,
      extraHr,
      extraKmRate: v.extraKm,
      extraHrRate: v.extraHr,
      extraKmCost,
      extraHrCost,
      total,
      totalLabel: 'Estimated Fare',
      exclusions
    };
  }

  if (tripType === 'outstation') {
    const rawAc = params.acPref;
    if (v.outstationMode === 'dual' && rawAc !== undefined && rawAc !== null && rawAc !== '' && rawAc !== 'ac' && rawAc !== 'non_ac') {
      return {
        valid: false,
        mode: 'outstation',
        vehicle: v,
        total: null,
        totalLabel: 'Check Options',
        error: 'Please choose AC or Non-AC.'
      };
    }
    const acPref = v.outstationMode === 'dual' ? (rawAc === 'non_ac' ? 'non_ac' : 'ac') : 'ac';
    const rateInfo = getOutstationRateInfo(v, acPref);

    const daysParsed = parseStrictPositiveInt(params.days, false, LIMITS.MAX_DAYS);
    if (!daysParsed.valid) {
      return {
        valid: false,
        mode: 'outstation',
        vehicle: v,
        rateInfo,
        total: null,
        totalLabel: 'Check Inputs',
        error: daysParsed.tooLarge
          ? `Maximum online booking is ${LIMITS.MAX_DAYS} days. Please contact us for longer contracts.`
          : 'Travel days must be a positive whole number.'
      };
    }

    const distParsed = parseStrictNonNegativeInt(params.estKm, true, LIMITS.MAX_EST_DISTANCE);
    if (!distParsed.valid) {
      return {
        valid: false,
        mode: 'outstation',
        vehicle: v,
        rateInfo,
        total: null,
        totalLabel: 'Check Inputs',
        error: distParsed.tooLarge
          ? `Maximum estimated distance is ${LIMITS.MAX_EST_DISTANCE.toLocaleString('en-IN')} km.`
          : 'Enter a whole number of kilometres or leave blank.'
      };
    }

    const days = daysParsed.value;
    const hasEstKm = !distParsed.empty && distParsed.value > 0;
    const estKm = hasEstKm ? distParsed.value : null;

    const minBillableKm = days * 300;
    const chargeableKm = hasEstKm ? Math.max(estKm, minBillableKm) : minBillableKm;
    const total = chargeableKm * rateInfo.rate;
    const totalLabel = hasEstKm ? 'Estimated Base Fare' : 'Minimum Base Fare';
    const exclusions = 'Tolls, border tax, parking charges and driver allowance (batta) are additional. Final distance, billing duration and total fare are subject to confirmation by Sree Ganesh Travels.';

    return {
      valid: true,
      mode: 'outstation',
      vehicle: v,
      rateInfo,
      days,
      hasEstKm,
      estKm,
      minBillableKm,
      chargeableKm,
      baseFare: total,
      total,
      totalLabel,
      exclusions
    };
  }

  if (tripType === 'airport' || tripType === 'railway' || tripType === 'corporate') {
    return {
      valid: true,
      mode: tripType,
      vehicle: v,
      total: null,
      totalLabel: 'Estimated Fare',
      exclusions: 'Custom quote will be shared by Sree Ganesh Travels based on your pickup, destination and schedule.'
    };
  }

  return {
    valid: false,
    mode: tripType || 'unknown',
    vehicle: v,
    total: null,
    totalLabel: 'Check Travel Type',
    error: 'Please select a valid travel type.'
  };
}

/* =========================================================================
   CALENDAR-DATE MATH & INDIAN STANDARD TIME (IST, UTC+05:30) HELPERS
   ========================================================================= */
function getNowInIST() {
  const now = new Date();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(now);
    const map = {};
    parts.forEach(p => { map[p.type] = p.value; });
    const hh = map.hour === '24' ? '00' : map.hour;
    return {
      dateIso: `${map.year}-${map.month}-${map.day}`,
      timeMinutes: Number(hh) * 60 + Number(map.minute)
    };
  } catch (e) {
    const istMs = now.getTime() + (330 * 60000);
    const ist = new Date(istMs);
    const y = ist.getUTCFullYear();
    const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
    const d = String(ist.getUTCDate()).padStart(2, '0');
    return {
      dateIso: `${y}-${m}-${d}`,
      timeMinutes: ist.getUTCHours() * 60 + ist.getUTCMinutes()
    };
  }
}

function parseCalendarDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== m - 1 || utc.getUTCDate() !== d) return null;
  return utc;
}

function formatCalendarDateUTC(utcDate) {
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(iso, deltaDays) {
  const utc = parseCalendarDate(iso);
  if (!utc) return '';
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  return formatCalendarDateUTC(utc);
}

function diffDaysInclusive(startIso, endIso) {
  const a = parseCalendarDate(startIso);
  const b = parseCalendarDate(endIso);
  if (!a || !b) return null;
  const dayNumA = Math.floor(a.getTime() / 86400000);
  const dayNumB = Math.floor(b.getTime() / 86400000);
  return (dayNumB - dayNumA) + 1;
}

export {
  LIMITS,
  fmtINR,
  getVehicle,
  parseStrictNonNegativeInt,
  parseStrictPositiveInt,
  getOutstationRateInfo,
  calculateFare,
  getNowInIST,
  parseCalendarDate,
  formatCalendarDateUTC,
  addDaysIso,
  diffDaysInclusive
};
