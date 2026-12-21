// Keeps a signed-in reader's shelf in step with their account, so it follows them to every device.
// Not signed in: nothing leaves the browser, exactly as before.
//
// Pages listen for:
//   'epbm:sync'     the shelf in this browser changed because of another device: draw it again
//   'epbm:account'  the reader signed in or out
import { merge, canon, KEYS } from './sync-merge.js';

const ACCT = 'acct', CFG = 'epbm-cfg';
const W = typeof window !== 'undefined' ? window : null;

function lsGet(k) { try { const v = localStorage.getItem(k); return v == null ? undefined : JSON.parse(v); } catch (e) { return undefined; } }
function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

export const account = () => { const a = lsGet(ACCT); return a && a.e ? a : null; };
function setAccount(u, extra) { lsSet(ACCT, u ? Object.assign({ e: u.email, n: u.name }, extra || {}) : null); }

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

let timer = null, pending = false, busy = false, again = false;

async function push(leaving) {
  if (!account()) return;
  if (busy) { again = true; return; }
  busy = true; pending = false;
  try {
    const body = JSON.stringify({ data: readLocal() });
    const r = await fetch('/api/state', { method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body, keepalive: !!leaving && body.length < 60000 });
    if (r.status === 401) lostSession();
    else if (r.ok && !leaving) take((await r.json()).data);
    else if (!r.ok) pending = true;
  } catch (e) { pending = true; }
  busy = false;
  if (again) { again = false; push(leaving); }
}

async function pull() {
  if (!account()) return;
  try {
    const r = await call('/api/state');
    if (r.status === 401) return lostSession();
    if (!r.ok) return;
    const a = account();
    if (a && (a.n !== r.j.user.name || a.fresh)) setAccount(r.j.user);
    const m = take(r.j.data);
    // This browser had something the account didn't: send it up.
    if (JSON.stringify(m) !== canon(r.j.data)) push();
  } catch (e) {}
}

// Called by window.EPBM whenever the shelf in this browser changes.
function dirty() {
  if (!account()) return;
  pending = true; clearTimeout(timer); timer = setTimeout(() => push(), 4000);
}
function flush() { if (pending && account()) { clearTimeout(timer); push(true); } }

// Is sign-in switched on, and who is signed in? Asks the server at most once per visit when signed out.
export async function status(fresh) {
  const a = account();
  if (!fresh && !a) { try { const c = sessionStorage.getItem(CFG); if (c) return JSON.parse(c); } catch (e) {} }
  try {
    const r = await call('/api/me');
    if (!r.ok) return { enabled: false, user: null };
    if (!r.j.user && a) lostSession();
    if (r.j.user && !a) { setAccount(r.j.user); emit('epbm:account'); }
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
  if (pending) { clearTimeout(timer); await push(); }
  await call('/api/auth/logout', { method: 'POST', body: '{}' }).catch(() => {});
  setAccount(null);
  // The shelf is safe in the account; take it off this device so the next person here doesn't see it.
  KEYS.forEach((k) => lsSet(k, null));
  try { sessionStorage.removeItem(CFG); } catch (e) {}
  emit('epbm:sync'); emit('epbm:account');
}

export async function deleteAccount() {
  const r = await call('/api/account', { method: 'DELETE', body: '{}' });
  if (r.ok) { setAccount(null); try { sessionStorage.removeItem(CFG); } catch (e) {} emit('epbm:account'); }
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
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  W.addEventListener('pagehide', flush);
  W.addEventListener('epbm:account', nudges);
  pull();
  nudges();
}
