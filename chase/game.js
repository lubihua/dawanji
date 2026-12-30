// 老鹰抓小鸡的规则：只管坐标和数值，不碰页面，方便在 Node 里测试。
export const W = 360;
export const H = 560;
export const SPACING = 30;
const HEN_SPEED = 430;
const CHICK_R = 17;
const EAGLE_R = 24;
export const WING_TIME = 0.8;
export const WING_COOLDOWN = 3.5;
export const RAGE_FULL = 100;
const RAGE = { block: 34, rescue: 34, rice: 10 };

// time 秒；warn 瞄准几秒；speed 俯冲速度；gap 两次俯冲间隔；feint 假动作概率
export const LEVELS = [
  { city: '广州', hint: '挡住红线撞晕老鹰', time: 40, chicks: 6, speed: 270, warn: 1.1, gap: 2.4, feint: 0, noise: 110, homing: 0, lock: 0.25, keep: 3, eagles: 1 },
  { city: '珠海', hint: '小鸡多了，尾巴甩得更开', time: 45, chicks: 8, speed: 310, warn: 0.95, gap: 2.0, feint: 0, noise: 90, homing: 0.8, lock: 0.18, keep: 5, eagles: 1 },
  { city: '佛山', hint: '老鹰会假动作，瞄到一半换目标', time: 50, chicks: 8, speed: 330, warn: 1.0, gap: 1.8, feint: 0.45, noise: 60, homing: 1.3, lock: 0.15, keep: 6, eagles: 1 },
  { city: '深圳', hint: '俯冲更快，留意翅膀冷却', time: 55, chicks: 9, speed: 400, warn: 0.75, gap: 1.4, feint: 0.3, noise: 50, homing: 1.8, lock: 0.12, keep: 7, eagles: 1 },
  { city: '香港', hint: '两只老鹰轮流来', time: 60, chicks: 10, speed: 340, warn: 0.95, gap: 2.2, feint: 0.25, noise: 60, homing: 1.6, lock: 0.12, keep: 8, eagles: 2 },
];

/** 过关至少要保住几只。 */
export const needed = (cfg) => cfg.keep;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createGame({ level = 1, hen = 1, rng = Math.random } = {}) {
  const cfg = LEVELS[level - 1];
  const pool = Array.from({ length: 22 }, (_, i) => i + 1).filter((n) => n !== hen);
  const chicks = Array.from({ length: cfg.chicks }, (_, i) => {
    const [id] = pool.splice(Math.floor(rng() * pool.length), 1);
    const x = W / 2;
    const y = 170 + SPACING * (i + 1);
    return { id, x, y, px: x, py: y };
  });
  return {
    level, cfg, rng, chicks,
    hen: { id: hen, x: W / 2, y: 170, tx: W / 2, ty: 170 },
    eagles: Array.from({ length: cfg.eagles }, (_, i) => ({ x: i ? W - 60 : 60, y: 46, state: 'hover', t: 1.6 + i * 1.8, target: null, carried: null, tx: 0, ty: 0, vx: 0, vy: 1 })),
    items: [],
    nextItem: 6,
    left: cfg.time,
    wings: 0,
    cooldown: 0,
    buffs: { burger: 0, cola: 0 },
    shield: false,
    score: 0,
    blocks: 0,
    combo: 0, // 连续挡住几次，丢一只就清零
    rage: 0, // 怒气，攒满能发威
    gone: [], // 被叼走没追回来的
    rice: [],
    nextRice: 1.5,
    over: null,
    events: [],
  };
}

/** 拖动：鸡妈妈朝这个方向挪。 */
export function push(game, dx, dy) {
  const { hen } = game;
  hen.tx = clamp(hen.tx + dx, 30, W - 30);
  hen.ty = clamp(hen.ty + dy, 110, 390);
}

export function flap(game) {
  if (game.over || game.cooldown > 0) return false;
  game.wings = WING_TIME;
  game.cooldown = WING_COOLDOWN;
  game.events.push({ type: 'flap' });
  return true;
}

const angrier = (game, amount) => {
  const before = game.rage;
  game.rage = Math.min(RAGE_FULL, game.rage + amount);
  if (before < RAGE_FULL && game.rage === RAGE_FULL) game.events.push({ type: 'ready' });
};

