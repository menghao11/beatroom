import { judge } from './lessons.js';

const comboTiers = [5, 10, 15];

export function multiplierFor(combo) {
  return 1 + comboTiers.filter(tier => combo >= tier).length;
}

export function createScore(notes, window) {
  return { notes, window, points:0, combo:0, maxCombo:0, hits:0, extras:0 };
}

export function expireNotes(score, now) {
  let missed = false;
  for (const note of score.notes) {
    if (!note.result && now - note.time > score.window) {
      note.result = '漏击';
      missed = true;
    }
  }
  if (missed) score.combo = 0;
  return missed;
}

export function scoreStrike(score, id, now) {
  // An expired note breaks the streak before a newer hit can earn its bonus.
  expireNotes(score, now);
  const timing = judge(score.notes, id, now, score.window);
  if (!timing) {
    score.extras++;
    score.combo = 0;
    return { timing:null, points:0, milestone:false };
  }

  score.hits++;
  score.combo++;
  score.maxCombo = Math.max(score.maxCombo, score.combo);
  const points = (timing === '准拍' ? 100 : 70) * multiplierFor(score.combo);
  score.points += points;
  return { timing, points, milestone:comboTiers.includes(score.combo) };
}

export function accuracyFor(score) {
  return Math.round(100 * score.hits / (score.notes.length + score.extras));
}
