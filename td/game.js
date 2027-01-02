// 一局塔防的逻辑，不碰页面。
import { MAPS, TOWERS, ENEMIES, LEVELS, ULT, LIVES, MAX_LEVEL, DAMAGE, REACH, SKILLS } from './levels.js?v=a7d8920cb2';

export const WAVE_GAP = 9; // 上一波出完后，隔几秒自动来下一波
export const EARLY_BONUS = 3; // 每提前一秒叫下一波给多少钱
export const COMBO_GAP = 1.6; // 这么久内接着打倒算连杀
export const GIFT_TIME = 6; // 红包在场上飘多久

/** 这一关的每一波：[{ type, at }]，每次玩都一样。 */
export function waves(n) {
  const level = LEVELS[n];
  let seed = n * 7919 + 13;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: level.waves }, (_, w) => {
    const count = 6 + w + Math.floor(n / 3);
    // 前两波只出最简单的那几种
    const pool = level.mix.slice(0, Math.max(1, Math.min(level.mix.length, w + 1)));
    let at = 0;
    const list = Array.from({ length: count }, () => {
      let type = pool[Math.floor(random() * pool.length)];
      if ((type === 'old' || type === 'bundle' || type === 'healer') && random() < 0.5) type = pool[0];
      const item = { type, at };
      at += type === 'old' ? 1.8 : type === 'runner' ? 0.7 : 1.05;
      return item;
    });
    if (level.boss && w === level.waves - 1) {
      for (let i = 0; i < level.boss; i++) list.push({ type: 'king', at: at + 1 + i * 9 });
    }
    return list;
  });
}

const routes = MAPS.map((map) => {
  let total = 0;
  const legs = map.path.slice(1).map((to, i) => {
    const from = map.path[i];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const leg = { from, to, length, start: total };
    total += length;
    return leg;
  });
  return { legs, total };
});

export const pathLength = (map) => routes[map].total;

/** 沿路走了 s 远时的位置。 */
export function at(map, s) {
  const { legs } = routes[map];
  const leg = legs.find((l) => s <= l.start + l.length) || legs[legs.length - 1];
  const k = Math.max(0, Math.min(1, (s - leg.start) / leg.length));
  return { x: leg.from[0] + (leg.to[0] - leg.from[0]) * k, y: leg.from[1] + (leg.to[1] - leg.from[1]) * k, dx: Math.sign(leg.to[0] - leg.from[0]) };
}

export function createGame(n) {
  const level = LEVELS[n];
  return {
    level: n,
    map: level.map,
    coins: level.coins,
    lives: LIVES,
    time: 0,
    energy: 0,
    waves: waves(n),
    wave: 0, // 已经叫出来几波
    spawning: [], // 还没出场的：{ type, at }（at 是游戏时间）
    nextIn: null, // 离下一波还有几秒；第一波等玩家点开战
    enemies: [],
    towers: MAPS[level.map].slots.map(() => null),
    shots: [],
    cool: Object.fromEntries(Object.entries(SKILLS).map(([k, s]) => [k, s.first])),
    rains: [],
    frenzy: 0,
    combo: 0,
    lastKill: -9,
    best: 0, // 最高连杀
    gift: null,
    giftIn: 14,
    seed: n * 101 + 7,
    events: [],
    id: 0,
    over: null,
  };
}

// 越往后的关，姜越结实；一关里越后面的波也越结实
const toughness = (g, wave) => (1 + 0.3 * g.level) * (1 + 0.16 * wave);

function spawn(g, type, s, wave) {
  const spec = ENEMIES[type];
  const hp = Math.round(spec.hp * toughness(g, wave));
  g.enemies.push({ id: ++g.id, type, s, hp, max: hp, wave, slow: 0, slowTime: 0, stun: 0, frozen: 0, burn: 0, burnTime: 0, healIn: 1, hurt: 0, ...at(g.map, s) });
}

export function callWave(g) {
  if (g.over || g.wave >= g.waves.length || g.spawning.length) return false;
  if (g.nextIn > 0) g.coins += Math.ceil(g.nextIn) * EARLY_BONUS;
  g.spawning = g.waves[g.wave].map((e) => ({ type: e.type, at: g.time + e.at, wave: g.wave }));
  g.wave++;
  g.nextIn = null;
  g.events.push({ type: 'wave', n: g.wave });
  return true;
}

export const upgradeCost = (tower) => (tower.level >= MAX_LEVEL ? null : Math.round(TOWERS[tower.type].cost * [1, 1.6][tower.level - 1]));
export const sellValue = (tower) => Math.round(tower.spent * 0.7);
export const rangeOf = (type, level = 1) => TOWERS[type].range + REACH[level - 1];

export function build(g, slot, type) {
  const spec = TOWERS[type];
  if (g.over || g.towers[slot] !== null || !spec || g.coins < spec.cost) return false;
  g.coins -= spec.cost;
  const [x, y] = MAPS[g.map].slots[slot];
  g.towers[slot] = { type, level: 1, spent: spec.cost, x, y, wait: 0, fired: -9, face: 1, shots: 0 };
  g.events.push({ type: 'build', slot });
  return true;
}

