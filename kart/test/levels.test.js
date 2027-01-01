import test from 'node:test';
import assert from 'node:assert/strict';
import { createRace, update, use, RACERS } from '../game.js';
import { LEVELS, SKINS, raceOptions, judge, unlocked, totalStars, goalText, bonusText } from '../levels.js';
import { TRACKS } from '../tracks.js';
import { sample } from '../track.js';

/** 会开车的玩家：走内线、漂移、直道喷氮气、有道具就用；蛋挞关去够蛋挞。 */
function play(level, seed) {
  const r = createRace({ ...raceOptions(level), seed });
  for (let i = 0; i < 20000 && !r.over; i++) {
    const me = r.karts[0];
    const look = sample(r.shape, me.s + 16);
    let want = Math.max(-4.5, Math.min(4.5, look.curv * 130));
    if (level.type === 'tarts') {
      const t = r.tarts.find((t) => t.wait <= 0 && (((t.s - me.s) % r.shape.length) + r.shape.length) % r.shape.length < 30);
      if (t) want = t.d;
    }
    const steer = Math.max(-1, Math.min(1, (want - me.d) * 0.4 + sample(r.shape, me.s + 4).curv * 28));
    if (me.item && me.roll <= 0) use(r, me);
    const bend = Math.abs(look.curv);
    update(r, 1 / 40, { steer, drift: bend > (level.type === 'drift' ? 0.01 : 0.016) && Math.abs(steer) > 0.3, nitro: bend < 0.008 });
    r.events.length = 0;
  }
  return r;
}

test('十二关：六条赛道各两关，对手按关卡类型配', () => {
  assert.equal(LEVELS.length, 12);
  for (const t of TRACKS) assert.equal(LEVELS.filter((l) => l.track === t.id).length, 2, t.name);
  for (const level of LEVELS) {
    const r = createRace(raceOptions(level));
    const want = level.type === 'time' ? 1 : level.type === 'boss' ? 2 : RACERS;
    assert.equal(r.karts.length, want, `第 ${level.id} 关`);
    assert.ok(goalText(level) && level.bonus.every((b) => bonusText(b)));
  }
  assert.equal(createRace(raceOptions(LEVELS[11])).karts[1].face, 0);
});

test('过一关开下一关，车身按星星解锁，满星解不完不了', () => {
  assert.ok(unlocked({}, 1) && !unlocked({}, 2) && unlocked({ 1: 1 }, 2) && !unlocked({ 1: 1 }, 3));
  assert.equal(totalStars({ 1: 3, 2: 2, 99: 9 }), 5);
  assert.equal(SKINS[0].need, 0);
  assert.ok(SKINS.every((s, i) => !i || s.need > SKINS[i - 1].need));
  assert.ok(SKINS.at(-1).need <= LEVELS.length * 3);
});

test('没冲线不算过关，没过关不给加分星', () => {
  const r = createRace(raceOptions(LEVELS[0]));
  const result = judge(LEVELS[0], r);
  assert.equal(result.passed, false);
  assert.equal(result.stars, 0);
});

test('姜丝大王领先时会往后撒姜丝', () => {
  const r = createRace(raceOptions(LEVELS[11]));
  r.countdown = 0;
  r.karts[1].s = r.karts[0].s + 30;
  r.karts[1].drop = 0;
  update(r, 1 / 40, { steer: 0 });
  assert.ok(r.traps.some((t) => t.owner === 1));
});

for (const level of LEVELS) {
  test(`第 ${level.id} 关能过`, () => {
    const results = [1, 2, 3, 4, 5, 6].map((n) => judge(level, play(level, n * 977)));
    const passes = results.filter((x) => x.passed).length;
    assert.ok(passes >= (level.id > 10 ? 2 : 5), `6 局只过了 ${passes} 局`);
  });
}
