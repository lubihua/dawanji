// 生成 levels.js：用固定种子模拟“乱走的玩家”，按期望过关率反推每关的目标和星级线。
// 运行：node tools/levels.mjs
import { writeFileSync } from 'node:fs';
import * as m from '../match3.js';

// [短边, 长边, 几种鸡, 步数, 收集几种（0 表示分数目标）, 乱走玩家的过关率]
// 真人比乱走强很多，所以后期给 0.15 左右并不算过不去。每逢第 5 关稍难一档。
const PLAN = [
  [6, 6, 4, 20, 0, 0.99], [6, 6, 4, 20, 0, 0.97], [6, 6, 4, 20, 1, 0.95], [6, 7, 4, 20, 0, 0.92], [6, 7, 5, 22, 1, 0.80],
  [6, 7, 5, 22, 0, 0.85], [6, 7, 5, 22, 1, 0.82], [6, 7, 5, 22, 2, 0.75], [6, 7, 5, 22, 0, 0.70], [7, 7, 5, 22, 2, 0.55],
  [7, 7, 5, 22, 0, 0.70], [7, 7, 5, 22, 2, 0.65], [7, 8, 5, 22, 1, 0.60], [7, 8, 6, 24, 0, 0.60], [7, 8, 6, 22, 2, 0.40],
  [7, 8, 6, 24, 1, 0.55], [7, 8, 6, 24, 0, 0.50], [7, 8, 6, 24, 2, 0.45], [7, 8, 5, 20, 3, 0.45], [7, 8, 6, 22, 0, 0.28],
  [7, 8, 6, 24, 2, 0.42], [7, 8, 6, 24, 0, 0.38], [7, 9, 6, 24, 3, 0.35], [7, 9, 6, 24, 1, 0.33], [7, 9, 6, 22, 2, 0.22],
  [7, 9, 6, 24, 0, 0.30], [7, 9, 6, 24, 3, 0.26], [7, 9, 7, 26, 2, 0.24], [7, 9, 7, 26, 0, 0.20], [7, 9, 6, 24, 3, 0.15],
];
const GAMES = 200;

function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function validMoves(grid) {
  const moves = [];
  grid.forEach((row, r) => row.forEach((p, c) => {
    for (const b of [[r, c + 1], [r + 1, c]]) {
      const q = grid[b[0]]?.[b[1]];
      if (!q) continue;
      let ok = p.special === 'rainbow' || q.special === 'rainbow' || Boolean(p.special && q.special);
      if (!ok) {
        m.swap(grid, [r, c], b);
        ok = m.findGroups(grid).length > 0;
        m.swap(grid, [r, c], b);
      }
      if (ok) moves.push([[r, c], b]);
    }
  }));
  return moves;
}

// 玩一局；goal 给了就在达成时停下并结算奖励步数
function play([rows, cols, kinds, moves], random, goal) {
  const ids = Array.from({ length: kinds }, (_, i) => i + 1);
  let grid = m.createGrid(rows, cols, ids, random);
  const state = { score: 0, got: ids.map(() => 0) };
  const run = (result) => {
    for (let chain = 1; result; chain++) {
      state.score += m.scoreOf(result, chain);
      for (const { piece } of result.cleared) if (piece.kind) state.got[piece.kind - 1]++;
      m.collapse(grid, ids, random);
      result = m.clearMatches(grid, [], random);
    }
  };
  let left = moves;
  while (left) {
    const all = validMoves(grid);
    if (!all.length) {
      grid = m.createGrid(rows, cols, ids, random);
      continue;
    }
    left--;
    run(m.playMove(grid, ...all[Math.floor(random() * all.length)], random));
    if (goal?.(state)) {
      m.sprinkle(grid, Math.min(left, 8), random);
      for (let i = 0; i < 3 && m.specials(grid).length; i++) run(m.blast(grid, m.specials(grid), { random }));
      return { ...state, passed: true };
    }
  }
  return state;
}

const quantile = (values, q) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * q))];

const levels = PLAN.map((plan, index) => {
  const [rows, cols, kinds, moves, collect, rate] = plan;
  const random = seeded(index + 1);
  const games = Array.from({ length: GAMES }, () => play(plan, random));
  let goal;
  let reached;
  if (!collect) {
    const score = Math.floor(quantile(games.map((g) => g.score), 1 - rate) / 100) * 100;
    goal = { score };
    reached = (s) => s.score >= score;
  } else {
    // 多种一起收集时，找一个分位数，让“全部达标”的比例接近期望
    const counts = (q) => Array.from({ length: collect }, (_, k) => quantile(games.map((g) => g.got[k]), q));
    const share = (need) => games.filter((g) => need.every((n, k) => g.got[k] >= n)).length / GAMES;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (share(counts(mid)) >= rate) low = mid; else high = mid;
    }
    const each = Math.floor(counts(low).reduce((a, b) => a + b) / collect);
    goal = { collect: Array.from({ length: collect }, (_, k) => [k, each]) };
    reached = (s) => goal.collect.every(([k, n]) => s.got[k] >= n);
  }
  const passes = [];
  for (let i = 0; i < GAMES * 4 && passes.length < GAMES; i++) {
    const game = play(plan, random, reached);
    if (game.passed) passes.push(game.score);
  }
  const two = Math.round(quantile(passes, 0.7) / 100) * 100;
  const three = Math.max(two + 300, Math.round(quantile(passes, 0.92) / 100) * 100);
  const actual = games.filter(reached).length / GAMES;
  console.log(index + 1, JSON.stringify(goal), [two, three], `过关率 ${Math.round(actual * 100)}%（期望 ${rate * 100}%）`);
  return { size: [rows, cols], kinds, moves, goal, stars: [two, three] };
});

const lines = levels.map((level) => `  ${JSON.stringify(level)},`).join('\n');
writeFileSync(new URL('../levels.js', import.meta.url), `// 由 tools/levels.mjs 生成，想调难度改那边的 PLAN 再重新运行；个别关卡也可以直接改这里。
// goal.collect 里是 [本关第几种鸡, 数量]。
export const LEVELS = [
${lines}
];
`);
