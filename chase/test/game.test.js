import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, tick, push, flap, roar, stars, reach, SPACING, LEVELS, W } from '../game.js';

const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const run = (game, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) tick(game, 1 / 60); };
const make = (level = 1) => { const game = createGame({ level, rng: seeded() }); game.nextItem = 1e9; game.nextRice = 1e9; return game; };
/** 让老鹰直接朝某个点俯冲。 */
const dive = (game, from, to) => {
  const e = game.eagles[0];
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  Object.assign(e, { x: from.x, y: from.y, state: 'dive', vx: (to.x - from.x) / d, vy: (to.y - from.y) / d, path: d + 70 });
  return e;
};

test('小鸡各不相同，跟着鸡妈妈走，间距不会拉长', () => {
  const game = make(5);
  assert.equal(new Set([game.hen.id, ...game.chicks.map((c) => c.id)]).size, LEVELS[4].chicks + 1);
  game.eagles = [];
  push(game, 200, 0);
  for (let i = 0; i < 60; i++) {
    tick(game, 1 / 60);
    game.chicks.reduce((ahead, c) => { assert.ok(Math.hypot(c.x - ahead.x, c.y - ahead.y) <= SPACING + 20); return c; }, game.hen);
  }
  assert.equal(game.hen.x, W - 30);
});

test('挡在路上撞晕老鹰', () => {
  const game = make();
  const e = dive(game, { x: 180, y: 46 }, game.chicks[5]);
  run(game, 0.5);
  assert.equal(e.state === 'stun' || e.state === 'rise', true);
  assert.equal(game.blocks, 1);
  assert.equal(game.chicks.length, 6);
});

test('叼走后不追就丢了，追上能抢回来', () => {
  for (const chase of [false, true]) {
    const game = make();
    const last = game.chicks[5];
    const e = dive(game, { x: 30, y: last.y }, last);
    for (let i = 0; i < 120 && e.state === 'dive'; i++) tick(game, 1 / 60);
    assert.equal(e.state, 'carry');
    assert.equal(game.chicks.length, 5);
    if (chase) { game.hen.x = game.hen.tx = e.x; game.hen.y = game.hen.ty = e.y; tick(game, 1 / 60); }
    else { game.hen.x = game.hen.tx = 320; e.t = 99; run(game, 5); }
    assert.equal(game.chicks.length >= (chase ? 6 : 5), true);
    assert.equal(Boolean(e.carried), false);
  }
});

test('撑到时间算赢，一只没丢三颗星；丢超过一半算输', () => {
  const win = make();
  win.eagles = [];
  run(win, LEVELS[0].time + 0.1);
  assert.equal(win.over, 'win');
  assert.equal(stars(win), 3);
  const lose = make();
  lose.chicks.length = 2;
  tick(lose, 1 / 60);
  assert.equal(lose.over, 'lose');
  assert.equal(stars(lose), 0);
});

test('张翅膀挡得更宽，有冷却', () => {
  const game = make();
  const small = reach(game);
  assert.equal(flap(game), true);
  assert.ok(reach(game) > small);
  assert.equal(flap(game), false);
  run(game, 3.6);
  assert.equal(reach(game), small);
  assert.equal(flap(game), true);
});

test('站着不动护不住小鸡', () => {
  for (let level = 1; level <= LEVELS.length; level++) {
    const game = createGame({ level, rng: seeded(level * 31) });
    game.nextItem = 1e9;
    game.nextRice = 1e9;
    run(game, LEVELS[level - 1].time + 1);
    assert.ok(LEVELS[level - 1].chicks - game.chicks.length >= 2, `第 ${level} 关`);
  }
});

test('一开始瞄准，落点就在小鸡身上', () => {
  const game = make();
  const e = game.eagles[0];
  for (let i = 0; i < 600 && e.state !== 'aim'; i++) tick(game, 1 / 60);
  assert.ok(game.chicks.some((c) => Math.hypot(c.x - e.tx, c.y - e.ty) < 10));
});

test('怒气满了才能发威：震晕老鹰、找回丢掉的小鸡', () => {
  const game = make();
  assert.equal(roar(game), false);
  game.gone.push(game.chicks.pop());
  game.rage = 100;
  assert.equal(roar(game), true);
  assert.equal(game.chicks.length, 6);
  assert.equal(game.rage, 0);
  assert.equal(game.eagles[0].state, 'stun');
});

test('捡米攒怒气', () => {
  const game = make();
  game.eagles = [];
  game.rice = [{ x: game.hen.x, y: game.hen.y, ttl: 5 }];
  tick(game, 1 / 60);
  assert.equal(game.rage, 10);
  assert.equal(game.rice.length, 0);
});
