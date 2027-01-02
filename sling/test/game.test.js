import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import { createGame, knownTypes, limitOf, defaultLineup, checkLineup, velocity, trajectory, ANCHOR, BIRDS, ITEMS, FOES, SHAPES, MATERIALS, MAX_PULL, MAX_SPEED, S, DT } from '../game.js';
import { LEVELS, CITIES } from '../levels.js';

const planck = createRequire(import.meta.url)('../vendor/planck.min.js');
const pull = (deg, power) => {
  const a = (deg * Math.PI) / 180;
  return [-Math.cos(a) * MAX_PULL * power, Math.sin(a) * MAX_PULL * power];
};
function shoot(g, [deg, power, tap]) {
  assert.ok(g.launch(...pull(deg, power)), '应该能发射');
  let t = 0;
  let tapped = false;
  while (g.state === 'fly' && t < 20) {
    g.step();
    t += DT;
    if (!tapped && tap != null && t >= tap) { g.tap(); tapped = true; }
    g.events.length = 0;
  }
}
const run = (g, seconds) => { for (let i = 0; i < seconds / DT; i++) g.step(); };

// 机器人找到的每一关通关打法：[角度, 力度, 几秒后点技能]
const SOLUTIONS = [
  [[18, 0.8, null], [-5, 1, null]],
  [[5, 1, null], [12, 1, null]],
  [[18, 0.8, 0.4]],
  [[12, 1, 0.7], [48, 0.8, 0.7]],
  [[36, 0.8, null], [12, 1, 0.4]],
  [[36, 0.8, 0.4], [5, 1, 0.7], [12, 1, null]],
  [[5, 1, 1.4]],
  [[36, 0.8, null]],
  [[36, 0.8, 1.2], [5, 1, null], [42, 0.8, null], [64, 1, 0.7]],
  [[30, 1, 1.2], [12, 1, 1.4], [5, 1, 0.4], [12, 1, null], [56, 0.8, null]],
  [[12, 1, 0.35], [18, 1, 1.4]],
  [[24, 0.8, null]],
  [[18, 0.8, 0.35], [24, 0.8, 0.4], [12, 1, null]],
  [[12, 1, 0.4], [24, 1, 0.7]],
  [[36, 1, 1.2], [42, 0.8, null], [5, 1, 0.35]],
  [[0, 0.92, 1.1], [30, 0.92, 0.35], [24, 1, 1.5]],
  [[36, 0.92, 1.1], [18, 1, 1.5], [42, 0.82, 0.7], [24, 0.92, 1.5]],
  [[24, 0.82, 1.1], [30, 1, 1.5], [12, 1, 1.1]],
  [[58, 0.92, 1.5], [24, 0.92, 1.5], [18, 0.92, 0.35]],
  [[30, 1, 1.5], [-8, 0.82, 0.35]],
  [[6, 1, 1.5], [0, 1, 0.35], [24, 0.92, 1.5]],
  [[24, 1, 1.5], [24, 1, 0.7], [30, 1, 1.5], [50, 1, 1.5]],
  [[30, 0.82, 1.5], [18, 0.82, 1.5], [42, 0.82, 1.5], [24, 0.92, 1.5]],
  [[36, 1, 1.5], [24, 1, 1.1], [24, 0.92, 1.5], [-8, 1, 0.35]],
  [[24, 0.92, 1.1], [12, 1, 1.1], [42, 0.82, 0.35], [18, 1, 1.5]],
  [[36, 0.82, 1.5], [24, 0.92, 0.35], [30, 1, 0.35], [36, 0.92, 1.1], [6, 0.92, 1.5]],
  [[42, 0.82, 1.5], [24, 0.82, 1.1], [12, 0.92, 1.1], [24, 0.92, 0.35]],
  [[12, 0.92, 1.5], [36, 0.82, 0.35], [30, 0.82, 0.7], [42, 1, 1.5], [18, 1, 1.5]],
  [[36, 0.92, 1.5], [6, 1, 1.5], [18, 0.92, 0.35]],
  [[36, 0.82, 1.5], [36, 0.92, 1.1], [18, 1, 1.5], [-8, 0.82, 0.35]],
  [[42, 0.82, 1.5], [30, 1, 0.7], [0, 0.82, 1.1], [24, 0.92, 1.1], [18, 1, 1.5]],
  [[36, 0.82, 1.5], [6, 1, 1.1], [24, 0.92, 0.35], [18, 1, 1.5]],
  [[0, 1, 1.1], [42, 1, 1.5], [24, 1, 1.5]],
];

