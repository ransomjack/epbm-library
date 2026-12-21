// Merges two copies of one reader's saved shelf: the copy in this browser and the copy in their
// account. The browser and the server both use this file, so they always agree on the result.
//
// The shelf is kept in these localStorage keys:
//   read    [url]                      chapters finished (kept for older pages that read it)
//   readAt  { url: time }              when each chapter was finished
//   last    { u, t, s, h, p, ts }      the chapter opened most recently
//   pos     { url: { b, o, p, h, hid, ts } }   where the reader stopped in each chapter
//   marks   [{ id, u, hid, t, c, s, ts }]      bookmarks
//   hls     [{ id, u, bi, a, q, c, s, h, hid, ts }]  highlights
//   gone    { key: time }              things the reader removed, so another device can't bring them back
//
// Rules: for anything kept in both copies, the newer one wins. Anything removed stays removed unless
// it was saved again after the removal (Undo on the shelf saves it again). Removal keys are
// "p:<url>" for a place, "r:<url>" for a finished tick, "l" for the last chapter, and the id of a
// bookmark or highlight.

export const KEYS = ['read', 'readAt', 'last', 'pos', 'marks', 'hls', 'gone'];

const DAY = 864e5;
const KEEP_GONE = 400 * DAY;
const MAX_GONE = 4000, MAX_MARKS = 300, MAX_HLS = 500;

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const list = (x) => (Array.isArray(x) ? x : []);
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
const isUrl = (u) => typeof u === 'string' && u.charAt(0) === '/' && u.length < 300;
const isId = (x) => typeof x === 'string' && x.length > 0 && x.length < 64;
// When something was last saved. Older copies have no time on them; they count as very old.
const stamp = (x) => Math.max(num(x && x.ts), num(x && x.r)) || 1;
const time = (x) => { const t = num(x); return t > 0 ? t : 1; };

function cleanPos(x) {
  x = obj(x);
  const o = { b: Math.max(0, Math.floor(num(x.b))), o: Math.max(0, Math.min(1, num(x.o))), p: Math.max(0, Math.min(100, Math.round(num(x.p)))), h: str(x.h, 300), hid: str(x.hid, 200) };
  if (num(x.ts)) o.ts = num(x.ts);
  if (num(x.r)) o.r = num(x.r);
  return o;
}
function cleanLast(x) {
  x = obj(x);
  if (!isUrl(x.u)) return null;
  const o = { u: x.u, t: str(x.t, 300), s: str(x.s, 200), h: str(x.h, 300), p: Math.max(0, Math.min(100, Math.round(num(x.p)))) };
  if (num(x.ts)) o.ts = num(x.ts);
  if (num(x.r)) o.r = num(x.r);
  return o;
}
function cleanMark(x) {
  x = obj(x);
  if (!isId(x.id) || !isUrl(x.u)) return null;
  const o = { id: x.id, u: x.u, hid: str(x.hid, 200), t: str(x.t, 300), c: str(x.c, 300), s: str(x.s, 200) };
  if (num(x.ts)) o.ts = num(x.ts);
  if (num(x.r)) o.r = num(x.r);
  return o;
}
function cleanHl(x) {
  x = obj(x);
  if (!isId(x.id) || !isUrl(x.u) || typeof x.q !== 'string') return null;
  const o = { id: x.id, u: x.u, bi: Math.floor(num(x.bi)), a: Math.max(0, Math.floor(num(x.a))), q: str(x.q, 1000), c: str(x.c, 300), s: str(x.s, 200), h: str(x.h, 300), hid: str(x.hid, 200) };
  if (num(x.ts)) o.ts = num(x.ts);
  if (num(x.r)) o.r = num(x.r);
  return o;
}

function readTimes(s) {
  const out = {};
  Object.keys(obj(s.readAt)).forEach((u) => { if (isUrl(u)) out[u] = time(s.readAt[u]); });
  list(s.read).forEach((u) => { if (isUrl(u) && !out[u]) out[u] = 1; });
  return out;
}

function byId(a, b, clean) {
  const m = {};
  [list(a), list(b)].forEach((arr) => arr.forEach((x) => {
    const c = clean(x); if (!c) return;
    if (!m[c.id] || stamp(c) > stamp(m[c.id])) m[c.id] = c;
  }));
  return m;
}

export function merge(a, b, now) {
  a = obj(a); b = obj(b); now = now || Date.now();

  // Removals: keep the latest time for each, and forget very old ones.
  const g = {};
  [obj(a.gone), obj(b.gone)].forEach((x) => Object.keys(x).forEach((k) => {
    const t = num(x[k]);
    if (k.length < 320 && t > 0 && t > (g[k] || 0)) g[k] = t;
  }));
  let gk = Object.keys(g).filter((k) => g[k] > now - KEEP_GONE);
  if (gk.length > MAX_GONE) gk = gk.sort((x, y) => g[y] - g[x]).slice(0, MAX_GONE);
  const gone = {};
  gk.sort().forEach((k) => { gone[k] = g[k]; });
  const alive = (key, t) => t > (gone[key] || 0);

  // Finished chapters.
  const ra = readTimes(a), rb = readTimes(b), readAt = {};
  Object.keys(ra).concat(Object.keys(rb)).sort().forEach((u) => {
    const t = Math.max(ra[u] || 0, rb[u] || 0);
    if (alive('r:' + u, t)) readAt[u] = t;
  });
  const read = Object.keys(readAt).sort((x, y) => readAt[x] - readAt[y] || (x < y ? -1 : 1));

  // Place in each chapter.
  const pa = obj(a.pos), pb = obj(b.pos), pos = {};
  Object.keys(pa).concat(Object.keys(pb)).filter(isUrl).sort().forEach((u) => {
    if (pos[u]) return;
    const x = pa[u] ? cleanPos(pa[u]) : null, y = pb[u] ? cleanPos(pb[u]) : null;
    const w = !x ? y : !y ? x : stamp(y) > stamp(x) ? y : x;
    if (w && alive('p:' + u, stamp(w))) pos[u] = w;
  });

  // The chapter opened most recently.
  const la = a.last ? cleanLast(a.last) : null, lb = b.last ? cleanLast(b.last) : null;
  let last = !la ? lb : !lb ? la : stamp(lb) > stamp(la) ? lb : la;
  if (last && !alive('l', stamp(last))) last = null;

  // Bookmarks: one per section, the newest kept.
  const mm = byId(a.marks, b.marks, cleanMark), bySec = {};
  Object.keys(mm).forEach((id) => {
    const m = mm[id]; if (!alive(id, stamp(m))) return;
    const k = m.u + '#' + m.hid;
    if (!bySec[k] || stamp(m) > stamp(bySec[k]) || (stamp(m) === stamp(bySec[k]) && m.id > bySec[k].id)) bySec[k] = m;
  });
  const order = (x, y) => num(x.ts) - num(y.ts) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
  const marks = Object.keys(bySec).map((k) => bySec[k]).sort(order).slice(-MAX_MARKS);

  // Highlights.
  const hm = byId(a.hls, b.hls, cleanHl);
  const hls = Object.keys(hm).map((id) => hm[id]).filter((h) => alive(h.id, stamp(h))).sort(order).slice(-MAX_HLS);

  return { read, readAt, last, pos, marks, hls, gone };
}

// The same shelf written the same way, so two copies can be compared as text.
export const canon = (s, now) => JSON.stringify(merge(s, {}, now));
