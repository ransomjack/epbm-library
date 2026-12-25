// Shared helpers for the reader-account API (Cloudflare Pages Functions in /functions).
//
// Needs, in the Cloudflare Pages project settings:
//   DB              a D1 database binding (the tables are created on first use)
//   RESEND_API_KEY  secret, to send the sign-in emails through Resend
//   MAIL_FROM       for example: EPBM Library <library@abhinavroy.us>  (a sender on a domain verified in Resend)
//   ADMIN_EMAILS    comma-separated emails that may open /readers/
// Without DB and a way to send email, accounts stay switched off and the site works as before.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, last_seen INTEGER)`,
  `CREATE TABLE IF NOT EXISTS logins (id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', code_hash TEXT NOT NULL, ip TEXT NOT NULL DEFAULT '', next TEXT NOT NULL DEFAULT '/', created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, used_at INTEGER)`,
  `CREATE INDEX IF NOT EXISTS logins_email ON logins (email, created_at)`,
  `CREATE INDEX IF NOT EXISTS logins_ip ON logins (ip, created_at)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)`,
  `CREATE TABLE IF NOT EXISTS practice_history (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, ver INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS state (user_id TEXT PRIMARY KEY, data TEXT NOT NULL, ver INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL)`,
];

export const COOKIE = 'epbm_sid';
export const SESSION_DAYS = 365;
export const LOGIN_MINUTES = 15;

let ready = false;
export async function db(env) {
  if (!env.DB) return null;
  if (!ready) { await env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s))); ready = true; }
  return env.DB;
}

export const mailReady = (env) => !!(env.RESEND_API_KEY || env.DEV_MAIL === 'log');
export const enabled = (env) => !!(env.DB && mailReady(env));

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}
export const fail = (msg, status = 400) => json({ error: msg }, status);

export async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export function token(n = 32) {
  const a = new Uint8Array(n); crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function sixDigits() {
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a); while (a[0] >= 4294000000); // drop the uneven tail so every code is equally likely
  return String(a[0] % 1000000).padStart(6, '0');
}

// Changes must come from the library's own pages.
export function sameOrigin(request) {
  const o = request.headers.get('origin');
  return !!o && o === new URL(request.url).origin;
}
export async function body(request, max = 4096) {
  const t = await request.text();
  if (t.length > max) return null;
  try { const j = JSON.parse(t); return j && typeof j === 'object' ? j : null; } catch (e) { return null; }
}

export function cookies(request) {
  const out = {};
  (request.headers.get('cookie') || '').split(';').forEach((p) => {
    const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  });
  return out;
}
export const setCookie = (value, maxAge) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

export async function currentUser(request, env) {
  const d = await db(env); if (!d) return null;
  const sid = cookies(request)[COOKIE]; if (!sid || sid.length > 100) return null;
  const row = await d.prepare(
    'SELECT u.id, u.email, u.name, s.id AS sid FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?'
  ).bind(await sha(sid), Date.now()).first();
  return row || null;
}

export const isAdmin = (user, env) =>
  !!user && String(env.ADMIN_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean).includes(user.email);

export const pub = (u) => (u ? { email: u.email, name: u.name } : null);

export const cleanEmail = (e) => {
  e = String(e || '').trim().toLowerCase();
  return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : '';
};
export const cleanName = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 80);
export const cleanNext = (n) => (typeof n === 'string' && /^\/(?!\/)[^\s\\]*$/.test(n) && n.length < 300 ? n : '/shelf/');

// Signs the reader in once a code or link checks out: creates the account if needed and starts a session.
export async function finishLogin(d, login, request) {
  const now = Date.now();
  await d.prepare('UPDATE logins SET used_at = ? WHERE id = ?').bind(now, login.id).run();
  let user = await d.prepare('SELECT id, email, name FROM users WHERE email = ?').bind(login.email).first();
  if (!user) {
    user = { id: token(12), email: login.email, name: login.name };
    await d.prepare('INSERT INTO users (id, email, name, created_at, last_seen) VALUES (?, ?, ?, ?, ?)')
      .bind(user.id, user.email, user.name, now, now).run();
  } else if (login.name && login.name !== user.name) {
    await d.prepare('UPDATE users SET name = ? WHERE id = ?').bind(login.name, user.id).run();
    user.name = login.name;
  }
  const sid = token(32);
  await d.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha(sid), user.id, now, now + SESSION_DAYS * 864e5).run();
  return { user, cookie: setCookie(sid, SESSION_DAYS * 86400) };
}
