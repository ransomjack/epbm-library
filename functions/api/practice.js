// Deliberately separate from reading state and editor analytics. Session
// ownership is authoritative. The supplied account id only guards stale tabs.
import { db, json, fail, sameOrigin, currentUser, body } from '../../server/lib.js';
import { cleanAttempt, mergePractice } from '../../src/lib/practice-merge.js';

const MAX_BYTES = 1600000;
const result = (user, history, version) => json({ owner: user.id, email: user.email, history, version });
async function read(d, user) {
  return d.prepare('SELECT data, ver FROM practice_history WHERE user_id = ?').bind(user.id).first();
}

export async function onRequestGet({ request, env }) {
  const user = await currentUser(request, env);
  if (!user) return fail('Not signed in.', 401);
  const row = await read(await db(env), user);
  return result(user, row ? JSON.parse(row.data) : { rows: [], cleared: {} }, row?.ver ?? -1);
}

export async function onRequestPut({ request, env }) {
  if (!sameOrigin(request)) return fail('Not allowed.', 403);
  const user = await currentUser(request, env);
  if (!user) return fail('Not signed in.', 401);
  const input = await body(request, MAX_BYTES);
  if (!input || input.owner !== user.id) return fail('Check your signed-in account.', 409);
  const { rows, cleared } = input;
  if (!Array.isArray(rows) || rows.length > 100 || rows.some(r => !cleanAttempt(r)) ||
      !cleared || typeof cleared !== 'object' || Array.isArray(cleared) ||
      Object.keys(cleared).length > 100 ||
      Object.keys(mergePractice({ cleared }).cleared).length !== Object.keys(cleared).length) {
    return fail('Invalid quiz history.', 400);
  }
  const d = await db(env);
  for (let retry = 0; retry < 5; retry++) {
    const row = await read(d, user);
    const history = mergePractice(row ? JSON.parse(row.data) : {}, { rows, cleared });
    const data = JSON.stringify(history);
    if (new TextEncoder().encode(data).length > MAX_BYTES || Object.keys(history.cleared).length > 100) {
      return fail('Too much history to save.', 413);
    }
    if (row?.data === data) return result(user, history, row.ver);
    // Versioned writes avoid overwriting another device. An account deleted
    // between authentication and insert cannot be recreated by this save.
    const write = row
      ? d.prepare('UPDATE practice_history SET data = ?, ver = ver + 1 WHERE user_id = ? AND ver = ?').bind(data, user.id, row.ver)
      : d.prepare('INSERT OR IGNORE INTO practice_history (user_id, data, ver) SELECT id, ?, 0 FROM users WHERE id = ?').bind(data, user.id);
    if ((await write.run()).meta?.changes === 1) return result(user, history, row ? row.ver + 1 : 0);
  }
  return fail('Try syncing again.', 409);
}
