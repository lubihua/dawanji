import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, tick, turn, stepTime, COUNT } from '../game.js';

const step = (game, n = 1) => { for (let i = 0; i < n; i++) tick(game, stepTime(game) + 0.001); };
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const make = (options) => { const game = createGame({ rng: seeded(), ...options }); game.items = []; game.bags = []; game.nextSpecial = 1e9; return game; };
const tartAhead = (game) => { const [x, y] = game.cells[0]; game.items = [{ type: 'tart', cell: [(x + 1) % game.cols, y], ttl: Infinity }]; };

test('吃到蛋挞排进一只新的，不重复，集齐 22 只时通知一次', () => {
  const game = make({ level: 'easy', cols: 30 });
  let complete = 0;
  for (let i = 0; i < 23; i++) {
    tartAhead(game);
    game.events = [];
    step(game);
    complete += game.events.filter((e) => e.type === 'complete').length;
    if (i < 21) assert.equal(new Set(game.members).size, game.members.length);
  }
  assert.equal(new Set(game.members).size, COUNT);
  assert.equal(game.cells.length, game.members.length);
  assert.equal(complete, 1);
});

test('简单难度穿墙，普通难度撞墙结束', () => {
  const easy = make({ level: 'easy' });
  step(easy, 15);
  assert.equal(easy.dead, false);
  const normal = make({ level: 'normal' });
  step(normal, 15);
  assert.equal(normal.dead, 'wall');
});

test('不能原地掉头；撞到自己结束，跟着队尾走没事，螺蛳粉时可以穿过', () => {
  const game = make({ level: 'easy' });
  assert.equal(turn(game, 'left'), false);
  const square = () => { const g = make({ level: 'normal' }); g.cells = [[5, 5], [4, 5], [4, 6], [5, 6]]; g.members = [1, 2, 3, 4]; return g; };
  const chase = square();
  turn(chase, 'down');
  step(chase);
  assert.equal(chase.dead, false);
  const crash = square();
  crash.cells.push([6, 6]);
  crash.members.push(5);
  turn(crash, 'down');
  tick(crash, 1);
  assert.equal(crash.dead, 'self');
  const ghost = square();
  ghost.cells.push([6, 6]);
  ghost.members.push(5);
  ghost.buffs.snail = 5;
  turn(ghost, 'down');
  step(ghost);
  assert.equal(ghost.dead, false);
});

test('保肾丸救一次，换到能走的方向', () => {
  const game = make({ level: 'normal' });
  game.cells = [[12, 5]];
  game.shield = true;
  tick(game, 1);
  assert.equal(game.dead, false);
  assert.equal(game.shield, false);
  assert.notEqual(game.dir, 'right');
});

test('道具和垃圾袋不会刷在队伍身上', () => {
  for (let seed = 1; seed < 40; seed++) {
    const game = createGame({ level: 'hard', rng: seeded(seed) });
    const taken = [...game.cells, ...game.bags, ...game.items.map((i) => i.cell)].map(String);
    assert.equal(new Set(taken).size, taken.length);
  }
});

test('时间到了就结束；保肾丸停顿时不计时', () => {
  const game = make({ level: 'easy' });
  game.pause = 1;
  tick(game, 0.5);
  assert.equal(game.left, 150);
  game.pause = 0;
  game.left = 0.1;
  tick(game, 0.2);
  assert.equal(game.dead, 'time');
  assert.equal(game.left, 0);
});

test('快撞墙时有宽限，拐弯就没事', () => {
  const game = make({ level: 'normal' });
  game.cells = [[12, 5]];
  step(game);
  assert.equal(game.dead, false);
  assert.equal(game.danger, true);
  assert.equal(turn(game, 'up'), true);
  tick(game, 0.01);
  assert.deepEqual(game.cells[0], [12, 4]);
  assert.equal(game.danger, false);
});

test('连按时以最后一下为准，但不能原地掉头', () => {
  const game = make({ level: 'normal' });
  turn(game, 'up');
  assert.equal(turn(game, 'down'), true); // 按错了改主意
  assert.deepEqual(game.turns, ['down']);
  turn(game, 'left');
  turn(game, 'right'); // 存满后换掉最后一步
  assert.deepEqual(game.turns, ['down', 'right']);
  assert.equal(turn(game, 'up'), false);
  assert.equal(turn(make({ level: 'normal' }), 'left'), false);
});
