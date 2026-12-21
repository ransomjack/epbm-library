// POST /api/auth/start { name, email, next }: emails a sign-in code and link.
import { db, enabled, json, fail, sameOrigin, body, sha, token, sixDigits, cleanEmail, cleanName, cleanNext, LOGIN_MINUTES } from '../../../server/lib.js';
import { sendSignIn } from '../../../server/mail.js';

export async function onRequestPost({ request, env }) {
  if (!enabled(env)) return fail('Sign-in is not switched on yet.', 503);
  if (!sameOrigin(request)) return fail('Not allowed.', 403);
  const b = await body(request);
  if (!b) return fail('Something went wrong. Please try again.');
  const email = cleanEmail(b.email), name = cleanName(b.name), next = cleanNext(b.next);
  if (!name) return fail('Please type your name.');
  if (!email) return fail('That email address doesn’t look right.');

  const d = await db(env), now = Date.now();
  const ip = await sha('ip:' + (request.headers.get('cf-connecting-ip') || ''));
  const recent = await d.prepare('SELECT COUNT(*) AS n FROM logins WHERE email = ? AND created_at > ?').bind(email, now - 15 * 6e4).first();
  if (recent.n >= 3) return fail('We’ve sent a few codes already. Check your inbox and spam folder, or try again in 15 minutes.', 429);
  const hour = await d.prepare('SELECT COUNT(*) AS n FROM logins WHERE ip = ? AND created_at > ?').bind(ip, now - 36e5).first();
  if (hour.n >= 20) return fail('Too many sign-in requests. Please try again in an hour.', 429);

  const t = token(32), id = await sha(t), code = sixDigits();
  await d.prepare('INSERT INTO logins (id, email, name, code_hash, ip, next, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, email, name, await sha(id + ':' + code), ip, next, now, now + LOGIN_MINUTES * 6e4).run();
  await d.prepare('DELETE FROM logins WHERE expires_at < ?').bind(now - 2 * 864e5).run();

  const link = new URL('/api/auth/verify?t=' + t, request.url).href;
  try {
    await sendSignIn(env, { to: email, name, code, link, minutes: LOGIN_MINUTES });
  } catch (e) {
    console.log('sign-in mail failed', String(e));
    await d.prepare('DELETE FROM logins WHERE id = ?').bind(id).run();
    return fail('We couldn’t send the email just now. Please try again in a minute.', 502);
  }
  return json({ ok: true });
}
