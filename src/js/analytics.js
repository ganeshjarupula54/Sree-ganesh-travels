export function trackEvent(eventName, params = {}) {
  try {
    if (typeof window !== 'undefined' && window.__sgtAnalytics && typeof window.__sgtAnalytics.track === 'function') {
      window.__sgtAnalytics.track(eventName, params);
    }
  } catch (_) {
    // Analytics failures must never affect site or booking functionality
  }
}

export function registerRevokeHandler(cb) {
  try {
    if (typeof window !== 'undefined' && window.__sgtAnalytics && typeof window.__sgtAnalytics.onRevoke === 'function') {
      window.__sgtAnalytics.onRevoke(cb);
    }
  } catch (_) {}
}
