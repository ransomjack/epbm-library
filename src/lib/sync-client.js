// Keeps a signed-in reader's shelf in step with their account, so it follows them to every device.
// Not signed in: nothing leaves the browser, exactly as before.
//
// Pages listen for:
//   'epbm:sync'     the shelf in this browser changed because of another device: draw it again
//   'epbm:account'  the reader signed in or out
import { watchPractice, hasChanges, syncPractice } from './practice-sync.js';
import { practiceKey, clearDrafts, forgetPractice } from './practice.js';
import { merge, canon, KEYS } from './sync-merge.js';

const ACCT = 'acct', CFG = 'epbm-cfg';
const W = typeof window !== 'undefined' ? window : null;

function lsGet(k) { try { const v = localStorage.getItem(k); return v == null ? undefined : JSON.parse(v); } catch (e) { return undefined; } }
function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

export const account = () => { const a = lsGet(ACCT); return a && a.e ? a : null; };
function setAccount(u, extra) { if (account()?.e !== u?.email) clearDrafts(); lsSet(ACCT, u ? Object.assign({ e: u.email, n: u.name }, extra || {}) : null); }

function readLocal() { const o = {}; KEYS.forEach((k) => { o[k] = lsGet(k); }); return o; }
function writeLocal(s) { KEYS.forEach((k) => lsSet(k, s[k])); }

function emit(name) { try { W.dispatchEvent(new CustomEvent(name)); } catch (e) {} }

// Bring the account's copy into this browser. Returns the merged shelf.
function take(remote) {
  const local = readLocal(), now = Date.now(), m = merge(local, remote, now);
  if (JSON.stringify(m) !== canon(local, now)) { writeLocal(m); emit('epbm:sync'); }
  return m;
}

async function call(path, opts) {
  const r = await fetch(path, Object.assign({ credentials: 'same-origin', headers: { 'content-type': 'application/json' } }, opts || {}));
  let j = null; try { j = await r.json(); } catch (e) {}
  return { ok: r.ok, status: r.status, j: j || {} };
}

function lostSession() { if (account()) { setAccount(null); emit('epbm:account'); } }

let timer = null, pending = false, saving = null, leavingAccount = false;
let syncState = 'checking';
export function syncLabel() {
  return { checking: 'Checking your shelf…', saving: 'Saving changes…', saved: 'Shelf synced',
    waiting: 'Changes on this device', offline: 'Sync paused. Your shelf is on this device.' }[syncState];
}
function report(state) { syncState = state; emit('epbm:sync-status'); }

async function saveShelf(leaving, owner) {
  pending = false;
  report('saving');
  try {
    const body = JSON.stringify({ data: readLocal() });
    const r = await fetch('/api/state', { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body, keepalive: !!leaving && body.length < 60000 });
    if (account()?.e !== owner) return false;
    if (r.status === 401) { lostSession(); return false; }
    if (r.ok) {
      const result = await r.json();
      if (account()?.e !== owner) return false;
      if (result.data) {
        if (!leaving) take(result.data);
        // A different tab may have written to storage during this request.
        if (!leaving && canon(readLocal()) !== canon(result.data)) pending = true;
        report(pending ? 'waiting' : 'saved');
        return true;
      }
    }
  } catch (e) {}
  if (account()?.e === owner) { pending = true; report('offline'); }
  return false;
}

// Serialise writes so sign-out can wait for a save already in progress.
async function push(leaving) {
  if (saving) await saving;
  const owner = account()?.e;
  if (!owner || leavingAccount) return false;
  if (saving) return saving;
  saving = saveShelf(leaving, owner);
  try { return await saving; } finally { saving = null; }
}

async function pull() {
  const owner = account()?.e;
  if (!owner || leavingAccount) return;
  try {
    const r = await call('/api/state');
    if (account()?.e !== owner || leavingAccount) return;
    if (r.status === 401) return lostSession();
    if (!r.ok || !r.j.data || r.j.user?.email !== owner) { report('offline'); return; }
    const a = account();
    if (a.n !== r.j.user.name || a.fresh) setAccount(r.j.user);
    const m = take(r.j.data);
    if (JSON.stringify(m) !== canon(r.j.data)) await push();
    else if (!saving && !pending) report('saved');
  } catch (e) { if (account()?.e === owner) report('offline'); }
}

