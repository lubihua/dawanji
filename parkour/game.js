// 城市跑酷的规则：赛道生成、跑跳蹲、碰撞、道具。不碰页面，方便测试。距离单位是米。
export const LANE_SPEED = 10; // 换道：每秒几条道
export const JUMP_TIME = 0.7;
export const SLIDE_TIME = 0.65;
export const JUMP_HEIGHT = 1.8;
export const MAX_LIVES = 3;

// gap 是两排障碍之间至少隔几秒；density 是旁边车道放东西的概率
export const LEVELS = [
  { city: '广州', length: 450, speed: 13, gap: 1.45, density: 0.45, types: ['low', 'car'], len: 3, hint: '认识路障和公交车：跳过去，或者换道' },
  { city: '珠海', length: 600, speed: 14, gap: 1.3, density: 0.55, types: ['low', 'car', 'high'], len: 3, hint: '新增限高横幅：下滑蹲过去' },
  { city: '佛山', length: 750, speed: 15.5, gap: 1.18, density: 0.62, types: ['low', 'car', 'high'], len: 7, hint: '长车变多，早点换道' },
  { city: '深圳', length: 900, speed: 17, gap: 1.05, density: 0.7, types: ['low', 'car', 'high'], len: 7, hint: '夜跑提速，反应要快' },
  { city: '香港', length: 1100, speed: 18.5, gap: 0.95, density: 0.78, types: ['low', 'car', 'high'], len: 9, hint: '最后一关：又长又快' },
];
export const ITEMS = ['potato', 'pill', 'cola', 'burger'];

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 生成赛道。每一排都留着一条“安全路线”：相邻两排最多横移一条道，路线上只放能跳能蹲的东西。 */
export function buildTrack(cfg, rand) {
  const rows = [];
  const tarts = [];
  const items = [];
  const pick = (list) => list[Math.floor(rand() * list.length)];
  let path = 0;
  let z = 36;
  let n = 0;
  while (z < cfg.length - 25) {
    const step = cfg.speed * (cfg.gap + rand() * 0.35);
    const from = path;
    path = Math.max(-1, Math.min(1, path + Math.floor(rand() * 3) - 1));
    const obstacles = [];
    const length = (type) => (type === 'car' ? Math.min(cfg.len, 2.5 + rand() * cfg.len, step * 0.45) : 0.6);
    const add = (lane, type) => obstacles.push({ lane, type, z, len: length(type), hit: false });
    const soft = cfg.types.filter((t) => t !== 'car');
    if (rand() < 0.5) add(path, pick(soft));
    const others = [-1, 0, 1].filter((lane) => lane !== path);
    for (const lane of others) if (rand() < cfg.density) add(lane, pick(cfg.types));
    if (!obstacles.length) add(pick(others), 'car');
    rows.push({ z, path, obstacles });
    // 两排之间：蛋挞沿着安全路线走，偶尔换成道具
    const start = z - step * 0.55;
    if (n % 6 === 4) items.push({ lane: path, z: start + 4, type: ITEMS[Math.floor(n / 6) % ITEMS.length], taken: false });
    else if (from === path || n % 2) for (let i = 0; i < 4; i++) tarts.push({ lane: path, z: start + i * 1.8, y: 0, taken: false });
    z += step;
    n += 1;
  }
  return { rows, tarts, items };
}

export function createGame({ level = 1, seed = Date.now() } = {}) {
  const cfg = LEVELS[level - 1];
  return {
    level, cfg, ...buildTrack(cfg, random(seed)),
    d: 0, lane: 0, x: 0, air: 0, slide: 0, time: 0,
    lives: MAX_LIVES, hits: 0, safe: 0, shield: false, magnet: 0, rush: 0,
    score: 0, eaten: 0, over: null, events: [],
  };
}

export const height = (g) => (g.air > 0 ? Math.sin((1 - g.air / JUMP_TIME) * Math.PI) * JUMP_HEIGHT : 0);
export const speed = (g) => g.cfg.speed * (1 + 0.12 * Math.min(1, g.d / g.cfg.length)) * (g.rush > 0 ? 1.5 : 1);

export function move(g, dir) {
  const lane = Math.max(-1, Math.min(1, g.lane + dir));
  if (g.over || lane === g.lane) return;
  g.lane = lane;
  g.events.push({ type: 'move' });
}
export function jump(g) {
  if (g.over || g.air > 0) return;
  g.air = JUMP_TIME;
  g.slide = 0;
  g.events.push({ type: 'jump' });
}
export function slide(g) {
  if (g.over) return;
  g.air = 0; // 空中下滑直接落地
  g.slide = SLIDE_TIME;
  g.events.push({ type: 'slide' });
}

function crash(g, obstacle) {
  obstacle.hit = true;
  if (g.rush > 0) { g.score += 50; g.events.push({ type: 'smash' }); return; }
  if (g.safe > 0) return;
  g.safe = 1.5;
  if (g.shield) { g.shield = false; g.events.push({ type: 'shield' }); return; }
  g.lives -= 1;
  g.hits += 1;
  g.events.push({ type: 'hit' });
  if (g.lives <= 0) { g.over = 'lose'; g.events.push({ type: 'lose' }); }
}

function power(g, type) {
  if (type === 'potato') g.magnet = 8;
  if (type === 'pill') g.shield = true;
  if (type === 'cola') g.rush = 4;
  if (type === 'burger') {
    if (g.lives < MAX_LIVES) g.lives += 1;
    else g.score += 200;
  }
  g.events.push({ type: 'power', kind: type });
}

export function tick(g, dt) {
  if (g.over) return;
  const before = g.d;
  g.time += dt;
  g.d += speed(g) * dt;
  for (const key of ['air', 'slide', 'safe', 'magnet']) g[key] = Math.max(0, g[key] - dt);
  if (g.rush > 0) {
    g.rush = Math.max(0, g.rush - dt);
    if (!g.rush) g.safe = Math.max(g.safe, 1); // 冲刺刚结束给一点缓冲
  }
  g.x += Math.max(-LANE_SPEED * dt, Math.min(LANE_SPEED * dt, g.lane - g.x));
  const at = Math.round(g.x);
  const h = height(g);
  for (const row of g.rows) {
    if (row.z > g.d + 1 || row.z + 10 < before) continue;
    for (const o of row.obstacles) {
      if (o.hit || o.lane !== at || o.z > g.d + 0.4 || o.z + o.len < before - 0.4) continue;
      if (o.type === 'low' && h > 0.6) continue;
      if (o.type === 'high' && g.slide > 0) continue;
      crash(g, o);
      if (g.over) return;
    }
  }
  const near = (p, reach) => p.z <= g.d + reach && p.z >= before - reach;
  for (const t of g.tarts) {
    if (t.taken || !(near(t, 0.7) && (t.lane === at || g.magnet > 0))) continue;
    t.taken = true;
    g.eaten += 1;
    g.score += 10;
    g.events.push({ type: 'tart' });
  }
  for (const item of g.items) {
    if (item.taken || item.lane !== at || !near(item, 1)) continue;
    item.taken = true;
    power(g, item.type);
  }
  if (g.d >= g.cfg.length) {
    g.over = 'win';
    g.score += g.lives * 200;
    g.events.push({ type: 'win' });
  }
}

export const needed = (g) => Math.ceil(g.tarts.length * 0.6);
/** 过关一星，蛋挞吃够六成一星，一次没撞一星。 */
export const stars = (g) => (g.over === 'win' ? 1 + (g.eaten >= needed(g) ? 1 : 0) + (g.hits === 0 ? 1 : 0) : 0);
