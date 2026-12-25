import { practiceKey, guestKey, cache, saveCache } from './practice.js';
import { mergePractice } from './practice-merge.js';

let running, timer, state = 'checking';
const active = () => typeof location !== 'undefined' && /\/(?:shelf|quiz)\/$/.test(location.pathname);
function report(next) {
  state = next;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('epbm:practice-status'));
}
export function practiceStatus() {
  if (practiceKey() === guestKey) return 'Guest history stays in this browser. Sign in to sync new attempts.';
  return {
    checking: 'Checking quiz history…',
    waiting: 'Saving quiz history…',
    saved: 'Quiz history synced',
    offline: 'Quiz sync paused. Changes stay here until you reconnect.'
  }[state];
}

export function hasChanges(key = practiceKey()) {
  try { return key !== guestKey && cache(key).changed; } catch { return true; }
}

// A response may arrive after a new answer, clear or sign-out. Re-read the
// browser copy, retaining changes that were not part of this request.
async function exchange(key, leaving, checkOwner = false) {
  const before = cache(key);
  const sending = !checkOwner && before.owner && before.changed;
  const opts = { credentials: 'same-origin', cache: 'no-store' };
  if (sending) {
    opts.method = 'PUT';
    opts.headers = { 'content-type': 'application/json' };
    opts.body = JSON.stringify({ owner: before.owner, cleared: before.cleared,
      rows: before.rows.filter(r => before.pending.includes(r.id)) });
    opts.keepalive = !!leaving && new TextEncoder().encode(opts.body).length < 60000;
  }
  const res = await fetch('/api/practice', opts);
  if (sending && res.status === 409 && practiceKey() === key) return exchange(key, leaving, true);
  if (!res.ok) throw new Error('Sync unavailable');
  const reply = await res.json();
  if (practiceKey() !== key || !reply.owner || key !== 'epbm-practice-v1:' + reply.email ||
      !Array.isArray(reply.history?.rows)) throw new Error('Account changed');
  const current = cache(key);
  // A slower response from another tab cannot replace a newer server version.
  if (current.owner === reply.owner && current.version > reply.version) return;
  // A recreated account with the same email is a different reader.
  if (current.owner && current.owner !== reply.owner) {
    if (sending || current.owner !== before.owner) throw new Error('Account changed');
    saveCache(key, { ...reply.history, owner: reply.owner, version: reply.version, pending: [], changed: false });
  } else {
    // The server owns the retained history. Only unsent rows may be added
    // back, so a stale tab cannot resurrect evicted or cleared attempts.
    const pendingRows = current.rows.filter(r => current.pending.includes(r.id) &&
      (!sending || !before.pending.includes(r.id) ||
        JSON.stringify(r) !== JSON.stringify(before.rows.find(old => old.id === r.id))));
    const history = mergePractice(reply.history, { rows: pendingRows, cleared: current.cleared });
    const pending = history.rows.filter(r => pendingRows.some(p => p.id === r.id)).map(r => r.id);
    const changed = pending.length > 0 || Object.entries(history.cleared).some(([s,t]) => t > (reply.history.cleared[s] || 0));
    saveCache(key, { ...history, owner: reply.owner, version: reply.version, pending, changed });
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('epbm:practice-sync'));
}

export async function syncPractice(leaving = false) {
  const key = practiceKey();
  if (key === guestKey) return true;
  if (running) {
    await running;
    if (practiceKey() !== key) return false;
    if (!hasChanges(key) && state === 'saved') return true;
    if (running) return running;
  }
  clearTimeout(timer);
  running = (async () => {
    try {
      report(hasChanges(key) ? 'waiting' : 'checking');
      for (let n = 0; n < 4; n++) {
        await exchange(key, leaving);
        if (practiceKey() !== key) return false;
        if (!hasChanges(key)) { report('saved'); return true; }
      }
    } catch {}
    if (practiceKey() === key) report('offline');
    return false;
  })();
  try { return await running; } finally { running = null; }
}

export function watchPractice() {
  const refresh = () => {
    if (practiceKey() !== guestKey && (active() || hasChanges())) syncPractice();
  };
  const flush = () => { if (hasChanges()) syncPractice(true); };
  window.addEventListener('epbm:practice-change', () => {
    report('waiting');
    clearTimeout(timer);
    timer = setTimeout(() => syncPractice(), 300);
  });
  window.addEventListener('epbm:account', refresh);
  window.addEventListener('online', refresh);
  window.addEventListener('hashchange', () => {
    if (location.pathname === '/shelf/' && ['#practice','#revision'].includes(location.hash)) refresh();
  });
  window.addEventListener('pagehide', flush);
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
    else refresh();
  });
  refresh();
}
