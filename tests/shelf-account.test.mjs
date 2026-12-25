import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../src/pages/shelf.astro', import.meta.url), 'utf8');
const moduleBody = source.split('<script>')[1].split('</script>')[0].replace(/^import .*$/m, '');
const inline = source.split('<script is:inline>')[1].split('</script>')[0];
const reader = { email: 'reader@example.test' };
const settle = () => new Promise(resolve => setImmediate(resolve));

// Reproduce the actual order: the shelf draws before the sync module starts.
function shelf(user, status = async () => ({ enabled: true, user })) {
  const nodes = {};
  for (const [, id] of source.matchAll(/ id="([^"]+)"/g)) nodes[id] = new EventTarget();
  const window = new EventTarget();
  let cleared = 0, restored = 0, warning;
  window.EPBM = {
    read: () => [], allPos: () => ({}), marks: () => [], hls: () => [],
    snapshot: () => ({}), clearAll: () => cleared++, restore: () => restored++
  };
  const context = {
    window, Event, status, account: () => user, syncLabel: () => 'Shelf synced',
    document: { getElementById: id => nodes[id], querySelector: () => ({}) },
    confirm: text => { warning = text; return false; },
    clearTimeout: () => {}, setTimeout: () => {}
  };
  runInNewContext(inline, context);
  runInNewContext(moduleBody, context);
  return { nodes, window, context, state: () => ({ cleared, restored, warning }) };
}

test('an existing account shows synced scope on first load, even without a login event', async () => {
  const { nodes, state } = shelf(reader);
  await settle();
  assert.equal(nodes['sh-acct-in'].hidden, false);
  assert.equal(nodes['sh-where'].textContent, '');
  assert.match(nodes['sh-foot-t'].textContent, /across your devices/);
  nodes['sh-clear'].dispatchEvent(new Event('click'));
  assert.match(state().warning, /across your devices/);
  assert.equal(state().cleared, 0);
});

test('guest clearing is local, requires confirmation and still supports undo', async () => {
  const { nodes, state, context } = shelf(null);
  await settle();
  assert.equal(nodes['sh-acct-out'].hidden, false);
  assert.match(nodes['sh-where'].textContent, /this browser/);
  nodes['sh-clear'].dispatchEvent(new Event('click'));
  assert.match(state().warning, /from this browser/);
  assert.equal(state().cleared, 0);
  context.confirm = () => true;
  nodes['sh-clear'].dispatchEvent(new Event('click'));
  assert.equal(state().cleared, 1);
  nodes['sh-undo-b'].dispatchEvent(new Event('click'));
  assert.equal(state().restored, 1);
});

test('a late guest response cannot overwrite a newer sign-in in another tab', async () => {
  const pending = [];
  const { window, nodes, context } = shelf(null, () => new Promise(resolve => pending.push(resolve)));
  context.account = () => reader;
  window.dispatchEvent(new Event('epbm:account'));
  pending[1]({ enabled: true, user: reader });
  await settle();
  pending[0]({ enabled: true, user: null });
  await settle();
  assert.equal(nodes['sh-where'].textContent, '');
  assert.equal(nodes['sh-acct-in'].hidden, false);
  nodes['sh-account-menu'].open = true;
  context.account = () => null;
  window.dispatchEvent(new Event('epbm:account'));
  pending[2]({ enabled: true, user: null });
  await settle();
  assert.equal(nodes['sh-account-menu'].open, false);
  assert.equal(nodes['sh-acct-in'].hidden, true);
  assert.match(nodes['sh-foot-t'].textContent, /from this browser/);
});