test('33 关分在大湾区 11 城，用到的东西都认识，图片都在', () => {
  assert.equal(LEVELS.length, 33);
  assert.equal(CITIES.length, 11);
  assert.deepEqual(LEVELS.map((l) => l.city), LEVELS.map((_, i) => Math.floor(i / 3)));
  const art = (name) => assert.ok(existsSync(new URL(`../art/${name}.webp`, import.meta.url)), `缺图 ${name}`);
  for (const city of CITIES) art(`bg-${city.id}`);
  for (const l of LEVELS) {
    assert.ok(l.foes.length && l.birds.length >= 3);
    for (const b of l.birds) assert.ok(BIRDS[b]);
    for (const [type] of l.foes) { assert.ok(FOES[type]); art(type); }
    for (const [shape, mat] of l.blocks) {
      assert.ok(SHAPES[shape] && MATERIALS[mat]);
      art(shape === 'barrel' ? 'barrel' : `${mat}-${shape}`);
    }
  }
  for (const name of Object.keys(ITEMS)) art(`item-${name}`);
  for (const b of Object.values(BIRDS)) assert.ok(existsSync(new URL(`../heads/${b.head}.webp`, import.meta.url)));
});

test('不发射时房子站得稳：不掉血、不消灭、不明显移位', () => {
  LEVELS.forEach((level, i) => {
    const g = createGame(planck, level);
    const all = [...g.blocks, ...g.foes];
    const from = all.map((o) => g.at(o.body));
    all.forEach((o) => o.body.setAwake(true));
    run(g, 6);
    assert.equal(g.blocks.length + g.foes.length, all.length, `第 ${i + 1} 关自己塌了`);
    all.forEach((o, k) => {
      const p = g.at(o.body);
      assert.ok(Math.hypot(p.x - from[k].x, p.h - from[k].h) < 8, `第 ${i + 1} 关 ${o.shape || o.type} 移位`);
      assert.equal(o.hp, o.max);
    });
  });
});

test('每一关都打得过，而且留有余地', () => {
  LEVELS.forEach((level, i) => {
    const g = createGame(planck, level);
    for (const s of SOLUTIONS[i]) shoot(g, s);
    assert.equal(g.state, 'won', `第 ${i + 1} 关`);
    assert.ok(g.queue.length >= 1, `第 ${i + 1} 关没有余量`);
    assert.ok(g.stars >= 2 && g.score > 0);
  });
});

test('拉得越远越快，方向相反，拉过头也不超速；拉太少不发射', () => {
  assert.deepEqual(velocity(0, 0), { x: 0, y: 0 });
  assert.ok(velocity(-50, 20).x > 0 && velocity(-50, 20).y > 0);
  assert.equal(Math.hypot(...Object.values(velocity(-999, 0))), MAX_SPEED);
  const g = createGame(planck, LEVELS[0]);
  assert.equal(g.launch(-5, 5), false);
  assert.equal(g.queue.length, LEVELS[0].birds.length);
});

test('瞄准线和真实飞行对得上', () => {
  const g = createGame(planck, { birds: ['plain'], blocks: [], foes: [['ginger', 1500, 0]] });
  const [dx, dy] = pull(45, 0.6);
  const line = trajectory(dx, dy, 8, 4);
  g.launch(dx, dy);
  for (const point of line) {
    for (let i = 0; i < 4; i++) g.step();
    const p = g.at(g.birds[0].body);
    assert.ok(Math.hypot(p.x - point.x, p.h - point.h) < 12, `偏了 ${p.x - point.x}, ${p.h - point.h}`);
  }
  assert.ok(line[0].x > ANCHOR.x && ANCHOR.h > 0 && S > 0);
});

test('打空了鸡就输，之后不能再发射', () => {
  const g = createGame(planck, LEVELS[0]);
  while (g.state === 'aim') shoot(g, [80, 0.4, null]);
  assert.equal(g.state, 'lost');
  assert.equal(g.launch(...pull(30, 1)), false);
});

const open = (birds) => createGame(planck, { birds, blocks: [], foes: [['ginger', 1500, 0]] });
const fly = (g, seconds = 0.3) => { g.launch(...pull(45, 0.8)); run(g, seconds); };

test('五种鸡的技能', () => {
  let g = open(['dash']);
  fly(g);
  const slow = g.birds[0].body.getLinearVelocity().x;
  assert.ok(g.tap());
  assert.ok(g.birds[0].body.getLinearVelocity().x > slow * 1.5);
  assert.equal(g.tap(), false, '只能用一次');

  g = open(['split']);
  fly(g);
  assert.ok(g.tap());
  assert.equal(g.birds.length, 3);

  g = open(['bomb']);
  fly(g);
  assert.ok(g.tap());
  assert.equal(g.birds.length, 0);
  assert.ok(g.events.some((e) => e.type === 'boom'));

  g = open(['heavy']);
  fly(g);
  assert.ok(g.tap());
  assert.ok(g.birds[0].body.getLinearVelocity().y < -15);

  g = open(['plain']);
  fly(g);
  assert.equal(g.tap(), false);
});

