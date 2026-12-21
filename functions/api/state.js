// GET /api/state  the reader's saved shelf.
// PUT /api/state { data }  merges this browser's shelf into the saved one and returns the result.
import { db, json, fail, sameOrigin, currentUser, pub } from '../../server/lib.js';
import { merge, canon } from '../../src/lib/sync-merge.js';

const parse = (t) => { try { return JSON.parse(t); } catch (e) { return {}; } };

export async function onRequestGet({ request, env }) {
  const u = await currentUser(request, env);
  if (!u) return fail('Not signed in.', 401);
  const row = await (await db(env)).prepare('SELECT data FROM state WHERE user_id = ?').bind(u.id).first();
  return json({ user: pub(u), data: row ? merge(parse(row.data), {}) : merge({}, {}) });
}

export async function onRequestPut({ request, env }) {
  if (!sameOrigin(request)) return fail('Not allowed.', 403);
  const u = await currentUser(request, env);
  if (!u) return fail('Not signed in.', 401);
  const text = await request.text();
  if (text.length > 1500000) return fail('Too much to save.', 413);
  const incoming = parse(text).data;
  const d = await db(env), now = Date.now();

  // Two devices can save at the same moment; the version number makes sure neither is lost.
  for (let i = 0; i < 5; i++) {
    const row = await d.prepare('SELECT data, ver FROM state WHERE user_id = ?').bind(u.id).first();
    const stored = row ? parse(row.data) : {};
    const merged = merge(stored, incoming, now), out = JSON.stringify(merged);
    if (row && out === canon(stored, now)) return json({ data: merged });
    const r = row
      ? await d.prepare('UPDATE state SET data = ?, ver = ver + 1, updated_at = ? WHERE user_id = ? AND ver = ?').bind(out, now, u.id, row.ver).run()
      : await d.prepare('INSERT OR IGNORE INTO state (user_id, data, ver, updated_at) VALUES (?, ?, 0, ?)').bind(u.id, out, now).run();
    if (r.meta && r.meta.changes === 1) {
      await d.prepare('UPDATE users SET last_seen = ? WHERE id = ? AND (last_seen IS NULL OR last_seen < ?)').bind(now, u.id, now - 5 * 6e4).run();
      return json({ data: merged });
    }
  }
  return fail('Busy. Trying again shortly.', 409);
}