/** 发威：所有老鹰震晕，叼着的放下，再找回一只丢掉的小鸡。 */
export function roar(game) {
  if (game.over || game.rage < RAGE_FULL) return false;
  game.rage = 0;
  const back = game.eagles.filter((e) => e.carried).map((e) => { const c = e.carried; e.carried = null; return c; });
  if (game.gone.length) back.push(game.gone.pop());
  for (const c of back) rejoin(game, c);
  for (const e of game.eagles) { e.goal = null; stun(e, 2.5); }
  game.events.push({ type: 'roar', back: back.length });
  return true;
}

/** 小鸡回到队尾。 */
function rejoin(game, c) {
  const tail = game.chicks[game.chicks.length - 1] ?? game.hen;
  c.x = c.px = tail.x;
  c.y = c.py = tail.y + SPACING;
  game.chicks.push(c);
}

/** 鸡妈妈能挡住多大一圈。 */
export const reach = (game) => 28 * (game.buffs.burger > 0 ? 1.6 : 1) + (game.wings > 0 ? 34 : 0);

export const stars = (game) => {
  if (game.over !== 'win') return 0;
  const lost = game.cfg.chicks - game.chicks.length;
  return lost === 0 ? 3 : lost <= game.cfg.chicks / 3 ? 2 : 1;
};

function moveHen(game, dt) {
  const { hen } = game;
  const d = Math.hypot(hen.tx - hen.x, hen.ty - hen.y);
  const max = HEN_SPEED * (game.buffs.cola > 0 ? 1.6 : 1) * dt;
  const k = d > max ? max / d : 1;
  hen.x += (hen.tx - hen.x) * k;
  hen.y += (hen.ty - hen.y) * k;
}

/** 小鸡一个拉着一个：保留惯性，所以队尾会甩起来。 */
function moveChicks(game, dt) {
  for (const c of game.chicks) {
    const vx = (c.x - c.px) * 0.93;
    const vy = (c.y - c.py) * 0.93;
    c.px = c.x;
    c.py = c.y;
    c.x += vx;
    c.y += vy + 420 * dt * dt;
  }
  let ahead = game.hen;
  for (const c of game.chicks) {
    const d = dist(c, ahead);
    if (d > SPACING) {
      c.x = ahead.x + ((c.x - ahead.x) / d) * SPACING;
      c.y = ahead.y + ((c.y - ahead.y) / d) * SPACING;
    }
    c.x = clamp(c.x, 16, W - 16);
    c.y = clamp(c.y, 100, H - 18);
    ahead = c;
  }
}

/** 从队尾三只里挑一只下手。 */
function pickTarget(game, not) {
  const tail = game.chicks.slice(-3).filter((c) => c.id !== not);
  const list = tail.length ? tail : game.chicks;
  return list.length ? list[Math.floor(game.rng() * list.length)].id : null;
}

function fly(eagle, x, y, speed, dt) {
  const d = Math.hypot(x - eagle.x, y - eagle.y);
  if (d < 1) return true;
  eagle.vx = (x - eagle.x) / d;
  eagle.vy = (y - eagle.y) / d;
  const step = Math.min(d, speed * dt);
  eagle.x += eagle.vx * step;
  eagle.y += eagle.vy * step;
  return step >= d;
}

/** 可以下手的位置：上方和左右两侧。 */
const PERCHES = [[40, 46], [110, 46], [180, 46], [250, 46], [320, 46], [28, 190], [28, 300], [28, 420], [332, 190], [332, 300], [332, 420]];

/** 点到线段的距离。 */
function clearance(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const k = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y);
}

/** 挑一个鸡妈妈最不容易挡到的位置；关卡越靠后挑得越准。 */
function pickPerch(game, id) {
  const chick = game.chicks.find((c) => c.id === id);
  let best = null;
  let top = -Infinity;
  for (const [x, y] of PERCHES) {
    const from = { x, y };
    if (dist(from, chick) < 150 || dist(from, game.hen) < 100) continue;
    const score = Math.min(150, clearance(game.hen, from, chick)) + game.rng() * game.cfg.noise;
    if (score > top) { top = score; best = from; }
  }
  return best ?? { x: chick.x < W / 2 ? W - 40 : 40, y: 46 };
}

function stun(eagle, seconds) {
  eagle.state = 'stun';
  eagle.t = seconds;
}

