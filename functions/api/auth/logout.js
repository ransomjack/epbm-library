// POST /api/auth/logout: ends this device's session.
import { db, json, fail, sameOrigin, cookies, sha, setCookie, COOKIE } from '../../../server/lib.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return fail('Not allowed.', 403);
  const d = await db(env), sid = cookies(request)[COOKIE];
  if (d && sid) await d.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha(sid)).run();
  return json({ ok: true }, 200, { 'set-cookie': setCookie('', 0) });
}
