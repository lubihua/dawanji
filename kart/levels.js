// 大湾区锦标赛：十二关、过关条件、星级和车身外观。不碰页面。
import { rank, RACERS } from './game.js?v=a816909092';

export const TYPES = { rank: '名次赛', tarts: '蛋挞赛', time: '限时赛', drift: '漂移赛', boss: '终极对决' };

const easy = { base: 0.74, range: 0.12, nitro: false };
const fair = { base: 0.8, range: 0.13, nitro: false };
const keen = { base: 0.85, range: 0.13, nitro: true };
const hard = { base: 0.87, range: 0.13, nitro: true };

// goal 是过关条件；bonus 是另外两颗星
export const LEVELS = [
  { track: 'gz', speed: 'slow', type: 'rank', goal: 3, ai: easy, bonus: [['first'], ['walls', 2]] },
  { track: 'zh', speed: 'slow', type: 'tarts', goal: 18, ai: easy, bonus: [['tarts', 28], ['top', 3]] },
  { track: 'fs', speed: 'slow', type: 'rank', goal: 3, ai: fair, bonus: [['first'], ['walls', 1]] },
  { track: 'sz', speed: 'mid', type: 'time', goal: 68, ai: fair, bonus: [['time', 60], ['walls', 1]] },
  { track: 'hk', speed: 'mid', type: 'drift', goal: 3, ai: fair, bonus: [['turbos', 6], ['top', 3]] },
  { track: 'mo', speed: 'mid', type: 'rank', goal: 2, ai: fair, bonus: [['first'], ['hits', 1]] },
  { track: 'gz', speed: 'mid', type: 'tarts', goal: 22, ai: keen, bonus: [['tarts', 34], ['top', 2]] },
  { track: 'zh', speed: 'fast', type: 'time', goal: 54, ai: keen, bonus: [['time', 48], ['walls', 1]] },
  { track: 'fs', speed: 'fast', type: 'drift', goal: 6, ai: keen, bonus: [['turbos', 10], ['top', 3]] },
  { track: 'sz', speed: 'mid', type: 'rank', goal: 1, ai: keen, bonus: [['walls', 1], ['hits', 1]] },
  { track: 'hk', speed: 'fast', type: 'rank', goal: 2, ai: hard, bonus: [['first'], ['walls', 1]] },
  { track: 'mo', speed: 'fast', type: 'boss', goal: 1, ai: { base: 0.9, range: 0.13, nitro: true }, bonus: [['walls', 1], ['hits', 1]] },
].map((level, i) => ({ id: i + 1, ...level }));

/** 开赛参数。 */
export const raceOptions = (level) => ({
  track: level.track,
  speed: level.speed,
  ai: level.ai,
  boss: level.type === 'boss',
  rivals: level.type === 'time' ? 0 : level.type === 'boss' ? 1 : RACERS - 1,
});

export const clockText = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export function goalText(level) {
  const { type, goal } = level;
  if (type === 'rank') return goal === 1 ? '拿第一名' : `进前 ${goal} 名`;
  if (type === 'tarts') return `吃到 ${goal} 个蛋挞并跑完`;
  if (type === 'time') return `${clockText(goal)} 内冲线`;
  if (type === 'drift') return `漂移喷射 ${goal} 次并跑完`;
  return '赢过姜丝大王';
}

export function bonusText([kind, n]) {
  if (kind === 'first') return '拿第一名';
  if (kind === 'top') return `进前 ${n} 名`;
  if (kind === 'walls') return `撞墙不超过 ${n} 次`;
  if (kind === 'hits') return `被打中不超过 ${n} 次`;
  if (kind === 'tarts') return `吃到 ${n} 个蛋挞`;
  if (kind === 'turbos') return `漂移喷射 ${n} 次`;
  return `${clockText(n)} 内冲线`;
}

function met(r, [kind, n]) {
  const place = rank(r, r.karts[0]);
  if (kind === 'first') return place === 1;
  if (kind === 'top') return place <= n;
  if (kind === 'walls') return r.stats.walls <= n;
  if (kind === 'hits') return r.stats.hits <= n;
  if (kind === 'tarts') return r.stats.coins >= n;
  if (kind === 'turbos') return r.stats.turbos >= n;
  return r.karts[0].finished <= n;
}

const GOAL_AS_CHECK = { rank: 'top', boss: 'top', tarts: 'tarts', drift: 'turbos', time: 'time' };

/** 跑完后结算：过关 1 星，两个加分条件各 1 星（没过关不给星）。 */
export function judge(level, r) {
  const passed = !!r.karts[0].finished && met(r, [GOAL_AS_CHECK[level.type], level.goal]);
  const checks = [
    { text: goalText(level), ok: passed },
    ...level.bonus.map((b) => ({ text: bonusText(b), ok: passed && met(r, b) })),
  ];
  return { passed, stars: checks.filter((c) => c.ok).length, checks };
}

/** 比赛中顶部显示的目标进度。 */
export function progressText(level, r) {
  if (level.type === 'tarts') return `蛋挞 ${r.stats.coins}/${level.goal}`;
  if (level.type === 'drift') return `喷射 ${r.stats.turbos}/${level.goal}`;
  if (level.type === 'time') return r.time > level.goal ? '超时了' : `还剩 ${(level.goal - r.time).toFixed(0)} 秒`;
  return goalText(level);
}

// ---------- 进度和外观 ----------

export const totalStars = (progress) => LEVELS.reduce((sum, l) => sum + Math.min(3, progress[l.id] || 0), 0);
export const unlocked = (progress, id) => id === 1 || (progress[id - 1] || 0) > 0;

/** 累计星星解锁车身，只改外观。 */
export const SKINS = [
  { id: 'classic', name: '经典卡丁', need: 0 },
  { id: 'gold', name: '黄金战车', need: 5 },
  { id: 'lion', name: '醒狮车', need: 11 },
  { id: 'neon', name: '霓虹车', need: 18 },
  { id: 'dragon', name: '龙舟车', need: 26 },
  { id: 'peerless', name: '无双飞车', need: 34 },
];
