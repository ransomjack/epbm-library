// DELETE /api/account: removes the reader's account and everything saved in it, on every device.
import { db, json, fail, sameOrigin, currentUser, setCookie } from '../../server/lib.js';

export async function onRequestDelete({ request, env }) {
  if (!sameOrigin(request)) return fail('Not allowed.', 403);
  const u = await currentUser(request, env);
  if (!u) return fail('Not signed in.', 401);
  const d = await db(env);
  await d.batch([
    d.prepare('DELETE FROM practice_history WHERE user_id = ?').bind(u.id),
    d.prepare('DELETE FROM state WHERE user_id = ?').bind(u.id),
    d.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    d.prepare('DELETE FROM logins WHERE email = ?').bind(u.email),
    d.prepare('DELETE FROM users WHERE id = ?').bind(u.id),
  ]);
  return json({ ok: true }, 200, { 'set-cookie': setCookie('', 0) });
}
