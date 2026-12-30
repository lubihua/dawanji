import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../levels.js';

test('30 关，配置都说得通', () => {
  assert.equal(LEVELS.length, 30);
  for (const { size: [short, long], kinds, moves, goal, stars } of LEVELS) {
    assert.ok(short >= 6 && long >= short && kinds >= 4 && kinds <= 7 && moves > 0);
    assert.ok(stars[1] > stars[0]);
    if (goal.collect) assert.ok(goal.collect.every(([index, n]) => index < kinds && n > 0));
    else assert.ok(goal.score > 0);
  }
});