// Called by window.EPBM whenever the shelf in this browser changes.
function dirty() {
  if (!account()) return;
  pending = true; report('waiting'); clearTimeout(timer); timer = setTimeout(() => push(), 4000);
}
function flush() { if (pending && account()) { clearTimeout(timer); push(true); } }

// Is sign-in switched on, and who is signed in? Asks the server at most once per visit when signed out.
export async function status(fresh) {
  const a = account();
  if (!fresh && !a) { try { const c = sessionStorage.getItem(CFG); if (c) return JSON.parse(c); } catch (e) {} }
  try {
    const r = await call('/api/me');
    if (!r.ok || typeof r.j.enabled !== 'boolean') throw new Error('Account status unavailable');
    if (account()?.e !== a?.e) return status(true);
    if (!r.j.user && a) lostSession();
    if (r.j.user && !a) {
      setAccount(r.j.user);
      if (account()) { emit('epbm:account'); pull(); }
    }
    if (!r.j.user) { try { sessionStorage.setItem(CFG, JSON.stringify({ enabled: r.j.enabled, user: null })); } catch (e) {} }
    return r.j;
  } catch (e) { return { enabled: false, user: a ? { email: a.e, name: a.n } : null, offline: true }; }
}

export async function requestCode(name, email, next) { return call('/api/auth/start', { method: 'POST', body: JSON.stringify({ name, email, next }) }); }

export async function enterCode(email, code) {
  const r = await call('/api/auth/code', { method: 'POST', body: JSON.stringify({ email, code }) });
  if (r.ok) { setAccount(r.j.user); try { sessionStorage.removeItem(CFG); } catch (e) {} emit('epbm:account'); await pull(); }
  return r;
}

export async function signOut() {
  const owner = account()?.e;
  if (!owner || leavingAccount) return false;
  leavingAccount = true;
  clearTimeout(timer);
  try {
    if (saving) await saving;
    // Another tab may have made changes even when this tab has no pending timer.
    if (account()?.e !== owner || !await saveShelf(false, owner) || pending) return false;
    const key = practiceKey();
    if (hasChanges(key) && !await syncPractice()) return false;
    if (account()?.e !== owner || hasChanges(key)) return false;
    const confirmed = canon(readLocal());
    const r = await call('/api/auth/logout', { method: 'POST', body: '{}' });
    if (!r.ok || !r.j.ok || account()?.e !== owner) return false;
    const quizUnchanged = !hasChanges(key);
    if (quizUnchanged) forgetPractice(key);
    setAccount(null);
    // Keep edits made while the logout request was in flight.
    const unchanged = confirmed === canon(readLocal());
    if (unchanged) KEYS.forEach((k) => lsSet(k, null));
    lsSet('si-last', null);
    try { sessionStorage.removeItem(CFG); } catch (e) {}
    emit('epbm:sync'); emit('epbm:account');
    return unchanged && quizUnchanged ? 'signed-out' : 'kept-local';
  } catch (e) { return false; }
  finally { leavingAccount = false; }
}

export async function deleteAccount() {
  const key = practiceKey();
  const r = await call('/api/account', { method: 'DELETE', body: '{}' });
  if (r.ok && key === practiceKey()) { forgetPractice(key); setAccount(null); lsSet('si-last', null); try { sessionStorage.removeItem(CFG); } catch (e) {} emit('epbm:account'); }
  return r;
}

// Small "Sign in to keep your place on every device" notes, shown only when they make sense.
async function nudges() {
  const els = document.querySelectorAll('[data-signin-nudge]');
  if (!els.length) return;
  const s = await status();
  els.forEach((el) => { el.hidden = !(s.enabled && !s.user); });
}

if (W && !W.EPBMSync) {
  W.EPBMSync = { dirty, flush, account, status };
  watchPractice();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  W.addEventListener('pagehide', flush);
  W.addEventListener('online', pull);
  W.addEventListener('storage', (event) => {
    if (event.key !== ACCT) return;
    try { if (JSON.parse(event.oldValue || 'null')?.e !== account()?.e) clearDrafts(); } catch { clearDrafts(); }
    try { sessionStorage.removeItem(CFG); } catch (e) {}
    // The email link may have completed sign-in in another tab.
    emit('epbm:account');
    if (account()) pull();
    else { clearTimeout(timer); pending = false; emit('epbm:sync'); }
  });
  W.addEventListener('epbm:account', nudges);
  pull();
  nudges();
}
