import { getNowInIST } from './pricing.js';
import { setFieldError } from './booking.js';

export function initJourneyForm() {
  const form = document.getElementById('booking-form');
  if (!form) return;

  const fieldsets = Array.from(form.querySelectorAll(':scope > fieldset'));
  if (fieldsets.length !== 4) return;
  const [fsRide, fsJourney, fsContact, fsExtras] = fieldsets;

  const wrapCollapse = (el, id) => {
    const outer = document.createElement('div');
    outer.id = id;
    outer.className = 'jrn-collapse';
    const inner = document.createElement('div');
    inner.className = 'jrn-collapse-inner';
    el.parentNode.insertBefore(outer, el);
    inner.appendChild(el);
    outer.appendChild(inner);
    return outer;
  };

  const validateStep1 = (showErrors = true) => {
    const vSel = document.getElementById('bw-vehicle');
    const pInp = document.getElementById('bw-passengers');
    let firstBad = null;
    let ok = true;

    const vVal = vSel ? vSel.value.trim() : '';
    if (!vVal) {
      if (showErrors) setFieldError('bw-vehicle', 'Please select a vehicle to continue.');
      firstBad = firstBad || vSel;
      ok = false;
    } else if (showErrors) {
      setFieldError('bw-vehicle', '');
    }

    const pRaw = (pInp ? pInp.value : '').trim();
    const pNum = /^\d+$/.test(pRaw) ? Number(pRaw) : NaN;
    if (!Number.isInteger(pNum) || pNum < 1 || pNum > 100) {
      if (showErrors) setFieldError('bw-passengers', 'Enter a valid whole number of passengers (1–100).');
      firstBad = firstBad || pInp;
      ok = false;
    } else if (showErrors) {
      setFieldError('bw-passengers', '');
    }

    if (!ok && showErrors && firstBad) firstBad.focus({ preventScroll: false });
    return ok;
  };

  const validateStep2 = (showErrors = true) => {
    const trip = (document.getElementById('bw-trip-type')?.value) || 'local';
    const pickupEl = document.getElementById('bw-pickup');
    const destEl = document.getElementById('bw-destination');
    const dateEl = document.getElementById('bw-date');
    const timeEl = document.getElementById('bw-time');
    const wayEl = document.getElementById('bw-way');
    const retEl = document.getElementById('bw-return-date');
    const daysEl = document.getElementById('bw-days');
    let firstBad = null;
    let ok = true;

    const pickup = (pickupEl?.value || '').trim();
    if (!pickup) {
      if (showErrors) setFieldError('bw-pickup', 'Please enter a pickup location.');
      firstBad = firstBad || pickupEl;
      ok = false;
    } else if (showErrors) {
      setFieldError('bw-pickup', '');
    }

    const dest = (destEl?.value || '').trim();
    if (trip !== 'local' && !dest) {
      if (showErrors) setFieldError('bw-destination', 'Destination is required for this travel type.');
      firstBad = firstBad || destEl;
      ok = false;
    } else if (showErrors) {
      setFieldError('bw-destination', '');
    }

    const ist = getNowInIST();
    const dStr = dateEl?.value || '';
    const tStr = timeEl?.value || '';
    if (!dStr) {
      if (showErrors) setFieldError('bw-date', 'Please select a departure date.');
      firstBad = firstBad || dateEl;
      ok = false;
    } else if (dStr < ist.dateIso) {
      if (showErrors) setFieldError('bw-date', 'Departure date cannot be in the past (IST).');
      firstBad = firstBad || dateEl;
      ok = false;
    } else if (showErrors) {
      setFieldError('bw-date', '');
    }

    const tm = /^(\d{2}):(\d{2})$/.exec(tStr);
    if (!tm) {
      if (showErrors) setFieldError('bw-time', 'Please select a departure time.');
      firstBad = firstBad || timeEl;
      ok = false;
    } else if (dStr === ist.dateIso && (Number(tm[1]) * 60 + Number(tm[2])) < ist.mins) {
      if (showErrors) setFieldError('bw-time', 'Departure time for today has already passed (IST).');
      firstBad = firstBad || timeEl;
      ok = false;
    } else if (showErrors) {
      setFieldError('bw-time', '');
    }

    if (trip === 'outstation') {
      const daysRaw = (daysEl?.value || '').trim();
      const daysN = /^\d+$/.test(daysRaw) ? Number(daysRaw) : NaN;
      if (!Number.isInteger(daysN) || daysN < 1 || daysN > 90) {
        if (showErrors) setFieldError('bw-days', 'Enter 1–90 travel days.');
        firstBad = firstBad || daysEl;
        ok = false;
      } else if (showErrors) {
        setFieldError('bw-days', '');
      }
      if (wayEl?.value === 'Round Trip') {
        const retStr = retEl?.value || '';
        if (!retStr || (dStr && retStr < dStr)) {
          if (showErrors) setFieldError('bw-return-date', 'Select a valid return date on or after departure.');
          firstBad = firstBad || retEl;
          ok = false;
        } else if (showErrors) {
          setFieldError('bw-return-date', '');
        }
      }
    }

    if (!ok && showErrors && firstBad) firstBad.focus({ preventScroll: false });
    return ok;
  };

  // Clean minimal 3-step indicator
  const stepper = document.createElement('div');
  stepper.id = 'jrn-stepper';
  stepper.className = 'jrn-stepper';
  stepper.setAttribute('aria-label', 'Booking progress');
  stepper.innerHTML = `
    <div class="jrn-stepper-row">
      <button type="button" class="jrn-step-btn is-active" data-jrn-goto="1">
        <span class="jrn-step-num" aria-hidden="true">
          <span class="jrn-num-txt">1</span>
          <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
        </span>
        <span class="jrn-step-label">Your Ride</span>
      </button>

      <button type="button" class="jrn-step-btn" data-jrn-goto="2">
        <span class="jrn-step-num" aria-hidden="true">
          <span class="jrn-num-txt">2</span>
          <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
        </span>
        <span class="jrn-step-label">Journey</span>
      </button>

      <button type="button" class="jrn-step-btn" data-jrn-goto="3">
        <span class="jrn-step-num" aria-hidden="true">
          <span class="jrn-num-txt">3</span>
          <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
        </span>
        <span class="jrn-step-label">Confirm</span>
      </button>
    </div>
    <div class="jrn-step-track" aria-hidden="true">
      <div class="jrn-step-progress" id="jrn-step-progress"></div>
    </div>
  `;
  form.insertBefore(stepper, fsRide);

  const step2Wrap = wrapCollapse(fsJourney, 'jrn-step-2');
  const step3Wrap = wrapCollapse(fsContact, 'jrn-step-3');
  const extrasWrap = wrapCollapse(fsExtras, 'jrn-step-4');

  const step1NextRow = document.createElement('div');
  step1NextRow.id = 'jrn-step1-next-row';
  step1NextRow.className = 'pt-1 flex justify-end';
  step1NextRow.innerHTML = '<button type="button" id="jrn-btn-to-2" class="jrn-next-btn sgt-btn-pro"><span>Continue to Journey</span><svg class="w-3.5 h-3.5 text-gold-500 sgt-btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></button>';
  fsRide.appendChild(step1NextRow);

  const step2NextRow = document.createElement('div');
  step2NextRow.id = 'jrn-step2-next-row';
  step2NextRow.className = 'pt-1 flex justify-end';
  step2NextRow.innerHTML = '<button type="button" id="jrn-btn-to-3" class="jrn-next-btn sgt-btn-pro"><span>Continue to Confirm</span><svg class="w-3.5 h-3.5 text-gold-500 sgt-btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg></button>';
  fsJourney.appendChild(step2NextRow);

  // Collapsible Additional Requirements (Optional) with visible dropdown arrow
  const extrasHeader = fsExtras.querySelector(':scope > div');
  const extrasPanel = document.getElementById('bw-advanced-panel');
  let extrasOpen = false;
  const setExtrasOpen = (open) => {
    if (!extrasHeader || !extrasPanel) return;
    extrasOpen = Boolean(open);
    fsExtras.classList.toggle('is-open', extrasOpen);
    extrasPanel.classList.toggle('hidden', !extrasOpen);
    extrasHeader.setAttribute('aria-expanded', String(extrasOpen));
  };

  if (extrasHeader && extrasPanel) {
    extrasHeader.classList.add('jrn-extras-toggle');
    extrasHeader.setAttribute('role', 'button');
    extrasHeader.setAttribute('tabindex', '0');
    extrasHeader.setAttribute('aria-expanded', 'false');
    extrasHeader.setAttribute('aria-controls', 'bw-advanced-panel');
    const rightBadge = extrasHeader.querySelector(':scope > span:last-child');
    if (rightBadge) {
      const ctrl = document.createElement('span');
      ctrl.className = 'jrn-extras-controls';
      ctrl.innerHTML = '<span class="inline-block text-[11px] font-semibold text-navy-900 bg-slate-200 px-2 py-0.5 rounded shrink-0">Optional</span><span class="jrn-extras-arrow-btn" aria-hidden="true"><svg class="jrn-extras-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>';
      rightBadge.replaceWith(ctrl);
    }
    const toggleExtras = () => setExtrasOpen(!extrasOpen);
    extrasHeader.addEventListener('click', toggleExtras);
    extrasHeader.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleExtras();
      }
    });
    setExtrasOpen(false);
  }

  // Start at Step 2 on service pages with a preselected vehicle, Step 1 on homepage
  let maxStep = validateStep1(false) ? 2 : 1;

  const syncJourneyUI = () => {
    const s2Open = maxStep >= 2;
    const s3Open = maxStep >= 3;
    step2Wrap.classList.toggle('is-open', s2Open);
    step3Wrap.classList.toggle('is-open', s3Open);
    extrasWrap.classList.toggle('is-open', s3Open);
    step1NextRow.classList.toggle('hidden', s2Open);
    step2NextRow.classList.toggle('hidden', s3Open);
    form.classList.toggle('is-step3-open', s3Open);

    stepper.querySelectorAll('.jrn-step-btn').forEach((btn) => {
      const n = Number(btn.dataset.jrnGoto);
      btn.classList.toggle('is-active', n === maxStep);
      btn.classList.toggle('is-done', n < maxStep);
    });
    const prog = document.getElementById('jrn-step-progress');
    if (prog) prog.style.width = maxStep === 1 ? '33.333%' : (maxStep === 2 ? '66.666%' : '100%');
  };

  const revealStep = (targetStep, focusId) => {
    if (targetStep > maxStep) maxStep = targetStep;
    syncJourneyUI();
    if (focusId) {
      setTimeout(() => document.getElementById(focusId)?.focus({ preventScroll: true }), 260);
    }
  };

  syncJourneyUI();

  document.getElementById('jrn-btn-to-2')?.addEventListener('click', () => {
    if (validateStep1(true)) revealStep(2, 'bw-pickup');
  });
  document.getElementById('bw-vehicle')?.addEventListener('change', (e) => {
    if (e.target.value && validateStep1(false)) revealStep(2);
  });
  document.getElementById('jrn-btn-to-3')?.addEventListener('click', () => {
    if (validateStep1(true) && validateStep2(true)) revealStep(3, 'bw-name');
  });

  // Pre-filled cards (Book Now / Service / Tour) open Step 2 cleanly
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.local-book-btn, .out-book-btn, .fl-book-btn, .service-card-btn, #pkg-left-book-btn, [data-out11-id]');
    if (trigger) {
      setTimeout(() => {
        if (validateStep1(false)) revealStep(2);
        if (trigger.dataset && trigger.dataset.serviceTrip === 'corporate') {
          setExtrasOpen(true);
        }
      }, 30);
    }
  });

  // Clicking unlocked step numbers scrolls cleanly back to that section
  stepper.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-jrn-goto]');
    if (!btn) return;
    const n = Number(btn.dataset.jrnGoto);
    if (n <= maxStep) {
      const target = n === 1 ? fsRide : (n === 2 ? fsJourney : fsContact);
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  // Reset collapses cleanly back to Step 1
  document.getElementById('btn-reset-booking')?.addEventListener('click', () => {
    maxStep = 1;
    setExtrasOpen(false);
    syncJourneyUI();
  });

  // Auto-open any step containing validation errors on Review clicks & move focus cleanly
  const autoOpenOnError = () => {
    setTimeout(() => {
      const hasErr = (id) => {
        const el = document.getElementById('err-' + id);
        return Boolean(el && !el.classList.contains('hidden'));
      };
      const s1First = ['bw-vehicle', 'bw-passengers'].find(hasErr);
      const s2First = ['bw-pickup', 'bw-destination', 'bw-date', 'bw-time', 'bw-return-date', 'bw-days'].find(hasErr);
      const s3First = ['bw-name', 'bw-phone'].find(hasErr);
      const s4First = ['bw-extra-km', 'bw-extra-hr', 'bw-est-distance'].find(hasErr);
      if (s1First) {
        maxStep = 1;
        syncJourneyUI();
        document.getElementById(s1First)?.focus({ preventScroll: false });
      } else if (s2First) {
        revealStep(2, s2First);
      } else if (s3First) {
        revealStep(3, s3First);
      } else if (s4First) {
        revealStep(3);
        setExtrasOpen(true);
        setTimeout(() => document.getElementById(s4First)?.focus({ preventScroll: false }), 280);
      }
    }, 40);
  };
  ['btn-review-desktop', 'btn-review-mobile', 'btn-review-sticky-mobile'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', autoOpenOnError);
  });
}
