import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roll, move, pass, movable, choose, cellOf, HANGAR, READY, DONE } from '../game.js';
import { CELLS, colorOfCell, spot } from '../board.js';

const two = () => createGame(['human', 'off', 'cpu', 'off'], 2);
const at = (state, player, positions) => { state.planes[player] = positions; };
const throwAndMove = (state, die, i = 0) => { assert.equal(roll(state, die), 'move'); return move(state, i); };

test('5 或 6 起飞，6 接着掷', () => {
  const s = two();
  assert.equal(roll(s, 4), 'none');
  pass(s);
  assert.equal(s.turn, 2);
  throwAndMove(s, 6);
  assert.equal(s.planes[2][0], READY);
  assert.equal(s.turn, 2);
  throwAndMove(s, 3);
  assert.equal(s.turn, 0);
});

test('连续第三个 6 作废', () => {
  const s = two();
  throwAndMove(s, 6);
  throwAndMove(s, 6);
  const before = [...s.planes[0]];
  assert.equal(roll(s, 6), 'triple');
  pass(s);
  assert.deepEqual(s.planes[0], before);
  assert.equal(s.turn, 2);
});

test('同色跳，飞行线再接一跳', () => {
  let s = two();
  at(s, 0, [0, HANGAR]);
  throwAndMove(s, 2);
  assert.equal(s.planes[0][0], 6);
  s = two();
  at(s, 0, [16, HANGAR]);
  throwAndMove(s, 2);
  assert.equal(s.planes[0][0], 34);
  s = two();
  at(s, 0, [12, HANGAR]);
  throwAndMove(s, 2); // 14 跳到 18，再飞到 30
  assert.equal(s.planes[0][0], 30);
  s = two();
  at(s, 0, [46, HANGAR]);
  throwAndMove(s, 4); // 50 是拐进终点跑道的格子，不跳
  assert.equal(s.planes[0][0], 50);
});

test('撞机，以及飞行时撞掉对家终点跑道上的飞机', () => {
  let s = two();
  at(s, 0, [2, HANGAR]);
  at(s, 2, [(cellOf(0, 5) - 26 + 52) % 52, HANGAR]);
  const events = throwAndMove(s, 3);
  assert.equal(s.planes[2][0], HANGAR);
  assert.ok(events.some((e) => e.type === 'hit'));
  s = two();
  at(s, 0, [16, HANGAR]);
  at(s, 2, [55, HANGAR]);
  throwAndMove(s, 2);
  assert.equal(s.planes[2][0], HANGAR);
});

test('终点要刚好，多了往回退；全到了就赢', () => {
  const s = two();
  at(s, 0, [54, DONE]);
  throwAndMove(s, 4);
  assert.equal(s.planes[0][0], 54);
  s.turn = 0;
  throwAndMove(s, 2);
  assert.equal(s.winner, 0);
  assert.deepEqual(movable(s), []);
});

test('棋盘：52 格不重叠，相邻格挨着，颜色和跳的规则一致', () => {
  assert.equal(new Set(CELLS.map(String)).size, 52);
  CELLS.forEach(([x, y], n) => {
    const [a, b] = CELLS[(n + 1) % 52];
    assert.ok(Math.hypot(a - x, b - y) < 1.5, `第 ${n} 格`);
  });
  for (let p = 0; p < 4; p++) {
    assert.equal(colorOfCell(cellOf(p, 2)), p);
    assert.equal(colorOfCell(cellOf(p, 18)), p);
    assert.ok(Math.hypot(spot(p, 50)[0] - spot(p, 51)[0], spot(p, 50)[1] - spot(p, 51)[1]) < 1.01);
    // 飞行线正好穿过对家跑道的最后一格
    const [a, b, cross] = [spot(p, 18), spot(p, 30), spot((p + 2) % 4, 55)];
    assert.deepEqual([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], cross);
  }
});

test('电脑对电脑总能下完', () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let game = 0; game < 40; game++) {
    const s = createGame(['cpu', 'cpu', 'cpu', 'cpu'], game % 2 ? 4 : 2);
    let n = 0;
    while (s.winner < 0 && n++ < 6000) {
      if (roll(s, 1 + Math.floor(random() * 6)) === 'move') move(s, choose(s, random));
      else pass(s);
    }
    assert.ok(s.winner >= 0, `第 ${game} 局`);
  }
});
