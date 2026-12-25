import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { addResult, bankFor, grade, latestResults, remainingSeconds, restoreExam, revisionPlan, sample } from '../src/lib/study-session.js';
import { topicsToReview } from '../src/lib/practice.js';

const dir = new URL('../src/data/quiz/', import.meta.url);
const subjects = readdirSync(dir).filter(f => f.endsWith('.json')).map(file =>
  bankFor(JSON.parse(readFileSync(new URL(file, dir), 'utf8')).sections));
const bank = subjects[0];
const first = bank.slice(0, 5);
const row = { slug: 'test', id: 'abc' };

test('every subject supports distinct, balanced mock exams with valid answer keys', () => {
  for (const questions of subjects) {
    assert.equal(new Set(questions.map(q => q.id)).size, questions.length);
    assert.ok(questions.every(q => q.options[q.answer] && q.why));
    for (const size of [5,15,30]) {
      const chosen = sample(questions, size);
      assert.equal(new Set(chosen).size, size);
      assert.equal(new Set(chosen.map(q => q.section)).size, Math.min(size, new Set(questions.map(q => q.section)).size));
      assert.equal(grade(row, chosen, chosen.map(q => q.answer), 100, false).correct, size);
    }
  }
});

test('unanswered questions score zero and count towards the weakest topic', () => {
  const result = grade(row, first, [first[0].answer, (first[1].answer + 1) % 2], 100, true);
  assert.equal(result.answered, 2);
  assert.equal(result.correct, 1);
  assert.equal(result.total, 5);
  assert.equal(result.expired, true);
  assert.equal(topicsToReview([result])[0].answered, 5);
  const plan = revisionPlan(bank, [result], topicsToReview([result]));
  assert.equal(plan.retries, 4);
  assert.deepEqual(new Set(plan.questions.slice(0,4)), new Set(first.slice(1)));
  assert.equal(new Set(plan.questions).size, 10);
  assert.ok(!plan.questions.includes(first[0]));
});

test('the latest answer for each question wins even when a prior set is reopened', () => {
  const wrong = grade(row, first, [], 200, true);
  const newer = grade(row, [first[0]], [first[0].answer], 250, false);
  addResult(wrong, bank[8], bank[8].answer, 300);
  const history = [wrong, newer];
  assert.equal(latestResults(history).get(first[0].id)[1], true);
  const plan = revisionPlan(bank, history, topicsToReview(history));
  assert.equal(plan.remaining, 4);
  assert.ok(!plan.questions.includes(first[0]));
});

test('old history targets weak topics without claiming specific incorrect answers', () => {
  const legacy = { slug:'test', topics: { 2: { answered: 5, correct: 1 }, 1: { answered: 4, correct: 3 } } };
  const plan = revisionPlan(bank, [legacy], topicsToReview([legacy]));
  assert.equal(plan.retries, 0);
  assert.equal(plan.questions[0].section, 2);
  assert.equal(revisionPlan(bank, [], []).questions.length, 5);
});

test('a tab reload preserves the original deadline, order and selected answers', () => {
  const draft = { id: 'a', owner: 'guest', ids: first.map(q => q.id), choices: [0,1,null,null,null], deadline: 10000, index: 1 };
  assert.deepEqual(restoreExam(draft, [...bank].reverse(), 'guest'), first);
  assert.equal(restoreExam(draft, bank, 'another reader'), null);
  assert.equal(restoreExam(draft, bank.slice(1), 'guest'), null);
  assert.equal(restoreExam({ ...draft, choices:[9,1,null,null,null] }, bank, 'guest'), null);
  assert.equal(remainingSeconds(draft.deadline, 9999), 1);
  assert.equal(remainingSeconds(draft.deadline, 10000), 0);
  assert.equal(remainingSeconds(draft.deadline, 30000), 0);
});
