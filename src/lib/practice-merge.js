// Account history and shelf data have independent limits and deletion rules.
// Only scores, public labels, question identifiers and outcomes cross devices.
const slug = s => typeof s === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(s);
const qid = s => typeof s === 'string' && /^q[a-z0-9]{1,10}$/.test(s);
const time = n => Number.isSafeInteger(n) && n > 0 && n < 8640000000000000;
const count = n => Number.isInteger(n) && n >= 0 && n <= 500;
const label = v => typeof v === 'string' ? v.slice(0, 200) : '';

export function cleanAttempt(r) {
  if (!r || typeof r.id !== 'string' || !/^[a-z0-9_-]{1,64}$/i.test(r.id) || !slug(r.slug) ||
      !time(r.time) || !count(r.total) || !r.total || !count(r.correct) || !count(r.answered) ||
      r.correct > r.answered || r.answered > r.total) return null;
  const mode = ['exam','revision'].includes(r.mode) ? r.mode : 'practice';
  const topics = {}, outcomes = {};
  for (const [section, t] of Object.entries(r.topics || {})) {
    if (!/^[1-9][0-9]?$/.test(section) || !t || !count(t.answered) ||
        !count(t.correct) || t.correct > t.answered) return null;
    topics[section] = { title: label(t.title), answered: t.answered, correct: t.correct };
  }
  const results = Object.entries(r.outcomes || {});
  if (results.length > r.total) return null;
  for (const [id, pair] of results) {
    if (!qid(id) || !Array.isArray(pair) || !time(pair[0]) || typeof pair[1] !== 'boolean') return null;
    outcomes[id] = [pair[0], pair[1]];
  }
  const row = { id:r.id, slug:r.slug, mode, set:count(r.set) ? r.set : 0, name:label(r.name),
    total:r.total, answered:r.answered, correct:r.correct, time:r.time, topics, outcomes };
  if (mode === 'exam') row.expired = !!r.expired;
  if (mode === 'revision' && r.total <= 30 && Array.isArray(r.queue) &&
      r.queue.length === r.total && r.queue.every(qid) && new Set(r.queue).size === r.total) row.queue = r.queue;
  return row;
}

export function started(row) {
  let first = row.time;
  for (const pair of Object.values(row.outcomes || {})) first = Math.min(first, pair[0]);
  return first;
}

export function mergePractice(a, b) {
  const marks = new Map();
  for (const source of [a,b]) {
    for (const [key, t] of Object.entries(source?.cleared || {})) {
      if ((key === '*' || slug(key)) && time(t)) marks.set(key, Math.max(marks.get(key) || 0, t));
    }
  }
  const cleared = Object.fromEntries([...marks].sort(([a],[b]) => a.localeCompare(b)));
  const unique = new Map();
  for (const source of [a,b]) {
    for (const r of (Array.isArray(source?.rows) ? source.rows : [])) {
      const row = cleanAttempt(r);
      if (!row || started(row) <= Math.max(cleared['*'] || 0, cleared[row.slug] || 0)) continue;
      const old = unique.get(row.id);
      // A delayed save cannot rewind a resumed attempt. Resolve ties in the
      // same order on both devices even when their clocks agree exactly.
      if (!old || row.answered > old.answered || (row.answered === old.answered &&
          (row.time > old.time || (row.time === old.time && JSON.stringify(row) > JSON.stringify(old))))) {
        unique.set(row.id, row);
      }
    }
  }
  const rows = [...unique.values()].sort((x,y) => y.time - x.time || x.id.localeCompare(y.id)).slice(0,100);
  return { rows, cleared };
}
