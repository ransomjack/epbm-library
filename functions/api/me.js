// GET /api/me: whether accounts are switched on, and who is signed in.
import { enabled, currentUser, isAdmin, pub, json } from '../../server/lib.js';

export async function onRequestGet({ request, env }) {
  if (!enabled(env)) return json({ enabled: false, user: null });
  const u = await currentUser(request, env);
  return json({ enabled: true, user: pub(u), admin: isAdmin(u, env) });
}
