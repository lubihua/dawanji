// 打地鼠的规则，纯逻辑。页面每帧调 update，敲哪个蒸笼调 whack。
import { LEVELS, COLS } from './levels.js?v=b6833350b5';

export const HEARTS = 3;
// 敲中得分；hp 是要敲几下；quick 是停留时间的倍数
export const KINDS = {
  chick: { points: 10, hp: 1, quick: 1 },
  runner: { points: 20, hp: 1, quick: 0.65 },
  helmet: { points: 30, hp: 2, quick: 1.35 },
  tart: { points: 30, hp: 1, quick: 0.8, bonus: true },
  tea: { points: 0, hp: 1, quick: 0.85, bonus: true },
  cracker: { points: 0, hp: 1, quick: 1, danger: true },
  // 王子打不得：扣分、断连击
  prince: { points: 0, hp: 1, quick: 1.1, penalty: true },
  king: { points: 40, hp: 1, quick: 1.15 },
};
export const FREEZE = 4;
export const TART_TIME = 3;
export const PENALTY = 100;
export const PRINCE_TIME = 5; // 决战关不看分数，拍到王子改扣时间
export const PRINCE = 22; // 王子
export const BOSS = 20; // 鸡王由粉总扮
const GONE = 0.28; // 被敲扁后停留多久

/** 连击倍数：连中 8 下翻倍，15 下三倍。 */
export const multiplier = (combo) => (combo >= 15 ? 3 : combo >= 8 ? 2 : 1);

function random(g) {
  // 固定种子的小随机数，测试里能复现
  g.seed = (g.seed * 48271) % 2147483647;
  return g.seed / 2147483647;
}

export function createGame(n, seed = 7) {
  const level = LEVELS[n - 1];
  const g = {
    level, time: 0, left: level.time, hearts: HEARTS, score: 0, combo: 0, best: 0,
    holes: Array(level.rows * COLS).fill(null), spawnIn: 0.6, frozen: 0, boss: level.boss || 0, bossIn: 1.2,
    played: 0, princes: [], last: -1, seed: (seed % 2147483646) + 1, stats: { booms: 0, hits: 0, escaped: 0, empty: 0 }, over: null, events: [],
  };
  // 王子的出场时间在开局时排好：把一局均分成几段，每段里随机挑一刻。
  // 决战关常常提前打完，都排在前半段多一点的时间里
  const span = (level.boss ? level.time * 0.55 : level.time - 7);
  g.princes = Array.from({ length: level.princes }, (_, k) => 3 + (span * (k + 0.15 + random(g) * 0.5)) / level.princes);
  return g;
}

function freeHole(g) {
  const free = g.holes.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0 && i !== g.last);
  if (!free.length) return -1;
  g.last = free[Math.floor(random(g) * free.length)];
  return g.last;
}

function chooseKind(g) {
  const mix = Object.entries(g.level.mix);
  let r = random(g) * mix.reduce((sum, [, w]) => sum + w, 0);
  for (const [kind, w] of mix) {
    r -= w;
    if (r <= 0) return kind;
  }
  return mix[0][0];
}

function spawn(g, kind) {
  const i = freeHole(g);
  if (i < 0) return false;
  const spec = KINDS[kind];
  // 王子和鸡王是固定的两只，普通的鸡从剩下的里面随机挑
  let face = kind === 'king' ? BOSS : kind === 'prince' ? PRINCE : 0;
  if (!face && !spec.danger && !spec.bonus) {
    face = 1 + Math.floor(random(g) * 20);
    if (face >= BOSS) face++;
  }
  g.holes[i] = { kind, hp: spec.hp, face, age: 0, stay: g.level.stay * spec.quick, gone: 0 };
  g.events.push({ type: 'up', i, kind });
  return true;
}

function finish(g, win) {
  g.over = win ? 'win' : 'lose';
  g.events.push({ type: g.over });
}

