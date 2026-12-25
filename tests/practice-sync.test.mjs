import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergePractice } from '../src/lib/practice-merge.js';
import { latestResults } from '../src/lib/study-session.js';

const row = (id, time, slug = 'marketing') => ({
  id, time, slug, correct: 0, answered: 1, total: 5, mode: 'revision', set: 0, name: 'Smart revision',
  outcomes: { q1: [time,false] }, queue: ['q1','q2','q3','q4','q5'],
  topics: { 1: { title: 'Topic', answered: 1, correct: 0 } }
});
test('a later device can continue the same round without duplication or rewind', () => {
  const first = row('round', 10);
  const next = { ...first, answered: 2, correct: 1, time: 20,
    outcomes: { ...first.outcomes, q2:[20,true] }, topics:{1:{title:'Topic',answered:2,correct:1}} };
  const a = { rows:[first, row('other',15)] }, b = { rows:[next] };
  const merged = mergePractice(a,b);
  assert.deepEqual(merged,mergePractice(b,a));
  assert.deepEqual(merged.rows,[next, a.rows[1]]);
  assert.deepEqual(mergePractice(merged,a),merged);
  assert.equal(latestResults(merged.rows).get('q2')[1],true);
});
test('clearing one subject or all survives stale saves, including a continued older attempt', () => {
  const old = row('old',20);
  const updated = { ...old, time: 45 };
  const items = { rows:[updated, row('keep',25,'strategy'), row('new',50)] };
  const cleared = mergePractice(items,{cleared:{ marketing:30 }});
  assert.deepEqual(cleared.rows.map(x=>x.id),['new','keep']);
  assert.deepEqual(mergePractice(cleared,items),cleared);
  assert.deepEqual(mergePractice(items,{ cleared:{'*':48} }).rows.map(x=>x.id),['new']);
});
test('bound history, preserve legacy topics and omit unneeded data', () => {
  const all = Array.from({length:105},(_,i) => ({ ...row('r'+i, i+1), privateNote:'ignored' }));
  const legacy = { ...row('legacy',150), outcomes: undefined, queue: undefined, mode: undefined };
  const data = mergePractice({rows:all},{rows:[legacy, {...legacy,id:'bad',slug:'//elsewhere'}]});
  assert.equal(data.rows.length,100);
  assert.equal(data.rows[0].mode,'practice');
  assert.equal(data.rows[0].topics[1].answered,1);
  assert.ok(data.rows.every(r=>!r.privateNote));
});

test('account API merges concurrent devices and excludes quiz results from editor reports', async t => {
  const { DatabaseSync } = await import('node:sqlite');
  const { db, finishLogin } = await import('../server/lib.js');
  const api = await import('../functions/api/practice.js');
  const admin = await import('../functions/api/admin/readers.js');
  const account = await import('../functions/api/account.js');
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  const env = { ADMIN_EMAILS:'editor@example.test', DB:{
    prepare(source) {
      const stmt = () => sql.prepare(source);
      let args = [];
      return {
        bind(...values){ args = values; return this; },
        async first(){ return stmt().get(...args); },
        async all(){ return {results:stmt().all(...args)}; },
        async run(){ return {meta:stmt().run(...args)}; }
      };
    },
    async batch(items){ return Promise.all(items.map(s=>s.run())); }
  }};
  const d = await db(env);
  const login = email => finishLogin(d, { id:'test', name:'Test', email });
  const a = await login('a@example.test'), b = await login('a@example.test');
  const other = await login('editor@example.test');
  const origin = 'https://test.example';
  const context = (session, body, from = origin) => ({env, request:new Request(origin+'/api/practice',{
    method:body ? 'PUT' : 'GET', headers:{origin:from, cookie:session?.cookie.split(';')[0] || ''},
    body:body && JSON.stringify(body)
  })});
  const get = async s => (await api.onRequestGet(context(s))).json();
  const send = (s, rows, cleared = {}) => api.onRequestPut(context(s,{owner:s.user.id,rows,cleared}));
  assert.equal((await api.onRequestGet(context(null))).status,401);
  assert.equal((await api.onRequestPut(context(a, {}, 'https://other.example'))).status,403);
  assert.equal((await api.onRequestPut(context(other, {owner:a.user.id,rows:[],cleared:{}}))).status,409);
  assert.equal((await send(a,[{id:'bad'}])).status,400);
  const [x,y] = await Promise.all([send(a,[row('one',100)]),send(b,[row('two',110)])]);
  assert.deepEqual([x.status,y.status],[200,200]);
  assert.equal(x.headers.get('cache-control'),'no-store');
  assert.equal((await get(b)).history.rows.length,2);
  assert.deepEqual((await get(other)).history.rows,[]);
  const report = await (await admin.onRequestGet(context(other))).text();
  assert.doesNotMatch(report,/outcomes|quiz|Smart revision|correct|queue/);
  await send(a,[],{'*':120});
  await send(b,[row('one',100)]);
  assert.deepEqual((await get(a)).history.rows,[]);
  await send(a,[row('later',150)]);
  await account.onRequestDelete(context(a,{}));
  assert.equal((await api.onRequestGet(context(b))).status,401);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM practice_history').get().n,0);
});

