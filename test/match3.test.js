import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, findGroups, findSwap, playMove, clearMatches, collapse, blast, sprinkle, specials } from '../match3.js';

const kinds = [1, 2, 3, 4, 5];
// 用数字摆棋盘；'r3' 表示 3 号横消，'c' 竖消，'b' 炸弹，'*' 彩虹
const board = (...rows) => rows.map((row) => row.split(' ').map((s) => (
  s === '*' ? { kind: 0, special: 'rainbow' }
    : { kind: Number(s.replace(/\D/g, '')), special: { r: 'row', c: 'col', b: 'bomb' }[s[0]] ?? null }
)));
const count = (grid) => grid.flat().filter(Boolean).length;

test('三连、四连、五连、L 形生成对应的棋子', () => {
  const special = (...rows) => findGroups(board(...rows)).map((g) => g.special);
  assert.deepEqual(special('1 1 1 2'), [null]);
  assert.deepEqual(special('1 1 1 1'), ['row']);
  assert.deepEqual(special('1', '1', '1', '1'), ['col']);
  assert.deepEqual(special('1 1 1 1 1'), ['rainbow']);
  assert.deepEqual(special('1 2 3', '1 4 5', '1 1 1'), ['bomb']);
  assert.deepEqual(special('1 1 2 2'), []);
});

test('无效交换不改棋盘，有效交换才消除', () => {
  const grid = board('1 2 3', '4 5 1', '2 3 4');
  const before = JSON.stringify(grid);
  assert.equal(playMove(grid, [0, 0], [0, 1]), null);
  assert.equal(JSON.stringify(grid), before);
  const ok = board('1 1 2', '3 4 1');
  assert.equal(playMove(ok, [0, 2], [1, 2]).cleared.length, 3);
});

test('四连在换过去的位置生成直线棋子', () => {
  const grid = board('1 1 2 1', '3 4 1 5');
  const result = playMove(grid, [1, 2], [0, 2]);
  assert.deepEqual(result.spawned.map((s) => [s.at, s.piece.special]), [[[0, 2], 'row']]);
  assert.equal(count(grid), 5);
});

test('直线棋子被消掉时清整行，并连锁引爆', () => {
  const grid = board('r1 2 c3 4', '5 1 2 3');
  const { cleared, effects } = blast(grid, [[0, 0]]);
  assert.equal(cleared.length, 5);
  assert.deepEqual(effects.map((e) => e.type), ['row', 'col']);
});

test('组合技：直线+直线、炸弹+炸弹、直线+炸弹', () => {
  const plain = () => Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => ({ kind: 1 + ((r * 2 + c) % 5), special: null })));
  for (const [a, b, size] of [['row', 'col', 13], ['bomb', 'bomb', 26], ['row', 'bomb', 33]]) {
    const grid = plain();
    grid[3][3].special = a;
    grid[3][4].special = b;
    const n = playMove(grid, [3, 3], [3, 4]).cleared.length;
    // 炸弹+炸弹是以落点为中心的 5×5，外加起点那一颗（已在范围内）
    assert.equal(n, size === 26 ? 25 : size, `${a}+${b}`);
  }
});

test('彩虹：消一整种；两个彩虹清全场', () => {
  const one = board('* 2 3', '2 3 2');
  assert.equal(playMove(one, [0, 0], [0, 1]).cleared.length, 4);
  assert.equal(count(one), 2);
  const two = board('* * 3', '2 3 2');
  assert.equal(playMove(two, [0, 0], [0, 1]).cleared.length, 6);
});

test('开局没有现成三连，且有步可走', () => {
  for (let i = 0; i < 50; i++) {
    const grid = createGrid(8, 7, kinds);
    assert.equal(findGroups(grid).length, 0);
    assert.ok(playMove(grid, ...findSwap(grid)));
  }
});

test('下落补位；长时间随机对局棋盘始终完整', () => {
  const grid = createGrid(8, 7, kinds);
  for (let i = 0; i < 300; i++) {
    const move = findSwap(grid);
    if (!move) break;
    let result = playMove(grid, ...move);
    while (result) {
      collapse(grid, kinds);
      assert.equal(count(grid), 56);
      result = clearMatches(grid);
    }
    if (i % 50 === 49) {
      sprinkle(grid, 8);
      blast(grid, specials(grid));
      collapse(grid, kinds);
    }
  }
});