export function upgrade(g, slot) {
  const tower = g.towers[slot];
  const cost = tower && upgradeCost(tower);
  if (g.over || !cost || g.coins < cost) return false;
  g.coins -= cost;
  tower.spent += cost;
  tower.level++;
  g.events.push({ type: 'upgrade', slot, level: tower.level });
  return true;
}

export function sell(g, slot) {
  const tower = g.towers[slot];
  if (g.over || !tower) return false;
  g.coins += sellValue(tower);
  g.towers[slot] = null;
  return true;
}

const random = (g) => (g.seed = (g.seed * 48271) % 2147483647) / 2147483647;

function damage(g, enemy, amount, pierce) {
  if (enemy.hp <= 0) return;
  enemy.hp -= pierce ? amount : Math.max(2, amount - ENEMIES[enemy.type].armor);
  enemy.hurt = 0.12;
  if (enemy.hp <= 0) die(g, enemy);
}

function die(g, enemy) {
  const spec = ENEMIES[enemy.type];
  g.coins += spec.bounty;
  g.energy = Math.min(ULT.need, g.energy + spec.bounty);
  g.events.push({ type: 'die', x: enemy.x, y: enemy.y, enemy: enemy.type, bounty: spec.bounty });
  g.combo = g.time - g.lastKill <= COMBO_GAP ? g.combo + 1 : 1;
  g.lastKill = g.time;
  g.best = Math.max(g.best, g.combo);
  if (g.combo >= 5 && g.combo % 5 === 0) {
    const bonus = g.combo * 2;
    g.coins += bonus;
    g.events.push({ type: 'combo', n: g.combo, bonus });
  }
  for (let i = 0; i < (spec.split || 0); i++) spawn(g, 'shred', Math.max(0, enemy.s - i * 28), enemy.wave);
}

/** 无双：全场姜丝挨一记重的，定住一会儿。 */
export function unleash(g) {
  if (g.over || g.energy < ULT.need || !g.enemies.length) return false;
  g.energy = 0;
  const targets = g.enemies.slice();
  for (const e of targets) {
    e.stun = ENEMIES[e.type].boss ? ULT.stun / 2 : ULT.stun;
    damage(g, e, Math.round(ULT.dmg * toughness(g, e.wave)), true);
  }
  g.energy = 0; // 大招打死的不回能量
  g.enemies = g.enemies.filter((e) => e.hp > 0);
  g.events.push({ type: 'ult' });
  return true;
}

export const skillReady = (g, name) => !g.over && g.wave > 0 && g.cool[name] <= 0;

/** 放主动技能。蛋挞雨要给落点。 */
export function cast(g, name, x, y) {
  const skill = SKILLS[name];
  if (!skill || !skillReady(g, name) || (skill.aim && x === undefined)) return false;
  g.cool[name] = skill.cd;
  if (name === 'rain') g.rains.push({ x, y, left: skill.ticks, wait: 0.35 });
  else if (name === 'frost') {
    for (const e of g.enemies) {
      e.stun = Math.max(e.stun, ENEMIES[e.type].boss ? skill.stun * 0.4 : skill.stun);
      e.frozen = e.stun;
    }
  } else g.frenzy = skill.time;
  g.events.push({ type: 'skill', name, x, y });
  return true;
}

/** 点红包。 */
export function grab(g) {
  if (!g.gift || g.over) return false;
  const coins = 40 + g.level * 8;
  g.coins += coins;
  g.events.push({ type: 'grab', x: g.gift.x, y: g.gift.y, coins });
  g.gift = null;
  return true;
}

function fire(g, tower, dt) {
  tower.wait -= dt * (g.frenzy > 0 ? 2 : 1);
  if (tower.wait > 0) return;
  const spec = TOWERS[tower.type];
  const range = rangeOf(tower.type, tower.level);
  // 打走得最远的那个
  const near = g.enemies.filter((e) => e.hp > 0 && Math.hypot(e.x - tower.x, e.y - tower.y) <= range).sort((a, b) => b.s - a.s);
  if (!near.length) return;
  const ace = tower.level >= MAX_LEVEL;
  tower.wait = spec.rate;
  tower.fired = g.time;
  tower.face = near[0].x < tower.x ? -1 : 1;
  tower.shots++;
  const third = ace && tower.shots % 3 === 0;
  for (const target of near.slice(0, ace && tower.type === 'tart' ? 3 : 1)) {
    const crit = third && tower.type === 'dart';
    g.shots.push({ type: tower.type, x0: tower.x, y0: tower.y - 70, x: target.x, y: target.y, target: target.id, age: 0,
      life: Math.max(0.12, Math.hypot(target.x - tower.x, target.y - tower.y) / 900),
      dmg: spec.dmg * DAMAGE[tower.level - 1] * (crit ? 2.5 : 1), crit, freeze: third && tower.type === 'tea', burn: ace && tower.type === 'bun' });
  }
  g.events.push({ type: 'shoot', tower: tower.type });
}

