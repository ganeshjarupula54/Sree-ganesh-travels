const REVIEW_DONE_KEY = 'sgt_review_prompt_v1';
const REVIEW_PENDING_KEY = 'sgt_wa_pending_review_v1';
const MIN_RETURN_DELAY_MS = 1500;
const MAX_PENDING_AGE_MS = 24 * 60 * 60 * 1000;

function createMemoryFallback() {
  const mem = new Map();
  return {
    get: (k) => (mem.has(k) ? mem.get(k) : null),
    set: (k, v) => { mem.set(k, String(v)); },
    remove: (k) => { mem.delete(k); }
  };
}

function createStorageAdapter(win) {
  const memFallback = createMemoryFallback();

  function tryOp(storage, op, k, v) {
    if (!storage) return { ok: false, val: null };
    try {
      if (op === 'get') return { ok: true, val: storage.getItem(k) };
      if (op === 'set') { storage.setItem(k, String(v)); return { ok: true, val: null }; }
      if (op === 'remove') { storage.removeItem(k); return { ok: true, val: null }; }
    } catch (_) {
      return { ok: false, val: null };
    }
    return { ok: false, val: null };
  }

  return {
    get(k) {
      const local = tryOp(win && win.localStorage, 'get', k);
      if (local.ok && local.val !== null) return local.val;
      const sess = tryOp(win && win.sessionStorage, 'get', k);
      if (sess.ok && sess.val !== null) return sess.val;
      return memFallback.get(k);
    },
    set(k, v) {
      const local = tryOp(win && win.localStorage, 'set', k, v);
      const sess = tryOp(win && win.sessionStorage, 'set', k, v);
      if (!local.ok && !sess.ok) memFallback.set(k, v);
      else memFallback.set(k, v);
    },
    remove(k) {
      tryOp(win && win.localStorage, 'remove', k);
      tryOp(win && win.sessionStorage, 'remove', k);
      memFallback.remove(k);
    }
  };
}

function createReviewPromptManager(opts = {}) {
  const win = opts.window || (typeof window !== 'undefined' ? window : null);
  const nowFn = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const minDelayMs = Number.isFinite(opts.minDelayMs) ? opts.minDelayMs : MIN_RETURN_DELAY_MS;
  const maxAgeMs = Number.isFinite(opts.maxAgeMs) ? opts.maxAgeMs : MAX_PENDING_AGE_MS;
  const store = createStorageAdapter(win);

  let evaluating = false;
  let shownInTab = false;

  function isSuppressed() {
    if (shownInTab) return true;
    const status = store.get(REVIEW_DONE_KEY);
    return status === 'shown' || status === 'dismissed' || status === 'clicked';
  }

  function recordWhatsAppLaunch() {
    if (isSuppressed()) {
      store.remove(REVIEW_PENDING_KEY);
      return false;
    }
    store.set(REVIEW_PENDING_KEY, String(nowFn()));
    return true;
  }

  function consumeIfEligible() {
    if (evaluating || shownInTab) return false;
    evaluating = true;
    try {
      if (isSuppressed()) {
        store.remove(REVIEW_PENDING_KEY);
        return false;
      }
      const rawTs = store.get(REVIEW_PENDING_KEY);
      if (!rawTs) return false;

      const ts = Number(rawTs);
      if (!Number.isFinite(ts) || ts <= 0) {
        store.remove(REVIEW_PENDING_KEY);
        return false;
      }

      const elapsed = nowFn() - ts;
      if (elapsed < 0 || elapsed > maxAgeMs) {
        store.remove(REVIEW_PENDING_KEY);
        return false;
      }
      if (elapsed < minDelayMs) {
        return false;
      }

      // Clear pending trigger and permanently suppress before opening UI
      store.remove(REVIEW_PENDING_KEY);
      store.set(REVIEW_DONE_KEY, 'shown');
      shownInTab = true;
      return true;
    } finally {
      evaluating = false;
    }
  }

  function markDismissed() {
    shownInTab = true;
    store.remove(REVIEW_PENDING_KEY);
    store.set(REVIEW_DONE_KEY, 'dismissed');
  }

  function markClicked() {
    shownInTab = true;
    store.remove(REVIEW_PENDING_KEY);
    store.set(REVIEW_DONE_KEY, 'clicked');
  }

  return {
    REVIEW_DONE_KEY,
    REVIEW_PENDING_KEY,
    isSuppressed,
    recordWhatsAppLaunch,
    consumeIfEligible,
    markDismissed,
    markClicked
  };
}

export {
  REVIEW_DONE_KEY,
  REVIEW_PENDING_KEY,
  MIN_RETURN_DELAY_MS,
  MAX_PENDING_AGE_MS,
  createReviewPromptManager
};
