import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, TILE, PERIOD } from '../world.js';
import { LEVELS } from '../levels.js';

const DT = 1 / 120;
const idle = { left: false, right: false, jump: false, fire: false };
const run = (world, input, seconds) => { for (let i = 0; i < seconds / DT; i++) step(world, { ...idle, ...input }, DT); };
const flat = (...extra) => {
  const rows = Array.from({ length: 12 }, (_, y) => (y >= 10 ? '#'.repeat(30) : ' '.repeat(30)).split(''));
  for (const [x, y, ch] of extra) rows[y][x] = ch;
  return { rows: rows.map((r) => r.join('')) };
};

test('站在地面上不会下沉，按跳能跳四格多高', () => {
  const world = createWorld(flat());
  run(world, {}, 0.5);
  assert.ok(world.player.ground);
  const floor = world.player.y;
  let top = floor;
  for (let i = 0; i < 120; i++) { step(world, { ...idle, jump: true }, DT); top = Math.min(top, world.player.y); }
  assert.ok(floor - top > 4.2 * TILE && floor - top < 5 * TILE, String(floor - top));
});

test('从地面能跳到悬空砖的上面，大个子小个子都行', () => {
  for (const power of ['small', 'big']) {
    const world = createWorld(flat([10, 6, 'B'], [11, 6, 'B'], [12, 6, 'B'], [13, 6, 'B']), { power });
    world.player.x = 7.5 * TILE;
    run(world, { right: true }, 0.2);
    run(world, { right: true, jump: true }, 0.55);
    run(world, {}, 0.6);
    assert.ok(world.player.ground);
    assert.equal(world.player.y + world.player.h, 6 * TILE, power);
  }
});

test('顶汉堡砖出汉堡，吃到变大，变大后能撞碎砖', () => {
  const world = createWorld(flat([2, 6, 'H'], [3, 6, 'B']));
  run(world, { jump: true }, 0.6);
  assert.equal(world.tiles[6][2], 'U');
  assert.equal(world.items[0].kind, 'burger');
  run(world, {}, 0.6);
  Object.assign(world.items[0], { x: world.player.x, y: world.player.y, rise: 0, vx: 0 });
  run(world, {}, 0.1);
  assert.equal(world.player.power, 'big');
  world.player.x = 3 * TILE + 2;
  run(world, { jump: true }, 0.6);
  assert.equal(world.tiles[6][3], ' ');
});

test('踩敌人消灭它，撞上会掉血或丢命', () => {
  const stomp = createWorld(flat([3, 9, 'g']));
  Object.assign(stomp.player, { x: 3 * TILE, y: 6 * TILE });
  stomp.enemies[0].vx = 0;
  run(stomp, {}, 0.6);
  assert.equal(stomp.state, 'play');
  assert.equal(stomp.enemies.filter((e) => !e.dead).length, 0);
  const crash = createWorld(flat([6, 9, 'g']));
  run(crash, {}, 3);
  assert.equal(crash.state, 'dead');
});

test('番薯二段跳，螺蛳粉护体，掉坑丢命', () => {
  const world = createWorld(flat([10, 9, 'g']));
  world.player.buffs.potato = 10;
  run(world, { jump: true }, 0.3);
  run(world, {}, 0.05);
  step(world, { ...idle, jump: true }, DT);
  assert.ok(world.events.some((e) => e.type === 'fart'));
  world.player.buffs.snail = 8;
  run(world, {}, 1.5);
  run(world, { right: true }, 2);
  assert.equal(world.state, 'play');
  const pit = createWorld({ rows: flat().rows.map((r) => r.replace(/#/g, ' ')) });
  run(pit, {}, 2);
  assert.equal(pit.state, 'dead');
});

// 不放敌人，搜索一条通往终点的路，确认每一关都跳得过去
const clone = (w) => ({ ...w, player: { ...w.player, buffs: { ...w.player.buffs } }, platforms: w.platforms.map((b) => ({ ...b })), tiles: w.tiles.map((r) => r.slice()), events: [], items: [], enemies: [], shots: [], drops: [] });

for (const [index, level] of LEVELS.entries()) {
  test(`第 ${index + 1} 关能走到终点`, () => {
    const start = createWorld(level);
    start.enemies = [];
    // ride 指向浮板对象，复制时要指到新的那份
    const copy = (w) => {
      const next = clone(w);
      if (w.player.ride) next.player.ride = next.platforms[w.platforms.indexOf(w.player.ride)];
      return next;
    };
    const moves = [{ right: true }, { right: true, jump: true }, {}, { left: true }, { jump: true }];
    const seen = new Set();
    const stack = [start];
    let best = 0;
    while (stack.length && seen.size < 200000) {
      const world = stack.pop();
      for (const input of [...moves].reverse()) {
        const next = copy(world);
        run(next, input, 0.1);
        if (next.state === 'won') return;
        if (next.state !== 'play') continue;
        const p = next.player;
        const phase = next.platforms.length ? Math.floor((next.time % PERIOD) * 4) : 0;
        const key = [p.x >> 3, p.y >> 3, Math.round(p.vx / 60), Math.round(p.vy / 100), p.held, phase].join();
        if (seen.has(key)) continue;
        seen.add(key);
        best = Math.max(best, p.x);
        stack.push(next);
      }
    }
    assert.fail(`走不到终点，最远到第 ${Math.floor(best / TILE)} 格`);
  });
}

test('浮板能载着走；Boss 打 5 下才倒，倒了终点才开', () => {
  const ride = createWorld(flat([5, 8, '-']));
  Object.assign(ride.player, { x: 5 * TILE + 20, y: 6 * TILE });
  run(ride, {}, 0.5);
  assert.ok(ride.player.ride);
  const x = ride.player.x;
  run(ride, {}, 0.8);
  assert.notEqual(Math.round(ride.player.x), Math.round(x));
  const fight = createWorld(flat([20, 3, 'Z'], [25, 9, 'G']));
  const boss = fight.enemies[0];
  fight.player.x = 25 * TILE + 8;
  run(fight, {}, 0.1);
  assert.equal(fight.state, 'play');
  for (let i = 0; i < 5; i++) {
    boss.safe = 0;
    fight.shots.push({ x: boss.x + 30, y: boss.y + 20, w: 12, h: 12, vx: 0, vy: 0, life: 1 });
    run(fight, {}, DT);
  }
  run(fight, {}, 0.1);
  assert.equal(fight.state, 'won');
});

test('Boss 俯冲时从地面起跳能踩到它', () => {
  const world = createWorld(flat([15, 3, 'Z']));
  const boss = world.enemies[0];
  Object.assign(world.player, { x: 12 * TILE, power: 'big' });
  let jump = false;
  for (let i = 0; i < 12 / DT && boss.hp === 5; i++) {
    const phase = boss.t % 6;
    const gap = boss.x + boss.w / 2 - (world.player.x + world.player.w / 2);
    world.player.safe = 1; // 只验证踩得到，不算受伤
    if (world.player.ground) jump = phase > 3.9 && phase < 5 && Math.abs(gap) < 90;
    step(world, { ...idle, jump, right: gap > 8 && phase > 3.6, left: gap < -8 && phase > 3.6 }, DT);
  }
  assert.equal(boss.hp, 4);
});
