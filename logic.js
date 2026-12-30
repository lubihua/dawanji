// 连连看的纯逻辑：棋盘是二维数组，0 表示空格，正整数表示牌面编号。
// 连线可以走棋盘外圈一格，最多转两个弯。

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function createBoard(rows, cols, kinds, random = Math.random) {
  if ((rows * cols) % 2) throw new Error('格子数必须是偶数');
  const chosen = shuffled(Array.from({ length: kinds }, (_, i) => i + 1), random);
  const tiles = [];
  for (let i = 0; i < (rows * cols) / 2; i++) {
    const kind = chosen[i % chosen.length];
    tiles.push(kind, kind);
  }
  const mixed = shuffled(tiles, random);
  const board = Array.from({ length: rows }, (_, r) => mixed.slice(r * cols, (r + 1) * cols));
  ensureMove(board, random);
  return board;
}

/**
 * 找从 a 到 b 的连线。返回拐点列表（含起点和终点），连不上返回 null。
 * 坐标是 [行, 列]；外圈的行列是 -1 和 rows/cols。
 */
export function findPath(board, a, b) {
  if (a[0] === b[0] && a[1] === b[1]) return null;
  const kind = board[a[0]][a[1]];
  if (!kind || board[b[0]][b[1]] !== kind) return null;
  return route(board, a, b);
}

// 只看位置能否连通，不比较牌面。按转弯次数分层搜索，所以先找到的就是弯最少的。
function route(board, a, b) {
  const rows = board.length;
  const cols = board[0].length;
  const key = ([r, c]) => (r + 1) * (cols + 2) + (c + 1);
  const seen = new Set([key(a)]);
  let frontier = [[a]];
  for (let segment = 0; segment < 3; segment++) {
    const next = [];
    for (const path of frontier) {
      const from = path[path.length - 1];
      for (const [dr, dc] of DIRS) {
        let r = from[0] + dr;
        let c = from[1] + dc;
        while (r >= -1 && r <= rows && c >= -1 && c <= cols) {
          if (r === b[0] && c === b[1]) return [...path, b];
          if (board[r]?.[c]) break;
          const cell = [r, c];
          if (!seen.has(key(cell))) {
            seen.add(key(cell));
            next.push([...path, cell]);
          }
          r += dr;
          c += dc;
        }
      }
    }
    frontier = next;
  }
  return null;
}

function occupied(board) {
  const cells = [];
  board.forEach((row, r) => row.forEach((kind, c) => kind && cells.push([r, c])));
  return cells;
}

/** 返回一对当前可消除的格子，没有则返回 null。 */
export function findMove(board) {
  const cells = occupied(board);
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      if (findPath(board, cells[i], cells[j])) return [cells[i], cells[j]];
    }
  }
  return null;
}

/** 原地打乱剩余的牌（位置不变），并保证打乱后至少有一步可走。 */
export function reshuffle(board, random = Math.random) {
  const cells = occupied(board);
  const kinds = shuffled(cells.map(([r, c]) => board[r][c]), random);
  cells.forEach(([r, c], i) => { board[r][c] = kinds[i]; });
  ensureMove(board, random);
}

// 死局时，挑两个位置上能连通的格子，把一对相同的牌换过去。
// 只要还剩两张牌，就一定存在能连通的两个位置（最上面的两张总能绕上方连起来）。
function ensureMove(board, random) {
  const cells = shuffled(occupied(board), random);
  if (cells.length < 2 || findMove(board)) return;
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      const [a, b] = [cells[i], cells[j]];
      if (!route(board, a, b)) continue;
      const kind = board[a[0]][a[1]];
      const twin = cells.find(([r, c]) => board[r][c] === kind && !(r === a[0] && c === a[1]));
      [board[b[0]][b[1]], board[twin[0]][twin[1]]] = [board[twin[0]][twin[1]], board[b[0]][b[1]]];
      return;
    }
  }
}

function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---- 消消乐：任意两张相同的牌就能消除，不看位置 ----

export function isSame(board, a, b) {
  if (a[0] === b[0] && a[1] === b[1]) return false;
  const kind = board[a[0]][a[1]];
  return kind !== 0 && board[b[0]][b[1]] === kind;
}

/** 返回一对相同的牌（提示用），没有则返回 null。 */
export function findSame(board) {
  const cells = occupied(board);
  for (let i = 0; i < cells.length; i++) {
    const twin = cells.slice(i + 1).find((cell) => isSame(board, cells[i], cell));
    if (twin) return [cells[i], twin];
  }
  return null;
}

// ---- 连击：两次消除间隔在 limit 毫秒内就累加，超时从 1 重新数 ----

export function nextCombo(combo, lastAt, now, limit) {
  return combo && now - lastAt <= limit ? combo + 1 : 1;
}