test('鞭炮桶一炸，旁边的东西跟着遭殃', () => {
  const g = createGame(planck, { birds: ['plain'], blocks: [['barrel', 'barrel', 900, 0], ['sq', 'ice', 980, 0]], foes: [['ginger', 820, 0]] });
  const barrel = g.blocks[0];
  barrel.hp = 0.1;
  barrel.body.setLinearVelocity(new planck.Vec2(0, 8));
  run(g, 3);
  assert.equal(g.foes.length, 0);
  assert.ok(g.events.some((e) => e.type === 'boom'));
});

test('四种道具', () => {
  let g = createGame(planck, LEVELS[0]);
  const n = g.queue.length;
  assert.ok(g.useItem('extra'));
  assert.equal(g.queue.length, n + 1);
  assert.ok(g.useItem('aim'));
  assert.equal(g.useItem('aim'), false, '同一发不重复扣');
  assert.ok(g.useItem('big'));
  assert.equal(g.useItem('big'), false);
  g.launch(...pull(30, 1));
  assert.ok(g.birds[0].r > BIRDS.plain.r * 1.3);
  assert.equal(g.big, false);
  assert.equal(g.sight, false);
  assert.equal(g.useItem('extra'), false, '飞行中不能用');

  g = createGame(planck, LEVELS[3]);
  const before = g.blocks.concat(g.foes).map((o) => g.at(o.body).x);
  assert.ok(g.useItem('quake'));
  run(g, 12);
  assert.ok(g.blocks.concat(g.foes).some((o, i) => Math.abs(g.at(o.body).x - before[i]) > 5) || g.foes.length < LEVELS[3].foes.length);
  assert.ok(['aim', 'won'].includes(g.state));
  assert.equal(g.shots, 0, '地震不耗鸡');
});

test('姜丝的表情图都在，像素版和正常版一一对应', () => {
  const list = (dir) => readdirSync(new URL(`../${dir}/`, import.meta.url)).sort();
  for (const type of Object.keys(FOES)) for (const mood of ['scared', 'hurt', 'laugh']) assert.ok(list('art').includes(`${type}-${mood}.webp`));
  assert.deepEqual(list('pixel/art'), list('art'));
  assert.deepEqual(list('pixel/heads'), list('heads'));
});

test('进阶关给的鸡紧：比机器人找到的打法最多多两三只', () => {
  LEVELS.slice(15).forEach((level, i) => assert.ok(level.birds.length <= Math.max(4, SOLUTIONS[15 + i].length + 2), `第 ${16 + i} 关`));
});

test('开打前可以换鸡：解锁和数量有限制，不合规的存档退回推荐阵容', () => {
  assert.deepEqual(knownTypes(LEVELS, 0), ['plain']);
  assert.deepEqual(knownTypes(LEVELS, 14), Object.keys(BIRDS));
  const level = LEVELS[0];
  for (const l of LEVELS) assert.deepEqual(checkLineup(l, defaultLineup(l), Object.keys(BIRDS)), defaultLineup(l));
  const mine = [{ type: 'plain', head: '22' }, { type: 'bomb', head: '04' }, { type: 'bomb', head: '04' }];
  assert.deepEqual(checkLineup(level, mine, Object.keys(BIRDS)), mine);
  assert.equal(limitOf(level, 'bomb'), 2);
  for (const bad of [null, mine.slice(1), mine.map((b) => ({ ...b, type: 'bomb' })), mine.map((b) => ({ ...b, head: '23' }))]) {
    assert.deepEqual(checkLineup(level, bad, Object.keys(BIRDS)), defaultLineup(level));
  }
  assert.deepEqual(checkLineup(level, mine, ['plain']), defaultLineup(level), '没解锁的本领不能带');
});

test('场上换鸡：排队的换到弹弓上，选的是谁就发射谁，分身长得一样', () => {
  const g = createGame(planck, { birds: ['plain', 'split'], blocks: [], foes: [['ginger', 1500, 0]] }, [{ type: 'plain', head: '09' }, { type: 'split', head: '22' }]);
  assert.equal(g.choose(0), false);
  assert.equal(g.choose(2), false);
  assert.ok(g.choose(1));
  assert.deepEqual(g.queue.map((b) => b.head), ['22', '09']);
  fly(g);
  assert.equal(g.choose(1), false, '飞行中不能换');
  g.tap();
  assert.deepEqual(g.birds.map((b) => b.head), ['22', '22', '22']);
});
