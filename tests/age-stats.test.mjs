import test from 'node:test';
import assert from 'node:assert/strict';
import { ageGroup, summarizeAges } from '../src/ageStats.js';

test('classifies age group boundaries correctly', () => {
  assert.equal(ageGroup(null), 'Sin edad');
  assert.equal(ageGroup(''), 'Sin edad');
  assert.equal(ageGroup(17), 'Menores (<18)');
  assert.equal(ageGroup(18), 'Jóvenes (18–28)');
  assert.equal(ageGroup(28), 'Jóvenes (18–28)');
  assert.equal(ageGroup(29), 'Adultos (29–59)');
  assert.equal(ageGroup(59), 'Adultos (29–59)');
  assert.equal(ageGroup(60), 'Adultos mayores (60+)');
});

test('computes group percentages, modal group, modal exact age and average', () => {
  const people = [
    { age: 22 },
    { age: 25 },
    { age: 34 },
    { age: 34 },
    { age: 34 },
    { age: 65 },
    { age: null },
  ];
  const summary = summarizeAges(people);
  assert.equal(summary.totalWithAge, 6);
  assert.equal(summary.missingAge, 1);
  assert.equal(summary.modalGroup.name, 'Adultos (29–59)');
  assert.equal(summary.modalGroup.value, 3);
  assert.equal(summary.modalGroup.pct, 50);
  assert.deepEqual(summary.modalAge, { age: 34, count: 3 });
  assert.equal(summary.averageAge, Math.round((22 + 25 + 34 + 34 + 34 + 65) / 6));
});

test('handles empty age data gracefully', () => {
  const summary = summarizeAges([{ age: null }, {}]);
  assert.equal(summary.totalWithAge, 0);
  assert.equal(summary.missingAge, 2);
  assert.equal(summary.modalGroup, null);
  assert.equal(summary.modalAge, null);
  assert.equal(summary.averageAge, null);
});
