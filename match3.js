// 消消乐的纯逻辑。grid[行][列] 是一颗棋子 { kind, special } 或 null。
// special: null 普通；'row' 消整行；'col' 消整列；'bomb' 炸周围；'rainbow' 消掉一整种（kind 为 0，不参与三连）。

const pick = (list, random) => list[Math.floor(random() * list.length)];
const piece = (kind, special = null) => ({ kind, special });
const isLine = (s) => s === 'row' || s === 'col';

export const isAdjacent = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;

export function swap(grid, a, b) {
  [grid[a[0]][a[1]], grid[b[0]][b[1]]] = [grid[b[0]][b[1]], grid[a[0]][a[1]]];
}

const allCells = (grid) => grid.flatMap((row, r) => row.map((_, c) => [r, c])).filter(([r, c]) => grid[r][c]);

/** 横竖连成三个及以上的线段。 */
function findRuns(grid) {
  const runs = [];
  const scan = (cells, dir) => {
    const kindAt = ([r, c]) => grid[r][c]?.kind || 0;
    let start = 0;
    for (let i = 1; i <= cells.length; i++) {
      if (i < cells.length && kindAt(cells[i]) === kindAt(cells[start])) continue;
      if (kindAt(cells[start]) && i - start >= 3) runs.push({ dir, cells: cells.slice(start, i) });
      start = i;
    }
  };
  grid.forEach((row, r) => scan(row.map((_, c) => [r, c]), 'row'));
  grid[0].forEach((_, c) => scan(grid.map((_, r) => [r, c]), 'col'));
  return runs;
}

/**
 * 把相交的线段合成一组，并决定这一组能生成什么特殊棋子：
 * 五连 → 彩虹；L/T 形 → 炸弹；四连 → 直线。prefer 是玩家刚换过的格子，优先生成在那里。
 */
export function findGroups(grid, prefer = []) {
  const groups = [];
  for (const run of findRuns(grid)) {
    const keys = new Set(run.cells.map(String));
    const touching = groups.filter((g) => run.cells.some((cell) => g.keys.has(String(cell))));
    const merged = { keys, runs: [run] };
    for (const g of touching) {
      g.keys.forEach((k) => merged.keys.add(k));
      merged.runs.push(...g.runs);
      groups.splice(groups.indexOf(g), 1);
    }
    groups.push(merged);
  }
  return groups.map(({ keys, runs }) => {
    const cells = [...keys].map((k) => k.split(',').map(Number));
    const longest = runs.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
    const crossing = runs.some((x) => x.dir === 'row') && runs.some((x) => x.dir === 'col');
    const special = longest.cells.length >= 5 ? 'rainbow' : crossing ? 'bomb' : longest.cells.length === 4 ? longest.dir : null;
    const corner = crossing && cells.find((cell) => runs.filter((x) => x.cells.some((y) => String(y) === String(cell))).length > 1);
    const at = prefer.find((cell) => keys.has(String(cell))) ?? (corner || longest.cells[1]);
    return { cells, special, at, kind: grid[at[0]][at[1]].kind };
  });
}

function area(grid, [r, c], rowRadius, colRadius) {
  return allCells(grid).filter(([y, x]) => Math.abs(y - r) <= rowRadius && Math.abs(x - c) <= colRadius);
}

const rowCells = (grid, at) => area(grid, at, 0, grid[0].length);
const colCells = (grid, at) => area(grid, at, grid.length, 0);
const ofKind = (grid, kind) => allCells(grid).filter(([r, c]) => grid[r][c].kind === kind);

/**
 * 清掉 seeds 里的格子；被波及的特殊棋子接着引爆。spawns 是要在原地生成的特殊棋子。
 * 返回 { cleared: [{ at, piece }], effects: [...], spawned: [{ at, piece }] }。
 */
export function blast(grid, seeds, { spawns = [], fired = [], effects = [], random = Math.random } = {}) {
  const queue = [...seeds];
  const done = new Set(fired.map(String)); // 组合技已经放过的棋子，不再单独引爆
  const seen = new Set();
  const cleared = [];
  while (queue.length) {
    const at = queue.shift();
    const [r, c] = at;
    const target = grid[r][c];
    if (!target || seen.has(String(at))) continue;
    seen.add(String(at));
    cleared.push({ at, piece: target });
    if (!target.special || done.has(String(at))) continue;
    if (target.special === 'row') {
      effects.push({ type: 'row', at });
      queue.push(...rowCells(grid, at));
    } else if (target.special === 'col') {
      effects.push({ type: 'col', at });
      queue.push(...colCells(grid, at));
    } else if (target.special === 'bomb') {
      effects.push({ type: 'bomb', at, radius: 1 });
      queue.push(...area(grid, at, 1, 1));
    } else {
      // 被别的特效扫到的彩虹：随机带走一种
      const kinds = [...new Set(allCells(grid).map(([y, x]) => grid[y][x].kind).filter(Boolean))];
      if (!kinds.length) continue;
      const targets = ofKind(grid, pick(kinds, random));
      effects.push({ type: 'rainbow', at, targets });
      queue.push(...targets);
    }
  }
  cleared.forEach(({ at: [r, c] }) => { grid[r][c] = null; });
  const spawned = spawns.map(({ at, special, kind }) => {
    const made = piece(special === 'rainbow' ? 0 : kind, special);
    grid[at[0]][at[1]] = made;
    return { at, piece: made };
  });
  return { cleared, effects, spawned };
}

/** 消掉当前所有三连；没有三连返回 null。 */
export function clearMatches(grid, prefer = [], random = Math.random) {
  const groups = findGroups(grid, prefer);
  if (!groups.length) return null;
  const spawns = groups.filter((g) => g.special);
  return { ...blast(grid, groups.flatMap((g) => g.cells), { spawns, random }), groups };
}

