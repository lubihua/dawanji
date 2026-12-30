import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBoard, findPath, findMove, reshuffle, isSame, findSame, nextCombo } from '../logic.js';

const turns = (path) => path.length - 2;

test('直线、一个弯、两个弯都能连', () => {
  assert.equal(turns(findPath([[1, 0, 1]], [0, 0], [0, 2])), 0);
  assert.equal(turns(findPath([[1, 0], [2, 1]], [0, 0], [1, 1])), 1);
  assert.equal(turns(findPath([[1, 2, 1]], [0, 0], [0, 2])), 2); // 绕外圈
});

test('需要三个弯以上或牌面不同时连不上', () => {
  // 唯一通路是 下→右→下→右，三个弯
  const board = [
    [2, 2, 2, 2, 2],
    [2, 1, 2, 0, 2],
    [2, 0, 2, 0, 2],
    [2, 0, 0, 0, 2],
    [2, 2, 2, 0, 1],
    [2, 2, 2, 2, 2],
  ];
  assert.equal(findPath(board, [1, 1], [4, 4]), null);
  assert.equal(findPath([[1, 2]], [0, 0], [0, 1]), null);
  assert.equal(findPath([[1, 1]], [0, 0], [0, 0]), null);
});

test('死局洗牌后一定有步可走', () => {
  const board = [[1, 2], [2, 1]].map((row) => [...row]);
  for (let i = 0; i < 200; i++) {
    reshuffle(board);
    assert.ok(findMove(board));
    assert.deepEqual(board.flat().sort(), [1, 1, 2, 2]);
  }
});

test('各难度的棋盘都能一直消到空', () => {
  for (const [rows, cols, kinds] of [[6, 6, 12], [8, 7, 18], [10, 8, 20], [8, 10, 20]]) {
    for (let round = 0; round < 20; round++) {
      const board = createBoard(rows, cols, kinds);
      let pairs = (rows * cols) / 2;
      while (pairs) {
        if (!findMove(board)) reshuffle(board);
        const [a, b] = findMove(board);
        board[a[0]][a[1]] = board[b[0]][b[1]] = 0;
        pairs--;
      }
      assert.ok(board.flat().every((kind) => kind === 0));
    }
  }
});

test('对数不超过图片张数时，每种只出现一对', () => {
  for (const [rows, cols] of [[6, 4], [6, 5], [8, 5]]) {
    const counts = {};
    for (const kind of createBoard(rows, cols, 20).flat()) counts[kind] = (counts[kind] ?? 0) + 1;
    assert.ok(Object.values(counts).every((n) => n === 2));
  }
});

test('消消乐：相同的牌不管位置都能消，并能一直消到空', () => {
  assert.ok(isSame([[1, 2], [2, 1]], [0, 0], [1, 1]));
  assert.equal(isSame([[1, 2]], [0, 0], [0, 1]), false);
  assert.equal(isSame([[1, 1]], [0, 0], [0, 0]), false);
  assert.equal(isSame([[0, 0]], [0, 0], [0, 1]), false);
  const board = createBoard(8, 6, 18);
  for (let move = findSame(board); move; move = findSame(board)) {
    for (const [r, c] of move) board[r][c] = 0;
  }
  assert.ok(board.flat().every((kind) => kind === 0));
});

test('连击：限时内累加，超时重新数', () => {
  assert.equal(nextCombo(0, 0, 1000, 4000), 1);
  assert.equal(nextCombo(1, 1000, 5000, 4000), 2);
  assert.equal(nextCombo(7, 1000, 5001, 4000), 1);
});
