import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clean, validate } from '../lib/generate.js';
import { testId, normalizeTopic, isValidId } from '../lib/store.js';
import { pickResult } from '../public/score.js';

const sample = JSON.parse(readFileSync(new URL('./samples/ijang-asi1.json', import.meta.url)));

test('a real generated test passes validation', () => {
  assert.equal(validate(clean(structuredClone(sample))), null);
});

test('options pointing to unknown results are dropped, not fatal', () => {
  const t = structuredClone(sample);
  t.questions[0].options.push({ text: 'broken', result: 'Z' });
  assert.equal(validate(clean(t)), null);
  assert.ok(!t.questions[0].options.some((o) => o.result === 'Z'));
});

test('blocked topics and unreachable results are rejected', () => {
  assert.equal(validate({ ...structuredClone(sample), blocked: true }), 'blocked');
  const t = structuredClone(sample);
  for (const q of t.questions) q.options = q.options.filter((o) => o.result !== 'A');
  assert.equal(validate(t), 'unreachable result A');
});

test('same topic gives same id, variants differ, ids are url-safe', () => {
  assert.equal(testId('  이장님   테스트 '), testId('이장님 테스트'));
  assert.notEqual(testId('이장님 테스트', 0), testId('이장님 테스트', 7));
  assert.ok(isValidId(testId('x y')));
  assert.equal(normalizeTopic(' a \n b '), 'a b');
  assert.ok(!isValidId('../etc'));
});

test('scoring picks the most chosen type and breaks ties by the latest answer', () => {
  const t = structuredClone(sample);
  const answersFor = (id) => t.questions.map((q) => Math.max(0, q.options.findIndex((o) => o.result === id)));
  const target = t.results[2].id;
  const answers = answersFor(target);
  assert.equal(pickResult(t, answers).id, target);
  const tie = { results: [{ id: 'A' }, { id: 'B' }], questions: [{ options: [{ result: 'A' }, { result: 'B' }] }, { options: [{ result: 'A' }, { result: 'B' }] }] };
  assert.equal(pickResult(tie, [0, 1]).id, 'B');
  assert.equal(pickResult(tie, [1, 0]).id, 'A');
});
