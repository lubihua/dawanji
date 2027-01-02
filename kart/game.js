// 一场比赛的逻辑，不碰页面。每辆车用“沿赛道走了多远 s”和“偏离中线 d（右为正）”来记。
import { HALF, EDGE, LAPS, trackOf } from './tracks.js?v=a6fbef1cfc';
import { buildTrack, sample } from './track.js?v=a6fbef1cfc';

export const RACERS = 6;
export const SPEEDS = { slow: { name: '慢', max: 27 }, mid: { name: '中', max: 35 }, fast: { name: '快', max: 43 } };
export const ITEMS = {
  tart: { name: '蛋挞冲刺' },
  ginger: { name: '姜丝陷阱' },
  tea: { name: '凉茶护盾' },
  dumpling: { name: '虾饺飞弹' },
  zap: { name: '无双雷' },
};
export const DRIFT = { mini: 0.7, big: 1.7 }; // 漂移蓄力几秒出小喷 / 大喷
// 氮气：按住加速键烧掉；平时慢慢回，漂移和吃蛋挞回得快（都按满槽为 1）
export const NITRO = { start: 0.4, burn: 0.4, idle: 0.05, drift: 0.22, coin: 0.08 };

// 玩家的操控手感（电脑车不用）：打方向是渐渐加上去的，点一下只挪一点；松手和反打要快，车才不飘
export const HANDLING = { build: 3.6, release: 18, side: 11.2, drift: 9.6, driftSteer: 6.9, fling: 0.3 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * rivals：几个对手（限时赛 0 个，终极对决 1 个）。ai：对手实力。boss：对手是姜丝大王。
 */
export function createRace({ track = 'gz', speed = 'mid', face = 1, seed = 7, laps = LAPS, rivals = RACERS - 1, ai = { base: 0.86, range: 0.13, nitro: true }, boss = false } = {}) {
  const info = trackOf(track);
  const shape = buildTrack(info);
  let state = seed;
  const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
  const faces = [face];
  if (boss) faces.push(0); // 0 号是姜丝大王
  while (faces.length < rivals + 1) {
    const next = 1 + Math.floor(random() * 22);
    if (!faces.includes(next)) faces.push(next);
  }
  const karts = faces.map((f, i) => {
    // 起跑格：玩家排在最后一排，一路超上去才过瘾
    const slot = i === 0 ? rivals : i - 1;
    return {
      i, face: f, ai: i > 0,
      s: -6 - slot * 3, d: slot % 2 ? 3 : -3,
      v: 0, steer: 0, drift: 0, charge: 0, boost: 0, spin: 0, safe: 0, shield: 0, slow: 0, coins: 0,
      item: null, roll: 0, think: 0, nitro: NITRO.start, burning: false, walled: 0, drop: 5, finished: 0, lap: 0,
      line: (random() - 0.5) * 5, skill: ai.base + (i / RACERS) * ai.range,
    };
  });
  const L = shape.length;
  const row = (at, type) => [-4, 0, 4].map((d) => ({ s: at * L, d, wait: 0, type }));
  const tarts = [];
  for (let k = 0; k < 10; k++) {
    const at = (0.06 + k * 0.095) * L;
    const d = ((k * 7) % 9) - 4;
    for (let j = 0; j < 3; j++) tarts.push({ s: at + j * 4, d, wait: 0 });
  }
  return {
    track: info.id, shape, laps, speed, karts, random,
    time: 0,
    countdown: 3.6,
    boxes: [...row(0.18, 'box'), ...row(0.47, 'box'), ...row(0.76, 'box')],
    pads: [{ s: 0.33 * L, d: -2 }, { s: 0.62 * L, d: 2.5 }, { s: 0.9 * L, d: 0 }],
    tarts, traps: [], shots: [], events: [], over: false, boss, aiNitro: ai.nitro,
    stats: { coins: 0, turbos: 0, walls: 0, hits: 0 },
  };
}

export const topSpeed = (r) => SPEEDS[r.speed].max;
/** 现在第几名（1 起）。 */
export function rank(r, kart) {
  const score = (k) => (k.finished ? 1e9 - k.finished : k.s);
  return 1 + r.karts.filter((o) => o !== kart && score(o) > score(kart)).length;
}
export const standings = (r) => [...r.karts].sort((a, b) => rank(r, a) - rank(r, b));

// 同一圈里前后差多远（正数表示 b 在 a 前面）
const ahead = (r, a, b) => {
  const L = r.shape.length;
  return ((((b - a) % L) + L * 1.5) % L) - L / 2;
};

function hit(r, k, why) {
  if (k.safe > 0 || k.finished) return;
  if (k.shield > 0) { k.shield = 0; k.safe = 1; r.events.push({ type: 'block', kart: k.i }); return; }
  if (!k.i) r.stats.hits++;
  k.spin = 1.1;
  k.safe = 2.2;
  k.v *= 0.35;
  k.boost = 0;
  k.drift = 0;
  k.charge = 0;
  k.coins = Math.max(0, k.coins - 3);
  r.events.push({ type: 'hit', kart: k.i, why });
}

function rollItem(r, k) {
  const place = rank(r, k);
  // 名次越靠后拿到的越厉害
  const pool = place <= 2 ? ['ginger', 'ginger', 'tea', 'tart'] : place <= 4 ? ['tart', 'tart', 'dumpling', 'tea', 'ginger'] : ['tart', 'tart', 'dumpling', 'dumpling', 'zap'];
  return pool[Math.floor(r.random() * pool.length)];
}

export function use(r, k) {
  const item = k.item;
  if (!item || k.roll > 0 || k.spin > 0 || r.countdown > 0 || k.finished) return false;
  k.item = null;
  if (item === 'tart') k.boost = Math.max(k.boost, 1.6);
  else if (item === 'tea') k.shield = 8;
  else if (item === 'ginger') r.traps.push({ s: k.s - 4, d: k.d, owner: k.i, age: 0 });
  else if (item === 'dumpling') r.shots.push({ s: k.s + 3, d: k.d, owner: k.i, age: 0 });
  else {
    for (const o of r.karts) {
      if (o === k || o.finished) continue;
      if (o.shield > 0) { o.shield = 0; continue; }
      o.slow = 3;
      o.coins = Math.max(0, o.coins - 2);
    }
  }
  r.events.push({ type: 'use', kart: k.i, item });
  return true;
}

/** 电脑的方向盘：走内线、躲陷阱、捡道具。 */
function think(r, k, dt) {
  const look = sample(r.shape, k.s + 18);
  let want = clamp(look.curv * 130, -4.5, 4.5) + k.line;
  for (const t of r.traps) {
    const gap = ahead(r, k.s, t.s);
    if (gap > 0 && gap < 22 && Math.abs(t.d - want) < 2.4) want = t.d > 0 ? t.d - 3.5 : t.d + 3.5;
  }
  want = clamp(want, -HALF + 1.2, HALF - 1.2);
  const steer = clamp((want - k.d) * 0.4 + sample(r.shape, k.s + 4).curv * 24, -1, 1);
  const bend = Math.abs(look.curv);
  const drift = bend > 0.018 && Math.abs(steer) > 0.35;
  if (k.item && k.roll <= 0) {
    if ((k.think -= dt) <= 0) { use(r, k); k.think = 0.8 + r.random() * 2.5; }
  }
  if (k.nitro > 0.9 && bend < 0.008) k.burning = true;
  if (k.nitro < 0.4 || bend > 0.02) k.burning = false;
  return { steer, drift, nitro: r.aiNitro && k.burning };
}

function drive(r, k, input, dt) {
  const max = topSpeed(r);
  const now = sample(r.shape, k.s);
  k.spin = Math.max(0, k.spin - dt);
  k.safe = Math.max(0, k.safe - dt);
  k.shield = Math.max(0, k.shield - dt);
  k.slow = Math.max(0, k.slow - dt);
  k.roll = Math.max(0, k.roll - dt);
  k.walled = Math.max(0, k.walled - dt);
  const steer = k.spin > 0 ? 0 : clamp(input.steer, -1, 1);
  if (k.ai) k.steer += (steer - k.steer) * Math.min(1, dt * 12);
  else if (steer * k.steer >= 0 && Math.abs(steer) > Math.abs(k.steer)) {
    k.steer += Math.sign(steer - k.steer) * Math.min(Math.abs(steer - k.steer), HANDLING.build * dt);
  } else {
    // 反打时先快速回到中间，再从中间慢慢加
    const to = steer * k.steer < 0 ? 0 : steer;
    k.steer += (to - k.steer) * Math.min(1, dt * HANDLING.release);
    if (Math.abs(k.steer - to) < 0.02) k.steer = to;
  }

  // 漂移：按住漂移键再打方向，蓄力够了松手喷射
  if (k.drift) {
    if (!input.drift || k.spin > 0 || k.v < max * 0.4) {
      if (input.drift === false && k.spin <= 0 && k.charge >= DRIFT.mini) {
        k.boost = Math.max(k.boost, k.charge >= DRIFT.big ? 1.5 : 0.8);
        if (!k.i) r.stats.turbos++;
        r.events.push({ type: 'turbo', kart: k.i, big: k.charge >= DRIFT.big });
      }
      k.drift = 0;
      k.charge = 0;
    } else k.charge += dt * (0.7 + 0.5 * Math.max(0, steer * k.drift));
  } else if (input.drift && Math.abs(steer) > 0.25 && k.v > max * 0.45 && k.spin <= 0) {
    k.drift = Math.sign(steer);
    r.events.push({ type: 'drift', kart: k.i });
  }

  // 氮气
  const burning = !!input.nitro && k.spin <= 0 && k.nitro > (k.nitroOn ? 0 : 0.08);
  if (burning) {
    if (!k.nitroOn) r.events.push({ type: 'nitro', kart: k.i });
    k.nitro = Math.max(0, k.nitro - NITRO.burn * dt);
    k.boost = Math.max(k.boost, 0.12);
  } else k.nitro = Math.min(1, k.nitro + (k.drift ? NITRO.drift : NITRO.idle) * dt);
  k.nitroOn = burning && k.nitro > 0;

  // 速度
  const off = Math.abs(k.d) > HALF + 0.4;
  let cap = max * (1 + k.coins * 0.008);
  if (k.ai) {
    // 落后的电脑跑快一点，领先的收一点，比赛一直有来有回
    const gap = r.karts[0].s - k.s;
    cap *= k.skill * clamp(1 + gap * 0.001, 0.92, 1.05);
  }
  if (k.boost > 0) cap *= 1.34;
  else if (off) cap *= 0.55;
  if (k.slow > 0) cap *= 0.62;
  if (k.spin > 0) cap = max * 0.25;
  k.boost = Math.max(0, k.boost - dt);
  const push = k.boost > 0 ? 48 : k.v < cap ? 15 : 24;
  k.v = k.v < cap ? Math.min(cap, k.v + push * dt) : Math.max(cap, k.v - push * dt);

  // 左右：打方向往两边走，弯道把车往外甩
  const ratio = clamp(k.v / max, 0, 1.3);
  let side = k.steer * (k.ai ? 13 : HANDLING.side) * Math.min(1, ratio * 1.6);
  if (k.drift) side = (k.drift * (k.ai ? 11 : HANDLING.drift) + k.steer * (k.ai ? 8 : HANDLING.driftSteer)) * Math.min(1, ratio);
  const fling = k.v * k.v * now.curv * (k.ai ? 0.36 * 0.7 : HANDLING.fling);
  k.d += (side - fling) * dt;
  if (Math.abs(k.d) > EDGE) {
    k.d = Math.sign(k.d) * EDGE;
    if (k.v > max * 0.45) {
      k.v = max * 0.45;
      r.events.push({ type: 'wall', kart: k.i });
      // 贴着墙蹭算一次
      if (!k.i && k.walled <= 0) r.stats.walls++;
      k.walled = 1.5;
    }
  }
  // 走内线路程短
  k.s += (k.v * dt) / clamp(1 - now.curv * k.d, 0.65, 1.35);
}

function pickups(r, k, dt) {
  const close = (o, reach, wide) => Math.abs(ahead(r, k.s, o.s)) < reach && Math.abs(o.d - k.d) < wide;
  for (const box of r.boxes) {
    if (box.wait > 0 || !close(box, 2, 2)) continue;
    box.wait = 2.5;
    r.events.push({ type: 'box', kart: k.i, s: box.s, d: box.d });
    if (!k.item) { k.item = rollItem(r, k); k.roll = k.ai ? 0.3 : 1; k.think = 0.5 + r.random() * 2; }
  }
  for (const t of r.tarts) {
    if (t.wait > 0 || !close(t, 1.8, 1.7)) continue;
    t.wait = 6;
    if (k.coins < 10) k.coins++;
    if (!k.i) r.stats.coins++;
    k.nitro = Math.min(1, k.nitro + NITRO.coin);
    r.events.push({ type: 'coin', kart: k.i, s: t.s, d: t.d });
  }
  for (const pad of r.pads) {
    if (close(pad, 3, 2.6) && k.boost < 0.5) { k.boost = 1; r.events.push({ type: 'pad', kart: k.i }); }
  }
  for (const trap of r.traps) {
    if (trap.gone || (trap.owner === k.i && trap.age < 1) || !close(trap, 1.6, 1.8)) continue;
    trap.gone = true;
    hit(r, k, 'ginger');
  }
}

export function update(r, dt, input = { steer: 0, drift: false }) {
  if (r.countdown > 0) {
    const before = Math.ceil(r.countdown);
    r.countdown -= dt;
    const after = Math.ceil(r.countdown);
    if (after !== before && after <= 3) r.events.push({ type: 'count', n: Math.max(0, after) });
    return;
  }
  r.time += dt;
  const L = r.shape.length;
  for (const k of r.karts) {
    drive(r, k, k.ai || k.finished ? think(r, k, dt) : input, dt);
    pickups(r, k, dt);
    // 姜丝大王跑在前面时，隔一会儿往后撒姜丝
    if (r.boss && k.i === 1 && !k.finished && (k.drop -= dt) <= 0) {
      const gap = ahead(r, r.karts[0].s, k.s);
      if (gap > 6 && gap < 90) r.traps.push({ s: k.s - 4, d: k.d, owner: k.i, age: 0 });
      k.drop = 4.5;
    }
    const lap = Math.floor(k.s / L);
    if (lap > k.lap && !k.finished) {
      k.lap = lap;
      if (lap >= r.laps) {
        k.finished = r.time;
        r.events.push({ type: 'finish', kart: k.i });
      } else r.events.push({ type: 'lap', kart: k.i, lap });
    }
  }
  // 车碰车：挤开
  for (let i = 0; i < r.karts.length; i++) {
    for (let j = i + 1; j < r.karts.length; j++) {
      const a = r.karts[i];
      const b = r.karts[j];
      const gap = ahead(r, a.s, b.s);
      const side = b.d - a.d;
      if (Math.abs(gap) > 2.4 || Math.abs(side) > 1.9) continue;
      const push = (1.9 - Math.abs(side)) * 0.5 * (side >= 0 ? 1 : -1);
      a.d -= push;
      b.d += push;
      // 后面的车顶上来会慢一点
      if (gap > 0.5) a.v *= 0.995;
      else if (gap < -0.5) b.v *= 0.995;
    }
  }
  for (const shot of r.shots) {
    shot.age += dt;
    shot.s += (topSpeed(r) * 1.7) * dt;
    let target = null;
    for (const k of r.karts) {
      if (k.i === shot.owner || k.finished) continue;
      const gap = ahead(r, shot.s, k.s);
      if (gap > -2 && gap < 60 && (!target || gap < target.gap)) target = { k, gap };
    }
    if (target) {
      shot.d += clamp(target.k.d - shot.d, -14 * dt, 14 * dt);
      if (Math.abs(target.gap) < 2 && Math.abs(target.k.d - shot.d) < 2) { hit(r, target.k, 'dumpling'); shot.gone = true; }
    }
    if (shot.age > 4) shot.gone = true;
  }
  for (const trap of r.traps) { trap.age += dt; if (trap.age > 40) trap.gone = true; }
  r.shots = r.shots.filter((s) => !s.gone);
  r.traps = r.traps.filter((t) => !t.gone);
  for (const list of [r.boxes, r.tarts]) for (const item of list) item.wait = Math.max(0, item.wait - dt);
  if (r.karts[0].finished) r.over = true;
}

export const stars = (r) => (!r.karts[0].finished ? 0 : Math.max(0, 4 - rank(r, r.karts[0])));
