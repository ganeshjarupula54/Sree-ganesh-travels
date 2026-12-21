import { VEHICLES, state } from './data.js';
import { trackEvent } from './analytics.js';

let nonAcPreloaded = false;
function preloadOutstationNonAcImages() {
  if (nonAcPreloaded) return;
  nonAcPreloaded = true;
  const urls = new Set();
  for (const v of VEHICLES) {
    if (v.outstationMode === 'dual' && v.outNonAcImage) urls.add(v.outNonAcImage);
  }
  urls.forEach((src) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  });
}

let activeNavSection = 'home';

function updateRentalTopLine() {
  const svg = document.getElementById('rental-top-line-svg');
  const strip = document.getElementById('rental-tab-strip');
  const activeBtn = document.querySelector('.rental-mode-capsule.is-selected');
  const glowPath = document.getElementById('rental-top-glow-path');
  const corePath = document.getElementById('rental-top-core-path');
  if (!svg || !strip || !activeBtn || !glowPath || !corePath) return;

  const svgRect = svg.getBoundingClientRect();
  const br = activeBtn.getBoundingClientRect();
  const w = svgRect.width || document.documentElement.clientWidth || window.innerWidth;
  const h = strip.offsetHeight + 10;
  if (!w || !h) return;

  svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);

  const left = Math.max(1, br.left - svgRect.left);
  const right = Math.min(w - 1, br.right - svgRect.left);
  const topY = 5;
  const baseY = h - 5;
  const maxStep = Math.max(8, (baseY - topY) / 2 - 1);
  const maxWing = Math.max(8, Math.min(left, w - right));
  const r = Math.min(16, maxStep, maxWing);

  const d = [
    `M 0 ${baseY.toFixed(1)}`,
    `L ${(left - r).toFixed(1)} ${baseY.toFixed(1)}`,
    `Q ${left.toFixed(1)} ${baseY.toFixed(1)} ${left.toFixed(1)} ${(baseY - r).toFixed(1)}`,
    `L ${left.toFixed(1)} ${(topY + r).toFixed(1)}`,
    `Q ${left.toFixed(1)} ${topY.toFixed(1)} ${(left + r).toFixed(1)} ${topY.toFixed(1)}`,
    `L ${(right - r).toFixed(1)} ${topY.toFixed(1)}`,
    `Q ${right.toFixed(1)} ${topY.toFixed(1)} ${right.toFixed(1)} ${(topY + r).toFixed(1)}`,
    `L ${right.toFixed(1)} ${(baseY - r).toFixed(1)}`,
    `Q ${right.toFixed(1)} ${baseY.toFixed(1)} ${(right + r).toFixed(1)} ${baseY.toFixed(1)}`,
    `L ${w.toFixed(1)} ${baseY.toFixed(1)}`
  ].join(' ');

  glowPath.setAttribute('d', d);
  corePath.setAttribute('d', d);
}

function getEffectiveNavKey(sectionId) {
  if (sectionId === 'local-rentals' || sectionId === 'outstation-rentals') {
    return state.rentalMode === 'outstation' ? 'outstation-rentals' : 'local-rentals';
  }
  return sectionId;
}

function syncNavbarActive(sectionId) {
  if (sectionId) activeNavSection = sectionId;
  const key = getEffectiveNavKey(activeNavSection);
  state.activeNav = key;
  document.querySelectorAll('.nav-link').forEach(a => {
    a.classList.toggle('is-active', a.dataset.nav === key);
  });
  document.querySelectorAll('.mobile-nav-link[data-nav]').forEach(a => {
    a.classList.toggle('is-active', a.dataset.nav === key);
  });
}