function moveEagle(game, eagle, dt) {
  const { cfg, hen } = game;
  const touching = dist(eagle, hen) < reach(game) + EAGLE_R;
  eagle.t -= dt;
  if (eagle.state === 'hover') {
    // 总想绕到鸡妈妈的另一边
    fly(eagle, clamp(W - hen.x, 40, W - 40), 46, 150, dt);
    const busy = game.eagles.some((e) => e !== eagle && (e.state === 'move' || e.state === 'aim' || e.state === 'dive'));
    if (eagle.t <= 0 && !busy && game.chicks.length) {
      eagle.target = pickTarget(game);
      eagle.goal = pickPerch(game, eagle.target);
      eagle.state = 'move';
    }
    return;
  }
  if (eagle.state === 'move') {
    if (fly(eagle, eagle.goal.x, eagle.goal.y, 420, dt)) {
      eagle.state = 'aim';
      eagle.t = cfg.warn;
      const chick = game.chicks.find((c) => c.id === eagle.target) ?? game.hen;
      eagle.tx = chick.x;
      eagle.ty = chick.y;
      eagle.feint = game.rng() < cfg.feint;
    }
    return;
  }
  if (eagle.state === 'aim') {
    if (eagle.feint && eagle.t < cfg.warn * 0.55) {
      eagle.feint = false;
      eagle.target = pickTarget(game, eagle.target);
      if (eagle.target !== null) eagle.goal = pickPerch(game, eagle.target);
      eagle.t = cfg.warn * 0.7;
      game.events.push({ type: 'feint' });
    }
    if (eagle.goal) fly(eagle, eagle.goal.x, eagle.goal.y, 520, dt);
    let chick = game.chicks.find((c) => c.id === eagle.target);
    if (!chick) { eagle.target = pickTarget(game); chick = game.chicks.find((c) => c.id === eagle.target); }
    if (!chick) { eagle.state = 'hover'; eagle.t = cfg.gap; return; }
    // 最后一小会儿锁定落点，给人躲开的机会
    if (eagle.t > cfg.lock) { eagle.tx = chick.x; eagle.ty = chick.y; }
    if (eagle.t <= 0) {
      const d = Math.hypot(eagle.tx - eagle.x, eagle.ty - eagle.y) || 1;
      eagle.vx = (eagle.tx - eagle.x) / d;
      eagle.vy = (eagle.ty - eagle.y) / d;
      eagle.goal = null;
      eagle.path = d + 70; // 冲过落点再拉起来
      eagle.state = 'dive';
      game.events.push({ type: 'dive' });
    }
    return;
  }
  if (eagle.state === 'dive') {
    // 后面的关卡，老鹰俯冲时还会朝目标修一点方向
    const prey = game.chicks.find((c) => c.id === eagle.target);
    if (prey && cfg.homing) {
      const now = Math.atan2(eagle.vy, eagle.vx);
      let off = Math.atan2(prey.y - eagle.y, prey.x - eagle.x) - now;
      off = Math.atan2(Math.sin(off), Math.cos(off));
      // 目标已经在身后就不追了
      if (Math.abs(off) < 1.2) {
        const next = now + clamp(off, -cfg.homing * dt, cfg.homing * dt);
        eagle.vx = Math.cos(next);
        eagle.vy = Math.sin(next);
      }
    }
    eagle.x += eagle.vx * cfg.speed * dt;
    eagle.y += eagle.vy * cfg.speed * dt;
    eagle.path -= cfg.speed * dt;
    if (dist(eagle, hen) < reach(game) + EAGLE_R) {
      stun(eagle, 1.3);
      game.blocks += 1;
      game.combo += 1;
      const gain = 50 * Math.min(game.combo, 5);
      game.score += gain;
      game.events.push({ type: 'block', x: eagle.x, y: eagle.y, gain, combo: game.combo });
      angrier(game, RAGE.block);
      return;
    }
    const i = game.chicks.findIndex((c) => Math.hypot(c.x - eagle.x, c.y - eagle.y) < CHICK_R + 12);
    if (i >= 0) {
      if (game.shield) {
        game.shield = false;
        stun(eagle, 1.3);
        game.events.push({ type: 'shield', x: eagle.x, y: eagle.y });
        return;
      }
      [eagle.carried] = game.chicks.splice(i, 1);
      game.combo = 0;
      eagle.state = 'carry';
      eagle.goal = null;
      game.events.push({ type: 'grab', x: eagle.x, y: eagle.y });
      return;
    }
    if (eagle.path <= 0 || eagle.x < -20 || eagle.x > W + 20 || eagle.y > H) eagle.state = 'rise';
    return;
  }
  if (eagle.state === 'carry') {
    const side = eagle.x < W / 2 ? 30 : W - 30;
    fly(eagle, side, -50, 135, dt);
    eagle.carried.x = eagle.x;
    eagle.carried.y = eagle.y + 26;
    if (touching) {
      // 追上了：小鸡回到队尾
      rejoin(game, eagle.carried);
      eagle.carried = null;
      stun(eagle, 1.3);
      game.score += 100;
      game.events.push({ type: 'rescue', x: eagle.x, y: eagle.y });
      angrier(game, RAGE.rescue);
      return;
    }
    if (eagle.y <= -40) {
      game.gone.push(eagle.carried);
      eagle.carried = null;
      eagle.state = 'rise';
      game.events.push({ type: 'lost', x: eagle.x, y: 30 });
    }
    return;
  }
  if (eagle.state === 'stun') {
    eagle.y = Math.max(20, eagle.y - 30 * dt);
    if (eagle.t <= 0) eagle.state = 'rise';
    return;
  }
  if (fly(eagle, clamp(eagle.x, 40, W - 40), 46, 230, dt)) {
    eagle.state = 'hover';
    eagle.t = cfg.gap;
  }
}

