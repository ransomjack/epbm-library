// POST /api/auth/code { email, code }: signs in with the 6-digit code from the email.
import { db, enabled, json, fail, sameOrigin, body, sha, cleanEmail, finishLogin, pub } from '../../../server/lib.js';

export async function onRequestPost({ request, env }) {
  if (!enabled(env)) return fail('Sign-in is not switched on yet.', 503);
  if (!sameOrigin(request)) return fail('Not allowed.', 403);
  const b = await body(request);
  const email = cleanEmail(b && b.email), code = String((b && b.code) || '').replace(/\D/g, '');
  if (!email || code.length !== 6) return fail('Type the 6-digit code from the email.');

  const d = await db(env), now = Date.now();
  const login = await d.prepare('SELECT * FROM logins WHERE email = ? AND used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1').bind(email, now).first();
  if (!login) return fail('That code has expired. Ask for a new one.', 410);
  if (login.attempts >= 5) return fail('Too many wrong tries. Ask for a new code.', 429);
  if ((await sha(login.id + ':' + code)) !== login.code_hash) {
    await d.prepare('UPDATE logins SET attempts = attempts + 1 WHERE id = ?').bind(login.id).run();
    return fail(login.attempts >= 4 ? 'Too many wrong tries. Ask for a new code.' : 'That code isn’t right. Check the latest email and try again.');
  }
  const { user, cookie } = await finishLogin(d, login, request);
  return json({ ok: true, user: pub(user), next: login.next }, 200, { 'set-cookie': cookie });
}
