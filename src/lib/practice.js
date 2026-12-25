import { mergePractice, started } from './practice-merge.js';

export const guestKey = 'epbm-practice-v1:guest';
export function practiceKey() {
  try {
    const user = JSON.parse(localStorage.getItem('acct') || 'null');
    return 'epbm-practice-v1:' + (user?.e || 'guest');
  } catch { return guestKey; }
}

// Keep earlier device-only scores in their original key. Only an explicit
// import adds those to the reader's account. Guest scores are never imported.
const cacheKey = key => key.replace('epbm-practice-v1:', 'epbm-practice-v2:');
export function cache(key = practiceKey()) {
  const raw = localStorage.getItem(cacheKey(key));
  return raw ? JSON.parse(raw) : { rows: [], cleared: {}, pending: [], changed: false };
}
export function saveCache(key, data) {
  if (key === guestKey || key !== practiceKey()) throw new Error('Account changed');
  localStorage.setItem(cacheKey(key), JSON.stringify(data));
}
export function forgetPractice(key) {
  if (key === guestKey) return;
  localStorage.removeItem(cacheKey(key));
  localStorage.removeItem(key);
}

function localRows() {
  const rows = JSON.parse(localStorage.getItem(practiceKey()) || '[]');
  return Array.isArray(rows) ? rows.filter(r => r?.topics && Number.isFinite(r.time) &&
    Number.isInteger(r.correct) && r.correct >= 0 && r.correct <= r.answered && r.answered <= r.total) : [];
}

export function legacyRows() {
  if (practiceKey() === guestKey) return [];
  try {
    const data = cache();
    const saved = new Set(data.rows.map(r => r.id));
    return mergePractice({ rows: localRows(), cleared: data.cleared }).rows.filter(r => !saved.has(r.id));
  } catch { return []; }
}

export function attempts() {
  try {
    if (practiceKey() === guestKey) return localRows();
    return [...cache().rows, ...legacyRows().map(r => ({ ...r, localOnly: true }))]
      .sort((a,b) => b.time - a.time).slice(0,100);
  } catch { return []; }
}

function notify() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('epbm:practice-change'));
}
function update(data, rows, pending) {
  const ids = new Set([...data.pending, ...pending]);
  saveCache(practiceKey(), { ...data, rows, pending: rows.map(r => r.id).filter(id => ids.has(id)), changed: true });
  notify();
}

export function record(row) {
  try {
    const key = practiceKey();
    const add = rows => [row, ...rows.filter(r => r.id !== row.id)].slice(0,100);
    if (key === guestKey) localStorage.setItem(key, JSON.stringify(add(localRows())));
    else {
      const data = cache(key);
      if (started(row) <= Math.max(data.cleared['*'] || 0, data.cleared[row.slug] || 0)) return false;
      const other = data.rows.find(r => r.id === row.id);
      if (other && other.answered >= row.answered) return false;
      update(data, add(data.rows), [row.id]);
    }
    return true;
  } catch { return false; }
}

export function importLegacy() {
  const key = practiceKey();
  if (key === guestKey) return;
  const prior = legacyRows();
  const data = cache(key);
  const merged = mergePractice(data, { rows: prior });
  update(data, merged.rows, prior.map(r => r.id));
  localStorage.removeItem(key);
}

export function clearHistory(subject) {
  const key = practiceKey();
  const retain = r => subject && r.slug !== subject;
  const old = localRows();
  if (key !== guestKey) {
    const data = cache(key);
    const scope = subject || '*';
    data.cleared[scope] = Math.max(Date.now(), data.cleared[scope] || 0,
      ...[...data.rows, ...old].filter(r => !retain(r)).map(r => r.time));
    update(data, data.rows.filter(retain), []);
  }
  if (old.length) localStorage.setItem(key, JSON.stringify(old.filter(retain)));
}

export function topicsToReview(rows) {
  const topics = new Map();
  for (const row of rows) {
    for (const [section, stats] of Object.entries(row.topics)) {
      const key = row.slug + '/' + section;
      const item = topics.get(key) || { slug: row.slug, section, title: stats.title, correct: 0, answered: 0 };
      item.correct += stats.correct;
      item.answered += stats.answered;
      topics.set(key, item);
    }
  }
  return [...topics.values()].filter(t => t.answered > t.correct)
    .sort((a,b) => a.correct / a.answered - b.correct / b.answered || b.answered - a.answered);
}

// A timed test survives reload in this tab only. Its draft is separate from
// completed attempts and is dropped when the account changes.
export const draftPrefix = 'epbm-exam-v1:';
export function clearDrafts() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(draftPrefix)) sessionStorage.removeItem(key);
    }
  } catch {}
}

export function resumable(row) {
  return !row.localOnly && row.mode !== 'exam' && row.answered > 0 && row.answered < row.total &&
    (row.mode !== 'revision' || Array.isArray(row.queue)) &&
    Object.keys(row.outcomes || {}).length === row.answered;
}
