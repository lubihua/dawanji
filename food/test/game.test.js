import test from 'node:test';
import assert from 'node:assert/strict';
import { createShift, start, tap, tapTray, update, progress, stars, useSkill, taskOf, taskReward, guestList, SKILL_NEED } from '../game.js';
import { LEVELS, DISHES, UPGRADES, CITIES, tipOf, costOf } from '../levels.js';

/** 一个手不算快的玩家：每 0.6 秒点一下。 */
function play(shift, every = 0.6) {
  let wait = 0;
  for (let n = 0; n < 40000 && !shift.done; n++) {
    update(shift, 0.05);
    if ((wait -= 0.05) > 0) continue;
    wait = every;
    const need = {};
    for (const g of shift.seats) if (g && !g.leaving) for (const d of g.need) need[d] = (need[d] || 0) + 1;
    // 先端保温台和锅里做好、有人要的
    const t = shift.tray.findIndex((d) => d && need[d]);
    if (t >= 0) { tapTray(shift, t); continue; }
    const ready = ['steam', 'roll', 'tea'].flatMap((s) => shift[s].map((f, i) => ({ s, i, f }))).filter((x) => x.f);
    const hit = ready.find((x) => progress(shift, x.f).state === 'burnt' || (progress(shift, x.f).state === 'ready' && (need[x.f.dish] || shift.tray.includes(null) && progress(shift, x.f).k > 0.5)));
    if (hit) { tap(shift, hit.s, hit.i); continue; }
    const cooking = { ...Object.fromEntries(Object.keys(DISHES).map((d) => [d, 0])) };
    for (const x of ready) cooking[x.f.dish]++;
    for (const d of shift.tray) if (d) cooking[d]++;
    const short = shift.seats.filter((g) => g && !g.leaving).sort((a, b) => a.left - b.left).flatMap((g) => g.need).find((d) => (need[d] || 0) > cooking[d] && shift[DISHES[d].station].includes(null));
    if (short) start(shift, short);
  }
  return shift;
}
const max = Object.fromEntries(UPGRADES.map((u) => [u.id, u.values.length - 1]));

test('什么都不做：客人走光，零星', () => {
  const s = createShift(0);
  for (let n = 0; n < 4000 && !s.done; n++) update(s, 0.05);
  assert.equal(s.done, true);
  assert.equal(stars(s), 0);
  assert.equal(s.lost, LEVELS[0].guests);
});

test('蒸好能端给客人，放久了糊掉', () => {
  const s = createShift(0);
  update(s, 1);
  assert.ok(start(s, 'hargow'));
  assert.deepEqual(tap(s, 'steam', 0), []);
  update(s, 5.1);
  assert.equal(progress(s, s.steam[0]).state, 'ready');
  assert.ok(tap(s, 'steam', 0).some((e) => e.type === 'happy'));
  assert.ok(s.coins > 12);
  start(s, 'hargow');
  update(s, 20);
  assert.equal(progress(s, s.steam[0]).state, 'burnt');
  assert.equal(tap(s, 'steam', 0)[0].type, 'trash');
});

for (const city of CITIES) {
  test(`${city.name}每一关：不升级能过关，升满级能拿三星`, () => {
    LEVELS.forEach((_, n) => {
      assert.ok(stars(play(createShift(n, {}, city.id))) >= 1, `第 ${n + 1} 关不升级过不了`);
      assert.equal(stars(play(createShift(n, max, city.id))), 3, `第 ${n + 1} 关升满拿不到三星`);
      assert.ok(!tipOf(city, n).includes('{'), '提示里有没换掉的占位');
    });
  });
}

test('手慢一倍的玩家，前几关也能过', () => {
  for (const { id, name } of CITIES) {
    for (let n = 0; n < 5; n++) assert.ok(stars(play(createShift(n, {}, id), 1.3)) >= 1, `${name}第 ${n + 1} 关`);
  }
});

test('同时在店里的客人不重样，也不和厨师撞脸', () => {
  for (const { id } of CITIES) {
    for (let chef = 1; chef <= 22; chef += 7) {
      const s = createShift(9, {}, id, chef);
      for (let n = 0; n < 40000 && !s.done; n++) {
        update(s, 0.1);
        const faces = s.seats.filter(Boolean).map((g) => g.face);
        assert.equal(new Set(faces).size, faces.length);
        assert.ok(!faces.includes(chef));
        assert.ok(faces.every((f) => f >= 1 && f <= 22));
      }
    }
  }
});

test('满级后还能接着升：价钱越来越贵，效果越来越好，满级以内和原来一样', () => {
  for (const u of UPGRADES) {
    u.cost.forEach((c, i) => assert.equal(costOf(u, i), c));
    for (let have = u.cost.length; have < 20; have++) assert.ok(costOf(u, have) > costOf(u, have - 1), `${u.name} 第 ${have} 级`);
  }
  const top = createShift(0, max);
  const more = createShift(0, Object.fromEntries(UPGRADES.map((u) => [u.id, u.cost.length + 5])));
  assert.deepEqual([top.up.fire, top.up.food, top.up.decor, top.up.burn, top.up.tip], [0.72, 1.3, 1.3, 1, 1]);
  assert.ok(more.up.fire < top.up.fire && more.up.food > top.up.food && more.up.decor > top.up.decor && more.up.burn > 1 && more.up.tip > 1);
  assert.equal(more.steam.length, top.steam.length);
  assert.equal(more.tray.length, top.tray.length);
  assert.ok(createShift(0, { fire: 999 }).up.fire > 0.3);
});

test('贵客从第 3 关起上门，第 7 关起还有王子，付得多等得短', () => {
  assert.deepEqual(guestList(1).filter((g) => g.vip), []);
  assert.deepEqual(guestList(2).filter((g) => g.vip).map((g) => g.vip), [2]);
  const late = guestList(9).filter((g) => g.vip);
  assert.deepEqual(late.map((g) => g.vip), [2, 3]);
  assert.equal(late[1].face, 22);
});

test('原来的 10 关不变，后面 5 关是挑战关', () => {
  assert.equal(LEVELS.length, 15);
  assert.ok(LEVELS.slice(0, 10).every((l) => !l.kind));
  assert.deepEqual(LEVELS.slice(10).map((l) => l.kind), ['rush', 'vip', 'hurry', 'feast', 'final']);
  assert.ok(guestList(13).slice(2).every((g) => g.order.length === 3));
  assert.ok(guestList(11).filter((g) => g.vip).length >= 5);
  assert.equal(guestList(14).filter((g) => g.vip === 3).length, 2);
});

test('绝招充满才能用：锅里全熟、客人耐心回满', () => {
  const s = createShift(0);
  update(s, 1);
  start(s, 'hargow');
  assert.deepEqual(useSkill(s), []);
  s.charge = SKILL_NEED;
  s.seats[0].left = 2;
  assert.equal(useSkill(s)[0].type, 'skill');
  assert.equal(progress(s, s.steam[0]).state, 'ready');
  assert.equal(s.seats[0].left, s.seats[0].patience);
  assert.equal(s.charge, 0);
});

test('每关都有任务和奖金；手脚快的玩家多数任务做得到', () => {
  let done = 0;
  let all = 0;
  for (const city of CITIES) {
    LEVELS.forEach((_, n) => {
      const s = play(createShift(n, max, city.id));
      assert.ok(taskOf(s).text && taskReward(s) > 0);
      done += taskOf(s).ok(s);
      all++;
    });
  }
  assert.ok(done / all > 0.6, `只完成了 ${done}/${all}`);
});
