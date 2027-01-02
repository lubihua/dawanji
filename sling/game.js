// 大弹弓的规则和物理，不碰 DOM，测试里直接跑。
// 对外一律用“像素”：x 向右，h 是离地高度；内部换算成米交给 planck。同样的操作必然得到同样的结果（不用随机数）。

export const S = 50; // 多少像素算 1 米
export const DT = 1 / 60;
export const ANCHOR = { x: 250, h: 150 }; // 弹弓皮兜的位置
export const MAX_PULL = 130;
export const MAX_SPEED = 17.5; // 米每秒
export const WORLD_W = 1600;
const G = 10;

export const SHAPES = { sq: [60, 60], beam: [180, 30], short: [120, 30], brick: [120, 60], barrel: [52, 64] };
export const MATERIALS = {
  bamboo: { hp: 80, density: 1, friction: 0.7, score: 50, drag: 0.55 },
  ice: { hp: 40, density: 0.9, friction: 0.25, score: 40, drag: 0.72 },
  stone: { hp: 260, density: 2.4, friction: 0.8, score: 100, drag: 0.35 },
  barrel: { hp: 14, density: 0.8, friction: 0.6, score: 80, drag: 0.5 },
};
export const FOES = {
  ginger: { r: 26, hp: 14, score: 500 },
  helmet: { r: 28, hp: 55, score: 800 },
  king: { r: 46, hp: 190, score: 3000 },
};
export const BIRDS = {
  plain: { head: '17', name: '普通鸡', tip: '没有花招，瞄准就好', r: 26, density: 4 },
  dash: { head: '08', name: '冲刺鸡', tip: '飞行中点一下：猛地加速', r: 25, density: 4 },
  split: { head: '02', name: '分身鸡', tip: '飞行中点一下：一分为三', r: 24, density: 4 },
  bomb: { head: '07', name: '炸弹鸡', tip: '点一下或撞上后：爆炸', r: 28, density: 4 },
  heavy: { head: '19', name: '大胖鸡', tip: '又大又沉，点一下：泰山压顶', r: 36, density: 5 },
};
export const ITEMS = {
  aim: { name: '瞄准镜', tip: '这一发显示完整弹道' },
  big: { name: '大力丸', tip: '这一发的鸡变大一圈' },
  quake: { name: '地震', tip: '立刻摇一摇对面的房子' },
  extra: { name: '加只鸡', tip: '多一只普通鸡' },
};
/** 第几关为止已经认识的鸡种（含这一关）。 */
export function knownTypes(levels, upto) {
  const seen = new Set(['plain', ...levels.slice(0, upto + 1).flatMap((l) => l.birds)]);
  return Object.keys(BIRDS).filter((t) => seen.has(t));
}
/** 一关里某种鸡最多带几只：普通鸡不限，有本领的最多 2 只（推荐阵容带得多就跟推荐）。 */
export function limitOf(level, type) {
  return type === 'plain' ? level.birds.length : Math.max(2, level.birds.filter((t) => t === type).length);
}
export const defaultLineup = (level) => level.birds.map((type) => ({ type, head: BIRDS[type].head }));
/** 存档里的阵容不合规矩（只数不对、没解锁、超过上限）就退回推荐阵容。 */
export function checkLineup(level, lineup, known) {
  const ok = Array.isArray(lineup) && lineup.length === level.birds.length
    && lineup.every((b) => b && known.includes(b.type) && /^(0[1-9]|1\d|2[0-2])$/.test(b.head))
    && known.every((t) => lineup.filter((b) => b.type === t).length <= limitOf(level, t));
  return ok ? lineup.map((b) => ({ type: b.type, head: b.head })) : defaultLineup(level);
}
const THRESHOLD = 1.5; // 能量低于这个不掉血（米制）

/** 拉弹弓的向量（像素，屏幕方向：dx 向右、dy 向下）换成发射速度（米每秒，y 向上）。 */
export function velocity(dx, dy) {
  const len = Math.hypot(dx, dy);
  if (!len) return { x: 0, y: 0 };
  const k = (Math.min(len, MAX_PULL) / MAX_PULL) * MAX_SPEED / len;
  return { x: -dx * k, y: dy * k };
}

