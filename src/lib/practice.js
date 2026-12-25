// Practice is deliberately separate from the synced shelf and editor reports.
export function practiceKey() {
  try {
    const user = JSON.parse(localStorage.getItem('acct') || 'null');
    return 'epbm-practice-v1:' + (user?.e || 'guest');
  } catch { return 'epbm-practice-v1:guest'; }
}

export function attempts() {
  try {
    const rows = JSON.parse(localStorage.getItem(practiceKey()) || '[]');
    return Array.isArray(rows) ? rows.filter(r => r?.topics && Number.isFinite(r.time) &&
      Number.isInteger(r.correct) && r.correct >= 0 && r.correct <= r.answered && r.answered <= r.total) : [];
  } catch { return []; }
}

export function record(row) {
  try {
    const next = [row, ...attempts().filter(r => r.id !== row.id)].slice(0, 100);
    localStorage.setItem(practiceKey(), JSON.stringify(next));
    return true;
  } catch { return false; }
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
