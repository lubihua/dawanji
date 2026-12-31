import test from 'node:test';
import assert from 'node:assert/strict';
import { createShift, start, tap, tapTray, update, progress, stars } from '../game.js';
import { LEVELS, DISHES, UPGRADES } from '../levels.js';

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

test('每一关：不升级能过关，升满级能拿三星', () => {
  const report = [];
  LEVELS.forEach((_, n) => {
    const plain = play(createShift(n));
    const rich = play(createShift(n, max));
    report.push(`${n + 1}: ${stars(plain)}★ ${plain.coins}/${plain.goals} 走${plain.lost} | ${stars(rich)}★ ${rich.coins} 走${rich.lost}`);
    assert.ok(plain.done && rich.done);
  });
  console.log(report.join('\n'));
  LEVELS.forEach((_, n) => {
    assert.ok(stars(play(createShift(n))) >= 1, `第 ${n + 1} 关不升级过不了`);
    assert.equal(stars(play(createShift(n, max))), 3, `第 ${n + 1} 关升满拿不到三星`);
  });
});

test('手慢一倍的玩家，前几关也能过', () => {
  for (let n = 0; n < 5; n++) assert.ok(stars(play(createShift(n), 1.3)) >= 1, `第 ${n + 1} 关`);
});