/** 瞄准线上的点（像素坐标 x、h），与真实飞行一致。 */
export function trajectory(dx, dy, steps = 60, every = 4) {
  const v = velocity(dx, dy);
  let x = ANCHOR.x / S;
  let y = ANCHOR.h / S;
  let vy = v.y;
  const out = [];
  for (let i = 1; i <= steps * every; i++) {
    vy -= G * DT; // 和 planck 一样：先改速度再走位置
    x += v.x * DT;
    y += vy * DT;
    if (y < 0) break;
    if (i % every === 0) out.push({ x: x * S, h: y * S });
  }
  return out;
}

export function createGame(planck, level, lineup) {
  const { World, Vec2, Box, Circle, Edge } = planck;
  const world = new World({ gravity: new Vec2(0, -G) });
  const ground = world.createBody();
  ground.createFixture(new Edge(new Vec2(-40, 0), new Vec2(80, 0)), { friction: 0.8 });
  // 石台：固定不动，敌人可以站得高
  for (const [x, h, w, th] of level.ledges || []) {
    ground.createFixture(new Box(w / 2 / S, th / 2 / S, new Vec2(x / S, (h + th / 2) / S), 0), { friction: 0.8 });
  }

  const g = {
    level,
    world,
    state: 'aim', // aim → fly → (aim | won | lost)
    queue: lineup ? lineup.map((b) => ({ ...b })) : defaultLineup(level), // 每只：{ type 本领, head 哪只大湾鸡 }
    blocks: [],
    foes: [],
    birds: [], // 场上的鸡
    score: 0,
    time: 0,
    events: [],
    ledges: level.ledges || [],
    big: false,
    sight: false,
    shots: 0,
  };

  let nextId = 1;
  function add(kind, body, extra) {
    const o = { id: nextId++, kind, body, dead: false, ...extra };
    body.setUserData(o);
    return o;
  }
  for (const [shape, mat, x, h, angle = 0] of level.blocks) {
    const [w, ht] = SHAPES[shape];
    const m = MATERIALS[mat];
    const up = angle ? w : ht; // 竖着放时高度是长边
    const body = world.createBody({ type: 'dynamic', position: new Vec2(x / S, (h + up / 2) / S), angle: angle ? Math.PI / 2 : 0 });
    body.createFixture(new Box(w / 2 / S, ht / 2 / S), { density: m.density, friction: m.friction });
    g.blocks.push(add('block', body, { shape, mat, w, h: ht, hp: m.hp, max: m.hp }));
  }
  for (const [type, x, h] of level.foes) {
    const f = FOES[type];
    const body = world.createBody({ type: 'dynamic', position: new Vec2(x / S, (h + f.r) / S), angularDamping: 2.5 });
    body.createFixture(new Circle(f.r / S), { density: 1, friction: 0.7, restitution: 0.1 });
    g.foes.push(add('foe', body, { type, r: f.r, hp: f.hp, max: f.hp }));
  }

  function hurt(o, energy) {
    if (o.dead || o.kind === 'bird' || energy <= THRESHOLD) return;
    o.hp -= energy - THRESHOLD;
    if (o.hp <= 0) {
      o.dead = true;
      g.doomed.push(o);
    } else if (energy > 4) {
      g.events.push({ type: 'hit', mat: o.mat || 'foe', power: energy, ...at(o.body) });
    }
  }
  g.doomed = [];

  const at = (body) => { const p = body.getPosition(); return { x: p.x * S, h: p.y * S }; };
  g.at = at;

  // 伤害按撞上那一刻的相对速度算：压着不动的不掉血
  world.on('begin-contact', (contact) => {
    const a = contact.getFixtureA().getBody();
    const b = contact.getFixtureB().getBody();
    const wm = contact.getWorldManifold(null);
    if (!wm || !wm.points.length) return;
    const p = wm.points[0];
    const n = wm.normal;
    const va = a.getLinearVelocityFromWorldPoint(p);
    const vb = b.getLinearVelocityFromWorldPoint(p);
    const speed = Math.abs((va.x - vb.x) * n.x + (va.y - vb.y) * n.y);
    if (speed < 1.2) return;
    const ma = a.isDynamic() ? a.getMass() : Infinity;
    const mb = b.isDynamic() ? b.getMass() : Infinity;
    const mu = ma === Infinity ? mb : mb === Infinity ? ma : (ma * mb) / (ma + mb);
    const energy = 0.5 * mu * speed * speed;
    for (const body of [a, b]) {
      const o = body.getUserData();
      if (!o) continue;
      if (o.kind === 'bird') {
        if (!o.touched) { o.touched = g.time || DT; g.events.push({ type: 'thud', ...at(body) }); }
        // 砸到地上或石台上就泄了劲，免得贴地滚过去也能扫平
        if (body === a ? b === ground : a === ground) o.drag = Math.min(o.drag, 0.55);
      } else {
        hurt(o, energy);
        const other = (body === a ? b : a).getUserData();
        // 撞碎东西要掉速，越硬掉得越多
        if (o.dead && other && other.kind === 'bird') other.drag = Math.min(other.drag, MATERIALS[o.mat]?.drag ?? 0.8);
      }
    }
  });
  // 这一下就要碎的东西不该把鸡弹回来
  world.on('pre-solve', (contact) => {
    const a = contact.getFixtureA().getBody().getUserData();
    const b = contact.getFixtureB().getBody().getUserData();
    if ((a && a.dead) || (b && b.dead)) contact.setEnabled(false);
  });

  function blast(x, h, radius, power) {
    g.events.push({ type: 'boom', x, h, r: radius });
    const c = new Vec2(x / S, h / S);
    const R = radius / S;
    for (const o of [...g.blocks, ...g.foes]) {
      if (o.dead) continue;
      const p = o.body.getPosition();
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d > R) continue;
      const k = 1 - d / R / 1.4;
      const dir = d ? { x: (p.x - c.x) / d, y: (p.y - c.y) / d } : { x: 0, y: 1 };
      const m = o.body.getMass();
      o.body.setAwake(true);
      o.body.applyLinearImpulse(new Vec2(dir.x * power * k, (dir.y * 0.8 + 0.4) * power * k), o.body.getWorldCenter(), true);
      hurt(o, power * k * 6 / Math.max(0.8, Math.sqrt(m)));
    }
  }

  function reap() {
    while (g.doomed.length) {
      const o = g.doomed.shift();
      const p = at(o.body);
      const v = o.body.getLinearVelocity();
      world.destroyBody(o.body);
      if (o.kind === 'block') {
        g.blocks.splice(g.blocks.indexOf(o), 1);
        g.score += MATERIALS[o.mat].score;
        g.events.push({ type: 'break', mat: o.mat, w: o.w, h2: o.h, vx: v.x, ...p });
        if (o.mat === 'barrel') blast(p.x, p.h, 190, 14);
      } else {
        g.foes.splice(g.foes.indexOf(o), 1);
        g.score += FOES[o.type].score;
        g.events.push({ type: 'die', foe: o.type, points: FOES[o.type].score, ...p });
      }
    }
  }

  function makeBird(type, head, x, y, vx, vy, scale = 1, clone = false) {
    const t = BIRDS[type];
    const r = t.r * scale;
    const body = world.createBody({ type: 'dynamic', bullet: true, position: new Vec2(x, y), angularDamping: 1.2 });
    body.createFixture(new Circle(r / S), { density: t.density, friction: 0.6, restitution: 0.15 });
    body.setLinearVelocity(new Vec2(vx, vy));
    const bird = add('bird', body, { type, head, r, used: false, touched: 0, born: g.time, clone, still: 0, drag: 1 });
    g.birds.push(bird);
    return bird;
  }

  function removeBird(b) {
    world.destroyBody(b.body);
    g.birds.splice(g.birds.indexOf(b), 1);
  }

  /** 松手。dx、dy 是拉开的向量；拉得太少不算。 */
  g.launch = (dx, dy) => {
    if (g.state !== 'aim' || Math.hypot(dx, dy) < 20 || !g.queue.length) return false;
    const { type, head } = g.queue.shift();
    const v = velocity(dx, dy);
    makeBird(type, head, ANCHOR.x / S, ANCHOR.h / S, v.x, v.y, g.big ? 1.45 : 1);
    g.big = false;
    g.sight = false;
    g.state = 'fly';
    g.fired = g.time;
    g.quiet = 0;
    g.shots++;
    g.events.push({ type: 'launch', bird: type });
    return true;
  };

  function ability(b) {
    if (b.used) return false;
    const v = b.body.getLinearVelocity();
    const p = b.body.getPosition();
    if (b.type === 'dash') {
      const k = Math.max(1.6, 19 / Math.max(1, Math.hypot(v.x, v.y)));
      b.body.setLinearVelocity(new Vec2(v.x * k, v.y * k * 0.6));
    } else if (b.type === 'split') {
      if (b.touched) return false;
      for (const turn of [0.16, -0.16]) {
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        const n = makeBird('split', b.head, p.x, p.y + turn * 4, v.x * c - v.y * s, v.x * s + v.y * c, b.r / BIRDS.split.r, true);
        n.used = true;
      }
    } else if (b.type === 'bomb') {
      blast(p.x * S, p.y * S, 170, 16);
      removeBird(b);
      reap();
    } else if (b.type === 'heavy') {
      if (b.touched) return false;
      b.body.setLinearVelocity(new Vec2(v.x * 0.35, -20));
    } else return false;
    b.used = true;
    g.events.push({ type: 'ability', bird: b.type, x: p.x * S, h: p.y * S });
    return true;
  }

  /** 把排队的第 i 只换到弹弓上。 */
  g.choose = (i) => {
    if (g.state !== 'aim' || !Number.isInteger(i) || i < 1 || i >= g.queue.length) return false;
    g.queue.unshift(...g.queue.splice(i, 1));
    return true;
  };

  /** 飞行中点一下屏幕。 */
  g.tap = () => {
    if (g.state !== 'fly') return false;
    const b = g.birds.find((o) => !o.used && !o.clone && o.type !== 'plain');
    return b ? ability(b) : false;
  };

  /** 用道具。只能在瞄准时用；数量由界面管。 */
  g.useItem = (name) => {
    if (g.state !== 'aim') return false;
    if (name === 'aim') { if (g.sight) return false; g.sight = true; }
    else if (name === 'big') { if (g.big || !g.queue.length) return false; g.big = true; }
    else if (name === 'extra') g.queue.push({ type: 'plain', head: BIRDS.plain.head });
    else if (name === 'quake') {
      g.blocks.concat(g.foes).forEach((o, i) => {
        const m = o.body.getMass();
        o.body.applyLinearImpulse(new Vec2(((i % 2) * 2 - 1) * 2.6 * m, (1.5 + (i % 3)) * m), o.body.getWorldCenter(), true);
      });
      g.state = 'fly';
      g.fired = g.time;
      g.quiet = 0;
      g.events.push({ type: 'quake' });
    } else return false;
    g.events.push({ type: 'item', name });
    return true;
  };

  function finish(state) {
    g.state = state;
    if (state === 'won') {
      g.left = g.queue.length;
      g.score += g.left * 1000;
      g.stars = g.left >= 2 ? 3 : g.left >= 1 ? 2 : 1;
    }
    g.events.push({ type: state });
  }

  g.step = () => {
    if (g.state === 'won' || g.state === 'lost') return;
    g.time += DT;
    world.step(DT, 8, 3);
    reap();
    for (const b of g.birds) {
      if (b.drag === 1) continue;
      const v = b.body.getLinearVelocity();
      b.body.setLinearVelocity(new Vec2(v.x * b.drag, v.y * b.drag));
      b.drag = 1;
    }
    // 掉出场外的算消灭
    for (const o of [...g.foes, ...g.blocks]) {
      const p = o.body.getPosition();
      if (p.x * S > WORLD_W + 200 || p.x < -4) { o.dead = true; g.doomed.push(o); }
    }
    reap();
    for (const b of [...g.birds]) {
      const p = b.body.getPosition();
      const v = b.body.getLinearVelocity();
      const speed = Math.hypot(v.x, v.y);
      if (b.type === 'bomb' && b.touched && !b.used && g.time - b.touched > 0.9) { ability(b); continue; }
      b.still = speed < 0.6 ? b.still + DT : 0;
      if (p.x * S > WORLD_W + 150 || p.x < -4 || b.still > 0.8 || g.time - b.born > 7) {
        g.events.push({ type: 'poof', ...at(b.body) });
        removeBird(b);
      }
    }
    if (g.state !== 'fly') return;
    // 敌人全没了：等一小会儿看清楚再结算
    if (!g.foes.length) {
      g.quiet += DT;
      if (g.quiet > 1.1) finish('won');
      return;
    }
    if (g.birds.length) return;
    const moving = g.blocks.concat(g.foes).some((o) => o.body.isAwake() && o.body.getLinearVelocity().lengthSquared() > 0.09);
    g.quiet = moving ? 0 : g.quiet + DT;
    if (g.quiet > 0.6 || g.time - g.fired > 12) {
      if (g.queue.length) { g.state = 'aim'; g.events.push({ type: 'ready' }); } else finish('lost');
    }
  };

  // 开局先让搭好的房子落稳，这期间不掉血
  for (let i = 0; i < 90; i++) world.step(DT, 8, 3);
  for (const o of g.blocks.concat(g.foes)) {
    o.hp = o.max;
    o.dead = false;
    o.body.setAwake(false);
  }
  g.doomed.length = 0;
  g.events.length = 0;
  return g;
}
