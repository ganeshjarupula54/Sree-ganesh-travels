import { VEHICLES, PACKAGES_DATA, TRIP_LABELS, state } from './data.js';
import {
  LIMITS, fmtINR, getVehicle, parseStrictNonNegativeInt, parseStrictPositiveInt,
  getOutstationRateInfo, calculateFare, getNowInIST, parseCalendarDate,
  addDaysIso, diffDaysInclusive
} from './pricing.js';
import { renderIcons } from './icons.js';
import { trackEvent, registerRevokeHandler } from './analytics.js';

let toastTimer = null;
let fareTrackTimer = null;
let liveRegionTimer = null;
let fareTrackingArmed = false;

function setFareTrackingArmed(armed) {
  fareTrackingArmed = Boolean(armed);
  if (!fareTrackingArmed) {
    if (fareTrackTimer) {
      clearTimeout(fareTrackTimer);
      fareTrackTimer = null;
    }
  }
}

function announceFareUpdate(message, immediate = false) {
  if (liveRegionTimer) {
    clearTimeout(liveRegionTimer);
    liveRegionTimer = null;
  }
  const region = document.getElementById('bw-fare-live-region');
  if (!region) return;
  if (immediate || !message) {
    region.textContent = message || '';
    return;
  }
  liveRegionTimer = setTimeout(() => {
    liveRegionTimer = null;
    region.textContent = message;
  }, 80);
}

function cancelFareTimer() {
  if (fareTrackTimer) {
    clearTimeout(fareTrackTimer);
    fareTrackTimer = null;
  }
  if (liveRegionTimer) {
    clearTimeout(liveRegionTimer);
    liveRegionTimer = null;
  }
}

registerRevokeHandler(() => {
  cancelFareTimer();
});

