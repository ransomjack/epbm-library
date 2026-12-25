import { practiceKey, record, draftPrefix } from './practice.js';
import { grade, remainingSeconds, restoreExam, sample } from './study-session.js';

export function exam({ bank, slug, el, card, heading, intro, modes, newId, owner }) {
  const key = draftPrefix + slug;
  let draft, questions, interval, active = false, hidden = false;
  const warning = document.getElementById('practice-warning');
  const clock = el('button', 'clock');
  clock.type = 'button';
  clock.onclick = () => { hidden = !hidden; tick(); };

  function button(name, click, primary = false) {
    const b = el('button', primary ? 'next' : 'quiet', name);
    b.type = 'button';
    b.onclick = click;
    return b;
  }
  function note(message) { warning.textContent = message; warning.hidden = false; }
  function save() {
    try { sessionStorage.setItem(key, JSON.stringify(draft)); }
    catch { note('This tab cannot save your exam. Keep it open until you submit.'); }
  }
  function remove() { try { sessionStorage.removeItem(key); } catch {} }
  function focusHeading(target) {
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function current() {
    if (owner === practiceKey()) return true;
    active = false;
    clearInterval(interval);
    remove();
    location.reload();
    return false;
  }
  function tick() {
    if (!active) return;
    const seconds = remainingSeconds(draft.deadline, Date.now());
    if (!seconds) return finish(true);
    const value = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    clock.textContent = hidden ? 'Show timer' : value + ' left';
    clock.title = hidden ? 'Show timer' : 'Hide timer';
    clock.setAttribute('aria-label', hidden ? 'Show timer' : value + ' remaining. Hide timer');
  }
  function editable() {
    if (!active || !current()) return false;
    if (Date.now() >= draft.deadline) { finish(true); return false; }
    return true;
  }
  function answered() { return draft.choices.filter(value => value !== null).length; }
  function meta(title) {
    const line = el('div', 'meta exam-line');
    line.append(el('span', null, title), clock);
    card.replaceChildren(line);
  }
  function question(i) {
    if (!editable()) return;
    draft.index = i;
    save();
    meta('Question ' + (i + 1) + ' of ' + questions.length);
    const q = questions[i];
    const title = el('h2', 'q', q.q);
    const list = el('div', 'opts');
    const bar = el('div', 'bar'), fill = el('div', 'fill');
    bar.append(fill);
    const footer = el('div', 'exam-controls');
    const review = button('Review', sheet);
    const back = button('Back', () => question(i - 1));
    back.disabled = i === 0;
    const last = i === questions.length - 1;
    const next = button('', () => last ? sheet() : question(i + 1), true);
    function reflect() {
      [...list.children].forEach((b, j) => b.setAttribute('aria-pressed', String(draft.choices[i] === j)));
      next.textContent = last ? 'Review answers' : draft.choices[i] === null ? 'Skip' : 'Next';
      fill.style.width = (100 * answered() / questions.length) + '%';
      review.textContent = 'Review (' + answered() + '/' + questions.length + ')';
    }
    q.options.forEach((text, k) => {
      const b = button('', () => {
        if (!editable()) return;
        draft.choices[i] = draft.choices[i] === k ? null : k;
        reflect(); save();
      });
      b.className = 'opt';
      b.append(el('span', 'letter', 'ABCD'[k]), el('span', 'text', text));
      list.append(b);
    });
    reflect();
    footer.append(back);
    if (!last) footer.append(review);
    footer.append(next);
    card.append(bar, title, list, footer);
    focusHeading(title);
  }
  function sheet() {
    if (!editable()) return;
    meta('Exam mode');
    const title = el('h2', 'q', 'Review answers');
    const left = questions.length - answered();
    const summary = el('p', 'exam-caption', answered() + ' answered · ' + left + ' unanswered. Choose a number to revisit it.');
    const grid = el('div', 'exam-grid');
    draft.choices.forEach((v, i) => {
      const selection = v === null ? 'Unanswered' : 'Selected ' + 'ABCD'[v];
      const b = button(String(i + 1) + (v === null ? ' –' : ' ' + 'ABCD'[v]), () => question(i));
      b.setAttribute('aria-label', 'Question ' + (i + 1) + ', ' + selection);
      b.classList.toggle('picked', v !== null);
      grid.append(b);
    });
    const buttons = el('div', 'exam-controls');
    buttons.append(button(left ? 'First unanswered' : 'Back', () => question(left ? draft.choices.indexOf(null) : draft.index)),
      button('Submit exam', () => finish(false), true));
    card.append(title, summary, grid, el('p', 'exam-caption', 'Submitting ends the exam. Unanswered questions score zero.'), buttons);
    focusHeading(title);
  }
  function finish(timeout) {
    if (!active || !current()) return;
    active = false;
    clearInterval(interval);
    const now = Date.now();
    const score = grade({ id: draft.id, slug, set: 0 }, questions, draft.choices, now, timeout || now >= draft.deadline);
    remove();
    if (!record(score)) note('Your result could not be saved to quiz history. You can still review it here.');
    else warning.hidden = true;
    const pct = Math.round(100 * score.correct / score.total);
    heading.hidden = false;
    heading.textContent = score.expired ? 'Time’s up' : 'Exam results';
    intro.hidden = false;
    intro.textContent = score.correct + ' correct · ' + (score.answered - score.correct) + ' incorrect · ' + (score.total - score.answered) + ' unanswered';
    const result = el('p', 'result-score', score.correct + ' / ' + score.total + ' · ' + pct + '%');
    const actions = el('div', 'exam-actions');
    if (score.correct < score.total) {
      const retry = el('a', 'next', 'Revise missed questions');
      retry.href = '?mode=revision&attempt=' + encodeURIComponent(score.id);
      if (warning.hidden) actions.append(retry);
    }
    const restart = el('a', 'quiet', 'New exam');
    restart.href = '?mode=exam';
    const history = el('a', 'quiet', 'Quiz history');
    history.href = '/shelf/#practice';
    actions.append(restart, history);
    card.replaceChildren(result, actions, el('h2', 'review-title', 'Answer review'));
    questions.forEach((q, i) => {
      const choice = draft.choices[i], right = choice === q.answer;
      const row = el('details', 'exam-item');
      const label = el('summary');
      label.append(el('span', right ? 'hit' : 'miss', (i + 1) + ' · ' + (right ? 'Correct' : choice === null ? 'Unanswered' : 'Incorrect')), el('span', null, q.q));
      row.append(label, el('p', 'exam-caption', q.topic));
      if (!right && choice !== null) row.append(el('p', null, 'Your answer — ' + q.options[choice]));
      row.append(el('p', 'answer-key', 'Correct answer — ' + q.options[q.answer]), el('p', null, q.why));
      card.append(row);
    });
    modes.hidden = false;
    focusHeading(heading);
  }
  function run() {
    active = true;
    modes.hidden = true;
    heading.hidden = true;
    intro.hidden = true;
    card.classList.add('exam-running');
    interval = setInterval(tick, 500);
    tick();
    if (active) question(draft.index);
  }

  card.removeAttribute('aria-live');
  window.addEventListener('pageshow', () => { if (current()) tick(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && current()) tick(); });
  try { draft = JSON.parse(sessionStorage.getItem(key)); } catch {}
  questions = restoreExam(draft, bank, owner);
  if (questions) return run();
  if (draft) remove();
  heading.textContent = 'Mock exam';
  intro.textContent = 'A timed mix of topics. Change answers before you submit, then review your score and explanations.';
  const setup = el('div', 'exam-setup');
  function field(text, options, unit) {
    const lab = el('label', null, text);
    const select = el('select');
    for (const value of options) {
      const opt = el('option', null, value + unit);
      opt.value = value;
      opt.selected = value === 15;
      select.append(opt);
    }
    lab.append(select); setup.append(lab);
    return select;
  }
  const size = field('Questions', [5,15,30], '');
  const duration = field('Time limit', [5,15,30,45,60], ' minutes');
  card.append(setup, el('p', 'exam-caption', 'One point per correct answer. No penalty for guessing. The timer keeps running if you leave this tab and submits automatically at zero.'),
    button('Start exam', () => {
      if (!current()) return;
      questions = sample(bank, Number(size.value));
      draft = { id: newId(), owner, deadline: Date.now() + Number(duration.value) * 60000,
        ids: questions.map(q => q.id), choices: questions.map(() => null), index: 0 };
      run();
    }, true));
}