/** 两颗换位后是否直接发动组合技（不需要凑三连）。 */
function isCombo(a, b) {
  return a.special === 'rainbow' || b.special === 'rainbow' || Boolean(a.special && b.special);
}

/**
 * 玩家把 a 和 b 互换。无效返回 null（棋盘不变）；
 * 否则完成第一波消除，返回值同 blast。
 */
export function playMove(grid, a, b, random = Math.random) {
  if (!isAdjacent(a, b)) return null;
  swap(grid, a, b);
  const first = grid[b[0]][b[1]]; // 原来在 a 的棋子
  const second = grid[a[0]][a[1]];
  if (!isCombo(first, second)) {
    const result = clearMatches(grid, [b, a], random);
    if (!result) swap(grid, a, b);
    return result;
  }

  const pair = [a, b];
  if (first.special === 'rainbow' || second.special === 'rainbow') {
    const [rainbowAt, otherAt] = first.special === 'rainbow' ? [b, a] : [a, b];
    const other = grid[otherAt[0]][otherAt[1]];
    if (other.special === 'rainbow') {
      const targets = allCells(grid);
      return blast(grid, targets, { fired: targets, effects: [{ type: 'rainbow', at: b, targets }], random });
    }
    const targets = ofKind(grid, other.kind);
    // 彩虹 + 特殊棋子：同种全部变成那种特殊棋子，再一起引爆
    if (other.special) {
      for (const [r, c] of targets) {
        grid[r][c].special = isLine(other.special) ? pick(['row', 'col'], random) : other.special;
      }
    }
    return blast(grid, [rainbowAt, ...targets], { fired: [rainbowAt], effects: [{ type: 'rainbow', at: rainbowAt, targets }], random });
  }

  const effects = [];
  let seeds;
  if (isLine(first.special) && isLine(second.special)) {
    effects.push({ type: 'row', at: b }, { type: 'col', at: b });
    seeds = [...rowCells(grid, b), ...colCells(grid, b)];
  } else if (first.special === 'bomb' && second.special === 'bomb') {
    effects.push({ type: 'bomb', at: b, radius: 2 });
    seeds = area(grid, b, 2, 2);
  } else {
    // 直线 + 炸弹：三行三列
    seeds = [...area(grid, b, 1, grid[0].length), ...area(grid, b, grid.length, 1)];
    for (const d of [-1, 0, 1]) {
      if (grid[b[0] + d]) effects.push({ type: 'row', at: [b[0] + d, b[1]] });
      if (b[1] + d >= 0 && b[1] + d < grid[0].length) effects.push({ type: 'col', at: [b[0], b[1] + d] });
    }
  }
  return blast(grid, [...pair, ...seeds], { fired: pair, effects, random });
}

/** 找一步有效的交换，没有则返回 null。 */
export function findSwap(grid) {
  for (const [r, c] of allCells(grid)) {
    for (const b of [[r, c + 1], [r + 1, c]]) {
      if (!grid[b[0]]?.[b[1]]) continue;
      if (isCombo(grid[r][c], grid[b[0]][b[1]])) return [[r, c], b];
      swap(grid, [r, c], b);
      const found = findRuns(grid).length > 0;
      swap(grid, [r, c], b);
      if (found) return [[r, c], b];
    }
  }
  return null;
}

/** 新棋盘：开局没有现成的三连，且至少有一步可走。 */
export function createGrid(rows, cols, kinds, random = Math.random) {
  for (;;) {
    const grid = [];
    for (let r = 0; r < rows; r++) {
      grid.push([]);
      for (let c = 0; c < cols; c++) {
        const options = kinds.filter((k) =>
          !(c >= 2 && grid[r][c - 1].kind === k && grid[r][c - 2].kind === k) &&
          !(r >= 2 && grid[r - 1][c].kind === k && grid[r - 2][c].kind === k));
        grid[r].push(piece(pick(options, random)));
      }
    }
    if (findSwap(grid)) return grid;
  }
}

/**
 * 空格上方的棋子下落，顶部补新棋子（原地修改）。
 * 返回新棋子及其起点行号（负数，表示从棋盘上方掉进来）。
 */
export function collapse(grid, kinds, random = Math.random) {
  const added = [];
  grid[0].forEach((_, c) => {
    const kept = grid.map((row) => row[c]).filter(Boolean);
    const missing = grid.length - kept.length;
    const fresh = Array.from({ length: missing }, () => piece(pick(kinds, random)));
    fresh.forEach((p, r) => added.push({ piece: p, c, from: r - missing }));
    [...fresh, ...kept].forEach((p, r) => { grid[r][c] = p; });
  });
  return added;
}

/** 过关后的奖励：把最多 count 颗普通棋子变成直线棋子。 */
export function sprinkle(grid, count, random = Math.random) {
  const plain = allCells(grid).filter(([r, c]) => !grid[r][c].special);
  const chosen = [];
  while (chosen.length < count && plain.length) {
    const [at] = plain.splice(Math.floor(random() * plain.length), 1);
    grid[at[0]][at[1]].special = pick(['row', 'col'], random);
    chosen.push(at);
  }
  return chosen;
}

/** 场上所有特殊棋子的位置。 */
export const specials = (grid) => allCells(grid).filter(([r, c]) => grid[r][c].special);

/** 一波消除的得分：每颗 10 分，生成特殊棋子另加 20，乘以连锁数。 */
export const scoreOf = (result, chain) => (result.cleared.length * 10 + result.spawned.length * 20) * chain;