function scheduleFareEvent(payload, liveMessage) {
  cancelFareTimer();
  if (liveMessage && fareTrackingArmed) announceFareUpdate(liveMessage, false);
  if (!fareTrackingArmed) return;
  fareTrackTimer = setTimeout(() => {
    fareTrackTimer = null;
    trackEvent('fare_calculated', payload);
  }, 350);
}

    function showToast(msg) {
      const toast = document.getElementById('toast');
      const text = document.getElementById('toast-text');
      if (!toast || !text) return;
      text.textContent = msg;
      toast.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.add('hidden'), 2600);
    }

    function copyText(text, successMsg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
      } else {
        fallbackCopy(text, successMsg);
      }
    }

    function fallbackCopy(text, successMsg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg);
      } catch (e) {
        showToast('Please copy manually');
      }
      document.body.removeChild(ta);
    }

    function setFieldError(inputId, msg) {
      const input = document.getElementById(inputId);
      const err = document.getElementById('err-' + inputId);
      if (input) {
        input.classList.toggle('field-error', Boolean(msg));
        input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      }
      if (err) {
        err.textContent = msg || '';
        err.classList.toggle('hidden', !msg);
      }
      return Boolean(msg);
    }

    function focusFirstError(ids) {
      for (const id of ids) {
        const err = document.getElementById('err-' + id);
        if (err && !err.classList.contains('hidden')) {
          const inp = document.getElementById(id);
          if (inp) {
            inp.focus({ preventScroll: false });
            inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          break;
        }
      }
    }

    function renderSummaryRow(container, term, val, accent) {
      const row = document.createElement('div');
      row.className = 'flex items-baseline justify-between gap-3';
      const dt = document.createElement('dt');
      dt.className = 'text-muted';
      dt.textContent = term;
      const dd = document.createElement('dd');
      dd.className = accent ? 'font-semibold text-gold-600 text-right tabular-nums' : 'font-semibold text-navy-900 text-right tabular-nums';
      dd.textContent = val;
      row.appendChild(dt);
      row.appendChild(dd);
      container.appendChild(row);
    }

    /* =========================================================================
       REFINED LOCAL & OUTSTATION RENTAL VEHICLE CARDS
       ========================================================================= */

    function setAdvancedOpen(open = true) {
      state.booking.advancedOpen = Boolean(open);
      const panel = document.getElementById('bw-advanced-panel');
      if (panel && state.booking.advancedOpen) panel.classList.remove('hidden');
    }

    function setReviewMode(open) {
      state.booking.reviewOpen = Boolean(open);
      document.getElementById('booking-form-view').classList.toggle('hidden', state.booking.reviewOpen);
      document.getElementById('booking-review-view').classList.toggle('hidden', !state.booking.reviewOpen);
      const ctaWrap = document.getElementById('summary-cta-wrap');
      if (ctaWrap) ctaWrap.classList.toggle('hidden', state.booking.reviewOpen);
      if (state.booking.reviewOpen) {
        buildReviewAndWhatsApp();
        const sec = document.getElementById('booking-section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    function populateVehicleDropdown(preserveSelection) {
      const cat = document.getElementById('bw-category').value;
      const vSel = document.getElementById('bw-vehicle');
      const prev = preserveSelection ? vSel.value : '';
      const list = cat === 'all' ? VEHICLES : VEHICLES.filter(v => v.category === cat);
      vSel.textContent = '';
      const defOpt = document.createElement('option');
      defOpt.value = '';
      defOpt.textContent = 'Select a vehicle';
      vSel.appendChild(defOpt);
      for (const v of list) {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = `${v.name} — ${v.seatingLabel}`;
        vSel.appendChild(opt);
      }
      if (prev && list.some(v => v.id === prev)) {
        vSel.value = prev;
      } else {
        vSel.value = '';
        state.booking.vehicleSelected = false;
      }
    }

    function syncTourPackageForVehicleAndDays() {
      const tour = state.booking.tourPackage;
      if (!tour) return;
      const v = getVehicle(document.getElementById('bw-vehicle')?.value);
      if (!v) return;
      if (tour.kind === 'fixed') {
        const pkg = PACKAGES_DATA.find(p => p.id === tour.pkgId);
        if (!pkg) return;
        let trip = pkg.trips.find(t => t.id === tour.tripId) || pkg.trips[0];
        const daysVal = document.getElementById('bw-days')?.value;
        let overMultiDay = false;
        if (pkg.id === 'srisailam' && daysVal) {
          const nDays = Number(daysVal);
          if (nDays === 1 && pkg.trips[0]) trip = pkg.trips[0];
          else if (nDays === 2 && pkg.trips[1]) trip = pkg.trips[1];
          else if (nDays > 2) overMultiDay = true;
        }
        tour.tripId = trip.id;
        tour.tripLabel = overMultiDay ? `${daysVal} Days Outstation Return` : trip.label;
        tour.days = Number(daysVal || trip.days || 1);
        const rate = !overMultiDay ? trip.rates.find(r => r.vehicleId === v.id) : null;
        tour.vehicleId = v.id;
        tour.vehicleName = rate ? rate.vehicle : v.name;
        tour.seats = rate ? rate.seats : v.seatingLabel;
        if (rate) {
          tour.price = rate.price;
          tour.customGroup = false;
          tour.note = pkg.note;
        } else {
          tour.price = null;
          tour.customGroup = true;
          tour.note = 'Route-based custom quotation confirmed directly by Sree Ganesh Travels.';
        }
      } else if (tour.kind === 'outstation11') {
        const daysVal = document.getElementById('bw-days')?.value;
        tour.vehicleId = v.id;
        tour.vehicleName = v.name;
        tour.seats = v.seatingLabel;
        if (daysVal) tour.days = Number(daysVal);
      }
    }

    function updateSelectedVehicleBar() {
      const bar = document.getElementById('bw-selected-vehicle-bar');
      const picker = document.getElementById('bw-vehicle-picker');
      const v = getVehicle(document.getElementById('bw-vehicle').value);
      const showCompactBar = Boolean(v && state.booking.vehicleSelected && !state.booking.choosingVehicle);

      if (bar) bar.classList.toggle('hidden', !showCompactBar);
      if (picker) picker.classList.toggle('hidden', showCompactBar);

      if (showCompactBar && v) {
        const tripType = document.getElementById('bw-trip-type').value;
        document.getElementById('bw-sel-bar-name').textContent = v.name;
        let meta = `${v.seatingLabel} · ${TRIP_LABELS[tripType]}`;
        const tour = state.booking.tourPackage;
        if (tour && tour.vehicleId === v.id) {
          meta = (!tour.customGroup && typeof tour.price === 'number')
            ? `${v.seatingLabel} · ${tour.name} (${fmtINR(tour.price)})`
            : `${v.seatingLabel} · ${tour.name} (Fare on Call)`;
        } else if (tripType === 'local') {
          const pkgId = document.getElementById('bw-local-pkg').value;
          const pkg = v.localPackages.find(p => p.id === pkgId) || v.localPackages[0];
          meta = `${v.seatingLabel} · ${pkg.label} (${fmtINR(pkg.price)})`;
        } else if (tripType === 'outstation') {
          const acPref = v.outstationMode === 'dual' ? document.getElementById('bw-ac').value : 'ac';
          const rInfo = getOutstationRateInfo(v, acPref);
          meta = `${v.seatingLabel} · ${rInfo.label}`;
        }
        document.getElementById('bw-sel-bar-meta').textContent = meta;
      }
    }

    function updateLiveSummary() {
      const tripType = document.getElementById('bw-trip-type').value;
      const v = getVehicle(document.getElementById('bw-vehicle').value);
      const emptyEl = document.getElementById('summary-empty-state');
      const popEl = document.getElementById('summary-populated-state');
      const mobLabel = document.getElementById('bw-mobile-fare-label');
      const mobTotal = document.getElementById('bw-mobile-fare-total');
      const stickyBar = document.getElementById('mob-sticky-fare-bar');
      const stickyLabel = document.getElementById('mob-sticky-label');
      const stickyTotal = document.getElementById('mob-sticky-total');

      syncTourPackageForVehicleAndDays();
      updateSelectedVehicleBar();

      const asideEl = document.getElementById('trip-summary-aside');
      if (!v || !state.booking.vehicleSelected) {
        if (asideEl) {
          asideEl.classList.add('hidden', 'lg:block');
          asideEl.classList.remove('lg:sticky', 'lg:top-24');
        }
        if (stickyBar) stickyBar.classList.add('hidden');
        document.body.classList.remove('has-sticky-fare');
        if (emptyEl) emptyEl.classList.remove('hidden');
        if (popEl) popEl.classList.add('hidden');
        if (mobLabel) mobLabel.textContent = 'Estimated Fare';
        if (mobTotal) mobTotal.textContent = 'Select a vehicle';
        return;
      }

      if (asideEl) {
        asideEl.classList.remove('hidden');
        asideEl.classList.add('lg:sticky', 'lg:top-24');
      }
      if (stickyBar) stickyBar.classList.remove('hidden');
      document.body.classList.toggle('has-sticky-fare', Boolean(stickyBar));
      if (emptyEl) emptyEl.classList.add('hidden');
      if (popEl) popEl.classList.remove('hidden');

      const tour = state.booking.tourPackage;
      const imgEl = document.getElementById('bw-summary-img');
      if (imgEl) {
        if (tour && tour.image) {
          imgEl.src = tour.image;
          imgEl.alt = tour.alt || tour.name;
        } else {
          const acVal = tripType === 'outstation' && v.outstationMode === 'dual'
            ? (document.getElementById('bw-ac')?.value || 'ac')
            : 'ac';
          imgEl.src = tripType === 'outstation'
            ? ((acVal === 'non_ac' && v.outNonAcImage) ? v.outNonAcImage : (v.outImage || v.image))
            : v.image;
          imgEl.alt = v.alt;
        }
      }

      const listEl = document.getElementById('bw-summary-breakdown');
      const labelEl = document.getElementById('bw-summary-label');
      const totalEl = document.getElementById('bw-summary-total');
      const exclEl = document.getElementById('bw-summary-exclusions');
      listEl.textContent = '';

      if (tour) {
        document.getElementById('bw-summary-vehicle').textContent = `${tour.name} Package`;
        document.getElementById('bw-summary-subtitle').textContent = tour.kind === 'fixed'
          ? `${tour.tripLabel} · ${v.name} (${v.seatingLabel})`
          : `${tour.stateName} · ${v.name} (${v.seatingLabel})`;

        renderSummaryRow(listEl, 'Destination', tour.name, false);
        if (tour.kind === 'fixed') {
          renderSummaryRow(listEl, 'Package Option', tour.tripLabel, false);
          renderSummaryRow(listEl, 'Selected Vehicle', `${v.name} (${v.seatingLabel})`, false);
          if (tour.itinerary) {
            renderSummaryRow(listEl, 'Sightseeing', `${tour.itinerary.length} iconic spots covered`, false);
          }
        } else {
          renderSummaryRow(listEl, 'Region / State', tour.stateName, false);
          renderSummaryRow(listEl, 'Selected Vehicle', `${v.name} (${v.seatingLabel})`, false);
          renderSummaryRow(listEl, 'Planned Days', `${tour.days} day${tour.days > 1 ? 's' : ''}`, false);
        }

        if (!tour.customGroup && typeof tour.price === 'number') {
          labelEl.textContent = 'Package Base Fare';
          totalEl.textContent = fmtINR(tour.price);
          if (mobLabel) mobLabel.textContent = 'Package Base Fare';
          if (mobTotal) mobTotal.textContent = fmtINR(tour.price);
          if (stickyLabel) stickyLabel.textContent = `${tour.name} · ${v.name}`;
          if (stickyTotal) stickyTotal.textContent = fmtINR(tour.price);
          exclEl.textContent = tour.note || 'Tolls, parking & driver allowance are additional.';
          scheduleFareEvent({
            trip_type: tripType,
            vehicle_id: v.id,
            package_id: tour.pkgId,
            estimated_fare_inr: tour.price,
            currency: 'INR'
          }, `${tour.name}, ${v.name}: package base fare ${fmtINR(tour.price)}.`);
        } else {
          cancelFareTimer();
          announceFareUpdate('');
          labelEl.textContent = 'Tariff';
          totalEl.textContent = 'Fare on Call';
          if (mobLabel) mobLabel.textContent = 'Tariff';
          if (mobTotal) mobTotal.textContent = 'Fare on Call';
          if (stickyLabel) stickyLabel.textContent = `${tour.name} · ${v.name}`;
          if (stickyTotal) stickyTotal.textContent = 'Fare on Call';
          exclEl.textContent = tour.note || 'Route-based tariff confirmed directly by Sree Ganesh Travels.';
        }
        return;
      }

      document.getElementById('bw-summary-vehicle').textContent = v.name;
      document.getElementById('bw-summary-subtitle').textContent = `${v.seatingLabel} · ${TRIP_LABELS[tripType]}`;

      if (tripType === 'local') {
        const kmOk = v.extraKm === null || parseStrictNonNegativeInt(document.getElementById('bw-extra-km').value, true, LIMITS.MAX_EXTRA_KM).valid;
        const hrOk = v.extraHr === null || parseStrictNonNegativeInt(document.getElementById('bw-extra-hr').value, true, LIMITS.MAX_EXTRA_HR).valid;

        if (!kmOk || !hrOk) {
          cancelFareTimer();
          announceFareUpdate('');
          labelEl.textContent = 'Check Inputs';
          totalEl.textContent = '—';
          if (mobLabel) mobLabel.textContent = 'Check Inputs';
          if (mobTotal) mobTotal.textContent = '—';
          if (stickyLabel) stickyLabel.textContent = 'Check Inputs';
          if (stickyTotal) stickyTotal.textContent = '—';
          renderSummaryRow(listEl, 'Status', `Extra km (max ${LIMITS.MAX_EXTRA_KM}) & hrs (max ${LIMITS.MAX_EXTRA_HR})`, true);
          exclEl.textContent = 'Enter realistic whole numbers within limits.';
          return;
        }

        const fare = calculateFare({
          tripType: 'local',
          vehicleId: v.id,
          localPkgId: document.getElementById('bw-local-pkg').value,
          extraKm: document.getElementById('bw-extra-km').value,
          extraHr: document.getElementById('bw-extra-hr').value
        });

        if (!fare.valid) {
          cancelFareTimer();
          announceFareUpdate('');
          labelEl.textContent = 'Check Inputs';
          totalEl.textContent = '—';
          if (mobLabel) mobLabel.textContent = 'Check Inputs';
          if (mobTotal) mobTotal.textContent = '—';
          if (stickyLabel) stickyLabel.textContent = 'Check Inputs';
          if (stickyTotal) stickyTotal.textContent = '—';
          renderSummaryRow(listEl, 'Status', fare.error || 'Please verify selected package and extras.', true);
          exclEl.textContent = fare.error || 'Please verify selected package and extras.';
          return;
        }

        renderSummaryRow(listEl, `Selected package`, fare.pkg.label, false);
        renderSummaryRow(listEl, 'Rental package', fmtINR(fare.baseFare), false);
        if (fare.hasExtraKm && fare.extraKm > 0) {
          renderSummaryRow(listEl, `Extra kilometres (${fare.extraKm} km × ₹${fare.extraKmRate})`, fmtINR(fare.extraKmCost), false);
        }
        if (fare.hasExtraHr && fare.extraHr > 0) {
          renderSummaryRow(listEl, `Extra hours (${fare.extraHr} hr × ₹${fare.extraHrRate})`, fmtINR(fare.extraHrCost), false);
        }

        labelEl.textContent = fare.totalLabel;
        totalEl.textContent = fmtINR(fare.total);
        if (mobLabel) mobLabel.textContent = fare.totalLabel;
        if (mobTotal) mobTotal.textContent = fmtINR(fare.total);
        if (stickyLabel) stickyLabel.textContent = `${v.name} · ${fare.totalLabel}`;
        if (stickyTotal) stickyTotal.textContent = fmtINR(fare.total);
        exclEl.textContent = fare.exclusions;
        scheduleFareEvent({
          trip_type: 'local',
          vehicle_id: v.id,
          package_id: fare.pkg.id,
          estimated_fare_inr: fare.total,
          currency: 'INR'
        }, `${v.name}, ${fare.pkg.label}: estimated fare ${fmtINR(fare.total)}.`);
      } else if (tripType === 'outstation') {
        const daysParsed = parseStrictPositiveInt(document.getElementById('bw-days').value, false, LIMITS.MAX_DAYS);
        const distParsed = parseStrictNonNegativeInt(document.getElementById('bw-est-distance').value, true, LIMITS.MAX_EST_DISTANCE);

        if (!daysParsed.valid || !distParsed.valid) {
          cancelFareTimer();
          announceFareUpdate('');
          labelEl.textContent = 'Check Inputs';
          totalEl.textContent = '—';
          if (mobLabel) mobLabel.textContent = 'Check Inputs';
          if (mobTotal) mobTotal.textContent = '—';
          if (stickyLabel) stickyLabel.textContent = 'Check Inputs';
          if (stickyTotal) stickyTotal.textContent = '—';
          renderSummaryRow(listEl, 'Status', `Days (1–${LIMITS.MAX_DAYS}) & distance (max ${LIMITS.MAX_EST_DISTANCE.toLocaleString('en-IN')} km)`, true);
          exclEl.textContent = `Enter 1–${LIMITS.MAX_DAYS} travel days and a whole distance up to ${LIMITS.MAX_EST_DISTANCE.toLocaleString('en-IN')} km.`;
          return;
        }

        const acPref = v.outstationMode === 'dual' ? document.getElementById('bw-ac').value : 'ac';
        const fare = calculateFare({
          tripType: 'outstation',
          vehicleId: v.id,
          acPref,
          days: daysParsed.value,
          estKm: document.getElementById('bw-est-distance').value
        });

        if (!fare.valid) {
          cancelFareTimer();
          announceFareUpdate('');
          labelEl.textContent = 'Check Inputs';
          totalEl.textContent = '—';
          if (mobLabel) mobLabel.textContent = 'Check Inputs';
          if (mobTotal) mobTotal.textContent = '—';
          if (stickyLabel) stickyLabel.textContent = 'Check Inputs';
          if (stickyTotal) stickyTotal.textContent = '—';
          renderSummaryRow(listEl, 'Status', fare.error || 'Please verify outstation days and rate.', true);
          exclEl.textContent = fare.error || 'Please verify outstation days and rate.';
          return;
        }

        renderSummaryRow(listEl, 'Tariff rate', fare.rateInfo.label, false);
        renderSummaryRow(listEl, `Minimum billable (${fare.days} day${fare.days > 1 ? 's' : ''} × 300 km)`, `${fare.minBillableKm.toLocaleString('en-IN')} km`, false);
        if (fare.hasEstKm) {
          renderSummaryRow(listEl, 'Estimated distance', `${fare.estKm.toLocaleString('en-IN')} km`, false);
        }
        renderSummaryRow(listEl, 'Chargeable distance', `${fare.chargeableKm.toLocaleString('en-IN')} km`, true);

        labelEl.textContent = fare.totalLabel;
        totalEl.textContent = fmtINR(fare.total);
        if (mobLabel) mobLabel.textContent = fare.totalLabel;
        if (mobTotal) mobTotal.textContent = fmtINR(fare.total);
        if (stickyLabel) stickyLabel.textContent = `${v.name} · ${fare.totalLabel}`;
        if (stickyTotal) stickyTotal.textContent = fmtINR(fare.total);
        exclEl.textContent = fare.exclusions;
        scheduleFareEvent({
          trip_type: 'outstation',
          vehicle_id: v.id,
          ac_preference: fare.rateInfo.acText ? acPref : 'ac',
          days: fare.days,
          chargeable_km: fare.chargeableKm,
          estimated_fare_inr: fare.total,
          currency: 'INR'
        }, `${v.name}, ${fare.days} day${fare.days > 1 ? 's' : ''}: estimated fare ${fmtINR(fare.total)}.`);
      } else {
        cancelFareTimer();
        const fare = calculateFare({ tripType, vehicleId: v.id });
        if (!fare.valid) {
          announceFareUpdate('');
          labelEl.textContent = 'Check Inputs';
          totalEl.textContent = '—';
          renderSummaryRow(listEl, 'Status', fare.error || 'Please verify selected service.', true);
          exclEl.textContent = fare.error || '';
          return;
        }
        renderSummaryRow(listEl, 'Service', TRIP_LABELS[tripType], false);
        renderSummaryRow(listEl, 'Tariff', 'Quote shared on WhatsApp', true);
        labelEl.textContent = 'Estimated Fare';
        totalEl.textContent = 'Request Quote';
        if (mobLabel) mobLabel.textContent = 'Estimated Fare';
        if (mobTotal) mobTotal.textContent = 'Request Quote';
        if (stickyLabel) stickyLabel.textContent = `${v.name} · ${TRIP_LABELS[tripType]}`;
        if (stickyTotal) stickyTotal.textContent = 'Request Quote';
        exclEl.textContent = fare.exclusions;
        announceFareUpdate(`${v.name}, ${TRIP_LABELS[tripType]}: tariff confirmed on WhatsApp.`);
      }
    }

    function syncOutstationFromDates(changedField) {
      if (state.isSyncingDates) return;
      state.isSyncingDates = true;
      try {
        const way = document.getElementById('bw-way').value;
        const pickupStr = document.getElementById('bw-date').value;
        const returnInput = document.getElementById('bw-return-date');
        const daysInput = document.getElementById('bw-days');
        const hint = document.getElementById('bw-duration-hint');

        if (pickupStr && returnInput) returnInput.min = pickupStr;

        if (way !== 'Round Trip') {
          const dParsed = parseStrictPositiveInt(daysInput.value, false);
          if (hint) hint.textContent = dParsed.valid ? `Min. ${(dParsed.value * 300).toLocaleString('en-IN')} km` : '';
          return;
        }

        // Changing pickup date preserves current travel duration by shifting return date
        if (changedField === 'pickup' && pickupStr) {
          const dParsed = parseStrictPositiveInt(daysInput.value, false);
          const currentDays = dParsed.valid ? dParsed.value : 1;
          returnInput.value = addDaysIso(pickupStr, currentDays - 1);
        }

        if (pickupStr && returnInput.value) {
          const calcDays = diffDaysInclusive(pickupStr, returnInput.value);
          if (calcDays !== null && calcDays >= 1) {
            daysInput.value = String(calcDays);
            setFieldError('bw-return-date', '');
            setFieldError('bw-days', '');
            if (hint) hint.textContent = `${calcDays} day${calcDays > 1 ? 's' : ''} (Min. ${(calcDays * 300).toLocaleString('en-IN')} km)`;
          } else {
            setFieldError('bw-return-date', 'Return date cannot be earlier than departure date.');
            if (hint) hint.textContent = '';
          }
        }
      } finally {
        state.isSyncingDates = false;
      }
      updateLiveSummary();
    }

    function syncOutstationReturnFromDays() {
      if (state.isSyncingDates) return;
      state.isSyncingDates = true;
      try {
        const way = document.getElementById('bw-way').value;
        const pickupStr = document.getElementById('bw-date').value;
        const returnInput = document.getElementById('bw-return-date');
        const daysInput = document.getElementById('bw-days');
        const hint = document.getElementById('bw-duration-hint');

        if (pickupStr && returnInput) returnInput.min = pickupStr;

        const dParsed = parseStrictPositiveInt(daysInput.value, false, LIMITS.MAX_DAYS);
        if (!dParsed.valid) {
          setFieldError('bw-days', dParsed.tooLarge ? `Maximum ${LIMITS.MAX_DAYS} travel days online. Contact us for longer contracts.` : 'Enter a positive whole number of days.');
          if (hint) hint.textContent = '';
          return;
        }
        setFieldError('bw-days', '');

        if (way === 'Round Trip' && pickupStr) {
          const newReturn = addDaysIso(pickupStr, dParsed.value - 1);
          returnInput.value = newReturn;
          setFieldError('bw-return-date', '');
          if (hint) hint.textContent = `${dParsed.value} day${dParsed.value > 1 ? 's' : ''} (Min. ${(dParsed.value * 300).toLocaleString('en-IN')} km)`;
        } else if (hint) {
          hint.textContent = `Min. ${(dParsed.value * 300).toLocaleString('en-IN')} km`;
        }
      } finally {
        state.isSyncingDates = false;
      }
      updateLiveSummary();
    }

    function syncBookingFields(options) {
      const preserveDays = Boolean(options && options.preserveDays);
      const tripType = document.getElementById('bw-trip-type').value;
      const v = getVehicle(document.getElementById('bw-vehicle').value);
      const isLocal = tripType === 'local';
      const isOut = tripType === 'outstation';

      const tariffControls = document.getElementById('bw-tariff-controls');
      const localPkgWrap = document.getElementById('bw-local-pkg-wrap');
      const localPkgSel = document.getElementById('bw-local-pkg');
      const acWrap = document.getElementById('bw-ac-wrap');
      const localExtrasWrap = document.getElementById('bw-local-extras-wrap');
      const extraKmInp = document.getElementById('bw-extra-km');
      const extraKmHint = document.getElementById('bw-extra-km-hint');
      const extraHrField = document.getElementById('bw-extra-hr-field');
      const extraHrInp = document.getElementById('bw-extra-hr');
      const extraHrHint = document.getElementById('bw-extra-hr-hint');
      const outDistWrap = document.getElementById('bw-out-dist-wrap');
      const capNote = document.getElementById('bw-capacity-note');

      const isTourMode = Boolean(state.booking.tourPackage);
      const showLocalPkg = Boolean(isLocal && v && !isTourMode);
      const showAc = Boolean(isOut && v && v.outstationMode === 'dual' && !isTourMode);
      localPkgWrap.classList.toggle('hidden', !showLocalPkg);
      acWrap.classList.toggle('hidden', !showAc);
      tariffControls.classList.toggle('hidden', !showLocalPkg && !showAc);

      localExtrasWrap.classList.toggle('hidden', !isLocal || isTourMode);
      outDistWrap.classList.toggle('hidden', !isOut || isTourMode);

      if (!isLocal) {
        setFieldError('bw-extra-km', '');
        setFieldError('bw-extra-hr', '');
      }
      if (!isOut) {
        setFieldError('bw-return-date', '');
        setFieldError('bw-days', '');
        setFieldError('bw-est-distance', '');
      }

      if (showLocalPkg && v) {
        const prevPkg = localPkgSel.value;
        localPkgSel.textContent = '';
        for (const p of v.localPackages) {
          const opt = document.createElement('option');
          opt.value = p.id;
          opt.textContent = `${p.label} — ${fmtINR(p.price)}`;
          localPkgSel.appendChild(opt);
        }
        if (prevPkg && v.localPackages.some(p => p.id === prevPkg)) localPkgSel.value = prevPkg;

        const hasExtraKm = v.extraKm !== null;
        extraKmInp.disabled = !hasExtraKm;
        if (!hasExtraKm) {
          extraKmInp.value = '';
          setFieldError('bw-extra-km', '');
        }
        extraKmHint.textContent = hasExtraKm ? `Rate: ₹${v.extraKm}/km` : 'Contact for details';

        const hasExtraHr = v.extraHr !== null;
        extraHrField.classList.toggle('hidden', !hasExtraHr);
        if (!hasExtraHr) {
          extraHrInp.value = '';
          setFieldError('bw-extra-hr', '');
        } else {
          extraHrHint.textContent = `Rate: ₹${v.extraHr}/hour`;
        }
      }

      if (v) {
        capNote.textContent = `Advertised capacity: ${v.seatingLabel}. Confirm with our team if driver seating is included.`;
      } else {
        capNote.textContent = 'Select a vehicle to verify seating capacity.';
      }

      // Journey conditional visibility
      document.getElementById('bw-outstation-extra').classList.toggle('hidden', !isOut);
      document.getElementById('bw-flight-wrap').classList.toggle('hidden', tripType !== 'airport');
      document.getElementById('bw-train-wrap').classList.toggle('hidden', tripType !== 'railway');
      const destMark = document.getElementById('bw-dest-req-mark');
      if (destMark) destMark.textContent = isLocal ? '(Optional for local)' : '*';

      const isRound = document.getElementById('bw-way').value === 'Round Trip';
      document.getElementById('bw-return-date-wrap').classList.toggle('hidden', !isRound);

      if (isOut) {
        if (preserveDays) syncOutstationReturnFromDays();
        else syncOutstationFromDates('init');
      } else {
        updateLiveSummary();
      }
    }

    function validateBookingForm() {
      const tripType = document.getElementById('bw-trip-type').value;
      const v = getVehicle(document.getElementById('bw-vehicle').value);
      let anyErr = false;
      let errInAdvanced = false;

      const order = [
        'bw-vehicle', 'bw-passengers', 'bw-pickup', 'bw-destination',
        'bw-date', 'bw-time', 'bw-return-date', 'bw-days',
        'bw-name', 'bw-phone', 'bw-extra-km', 'bw-extra-hr',
        'bw-est-distance'
      ];

      // 1. Vehicle
      if (!v || !state.booking.vehicleSelected) {
        state.booking.choosingVehicle = true;
        updateSelectedVehicleBar();
        anyErr = setFieldError('bw-vehicle', 'Please choose a vehicle to continue.') || anyErr;
      } else {
        setFieldError('bw-vehicle', '');
      }

      // 2. Passengers
      const pPax = parseStrictPositiveInt(document.getElementById('bw-passengers').value, false, LIMITS.MAX_PASSENGERS);
      if (!pPax.valid) {
        anyErr = setFieldError('bw-passengers', pPax.tooLarge ? `Enter up to ${LIMITS.MAX_PASSENGERS} passengers.` : 'Enter a valid whole number of passengers (at least 1).') || anyErr;
      } else if (v && pPax.value > v.capacity) {
        anyErr = setFieldError('bw-passengers', `Exceeds advertised ${v.seatingLabel} capacity. Please choose a larger vehicle or confirm seating.`) || anyErr;
      } else {
        setFieldError('bw-passengers', '');
      }

      // 3. Pickup & Destination
      const pickup = document.getElementById('bw-pickup').value.trim();
      const dest = document.getElementById('bw-destination').value.trim();
      if (!pickup) anyErr = setFieldError('bw-pickup', 'Please enter a pickup location.') || anyErr;
      else if (pickup.length > LIMITS.MAX_TEXT_LOCATION) anyErr = setFieldError('bw-pickup', `Pickup location must be ${LIMITS.MAX_TEXT_LOCATION} characters or less.`) || anyErr;
      else setFieldError('bw-pickup', '');

      if (tripType !== 'local' && !dest) anyErr = setFieldError('bw-destination', 'Destination is required for this travel type.') || anyErr;
      else if (dest.length > LIMITS.MAX_TEXT_LOCATION) anyErr = setFieldError('bw-destination', `Destination must be ${LIMITS.MAX_TEXT_LOCATION} characters or less.`) || anyErr;
      else setFieldError('bw-destination', '');

      // 4. IST Date & Time Validation
      const istNow = getNowInIST();
      const dateStr = document.getElementById('bw-date').value;
      const timeStr = document.getElementById('bw-time').value;

      if (!dateStr || !parseCalendarDate(dateStr)) {
        anyErr = setFieldError('bw-date', 'Please select a valid departure date.') || anyErr;
      } else if (dateStr < istNow.dateIso) {
        anyErr = setFieldError('bw-date', 'Departure date cannot be in the past (IST).') || anyErr;
      } else {
        setFieldError('bw-date', '');
      }

      const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeStr || '');
      const timeHh = timeMatch ? Number(timeMatch[1]) : -1;
      const timeMm = timeMatch ? Number(timeMatch[2]) : -1;
      const timeValid = Boolean(timeMatch && timeHh >= 0 && timeHh <= 23 && timeMm >= 0 && timeMm <= 59);

      if (!timeValid) {
        anyErr = setFieldError('bw-time', timeStr ? 'Enter a valid departure time (00:00–23:59).' : 'Please select a departure time.') || anyErr;
      } else if (dateStr === istNow.dateIso) {
        if ((timeHh * 60 + timeMm) < istNow.timeMinutes) {
          anyErr = setFieldError('bw-time', 'Departure time for today has already passed (IST).') || anyErr;
        } else {
          setFieldError('bw-time', '');
        }
      } else {
        setFieldError('bw-time', '');
      }

      // 5. Outstation Schedule & Optional Distance
      if (tripType === 'outstation') {
        const way = document.getElementById('bw-way').value;
        const returnDateStr = document.getElementById('bw-return-date').value;
        const pDays = parseStrictPositiveInt(document.getElementById('bw-days').value, false, LIMITS.MAX_DAYS);

        if (!pDays.valid) {
          anyErr = setFieldError('bw-days', pDays.tooLarge ? `Maximum online booking is ${LIMITS.MAX_DAYS} days. Please contact us for longer contracts.` : 'Travel days must be a positive whole number.') || anyErr;
        } else {
          setFieldError('bw-days', '');
        }

        if (way === 'Round Trip') {
          if (!returnDateStr || !parseCalendarDate(returnDateStr)) {
            anyErr = setFieldError('bw-return-date', 'Return date is required for round-trip bookings.') || anyErr;
          } else if (dateStr && returnDateStr < dateStr) {
            anyErr = setFieldError('bw-return-date', 'Return date cannot be earlier than departure date.') || anyErr;
          } else if (dateStr && pDays.valid) {
            const expectedDays = diffDaysInclusive(dateStr, returnDateStr);
            if (expectedDays > LIMITS.MAX_DAYS) {
              anyErr = setFieldError('bw-return-date', `Maximum online round trip is ${LIMITS.MAX_DAYS} days.`) || anyErr;
            } else if (expectedDays !== pDays.value) {
              anyErr = setFieldError('bw-days', `Must match selected dates (${expectedDays} day${expectedDays > 1 ? 's' : ''}).`) || anyErr;
            } else {
              setFieldError('bw-return-date', '');
            }
          } else {
            setFieldError('bw-return-date', '');
          }
        } else {
          setFieldError('bw-return-date', '');
        }

        const pDist = parseStrictNonNegativeInt(document.getElementById('bw-est-distance').value, true, LIMITS.MAX_EST_DISTANCE);
        if (!pDist.valid) {
          anyErr = setFieldError('bw-est-distance', pDist.tooLarge ? `Maximum estimated distance is ${LIMITS.MAX_EST_DISTANCE.toLocaleString('en-IN')} km.` : 'Enter a whole number of kilometres or leave blank.') || anyErr;
          errInAdvanced = true;
        } else {
          setFieldError('bw-est-distance', '');
        }
      } else {
        setFieldError('bw-return-date', '');
        setFieldError('bw-days', '');
        setFieldError('bw-est-distance', '');
      }

      // 6. Local Extras
      if (tripType === 'local' && v) {
        if (v.extraKm !== null) {
          const pKm = parseStrictNonNegativeInt(document.getElementById('bw-extra-km').value, true, LIMITS.MAX_EXTRA_KM);
          if (!pKm.valid) {
            anyErr = setFieldError('bw-extra-km', pKm.tooLarge ? `Maximum ${LIMITS.MAX_EXTRA_KM.toLocaleString('en-IN')} extra km.` : 'Enter a valid whole number (0 or more).') || anyErr;
            errInAdvanced = true;
          } else {
            setFieldError('bw-extra-km', '');
          }
        } else {
          setFieldError('bw-extra-km', '');
        }

        if (v.extraHr !== null) {
          const pHr = parseStrictNonNegativeInt(document.getElementById('bw-extra-hr').value, true, LIMITS.MAX_EXTRA_HR);
          if (!pHr.valid) {
            anyErr = setFieldError('bw-extra-hr', pHr.tooLarge ? `Maximum ${LIMITS.MAX_EXTRA_HR} extra hours.` : 'Enter a valid whole number (0 or more).') || anyErr;
            errInAdvanced = true;
          } else {
            setFieldError('bw-extra-hr', '');
          }
        } else {
          setFieldError('bw-extra-hr', '');
        }
      } else {
        setFieldError('bw-extra-km', '');
        setFieldError('bw-extra-hr', '');
      }

      // 7. Customer Name, Indian Mobile, Optional GSTIN
      const name = document.getElementById('bw-name').value.trim();
      const phoneRaw = document.getElementById('bw-phone').value.trim();
      const digits = phoneRaw.replace(/[\s\-()]/g, '');
      const indianPhoneRe = /^(\+91|91|0)?[6-9]\d{9}$/;
      if (!name || name.length < 2) anyErr = setFieldError('bw-name', 'Please enter your full name.') || anyErr;
      else if (name.length > LIMITS.MAX_TEXT_NAME) anyErr = setFieldError('bw-name', `Name must be ${LIMITS.MAX_TEXT_NAME} characters or less.`) || anyErr;
      else setFieldError('bw-name', '');

      if (!phoneRaw || phoneRaw.length > LIMITS.MAX_TEXT_PHONE || !indianPhoneRe.test(digits)) anyErr = setFieldError('bw-phone', 'Enter a valid 10-digit Indian mobile number.') || anyErr;
      else setFieldError('bw-phone', '');

      if (errInAdvanced) setAdvancedOpen(true);
      if (anyErr) focusFirstError(order);
      return !anyErr;
    }

    /* =========================================================================
       SAFE DOM BOOKING REVIEW & WHATSAPP MESSAGE (ZERO innerHTML ON USER DATA)
       ========================================================================= */
    function appendReviewItem(parent, label, value, fullWidth, emphasize) {
      const wrap = document.createElement('div');
      if (fullWidth) wrap.className = 'sm:col-span-2 pt-2 border-t border-slate-200';
      const lbl = document.createElement('span');
      lbl.className = 'text-xs text-muted block';
      lbl.textContent = label;
      const val = document.createElement('strong');
      val.className = emphasize ? 'font-display text-lg font-extrabold text-navy-900 break-words tabular-nums' : 'text-navy-900 font-semibold break-words';
      val.textContent = value;
      wrap.appendChild(lbl);
      wrap.appendChild(val);
      parent.appendChild(wrap);
    }

    function buildReviewAndWhatsApp() {
      const tripType = document.getElementById('bw-trip-type').value;
      const v = getVehicle(document.getElementById('bw-vehicle').value);
      if (!v) return;
      const pax = document.getElementById('bw-passengers').value.trim();
      const pickup = document.getElementById('bw-pickup').value.trim().slice(0, LIMITS.MAX_TEXT_LOCATION);
      const destRaw = document.getElementById('bw-destination').value.trim().slice(0, LIMITS.MAX_TEXT_LOCATION);
      const dest = destRaw || (tripType === 'local' ? 'Hyderabad Local' : '');
      const dateStr = document.getElementById('bw-date').value;
      const timeStr = document.getElementById('bw-time').value;
      const reqs = document.getElementById('bw-requirements').value.trim().slice(0, LIMITS.MAX_TEXT_NOTES);
      const name = document.getElementById('bw-name').value.trim().slice(0, LIMITS.MAX_TEXT_NAME);
      const phone = document.getElementById('bw-phone').value.trim().slice(0, LIMITS.MAX_TEXT_PHONE);
      const gstNeeded = document.getElementById('bw-gst-check').checked;

      const reviewGrid = document.getElementById('bw-review-grid');
      reviewGrid.textContent = '';

      const msgLines = [
        'NEW BOOKING REQUEST — SREE GANESH TRAVELS',
        '',
        'Trip Details',
        `Travel Type: ${TRIP_LABELS[tripType]}`,
        `Vehicle: ${v.name} (${v.seatingLabel})`,
        `Passengers: ${pax}`,
        `Pickup Location: ${pickup}`
      ];
      if (dest) msgLines.push(`Destination: ${dest}`);
      msgLines.push(`Departure Date: ${dateStr}`);
      msgLines.push(`Departure Time: ${timeStr}`);

      appendReviewItem(reviewGrid, 'Travel Type', TRIP_LABELS[tripType], false, false);
      appendReviewItem(reviewGrid, 'Vehicle', `${v.name} (${v.seatingLabel})`, false, false);
      appendReviewItem(reviewGrid, 'Passengers', `${pax} passenger${Number(pax) > 1 ? 's' : ''}`, false, false);
      appendReviewItem(reviewGrid, 'Departure', `${dateStr} at ${timeStr}`, false, false);
      appendReviewItem(reviewGrid, 'Pickup Location', pickup, false, false);
      if (dest) appendReviewItem(reviewGrid, 'Destination', dest, false, false);

      if (tripType === 'airport') {
        const fl = document.getElementById('bw-flight').value.trim().slice(0, LIMITS.MAX_TEXT_FLIGHT);
        if (fl) {
          appendReviewItem(reviewGrid, 'Flight Number', fl, false, false);
          msgLines.push(`Flight Number: ${fl}`);
        }
      }
      if (tripType === 'railway') {
        const tr = document.getElementById('bw-train').value.trim().slice(0, LIMITS.MAX_TEXT_TRAIN);
        if (tr) {
          appendReviewItem(reviewGrid, 'Train Details', tr, false, false);
          msgLines.push(`Train Details: ${tr}`);
        }
      }

      let reviewFareTotal = null;
      const tour = state.booking.tourPackage;
      if (tour) {
        appendReviewItem(reviewGrid, 'Selected Tour Package', tour.name, false, false);
        appendReviewItem(reviewGrid, tour.kind === 'fixed' ? 'Package Option' : 'Destination Region', tour.kind === 'fixed' ? tour.tripLabel : tour.stateName, false, false);
        if (tripType === 'outstation') {
          const way = document.getElementById('bw-way').value;
          const retDate = document.getElementById('bw-return-date').value;
          const daysVal = document.getElementById('bw-days').value;
          appendReviewItem(reviewGrid, 'Trip Preference', way === 'Round Trip' ? `${way} (Return: ${retDate})` : way, false, false);
          msgLines.push(`Trip Preference: ${way}`);
          if (way === 'Round Trip' && retDate) msgLines.push(`Return Date: ${retDate}`);
          msgLines.push(`Travel Days: ${daysVal}`);
        }
        if (!tour.customGroup && typeof tour.price === 'number') {
          appendReviewItem(reviewGrid, 'Package Base Fare', fmtINR(tour.price), false, true);
          reviewFareTotal = tour.price;
          appendReviewItem(reviewGrid, 'Applicable Exclusions', tour.note || 'Tolls, parking & driver allowance are additional.', true, false);
          msgLines.push('', 'Tour Package Summary');
          msgLines.push(`Tour Package: ${tour.name}`);
          msgLines.push(`Package Option: ${tour.tripLabel}`);
          msgLines.push(`Package Base Fare: ${fmtINR(tour.price)}`);
          msgLines.push(`Exclusions: ${tour.note || 'Tolls, parking & driver allowance are additional.'}`);
        } else {
          appendReviewItem(reviewGrid, 'Package Fare', 'Fare on Call (Confirmed on WhatsApp)', false, true);
          msgLines.push('', 'Tour Package Summary');
          msgLines.push(`Tour Package: ${tour.name}${tour.stateName ? ' (' + tour.stateName + ')' : ''}`);
          msgLines.push('Package Fare: Please share best package quote');
        }
      } else if (tripType === 'local') {
        const fare = calculateFare({
          tripType: 'local',
          vehicleId: v.id,
          localPkgId: document.getElementById('bw-local-pkg').value,
          extraKm: document.getElementById('bw-extra-km').value,
          extraHr: document.getElementById('bw-extra-hr').value
        });

        appendReviewItem(reviewGrid, 'Selected Package', `${fare.pkg.label} (${fmtINR(fare.baseFare)})`, false, false);
        if (fare.hasExtraKm && fare.extraKm > 0) {
          appendReviewItem(reviewGrid, 'Extra Kilometres', `${fare.extraKm} km × ₹${fare.extraKmRate} = ${fmtINR(fare.extraKmCost)}`, false, false);
        }
        if (fare.hasExtraHr && fare.extraHr > 0) {
          appendReviewItem(reviewGrid, 'Extra Hours', `${fare.extraHr} hr × ₹${fare.extraHrRate} = ${fmtINR(fare.extraHrCost)}`, false, false);
        }
        appendReviewItem(reviewGrid, fare.totalLabel, fmtINR(fare.total), false, true);
        reviewFareTotal = fare.total;
        appendReviewItem(reviewGrid, 'Applicable Exclusions', fare.exclusions, true, false);

        msgLines.push('', 'Fare Breakdown');
        msgLines.push(`Selected Package: ${fare.pkg.label} (${fmtINR(fare.baseFare)})`);
        if (fare.hasExtraKm && fare.extraKm > 0) {
          msgLines.push(`Extra Kilometres: ${fare.extraKm} km × ₹${fare.extraKmRate} = ${fmtINR(fare.extraKmCost)}`);
        }
        if (fare.hasExtraHr && fare.extraHr > 0) {
          msgLines.push(`Extra Hours: ${fare.extraHr} hr × ₹${fare.extraHrRate} = ${fmtINR(fare.extraHrCost)}`);
        }
        msgLines.push(`${fare.totalLabel}: ${fmtINR(fare.total)}`);
        msgLines.push(`Exclusions: ${fare.exclusions}`);
      } else if (tripType === 'outstation') {
        const acPref = v.outstationMode === 'dual' ? document.getElementById('bw-ac').value : 'ac';
        const way = document.getElementById('bw-way').value;
        const retDate = document.getElementById('bw-return-date').value;
        const fare = calculateFare({
          tripType: 'outstation',
          vehicleId: v.id,
          acPref,
          days: document.getElementById('bw-days').value,
          estKm: document.getElementById('bw-est-distance').value
        });

        appendReviewItem(reviewGrid, 'Trip Preference', way === 'Round Trip' ? `${way} (Return: ${retDate})` : way, false, false);
        appendReviewItem(reviewGrid, 'Travel Days', `${fare.days} day${fare.days > 1 ? 's' : ''}`, false, false);
        if (fare.rateInfo.acText) appendReviewItem(reviewGrid, 'AC / Non-AC', fare.rateInfo.acText, false, false);
        appendReviewItem(reviewGrid, 'Tariff Rate', fare.rateInfo.label, false, false);
        appendReviewItem(reviewGrid, 'Minimum Billable', `${fare.minBillableKm.toLocaleString('en-IN')} km (${fare.days} × 300 km/day)`, false, false);
        if (fare.hasEstKm) appendReviewItem(reviewGrid, 'Estimated Distance', `${fare.estKm.toLocaleString('en-IN')} km`, false, false);
        appendReviewItem(reviewGrid, fare.totalLabel, `${fmtINR(fare.total)} (${fare.chargeableKm.toLocaleString('en-IN')} km)`, false, true);
        reviewFareTotal = fare.total;
        appendReviewItem(reviewGrid, 'Applicable Exclusions', fare.exclusions, true, false);

        msgLines.push(`Trip Preference: ${way}`);
        if (way === 'Round Trip' && retDate) msgLines.push(`Return Date: ${retDate}`);
        msgLines.push(`Travel Days: ${fare.days}`);
        if (fare.rateInfo.acText) msgLines.push(`AC / Non-AC: ${fare.rateInfo.acText}`);
        msgLines.push('', 'Fare Breakdown');
        msgLines.push(`Tariff Rate: ${fare.rateInfo.label}`);
        msgLines.push(`Minimum Billable: ${fare.minBillableKm.toLocaleString('en-IN')} km`);
        if (fare.hasEstKm) msgLines.push(`Estimated Distance: ${fare.estKm.toLocaleString('en-IN')} km`);
        msgLines.push(`Chargeable Kilometres: ${fare.chargeableKm.toLocaleString('en-IN')} km`);
        msgLines.push(`${fare.totalLabel}: ${fmtINR(fare.total)}`);
        msgLines.push(`Exclusions: ${fare.exclusions}`);
      } else {
        appendReviewItem(reviewGrid, 'Estimated Fare', 'Fare on Call (Confirmed on WhatsApp)', false, true);
        msgLines.push('', 'Fare Details', `Fare: Please share quote for ${TRIP_LABELS[tripType]}`);
      }

      if (reqs) {
        appendReviewItem(reviewGrid, 'Special Requirements', reqs, true, false);
        msgLines.push(`Special Requirements: ${reqs}`);
      }

      appendReviewItem(reviewGrid, 'Customer Name', name, false, false);
      appendReviewItem(reviewGrid, 'Mobile Number', phone, false, false);
      appendReviewItem(reviewGrid, 'GST Invoice', gstNeeded ? 'Yes' : 'No', false, false);

      msgLines.push('', 'Customer Details');
      msgLines.push(`Name: ${name}`);
      msgLines.push(`Mobile: ${phone}`);
      msgLines.push(`GST Invoice Required: ${gstNeeded ? 'Yes' : 'No'}`);
      msgLines.push('', 'Note: Subject to vehicle availability and final confirmation by Sree Ganesh Travels.');

      state.lastWhatsAppMessage = msgLines.join('\n');
      const waLink = document.getElementById('bw-whatsapp-send-link');
      waLink.href = `https://wa.me/918897475573?text=${encodeURIComponent(state.lastWhatsAppMessage)}`;
      waLink.dataset.gaTrip = tripType;
      waLink.dataset.gaVehicle = v.id;
      waLink.dataset.gaFare = reviewFareTotal !== null ? String(reviewFareTotal) : '';
      waLink.dataset.gaGst = gstNeeded ? '1' : '0';
    }

    function syncAndOpenBooking(opts) {
      const { tripType, category, vehicleId, localPkgId, extraKm, extraHr, acPref, destination, pickup, days, estDist, way, needGst, tourPackage, silent } = opts || {};

      if (silent) setFareTrackingArmed(false);
      else setFareTrackingArmed(true);

      const prevTripType = document.getElementById('bw-trip-type').value;
      const hadTourPackage = Boolean(state.booking.tourPackage);

      setReviewMode(false);
      state.booking.tourPackage = tourPackage ? { ...tourPackage } : null;
      if (tripType) document.getElementById('bw-trip-type').value = tripType;

      const ALLOWED_CATS = new Set(['all', 'cars', 'tempo', 'urbania', 'buses']);
      const vehicleObj = vehicleId ? getVehicle(vehicleId) : null;
      let resolvedCat = (category && ALLOWED_CATS.has(category)) ? category : 'all';
      if (vehicleObj && resolvedCat !== 'all' && vehicleObj.category !== resolvedCat) {
        resolvedCat = vehicleObj.category;
      }
      document.getElementById('bw-category').value = resolvedCat;
      populateVehicleDropdown(false);

      if (vehicleId && vehicleObj) {
        document.getElementById('bw-vehicle').value = vehicleId;
        state.booking.vehicleSelected = true;
        state.booking.choosingVehicle = false;
        setFieldError('bw-vehicle', '');
      } else {
        document.getElementById('bw-vehicle').value = '';
        state.booking.vehicleSelected = false;
        state.booking.choosingVehicle = true;
      }

      if (tripType === 'outstation') {
        if (acPref) document.getElementById('bw-ac').value = acPref;
        if (way) document.getElementById('bw-way').value = way;
        if (days !== undefined) document.getElementById('bw-days').value = String(days);
        if (estDist !== undefined) document.getElementById('bw-est-distance').value = String(estDist);
        syncBookingFields({ preserveDays: true });
      } else {
        syncBookingFields({ preserveDays: true });
      }

      if (tripType === 'local' && vehicleId) {
        if (localPkgId) document.getElementById('bw-local-pkg').value = localPkgId;
        const v = getVehicle(vehicleId);
        if (v && v.extraKm !== null) {
          document.getElementById('bw-extra-km').value = extraKm !== undefined ? String(extraKm) : '0';
        }
        if (v && v.extraHr !== null) {
          document.getElementById('bw-extra-hr').value = extraHr !== undefined ? String(extraHr) : '0';
        }
      }

      if (destination !== undefined) {
        document.getElementById('bw-destination').value = destination;
      } else if (hadTourPackage || (tripType && tripType !== prevTripType)) {
        document.getElementById('bw-destination').value = '';
      }
      if (pickup) document.getElementById('bw-pickup').value = pickup;
      if (needGst) {
        document.getElementById('bw-gst-check').checked = true;
        setAdvancedOpen(true);
      }

      updateLiveSummary();
      const sec = document.getElementById('booking-section');
      if (sec) {
        sec.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
        if (!(opts && opts.silent)) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    function resetBookingForm() {
      setFareTrackingArmed(false);
      cancelFareTimer();
      announceFareUpdate('');
      state.booking.tourPackage = null;
      const sec = document.getElementById('booking-section');
      const defaultTrip = (sec && sec.dataset.defaultTrip) || 'local';
      const defaultCat = (sec && sec.dataset.defaultCat) || 'all';
      const defaultVehicle = (sec && sec.dataset.defaultVehicle) || '';
      const defaultLocalPkg = (sec && sec.dataset.defaultLocalPkg) || '';

      const errIds = [
        'bw-category', 'bw-vehicle', 'bw-passengers', 'bw-pickup', 'bw-destination',
        'bw-date', 'bw-time', 'bw-return-date', 'bw-days', 'bw-est-distance',
        'bw-extra-km', 'bw-extra-hr', 'bw-flight', 'bw-train', 'bw-requirements', 'bw-name', 'bw-phone'
      ];
      errIds.forEach(id => setFieldError(id, ''));

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val;
      };
      setVal('bw-trip-type', defaultTrip);
      setVal('bw-category', defaultCat);
      setVal('bw-passengers', '');
      setVal('bw-pickup', '');
      setVal('bw-destination', '');
      setVal('bw-way', 'Round Trip');
      setVal('bw-ac', 'ac');
      setVal('bw-days', '1');
      setVal('bw-est-distance', '');
      setVal('bw-extra-km', '0');
      setVal('bw-extra-hr', '0');
      setVal('bw-flight', '');
      setVal('bw-train', '');
      setVal('bw-requirements', '');
      setVal('bw-name', '');
      setVal('bw-phone', '');

      const istNow = getNowInIST();
      const tmrIso = addDaysIso(istNow.dateIso, 1);
      setVal('bw-date', tmrIso);
      setVal('bw-time', '09:00');
      setVal('bw-return-date', tmrIso);

      const gstEl = document.getElementById('bw-gst-check');
      if (gstEl) gstEl.checked = false;

      if (defaultVehicle) {
        state.booking.vehicleSelected = true;
        state.booking.choosingVehicle = false;
        populateVehicleDropdown(true);
        setVal('bw-vehicle', defaultVehicle);
      } else {
        state.booking.vehicleSelected = false;
        state.booking.choosingVehicle = true;
        populateVehicleDropdown(false);
      }

      setAdvancedOpen(false);
      setReviewMode(false);
      syncBookingFields({ preserveDays: true });
      if (defaultTrip === 'local' && defaultVehicle && defaultLocalPkg) {
        const pkgEl = document.getElementById('bw-local-pkg');
        if (pkgEl && Array.from(pkgEl.options).some(o => o.value === defaultLocalPkg)) {
          pkgEl.value = defaultLocalPkg;
          updateLiveSummary();
        }
      }
      showToast('Booking form reset.');
    }

    /* =========================================================================
       COMPACT FLEET SHOWCASE, PHOTOGRAPHY-LED TOUR PACKAGES & 5-QUESTION FAQ
       ========================================================================= */
export {
  showToast,
  copyText,
  setFieldError,
  focusFirstError,
  renderSummaryRow,
  setAdvancedOpen,
  setReviewMode,
  populateVehicleDropdown,
  updateSelectedVehicleBar,
  updateLiveSummary,
  syncOutstationFromDates,
  syncOutstationReturnFromDays,
  syncBookingFields,
  validateBookingForm,
  buildReviewAndWhatsApp,
  syncAndOpenBooking,
  resetBookingForm,
  setFareTrackingArmed
};