function setRentalMode(mode) {
  const isOut = mode === 'outstation';
  state.rentalMode = isOut ? 'outstation' : 'local';

  const modeLocalBtn = document.getElementById('mode-local-btn');
  const modeOutBtn = document.getElementById('mode-outstation-btn');
  const frame = document.getElementById('rental-stage-frame');
  const localPanel = document.getElementById('local-panel');
  const outPanel = document.getElementById('outstation-panel');

  if (modeLocalBtn) {
    modeLocalBtn.classList.toggle('is-selected', !isOut);
    modeLocalBtn.setAttribute('aria-selected', String(!isOut));
    modeLocalBtn.setAttribute('tabindex', !isOut ? '0' : '-1');
  }
  if (modeOutBtn) {
    modeOutBtn.classList.toggle('is-selected', isOut);
    modeOutBtn.setAttribute('aria-selected', String(isOut));
    modeOutBtn.setAttribute('tabindex', isOut ? '0' : '-1');
  }
  if (frame) frame.classList.toggle('is-outstation-active', isOut);

  if (localPanel) {
    localPanel.classList.toggle('hidden', isOut);
    if (!isOut) {
      localPanel.classList.remove('rental-pane-enter');
      void localPanel.offsetWidth;
      localPanel.classList.add('rental-pane-enter');
    }
  }
  if (outPanel) {
    outPanel.classList.toggle('hidden', !isOut);
    if (isOut) {
      outPanel.classList.remove('rental-pane-enter');
      void outPanel.offsetWidth;
      outPanel.classList.add('rental-pane-enter');
    }
  }
  const rentalSec = document.getElementById('local-rentals');
  if (rentalSec) rentalSec.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));

  if (isOut) preloadOutstationNonAcImages();

  // Keep navbar underline strictly synchronized with selected rental tab
  if (activeNavSection === 'local-rentals' || activeNavSection === 'outstation-rentals') {
    syncNavbarActive(isOut ? 'outstation-rentals' : 'local-rentals');
  }

  requestAnimationFrame(updateRentalTopLine);
}