function moveItems(game, dt) {
  game.nextItem -= dt;
  if (game.nextItem <= 0) {
    game.nextItem = 8;
    const type = ['burger', 'cola', 'snail', 'pill'][Math.floor(game.rng() * 4)];
    game.items.push({ type, x: 40 + game.rng() * (W - 80), y: 130 + game.rng() * 240, ttl: 7 });
  }
  for (const item of game.items) {
    item.ttl -= dt;
    if (dist(item, game.hen) < 34) {
      item.ttl = 0;
      game.score += 20;
      if (item.type === 'pill') game.shield = true;
      else if (item.type === 'snail') { for (const e of game.eagles) if (e.state === 'hover' || e.state === 'move' || e.state === 'aim') { e.goal = null; stun(e, 3); } }
      else game.buffs[item.type] = 6;
      game.events.push({ type: 'power', kind: item.type, x: item.x, y: item.y });
    }
  }
  game.items = game.items.filter((i) => i.ttl > 0);
}

/** 米粒：捡了攒怒气，逼着鸡妈妈挪窝。 */
function moveRice(game, dt) {
  game.nextRice -= dt;
  if (game.nextRice <= 0 && game.rice.length < 3) {
    game.nextRice = 2.2;
    game.rice.push({ x: 36 + game.rng() * (W - 72), y: 115 + game.rng() * 270, ttl: 7 });
  }
  for (const r of game.rice) {
    r.ttl -= dt;
    if (dist(r, game.hen) < 32) {
      r.ttl = 0;
      game.score += 10;
      game.events.push({ type: 'rice', x: r.x, y: r.y });
      angrier(game, RAGE.rice);
    }
  }
  game.rice = game.rice.filter((r) => r.ttl > 0);
}

export function tick(game, dt) {
  if (game.over) return;
  game.left = Math.max(0, game.left - dt);
  game.wings = Math.max(0, game.wings - dt);
  game.cooldown = Math.max(0, game.cooldown - dt);
  for (const k of Object.keys(game.buffs)) game.buffs[k] = Math.max(0, game.buffs[k] - dt);
  moveHen(game, dt);
  moveChicks(game, dt);
  for (const eagle of game.eagles) moveEagle(game, eagle, dt);
  moveItems(game, dt);
  moveRice(game, dt);
  const need = needed(game.cfg);
  if (game.chicks.length < need && !game.eagles.some((e) => e.carried)) game.over = 'lose';
  else if (!game.left) {
    game.over = game.chicks.length >= need ? 'win' : 'lose';
    if (game.over === 'win') game.score += game.chicks.length * 100;
  }
  if (game.over) game.events.push({ type: game.over });
}
