import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons, targetsFor } from '../src/lessons.js';
import { accuracyFor, createScore, expireNotes, multiplierFor, scoreStrike } from '../src/scoring.js';

function beginnerScore() {
  return createScore(targetsFor(lessons[0], 60, 4), .2);
}

test('a perfect round boosts the fifth, tenth and fifteenth hits', () => {
  const score = beginnerScore();
  const milestones = [];
  for (const note of score.notes) {
    const hit = scoreStrike(score, note.id, note.time);
    assert.equal(hit.timing, '准拍');
    if (hit.milestone) milestones.push(score.combo);
  }
  assert.deepEqual(milestones, [5, 10, 15]);
  assert.equal(score.points, 3700);
  assert.equal(score.maxCombo, 16);
  assert.equal(accuracyFor(score), 100);
});

test('an expired note breaks the multiplier even between animation frames', () => {
  const score = beginnerScore();
  for (const note of score.notes.slice(0, 5)) scoreStrike(score, note.id, note.time);
  assert.equal(multiplierFor(score.combo), 2);

  const hit = scoreStrike(score, 'hat', score.notes[6].time - .1);
  assert.equal(score.notes[5].result, '漏击');
  assert.equal(hit.timing, '偏早');
  assert.equal(hit.points, 70);
  assert.equal(score.combo, 1);
  assert.equal(score.maxCombo, 5);
});

test('simultaneous notes score separately and duplicate hits break combo', () => {
  const score = createScore(targetsFor(lessons[1], 75, 4), .2);
  assert.equal(scoreStrike(score, 'kick', 4).points, 100);
  assert.equal(scoreStrike(score, 'hat', 4.1).points, 70);
  assert.equal(score.combo, 2);
  assert.equal(scoreStrike(score, 'hat', 4.11).points, 0);
  assert.equal(score.combo, 0);
  assert.equal(score.extras, 1);
  assert.equal(score.maxCombo, 2);
});

test('a final missed note is counted only once and keeps earned points', () => {
  const score = beginnerScore();
  for (const note of score.notes.slice(0, -1)) scoreStrike(score, note.id, note.time);
  const points = score.points;
  assert.equal(expireNotes(score, score.notes.at(-1).time + .3), true);
  assert.equal(expireNotes(score, score.notes.at(-1).time + .4), false);
  assert.equal(score.combo, 0);
  assert.equal(score.points, points);
  assert.equal(accuracyFor(score), 94);
});
