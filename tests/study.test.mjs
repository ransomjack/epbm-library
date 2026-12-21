import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { attempts, record, topicsToReview } from '../src/lib/practice.js';
import { KEYS } from '../src/lib/sync-merge.js';

test('answers update one attempt and signed-in practice is separate from guest history', t => {
  const data = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: k => data.get(k), setItem: (k, v) => data.set(k, v)
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const row = { id: 1, topics: {}, correct: 0, answered: 1, total: 2, time: 1 };
  assert.ok(record(row));
  assert.ok(record({ ...row, answered: 2, correct: 1 }));
  assert.equal(attempts().length, 1);
  assert.equal(attempts()[0].correct, 1);
  data.set('acct', JSON.stringify({ e: 'local@example.test' }));
  assert.equal(attempts().length, 0);
  for (let i = 1; i <= 110; ++i) record({ ...row, id: i });
  assert.equal(attempts().length, 100);
  assert.equal(attempts()[0].id, 110);
  assert.ok(KEYS.every(k => !data.has(k)));
  data.delete('acct');
  assert.equal(attempts().length, 1);
});

test('combine topic scores across attempts, keeping subjects distinct and omitting perfect topics', () => {
  const topic = (correct, answered) => ({ correct, answered, title: 'A' });
  const topics = topicsToReview([
    { slug: 'one', topics: { 1: topic(1, 3), 2: topic(3, 3) } },
    { slug: 'one', topics: { 1: topic(1, 2) } },
    { slug: 'two', topics: { 1: topic(0, 2) } }
  ]);
  assert.deepEqual(topics.map(t => [t.slug, t.correct, t.answered]), [['two',0,2], ['one',2,5]]);
});

test('offline manifest contains only book routes and compiled public assets', async t => {
  const file = 'dist/offline-books.json';
  try { await access(file); } catch { return t.skip('Build the site to check the generated reading list'); }
  const { books, assets } = JSON.parse(await readFile(file, 'utf8'));
  assert.ok(Object.keys(books).length > 0 && assets.length > 0);
  for (const url of assets) {
    assert.match(url, /^\/_astro\/[\w.-]+\.(css|js)$/);
    assert.doesNotMatch(url, /\/(signin|readers)\./);
    await access('dist' + url);
  }
  for (const [slug, pages] of Object.entries(books)) {
    assert.ok(pages.includes('/' + slug + '/') && pages.includes('/' + slug + '/quiz/'));
    assert.ok(pages.length > 2);
    for (const url of pages) {
      assert.ok(url.startsWith('/' + slug + '/'));
      assert.doesNotMatch(url, /^\/(api|signin|readers)\//);
      await access('dist' + url + 'index.html');
    }
  }
});

test('shelf, reader, account and quizzes work without separate JS chunks', async t => {
  const file = 'dist/offline-books.json';
  try { await access(file); } catch { return t.skip('Build the site to check page bundles'); }
  const { books, assets } = JSON.parse(await readFile(file, 'utf8'));
  assert.ok(assets.every(url => !url.endsWith('.js')));
  for (const url of ['/', '/shelf/', '/signin/', ...Object.values(books).flat()]) {
    const html = await readFile('dist' + url + 'index.html', 'utf8');
    assert.doesNotMatch(html, /<script[^>]+src="\/_astro\//);
    assert.equal(html.split("/api/me").length, 2, url);
    if (url === '/shelf/' || url.endsWith('/quiz/')) assert.ok(html.includes('epbm-practice-v1:'), url);
  }
});
