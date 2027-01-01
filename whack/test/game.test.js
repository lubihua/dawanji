import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, update, whack, checks, stars, multiplier, HEARTS, FREEZE } from '../game.js';
import { LEVELS, unlocked } from '../levels.js';

const put = (g, i, kind, hp = 1, face = 0) => { g.holes[i] = { kind, hp, face, age: 0, stay: 2, gone: 0 }; };
const idle = (g) => { g.spawnIn = 1e9; g.bossIn = 1e9; g.princes = []; return g; };

/** 反应时间半秒左右的玩家，鞭炮从不敲错。 */
function play(n, seed) {
  const g = createGame(n, seed);
  let cool = 0;
  while (!g.over) {
    update(g, 1 / 60);
    cool -= 1 / 60;
    g.events.length = 0;
    if (cool > 0) continue;
    const ready = g.holes.map((h, i) => [h, i]).filter(([h]) => h && !h.gone && h.kind !== 'cracker' && h.kind !== 'prince' && (g.frozen > 0 || h.age > 0.5));
    ready.sort((a, b) => (b[0].kind === 'king') - (a[0].kind === 'king') || b[0].age - a[0].age);
    if (ready.length) { whack(g, ready[0][1]); cool = 0.3; }
  }
  return g;
}

test('十二关：前六关九个蒸笼，后六关十二个，两场决战', () => {
  assert.equal(LEVELS.length, 12);
  LEVELS.forEach((l, i) => {
    assert.equal(l.id, i + 1);
    assert.equal(createGame(l.id).holes.length, i < 6 ? 9 : 12);
    assert.ok(Boolean(l.boss) !== Boolean(l.target));
  });
  assert.deepEqual(LEVELS.filter((l) => l.boss).map((l) => l.id), [6, 12]);
});

test('每一关都过得去', () => {
  for (const l of LEVELS) {
    const won = [1, 2, 3, 4, 5, 6].filter((s) => play(l.id, s * 97).over === 'win').length;
    assert.ok(won >= 4, `第 ${l.id} 关只赢了 ${won}/6`);
  }
});

test('敲到鞭炮扣一颗心，扣完就输', () => {
  const g = idle(createGame(1));
  for (let i = 0; i < HEARTS; i++) { put(g, i, 'cracker'); whack(g, i); }
  assert.equal(g.hearts, 0);
  assert.equal(g.over, 'lose');
  assert.equal(stars(g), 0);
});

test('安全帽要敲两下；敲空和放跑都会断连击', () => {
  const g = idle(createGame(4));
  put(g, 0, 'helmet', 2);
  whack(g, 0);
  assert.equal(g.score, 0);
  whack(g, 0);
  assert.equal(g.score, 30);
  assert.equal(g.combo, 1);
  whack(g, 5);
  assert.equal(g.combo, 0);
  g.combo = 4;
  put(g, 1, 'chick');
  update(g, 3);
  assert.equal(g.combo, 0);
});

test('连击翻倍，蛋挞加时间，凉茶让时间停住', () => {
  assert.deepEqual([multiplier(7), multiplier(8), multiplier(15)], [1, 2, 3]);
  const g = idle(createGame(5));
  put(g, 0, 'tart');
  const before = g.left;
  whack(g, 0);
  assert.equal(g.left, before + 3);
  put(g, 1, 'tea');
  put(g, 2, 'chick');
  whack(g, 1);
  update(g, FREEZE - 0.1);
  assert.equal(g.left, before + 3);
  assert.ok(g.holes[2], '时间停住时不缩回去');
});

test('鸡王拍够次数就赢，时间用完算输', () => {
  const g = idle(createGame(6));
  for (let i = 0; i < 18; i++) { put(g, i % 9, 'king'); whack(g, i % 9); g.holes[i % 9] = null; }
  assert.equal(g.over, 'win');
  assert.equal(stars(g), 3);
  const late = idle(createGame(6));
  update(late, 100);
  assert.equal(late.over, 'lose');
});

test('打到王子扣 100 分、断连击，不扣心；放他走不算漏', () => {
  const g = idle(createGame(2));
  g.score = 250;
  g.combo = 5;
  put(g, 0, 'prince', 1, 22);
  whack(g, 0);
  assert.deepEqual([g.score, g.combo, g.hearts], [150, 0, 3]);
  g.score = 30;
  put(g, 1, 'prince', 1, 22);
  whack(g, 1);
  assert.equal(g.score, 0);
  g.combo = 4;
  put(g, 2, 'prince', 1, 22);
  update(g, 3);
  assert.equal(g.combo, 4);
});

test('每一关王子都按排好的次数出场', () => {
  for (const l of LEVELS) {
    for (const seed of [1, 99, 5000]) {
      const g = createGame(l.id, seed);
      let seen = 0;
      // 什么都不拍，撑到时间结束
      while (!g.over) {
        update(g, 1 / 60);
        for (const e of g.events.splice(0)) if (e.type === 'up' && e.kind === 'prince') seen++;
      }
      assert.equal(seen, l.princes, `第 ${l.id} 关种子 ${seed}`);
    }
    assert.ok(l.princes >= 2 && !l.mix.prince);
  }
});

test('普通的鸡里没有王子和鸡王', () => {
  const g = createGame(5);
  for (let i = 0; i < 2000; i++) {
    update(g, 0.05);
    g.left = 30;
    for (const h of g.holes) if (h && ['chick', 'helmet', 'runner'].includes(h.kind)) assert.ok(h.face >= 1 && h.face <= 22 && h.face !== 20 && h.face !== 22);
  }
});

test('决战关拍到王子还扣时间', () => {
  const g = idle(createGame(6));
  const before = g.left;
  put(g, 0, 'prince', 1, 22);
  whack(g, 0);
  assert.equal(g.left, before - 5);
});

test('过一关开下一关', () => {
  assert.ok(unlocked({}, 1) && !unlocked({}, 2) && unlocked({ 1: 1 }, 2));
  assert.equal(checks(LEVELS[0]).length, 3);
});
