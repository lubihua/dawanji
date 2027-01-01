import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, update, use, rank, stars, SPEEDS, RACERS, DRIFT, NITRO } from '../game.js';
import { TRACKS, HALF, EDGE } from '../tracks.js';
import { buildTrack, sample } from '../track.js';

/** 一个会开车的玩家：瞄内线、弯急就漂移、有道具就用。 */
export function autopilot(r, { drift = true, items = true, line = true } = {}) {
  const me = r.karts[0];
  const look = sample(r.shape, me.s + 16);
  const want = line ? Math.max(-4.5, Math.min(4.5, look.curv * 130)) : 0;
  const steer = Math.max(-1, Math.min(1, (want - me.d) * 0.4 + sample(r.shape, me.s + 4).curv * 28));
  if (items && me.item && me.roll <= 0) use(r, me);
  return { steer, drift: drift && Math.abs(look.curv) > 0.016 && Math.abs(steer) > 0.35, nitro: Math.abs(look.curv) < 0.008 };
}
export function run(options, pilot = {}) {
  const r = createRace(options);
  for (let i = 0; i < 20000 && !r.over; i++) {
    update(r, 1 / 40, pilot === null ? { steer: 0, drift: false } : autopilot(r, pilot));
    r.events.length = 0;
  }
  return r;
}

test('赛道闭合、弯不太急、不自己压到自己', () => {
  for (const t of TRACKS) {
    const b = buildTrack(t);
    assert.ok(b.length > 600 && b.length < 1600, `${t.name} 长 ${b.length.toFixed(0)}`);
    const sharp = Math.max(...b.curv.map(Math.abs));
    assert.ok(sharp < 1 / 20, `${t.name} 最急的弯半径 ${(1 / sharp).toFixed(0)}`);
    for (let i = 0; i < b.n; i += 2) {
      for (let j = i + 2; j < b.n; j += 2) {
        const apart = Math.min(j - i, b.n - (j - i)) * (b.length / b.n);
        if (apart > 90) assert.ok(Math.hypot(b.x[i] - b.x[j], b.z[i] - b.z[j]) > EDGE * 2 + 2, `${t.name} ${i} 和 ${j} 两段路贴在一起`);
      }
    }
  }
});

test('倒数完才起跑，起跑时玩家在最后', () => {
  const r = createRace();
  update(r, 1, { steer: 0 });
  assert.equal(r.karts[0].v, 0);
  assert.equal(rank(r, r.karts[0]), RACERS);
  assert.equal(new Set(r.karts.map((k) => k.face)).size, RACERS);
});

test('漂移蓄力后松手有喷射', () => {
  const r = createRace();
  r.countdown = 0;
  const me = r.karts[0];
  me.v = SPEEDS.mid.max;
  for (let i = 0; i < 80; i++) { update(r, 1 / 40, { steer: 0.6, drift: true }); me.d = 0; }
  assert.ok(me.charge >= DRIFT.mini);
  update(r, 1 / 40, { steer: 0.6, drift: false });
  assert.ok(me.boost > 0);
});

test('按住加速烧氮气，车更快；松手慢慢回', () => {
  const r = createRace();
  r.countdown = 0;
  const me = r.karts[0];
  me.v = SPEEDS.mid.max;
  for (let i = 0; i < 20; i++) { update(r, 1 / 40, { steer: 0, nitro: true }); me.d = 0; }
  assert.ok(me.v > SPEEDS.mid.max * 1.2);
  assert.ok(me.nitro < NITRO.start);
  for (let i = 0; i < 60; i++) { update(r, 1 / 40, { steer: 0, nitro: true }); me.d = 0; }
  assert.equal(me.nitro < 0.1, true);
  const low = me.nitro;
  for (let i = 0; i < 40; i++) { update(r, 1 / 40, { steer: 0 }); me.d = 0; }
  assert.ok(me.nitro > low);
});

test('护盾挡一次陷阱', () => {
  const r = createRace();
  r.countdown = 0;
  const me = r.karts[0];
  me.item = 'tea';
  assert.ok(use(r, me));
  r.traps.push({ s: me.s, d: me.d, owner: 1, age: 5 });
  update(r, 1 / 40, { steer: 0 });
  assert.equal(me.spin, 0);
  assert.equal(me.shield, 0);
});

for (const t of TRACKS) {
  test(`${t.name}：三档速度都能跑完，会开能拿前三，不打方向垫底`, () => {
    for (const speed of Object.keys(SPEEDS)) {
      const good = run({ track: t.id, speed });
      assert.ok(good.karts[0].finished, `${speed} 没跑完`);
      assert.ok(rank(good, good.karts[0]) <= (speed === 'fast' ? 4 : 3), `${speed} 会开只拿到第 ${rank(good, good.karts[0])}`);
      const lazy = run({ track: t.id, speed }, null);
      assert.ok(!lazy.karts[0].finished || rank(lazy, lazy.karts[0]) >= 5, `${speed} 不打方向也能第 ${rank(lazy, lazy.karts[0])}`);
      assert.ok(Math.abs(good.karts[0].d) <= EDGE && HALF < EDGE);
    }
  });
}

test('点一下方向只挪一点，松手很快回正，按住能打满', () => {
  const r = createRace({ rivals: 0 });
  r.countdown = 0;
  r.shape.curv = r.shape.curv.map(() => 0);
  const me = r.karts[0];
  me.v = 35;
  me.d = 0;
  const steer = (value, seconds) => { for (let i = 0; i < seconds * 60; i++) update(r, 1 / 60, { steer: value }); };
  steer(1, 0.1);
  steer(0, 0.5);
  assert.ok(Math.abs(me.d) < 0.8, `点一下挪了 ${me.d.toFixed(2)} 米`);
  steer(1, 0.4);
  assert.equal(me.steer, 1);
  steer(0, 0.25);
  assert.equal(me.steer, 0);
});
