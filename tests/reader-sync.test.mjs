import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signOut, account } from '../src/lib/sync-client.js';
import { merge } from '../src/lib/sync-merge.js';

const chapter = '/subject/first/';
const second = '/subject/second/';
const initial = { read: [chapter], readAt: { [chapter]: 100 } };

function device(t, failure, duringLogout) {
  const items = new Map(Object.entries({ ...initial, acct: { e: 'reader@example.test' }, 'si-last': { n: 'Reader' } })
    .map(([k, v]) => [k, JSON.stringify(v)]));
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => items.get(k), setItem: (k, v) => items.set(k, v), removeItem: k => items.delete(k)
  } });
  t.after(() => {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved);
    else delete globalThis.localStorage;
  });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (path, options) => {
    calls.push(path);
    if (path === failure) return Response.json({}, { status: 503 });
    if (path === '/api/state') {
      assert.equal(options.method, 'PUT');
      return Response.json({ data: merge({}, JSON.parse(options.body).data) });
    }
    duringLogout?.(items);
    return Response.json({ ok: true });
  });
  return { items, calls };
}

for (const failure of ['/api/state', '/api/auth/logout']) {
  test('preserve local reading on failure of ' + failure, async t => {
    const { items, calls } = device(t, failure);
    assert.equal(await signOut(), false);
    assert.ok(account());
    assert.deepEqual(JSON.parse(items.get('read')), [chapter]);
    assert.equal(calls.at(-1), failure);
  });
}

test('save before logout, then remove local progress and sign-in details', async t => {
  const { items, calls } = device(t);
  assert.equal(await signOut(), 'signed-out');
  assert.deepEqual(calls, ['/api/state', '/api/auth/logout']);
  assert.equal(items.size, 0);
});

test('keep an edit from another tab during logout', async t => {
  const { items } = device(t, null, data => data.set('read', JSON.stringify([chapter, second])));
  assert.equal(await signOut(), 'kept-local');
  assert.equal(account(), null);
  assert.deepEqual(JSON.parse(items.get('read')), [chapter, second]);
});
