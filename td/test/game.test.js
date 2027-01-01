import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, update, build, upgrade, sell, unleash, callWave, at, pathLength, stars, upgradeCost, rangeOf, waves, cast, grab, skillReady } from '../game.js';
import { MAPS, LEVELS, TOWERS, ULT, ENEMIES, SKILLS } from '../levels.js';

/** 圆台按能打到多长的路排好。 */
const best = (map, range) => MAPS[map].slots.map((_, i) => i).sort((a, b) => cover(map, b, range) - cover(map, a, range));
function cover(map, slot, range) {
  const [x, y] = MAPS[map].slots[slot];
  let n = 0;
  for (let s = 320; s < pathLength(map); s += 10) {
    const p = at(map, s);
    if (Math.hypot(p.x - x, p.y - y) <= range) n++;
  }
  return n;
}

/** 一个会玩但不精打细算的玩家：每秒想一次。 */
export function play(n, { skills = true, ult = true, order = ['tart', 'tart', 'tea', 'bun', 'dart', 'tart', 'bun', 'dart'], limit = 12, levelMax = 3 } = {}) {
  const g = createGame(n);
  const slots = best(g.map, 200);
  let wait = 0;
  callWave(g);
  for (let i = 0; i < 20000 && !g.over; i++) {
    update(g, 0.05);
    g.events.length = 0;
    if ((wait -= 0.05) > 0) continue;
    wait = 1;
    const built = g.towers.filter(Boolean).length;
    const cheap = g.towers.map((t, s) => ({ t, s })).filter((x) => x.t && x.t.level < levelMax).sort((a, b) => a.t.level - b.t.level)[0];
    if (built < Math.min(limit, 5) || (built < limit && (!cheap || cheap.t.level > 1))) build(g, slots[built], order[built % order.length]);
    else if (cheap) upgrade(g, cheap.s);
    if (ult && g.enemies.length >= 5) unleash(g);
    if (skills && g.enemies.length >= 5) {
      const lead = g.enemies.reduce((a, b) => (b.s > a.s ? b : a));
      cast(g, 'rain', lead.x, lead.y);
      cast(g, 'frost');
      cast(g, 'frenzy');
    }
  }
  return g;
}

test('圆台不压在路上、互相不挤、都在场地里', () => {
  MAPS.forEach((map, m) => {
    map.slots.forEach(([x, y], i) => {
      let near = Infinity;
      for (let s = 0; s <= pathLength(m); s += 4) {
        const p = at(m, s);
        near = Math.min(near, Math.hypot(p.x - x, p.y - y));
      }
      assert.ok(near >= 95 && near <= 165, `${map.name} 第 ${i} 个圆台离路 ${near.toFixed(0)}`);
      assert.ok(x >= 60 && x <= 1340 && y >= 170 && y <= 840, `${map.name} 第 ${i} 个圆台出界`);
      map.slots.slice(i + 1).forEach(([a, b], j) => assert.ok(Math.hypot(a - x, b - y) >= 105, `${map.name} 圆台 ${i} 和 ${i + 1 + j} 太挤`));
    });
  });
});

test('什么都不放就输', () => {
  LEVELS.forEach((_, n) => {
    const g = createGame(n);
    callWave(g);
    for (let i = 0; i < 20000 && !g.over; i++) update(g, 0.05);
    assert.equal(g.over, 'lose', `第 ${n + 1} 关`);
  });
});

test('每一关正常布阵都能赢', () => {
  LEVELS.forEach((_, n) => {
    const g = play(n);
    assert.equal(g.over, 'win', `第 ${n + 1} 关：第 ${g.wave} 波输了`);
  });
});

test('后面几关只放几个不升级是守不住的', () => {
  for (const n of [4, 7, 9]) assert.equal(play(n, { limit: 4, levelMax: 1, ult: false, skills: false }).over, 'lose', `第 ${n + 1} 关`);
});

test('建造、升级、卖掉', () => {
  const g = createGame(0);
  assert.ok(build(g, 0, 'tart'));
  assert.ok(!build(g, 0, 'tart'));
  const coins = g.coins;
  assert.equal(upgradeCost(g.towers[0]), TOWERS.tart.cost);
  assert.ok(upgrade(g, 0));
  assert.equal(g.coins, coins - TOWERS.tart.cost);
  assert.ok(rangeOf('tart', 2) > rangeOf('tart', 1));
  assert.ok(sell(g, 0));
  assert.equal(g.towers[0], null);
});

test('无双要攒满能量，打中全场', () => {
  const g = createGame(0);
  callWave(g);
  for (let i = 0; i < 100; i++) update(g, 0.05);
  assert.ok(!unleash(g));
  g.energy = ULT.need;
  assert.ok(unleash(g));
  assert.equal(g.energy, 0);
  assert.equal(g.enemies.length, 0);
});

test('提前叫下一波有奖金，姜王只在最后一波', () => {
  const g = createGame(1);
  callWave(g);
  while (g.spawning.length) update(g, 0.05);
  const coins = g.coins;
  assert.ok(g.nextIn > 0);
  assert.ok(callWave(g));
  assert.ok(g.coins > coins);
  LEVELS.forEach((level, n) => {
    const list = waves(n);
    assert.equal(list.flat().filter((e) => e.type === 'king').length, level.boss || 0);
    assert.ok(list.flat().every((e) => ENEMIES[e.type]));
  });
  assert.equal(stars(createGame(0)), 0);
});

test('技能开战后才能用，用完要冷却', () => {
  const g = createGame(4);
  assert.ok(!cast(g, 'frost'));
  callWave(g);
  for (let i = 0; i < 400; i++) update(g, 0.05);
  assert.ok(skillReady(g, 'frost'));
  assert.ok(g.enemies.length);
  assert.ok(cast(g, 'frost'));
  assert.ok(g.enemies.every((e) => e.stun > 0));
  assert.equal(g.cool.frost, SKILLS.frost.cd);
  assert.ok(!cast(g, 'frost'));
  assert.ok(!cast(g, 'rain'), '蛋挞雨要给落点');
  const e = g.enemies[0];
  const hp = e.hp;
  assert.ok(cast(g, 'rain', e.x, e.y));
  for (let i = 0; i < 20; i++) update(g, 0.05);
  assert.ok(e.hp < hp);
});

test('3 星绝招：蛋挞一次打三个', () => {
  const g = createGame(0);
  g.coins = 999;
  build(g, 3, 'tart');
  upgrade(g, 3);
  upgrade(g, 3);
  callWave(g);
  let most = 0;
  for (let i = 0; i < 400; i++) {
    g.enemies.forEach((e) => { e.hp = 1e6; }); // 打不死，才能聚到一起
    update(g, 0.05);
    most = Math.max(most, g.shots.length);
  }
  assert.ok(most >= 3);
});

test('连杀给奖金，红包点了拿钱', () => {
  const g = createGame(0);
  assert.ok(!grab(g));
  callWave(g);
  for (let i = 0; i < 400 && !g.gift; i++) update(g, 0.05);
  assert.ok(g.gift);
  const coins = g.coins;
  assert.ok(grab(g));
  assert.ok(g.coins > coins);
  g.energy = ULT.need;
  while (g.enemies.length < 5) update(g, 0.05);
  g.enemies.forEach((e) => { e.hp = 1; });
  g.events.length = 0;
  unleash(g);
  assert.ok(g.events.some((e) => e.type === 'combo' && e.n === 5));
});
