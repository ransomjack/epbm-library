// GET /api/admin/readers: every signed-in reader and how far they have read. Editor only (ADMIN_EMAILS).
import { db, json, fail, currentUser, isAdmin } from '../../../server/lib.js';
import { merge } from '../../../src/lib/sync-merge.js';

export async function onRequestGet({ request, env }) {
  const u = await currentUser(request, env);
  if (!u) return fail('Not signed in.', 401);
  if (!isAdmin(u, env)) return fail('This page is for the editor only.', 403);
  const { results } = await (await db(env)).prepare(
    'SELECT u.email, u.name, u.created_at, u.last_seen, s.data, s.updated_at FROM users u LEFT JOIN state s ON s.user_id = u.id ORDER BY COALESCE(s.updated_at, u.created_at) DESC'
  ).all();
  const readers = results.map((r) => {
    let s = {}; try { s = merge(JSON.parse(r.data || '{}'), {}); } catch (e) { s = merge({}, {}); }
    const pos = {};
    Object.keys(s.pos).forEach((k) => { pos[k] = { p: s.pos[k].p, ts: s.pos[k].ts || 0 }; });
    return {
      email: r.email, name: r.name, joined: r.created_at,
      active: Math.max(r.last_seen || 0, r.updated_at || 0),
      readAt: s.readAt, pos, last: s.last, marks: s.marks.length, hls: s.hls.length,
    };
  });
  return json({ readers });
}