function land(g, shot) {
  const spec = TOWERS[shot.type];
  const main = g.enemies.find((e) => e.id === shot.target);
  const hit = spec.splash ? g.enemies.filter((e) => Math.hypot(e.x - shot.x, e.y - shot.y) <= spec.splash) : main ? [main] : [];
  for (const e of hit) {
    const boss = ENEMIES[e.type].boss;
    if (spec.slow) {
      e.slow = boss ? 0.75 : spec.slow;
      e.slowTime = 1.6;
    }
    if (shot.freeze && !boss) { e.stun = Math.max(e.stun, 0.9); e.frozen = e.stun; }
    if (shot.burn) { e.burn = shot.dmg * 0.25; e.burnTime = 3; }
    damage(g, e, shot.dmg, spec.pierce);
  }
  g.events.push({ type: 'hit', x: shot.x, y: shot.y, tower: shot.type, crit: shot.crit, dmg: Math.round(shot.dmg) });
}

function rain(g, dt) {
  const skill = SKILLS.rain;
  for (const r of g.rains) {
    r.wait -= dt;
    if (r.wait > 0) continue;
    r.wait = 0.13;
    r.left--;
    for (const e of g.enemies) {
      if (Math.hypot(e.x - r.x, e.y - r.y) <= skill.radius) damage(g, e, skill.dmg * toughness(g, e.wave), true);
    }
    g.events.push({ type: 'drop', x: r.x, y: r.y });
  }
  g.rains = g.rains.filter((r) => r.left > 0);
}

function gifts(g, dt) {
  if (g.gift) {
    g.gift.t += dt;
    g.gift.x += g.gift.vx * dt;
    g.gift.y = g.gift.base + Math.sin(g.gift.t * 3) * 30;
    if (g.gift.t > GIFT_TIME) g.gift = null;
    return;
  }
  if (!g.wave) return;
  g.giftIn -= dt;
  if (g.giftIn > 0) return;
  g.giftIn = 20 + random(g) * 12;
  const left = random(g) < 0.5;
  const base = 260 + random(g) * 420;
  g.gift = { x: left ? 120 : 1280, base, y: base, vx: (left ? 1 : -1) * 190, t: 0 };
}

export function update(g, dt) {
  if (g.over) return;
  g.time += dt;
  if (g.nextIn !== null) {
    g.nextIn -= dt;
    if (g.nextIn <= 0) { g.nextIn = 0; callWave(g); }
  }
  while (g.spawning.length && g.spawning[0].at <= g.time) {
    const next = g.spawning.shift();
    spawn(g, next.type, 0, next.wave);
    if (!g.spawning.length && g.wave < g.waves.length) g.nextIn = WAVE_GAP;
  }
  if (g.wave) for (const name of Object.keys(g.cool)) g.cool[name] = Math.max(0, g.cool[name] - dt);
  g.frenzy = Math.max(0, g.frenzy - dt);
  rain(g, dt);
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    const spec = ENEMIES[e.type];
    e.hurt = Math.max(0, e.hurt - dt);
    e.slowTime = Math.max(0, e.slowTime - dt);
    e.frozen = Math.max(0, e.frozen - dt);
    if (e.burnTime > 0) {
      e.burnTime -= dt;
      e.hp -= e.burn * dt;
      if (e.hp <= 0) { die(g, e); continue; }
    }
    if (e.stun > 0) { e.stun -= dt; continue; }
    if (spec.heal && (e.healIn -= dt) <= 0) {
      e.healIn = 1.5;
      let healed = false;
      for (const o of g.enemies) {
        if (o === e || o.hp <= 0 || o.hp >= o.max || ENEMIES[o.type].boss || Math.hypot(o.x - e.x, o.y - e.y) > spec.reach) continue;
        o.hp = Math.min(o.max, o.hp + o.max * spec.heal);
        healed = true;
      }
      if (healed) g.events.push({ type: 'heal', x: e.x, y: e.y });
    }
    e.s += spec.speed * (e.slowTime > 0 ? e.slow : 1) * dt;
    Object.assign(e, at(g.map, e.s));
    if (e.s >= pathLength(g.map)) {
      e.hp = 0;
      g.lives = Math.max(0, g.lives - spec.harm);
      g.events.push({ type: 'leak' });
    }
  }
  for (const tower of g.towers) if (tower) fire(g, tower, dt);
  for (const shot of g.shots) {
    shot.age += dt;
    const target = g.enemies.find((e) => e.id === shot.target && e.hp > 0);
    if (target) { shot.x = target.x; shot.y = target.y; }
    if (shot.age >= shot.life) land(g, shot);
  }
  g.shots = g.shots.filter((s) => s.age < s.life);
  g.enemies = g.enemies.filter((e) => e.hp > 0);
  gifts(g, dt);
  if (g.lives <= 0) g.over = 'lose';
  else if (g.wave >= g.waves.length && !g.spawning.length && !g.enemies.length) g.over = 'win';
  if (g.over) g.events.push({ type: 'end' });
}

export const stars = (g) => (g.over !== 'win' ? 0 : g.lives >= 18 ? 3 : g.lives >= 10 ? 2 : 1);
