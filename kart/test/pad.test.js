import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { pick } from '../pad.js';

const box = (x, y, w = 40, h = 20) => ({ left: x, top: y, right: x + w, bottom: y + h });

test('方向键走向正前方的按钮，那个方向没有就不动', () => {
  const grid = [box(0, 0), box(50, 0), box(0, 30), box(50, 30)];
  const others = (from) => grid.filter((r) => r !== from);
  const go = (from, dir) => others(from)[pick(from, others(from), dir)];
  assert.equal(go(grid[0], 'right'), grid[1]);
  assert.equal(go(grid[0], 'down'), grid[2]);
  assert.equal(go(grid[3], 'left'), grid[2]);
  assert.equal(go(grid[3], 'up'), grid[1]);
  assert.equal(pick(grid[0], others(grid[0]), 'left'), -1);
});

test('各游戏里的 pad.js 内容一致', (t) => {
  const mine = readFileSync(new URL('../pad.js', import.meta.url), 'utf8');
  for (const name of ['dawanji-run', 'dawanji-parkour', 'dawanji-whack']) {
    const other = new URL(`../../${name}/pad.js`, import.meta.url);
    if (!existsSync(other)) t.diagnostic(`没有 ${name}，跳过`);
    else assert.equal(readFileSync(other, 'utf8'), mine, name);
  }
});
