import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, tick, move, jump, slide, stars, speed, positionOf, LEVELS, PACES } from '../game.js';

const STEP = 1 / 60;
const empty = (level = 1) => Object.assign(createGame({ level, seed: 1 }), { rows: [], tarts: [], items: [] });
const run = (g, seconds) => { for (let i = 0; i < seconds / STEP; i++) tick(g, STEP); };
const block = (g, type, lane = 0, z = 10, len = 0.6) => { g.rows = [{ z, path: 1, obstacles: [{ lane, type, z, len, hit: false }] }]; };

/** 照着安全路线跑的自动玩家。 */
function bot(g) {
  const i = g.rows.findIndex((row) => row.z > g.d - 0.5);
  if (i < 0) return;
  const row = g.rows[i];
  const prev = g.rows[i - 1];
  // 目标车道上一排的车过去了才换过去
  const beside = prev?.obstacles.find((x) => x.lane === row.path);
  const clear = !prev || g.d > prev.z + Math.max(1, beside ? beside.len + 0.5 : 0);
  if (clear && g.lane !== row.path) move(g, Math.sign(row.path - g.lane));
  const o = row.obstacles.find((x) => x.lane === g.lane);
  if (!o || row.z - g.d > speed(g) * 0.18 || row.z < g.d) return;
  if (o.type === 'low') jump(g);
  if (o.type === 'high' && g.slide <= 0) slide(g);
}

test('三档速度下每一关的每张赛道都能无伤跑完', () => {
  for (const pace of Object.keys(PACES)) {
    for (let level = 1; level <= LEVELS.length; level++) {
      for (let seed = 1; seed <= 200; seed++) {
        const g = createGame({ level, seed, pace });
        for (let i = 0; i < 60 * 300 && !g.over; i++) { bot(g); tick(g, STEP); }
        assert.equal(g.over, 'win', `${pace} level ${level} seed ${seed} 跑到 ${g.d.toFixed(0)}`);
        assert.equal(g.hits, 0, `${pace} level ${level} seed ${seed}`);
      }
    }
  }
});

test('速度档只改快慢', () => {
  const [slow, mid, fast] = ['slow', 'mid', 'fast'].map((pace) => createGame({ level: 3, seed: 5, pace }));
  assert.ok(speed(slow) < speed(mid) && speed(mid) < speed(fast));
  assert.deepEqual(slow.rows, fast.rows);
});

test('站着不动过不了任何一关', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    let wins = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const g = createGame({ level, seed });
      for (let i = 0; i < 60 * 200 && !g.over; i++) tick(g, STEP);
      if (g.over === 'win') wins += 1;
    }
    assert.ok(wins <= 5, `level ${level} 不动也赢了 ${wins} 次`);
  }
});

test('路障要跳，横幅要蹲，车要换道', () => {
  for (const [type, act, ok] of [['low', jump, true], ['low', slide, false], ['high', slide, true], ['high', jump, false], ['car', jump, false], ['car', (g) => move(g, 1), true]]) {
    const g = empty();
    block(g, type);
    while (g.d < 7.5) tick(g, STEP);
    act(g);
    run(g, 0.6);
    assert.equal(g.hits, ok ? 0 : 1, `${type} ${act.name}`);
  }
});

test('撞三次结束', () => {
  const g = empty();
  g.rows = [10, 45, 80].map((z) => ({ z, path: 1, obstacles: [{ lane: 0, type: 'car', z, len: 1, hit: false }] }));
  run(g, 8);
  assert.equal(g.over, 'lose');
  assert.equal(stars(g), 0);
});

test('补肾丸挡一次，可乐冲刺撞开障碍', () => {
  const g = empty();
  g.items = [{ lane: 0, z: 3, type: 'pill', taken: false }];
  block(g, 'car');
  run(g, 1.2);
  assert.equal(g.hits, 0);
  assert.equal(g.shield, false);
  const h = empty();
  h.items = [{ lane: 0, z: 3, type: 'cola', taken: false }];
  block(h, 'car', 0, 20);
  run(h, 1.5);
  assert.equal(h.hits, 0);
});

test('番薯把别的车道的蛋挞吸过来', () => {
  const g = empty();
  g.items = [{ lane: 0, z: 2, type: 'potato', taken: false }];
  g.tarts = [{ lane: 1, z: 20, y: 0, taken: false }];
  run(g, 2);
  assert.equal(g.eaten, 1);
});

test('跑到终点过关，无伤且吃够蛋挞是三星', () => {
  const g = empty();
  run(g, 40);
  assert.equal(g.over, 'win');
  assert.equal(stars(g), 3);
});

test('迎面开来的车从远处过来，在原定位置和跑手相遇', () => {
  const car = { lane: 0, type: 'car', z: 40, len: 3.5, v: 0.8, hit: false };
  assert.ok(positionOf(car, 0) > 70);
  assert.equal(positionOf(car, 40), 40);
  const g = empty();
  g.rows = [{ z: 40, path: 1, obstacles: [car] }];
  while (!g.hits && g.d < 50) tick(g, STEP);
  assert.ok(Math.abs(g.d - 40) < 1, `撞在 ${g.d}`);
});