test('two clients share a revision queue, reconnect safely and never import guest scores', async t => {
  const { attempts, cache, record, importLegacy, clearHistory, legacyRows, practiceKey } = await import('../src/lib/practice.js');
  const { syncPractice, hasChanges } = await import('../src/lib/practice-sync.js');
  const original = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const email = 'reader@example.test';
  const phone = new Map(), laptop = new Map();
  let device = phone, online = true, writes = 0, changeDevice = false;
  const who = JSON.stringify({ e:email });
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{
    getItem: k => device.get(k) ?? null, setItem: (k,v) => device.set(k,v), removeItem: k => device.delete(k)
  }});
  t.after(() => {
    if (original) Object.defineProperty(globalThis,'localStorage',original);
    else delete globalThis.localStorage;
  });
  let history = mergePractice();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url,'/api/practice');
    if (!online) throw new Error('Offline');
    if (options.method === 'PUT') {
      const input = JSON.parse(options.body);
      assert.equal(input.owner,'first');
      history = mergePractice(history,input);
      writes++;
    }
    if (changeDevice) device.set('acct',JSON.stringify({e:'other@example.test'}));
    return Response.json({ email, owner:'first', history, version:writes });
  });
  record(row('guest',1));
  assert.ok(await syncPractice());
  phone.set('acct',who);
  phone.set(practiceKey(), JSON.stringify([row('old',2)]));
  laptop.set('acct',who);
  assert.ok(await syncPractice());
  assert.equal(writes,0);
  assert.equal(legacyRows().length,1);
  importLegacy();
  assert.ok(await syncPractice());
  assert.deepEqual(history.rows.map(r=>r.id),['old']);
  assert.ok(record(row('round',100)));
  assert.ok(await syncPractice());
  device = laptop;
  assert.ok(await syncPractice());
  const resumed = attempts()[0];
  assert.deepEqual(resumed.queue, row('round',100).queue);
  assert.equal(resumed.answered,1);
  online = false;
  assert.ok(record({ ...resumed, answered:2, correct:1, time:150, outcomes:{...resumed.outcomes,q2:[150,true]} }));
  assert.equal(await syncPractice(),false);
  assert.equal(hasChanges(),true);
  online = true;
  assert.ok(await syncPractice());
  device = phone;
  assert.ok(await syncPractice());
  assert.equal(attempts()[0].answered,2);
  assert.equal(attempts().length,2);
  clearHistory('marketing');
  assert.ok(await syncPractice());
  device = laptop;
  assert.ok(await syncPractice());
  assert.equal(attempts().length,0);
  changeDevice = true;
  assert.equal(await syncPractice(),false);
  assert.equal(cache().rows.length,0);
  phone.delete('acct');
  device = phone;
  assert.deepEqual(attempts().map(r=>r.id),['guest']);
});
