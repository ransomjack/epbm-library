// Short, content-based identifiers keep retries attached to the same question
// after a set is reordered. Store no question text in the reader's history.
export function bankFor(sections) {
  return sections.flatMap(({ name, questions }, index) => questions.map(q => {
    let id = 0;
    for (const ch of JSON.stringify([q.q, q.options, q.answer])) id = (Math.imul(id, 31) + ch.codePointAt(0)) >>> 0;
    return { ...q, id: 'q' + id.toString(36), section: index + 1, topic: name };
  }));
}

function shuffled(items, random) {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

// Draw a round from each topic before returning to any one topic.
export function sample(bank, count, random = Math.random) {
  const groups = new Map();
  for (const q of shuffled(bank, random)) {
    if (!groups.has(q.section)) groups.set(q.section, []);
    groups.get(q.section).push(q);
  }
  const result = [];
  while (groups.size && result.length < count) {
    for (const [id, group] of shuffled(groups, random)) {
      result.push(group.pop());
      if (!group.length) groups.delete(id);
      if (result.length === count) break;
    }
  }
  return result;
}

export function addResult(row, question, choice, now) {
  const right = choice === question.answer;
  const stats = row.topics[question.section] ||= { title: question.topic, answered: 0, correct: 0 };
  stats.answered++;
  if (choice !== null) row.answered++;
  if (right) { row.correct++; stats.correct++; }
  row.outcomes[question.id] = [now, right];
  row.time = now;
  return right;
}

export function grade(row, questions, selections, now, expired) {
  const score = { ...row, mode: 'exam', name: 'Mock exam', total: questions.length,
    topics: {}, outcomes: {}, correct: 0, answered: 0, expired };
  questions.forEach((q, i) => addResult(score, q, selections[i] ?? null, now));
  return score;
}

export function latestResults(history) {
  const latest = new Map();
  for (const row of history) {
    for (const [key, value] of Object.entries(row.outcomes || {})) {
      if (!Array.isArray(value) || !Number.isFinite(value[0]) || typeof value[1] !== 'boolean') continue;
      if (!latest.has(key) || latest.get(key)[0] < value[0]) latest.set(key, value);
    }
  }
  return latest;
}

export function revisionPlan(bank, history, weak, random = Math.random) {
  // History and topics are already filtered to this subject. Older records
  // contain topic totals only, so use them for recommendations, never guesses.
  const latest = latestResults(history);
  const rank = new Map(weak.map((topic, i) => [Number(topic.section), i]));
  const misses = bank.filter(q => latest.get(q.id)?.[1] === false)
    .sort((a,b) => (rank.get(a.section) ?? Infinity) - (rank.get(b.section) ?? Infinity)
      || latest.get(a.id)[0] - latest.get(b.id)[0]);
  const focus = weak.slice(0, 3).flatMap(t => shuffled(bank.filter(q =>
    q.section === Number(t.section) && !latest.has(q.id)), random));
  const questions = [...misses, ...focus].slice(0, 10);
  if (questions.length) return { questions, retries: Math.min(10, misses.length), remaining: misses.length, mixed: false };
  const unseen = bank.filter(q => !latest.has(q.id));
  return { questions: sample(unseen.length ? unseen : bank, 5, random), retries: 0, remaining: 0, mixed: true };
}

export function remainingSeconds(deadline, now) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function restoreExam(draft, bank, owner) {
  if (!draft || draft.owner !== owner || !Number.isFinite(draft.deadline) || !draft.id ||
      !Array.isArray(draft.ids) || ![5,15,30].includes(draft.ids.length) ||
      new Set(draft.ids).size !== draft.ids.length || !Array.isArray(draft.choices) ||
      draft.choices.length !== draft.ids.length || !Number.isInteger(draft.index) ||
      draft.index < 0 || draft.index >= draft.ids.length) return null;
  const index = new Map(bank.map(q => [q.id, q]));
  const questions = draft.ids.map(id => index.get(id));
  if (!questions.every((q, i) => q && (draft.choices[i] === null ||
      (Number.isInteger(draft.choices[i]) && draft.choices[i] >= 0 && draft.choices[i] < q.options.length)))) return null;
  return questions;
}