function initLoaderAndTabs() {
  const modeLocalBtn = document.getElementById('mode-local-btn');
  const modeOutBtn = document.getElementById('mode-outstation-btn');
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const smoothScrollTo = (el) => {
    if (!el) return;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  // Rental tab clicks & WAI-ARIA roving-tabindex keyboard support (Left/Right/Home/End)
  if (modeLocalBtn) {
    modeLocalBtn.addEventListener('click', () => {
      if (state.rentalMode === 'local') return;
      trackEvent('rental_type_selected', { rental_mode: 'local', ui_source: 'rental_tabs' });
      setRentalMode('local');
      syncNavbarActive('local-rentals');
    });
  }
  if (modeOutBtn) {
    modeOutBtn.addEventListener('mouseenter', preloadOutstationNonAcImages, { once: true, passive: true });
    modeOutBtn.addEventListener('focus', preloadOutstationNonAcImages, { once: true, passive: true });
    modeOutBtn.addEventListener('click', () => {
      if (state.rentalMode === 'outstation') return;
      trackEvent('rental_type_selected', { rental_mode: 'outstation', ui_source: 'rental_tabs' });
      setRentalMode('outstation');
      syncNavbarActive('outstation-rentals');
    });
  }

  const tabStrip = document.getElementById('rental-tab-strip');
  if (tabStrip && modeLocalBtn && modeOutBtn) {
    tabStrip.addEventListener('keydown', (ev) => {
      let nextMode = null;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown' || ev.key === 'End') {
        nextMode = ev.key === 'End' ? 'outstation' : (state.rentalMode === 'local' ? 'outstation' : 'local');
      } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' || ev.key === 'Home') {
        nextMode = ev.key === 'Home' ? 'local' : (state.rentalMode === 'outstation' ? 'local' : 'outstation');
      }
      if (!nextMode) return;
      ev.preventDefault();
      const targetBtn = nextMode === 'outstation' ? modeOutBtn : modeLocalBtn;
      if (state.rentalMode !== nextMode) {
        trackEvent('rental_type_selected', { rental_mode: nextMode, ui_source: 'rental_tabs' });
        setRentalMode(nextMode);
        syncNavbarActive(nextMode === 'outstation' ? 'outstation-rentals' : 'local-rentals');
      }
      targetBtn.focus();
    });
  }

  // Navbar, mobile drawer, and hero quick links — instant smooth scroll without dark loading overlay
  document.querySelectorAll('a.nav-link, a.mobile-nav-link, #home a[href^="#"]').forEach(a => {
    const href = a.getAttribute('href');
    if (!href || href.charAt(0) !== '#') return;
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      if (href === '#outstation-rentals' || href === '#local-rentals') {
        const uiSrc = a.closest('#home') ? 'hero' : (a.classList.contains('mobile-nav-link') ? 'mobile_menu' : 'navbar');
        trackEvent('rental_type_selected', {
          rental_mode: href === '#outstation-rentals' ? 'outstation' : 'local',
          ui_source: uiSrc
        });
      } else if (href === '#booking-section') {
        const startSrc = a.closest('#home') ? 'hero_cta' : (a.closest('#site-header') ? 'header_cta' : 'nav_link');
        trackEvent('booking_started', {
          trip_type: document.getElementById('bw-trip-type')?.value || 'local',
          start_source: startSrc
        });
      }

      if (href === '#outstation-rentals') {
        setRentalMode('outstation');
        syncNavbarActive('outstation-rentals');
      } else if (href === '#local-rentals') {
        setRentalMode('local');
        syncNavbarActive('local-rentals');
      } else {
        syncNavbarActive(href.slice(1));
      }

      const mobMenu = document.getElementById('mobile-menu');
      const menuBtn = document.getElementById('mobile-menu-btn');
      if (mobMenu && !mobMenu.classList.contains('hidden')) {
        mobMenu.classList.add('hidden');
        menuBtn?.setAttribute('aria-expanded', 'false');
      }

      const scrollTargetId = href === '#outstation-rentals' ? '#local-rentals' : href;
      const target = document.querySelector(scrollTargetId);
      smoothScrollTo(target);

      if (window.location.hash !== href && history && typeof history.pushState === 'function') {
        try { history.pushState(null, '', href); } catch (_) {}
      }
    });
  });

  const applyHashState = (hashStr, shouldScroll) => {
    const clean = String(hashStr || '').trim();
    if (!clean || clean === '#') return;
    if (clean === '#outstation-rentals') {
      setRentalMode('outstation');
      syncNavbarActive('outstation-rentals');
      if (shouldScroll) document.getElementById('local-rentals')?.scrollIntoView({ behavior: 'auto' });
      return;
    }
    if (clean === '#local-rentals') {
      setRentalMode('local');
      syncNavbarActive('local-rentals');
      if (shouldScroll) document.getElementById('local-rentals')?.scrollIntoView({ behavior: 'auto' });
      return;
    }
    const targetId = clean.startsWith('#') ? clean.slice(1) : '';
    const target = targetId && /^[a-zA-Z0-9_-]+$/.test(targetId) ? document.getElementById(targetId) : null;
    if (target) {
      syncNavbarActive(targetId);
      if (shouldScroll) target.scrollIntoView({ behavior: 'auto' });
    }
  };

  window.addEventListener('popstate', () => applyHashState(window.location.hash || '#home', true));
  window.addEventListener('hashchange', () => applyHashState(window.location.hash, true));

  // Handle initial hash (#outstation-rentals, #booking-section, etc.) cleanly
  if (window.location.hash === '#outstation-rentals') {
    setRentalMode('outstation');
    syncNavbarActive('outstation-rentals');
    requestAnimationFrame(() => {
      document.getElementById('local-rentals')?.scrollIntoView({ behavior: 'auto' });
    });
  } else {
    setRentalMode('local');
    syncNavbarActive('home');
    if (window.location.hash && window.location.hash !== '#home') {
      requestAnimationFrame(() => applyHashState(window.location.hash, true));
    }
  }

  updateRentalTopLine();
  window.addEventListener('resize', updateRentalTopLine, { passive: true });
  const stripEl = document.getElementById('rental-tab-strip');
  if (stripEl && 'ResizeObserver' in window) {
    new ResizeObserver(updateRentalTopLine).observe(stripEl);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(updateRentalTopLine);
  }

  // Synchronized scroll parallax on full-bleed Left -> Right NOTE roads
  const tracks = document.querySelectorAll('.road-center-track');
  if (tracks.length && !reduced) {
    let ticking = false;
    const syncRoadScroll = () => {
      ticking = false;
      const y = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
      const offset = (y * 0.45) % 70;
      for (let i = 0; i < tracks.length; i++) {
        tracks[i].style.transform = `translate3d(${offset.toFixed(2)}px,0,0)`;
      }
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(syncRoadScroll);
      }
    }, { passive: true });
    syncRoadScroll();
  }
}

export { setRentalMode, syncNavbarActive, updateRentalTopLine, initLoaderAndTabs };