export function update(g, dt) {
  if (g.over) return;
  g.time += dt;
  const frozen = g.frozen > 0;
  g.frozen = Math.max(0, g.frozen - dt);
  if (!frozen) {
    g.left = Math.max(0, g.left - dt);
    g.played += dt;
  }
  g.holes.forEach((h, i) => {
    if (!h) return;
    if (h.gone) {
      h.gone -= dt;
      if (h.gone <= 0) g.holes[i] = null;
      return;
    }
    if (!frozen) h.age += dt;
    if (h.age < h.stay) return;
    g.holes[i] = null;
    g.events.push({ type: 'down', i, kind: h.kind });
    if (h.kind === 'king') g.bossIn = 0.5;
    else if (!KINDS[h.kind].danger && !KINDS[h.kind].bonus && !KINDS[h.kind].penalty) {
      g.stats.escaped++;
      g.combo = 0;
    }
  });
  if (g.boss > 0 && !g.holes.some((h) => h && h.kind === 'king')) {
    g.bossIn -= dt;
    if (g.bossIn <= 0) spawn(g, 'king');
  }
  // 到点了王子就冒出来；蒸笼满了就等下一帧
  if (g.princes.length && g.played >= g.princes[0] && spawn(g, 'prince')) g.princes.shift();
  g.spawnIn -= dt;
  if (g.spawnIn <= 0 && g.holes.filter((h) => h && h.kind !== 'king').length < g.level.max) {
    g.spawnIn = g.level.gap * (0.7 + random(g) * 0.6);
    spawn(g, chooseKind(g));
  }
  if (g.left <= 0) finish(g, !g.level.boss && g.score >= g.level.target);
}

/** 敲第 i 个蒸笼。 */
export function whack(g, i) {
  if (g.over || i < 0 || i >= g.holes.length) return;
  const h = g.holes[i];
  if (!h || h.gone) {
    g.stats.empty++;
    g.combo = 0;
    g.events.push({ type: 'empty', i });
    return;
  }
  const spec = KINDS[h.kind];
  if (spec.danger) {
    g.hearts--;
    g.combo = 0;
    g.stats.booms++;
    h.gone = GONE;
    g.events.push({ type: 'boom', i });
    if (g.hearts <= 0) finish(g, false);
    return;
  }
  if (spec.penalty) {
    // 分数最低扣到 0
    g.score = Math.max(0, g.score - PENALTY);
    if (g.level.boss) g.left = Math.max(0, g.left - PRINCE_TIME);
    g.combo = 0;
    h.gone = GONE;
    g.events.push({ type: 'prince', i });
    return;
  }
  if (--h.hp > 0) {
    g.events.push({ type: 'crack', i, kind: h.kind });
    return;
  }
  h.gone = GONE;
  g.stats.hits++;
  if (!spec.bonus) g.best = Math.max(g.best, ++g.combo);
  const points = spec.points * (spec.bonus ? 1 : multiplier(g.combo));
  g.score += points;
  if (h.kind === 'tart') g.left += TART_TIME;
  if (h.kind === 'tea') g.frozen = FREEZE;
  g.events.push({ type: 'hit', i, kind: h.kind, points, face: h.face });
  if (h.kind === 'king') {
    g.boss--;
    g.bossIn = GONE + 0.25;
    if (g.boss <= 0) finish(g, true);
  }
}

/** 过关条件和两个加分星，开打前和结算时都用它显示。 */
export function checks(level, g) {
  const won = !!g && g.over === 'win';
  const first = level.boss
    ? { text: `${level.time} 秒内拿下鸡王`, ok: won }
    : { text: `拿到 ${level.target} 分`, ok: won };
  const second = level.boss
    ? { text: '拿下鸡王时还剩 10 秒以上', ok: won && g.left >= 10 }
    : { text: `拿到 ${Math.round(level.target * 1.3)} 分`, ok: won && g.score >= Math.round(level.target * 1.3) };
  return [first, second, { text: '一次都没拍到鞭炮', ok: won && g.stats.booms === 0 }];
}
export const stars = (g) => checks(g.level, g).filter((c) => c.ok).length;
