// 城市跑酷的规则：赛道生成、跑跳蹲、碰撞、道具。不碰页面，方便测试。距离单位是米。
export const LANE_SPEED = 11; // 换道：每秒几条道
export const JUMP_TIME = 0.6;
export const SLIDE_TIME = 0.55;
export const JUMP_HEIGHT = 1.8;
export const MAX_LIVES = 3;
export const CAR_SHORT = 3.5; // 和渲染出来的车一样长
export const CAR_LONG = 7.5;

// gap 是两排障碍之间至少隔几秒；density 是旁边车道放东西的概率；
// long 是长车的比例；moving 是车迎面开来的概率，rush 是它相对你多快
export const LEVELS = [
  { city: '广州', length: 600, speed: 16, gap: 1.1, density: 0.65, types: ['low', 'car'], long: 0.2, moving: 0, rush: 0, hint: '路障跳过去，公交车换道躲' },
  { city: '珠海', length: 800, speed: 18, gap: 0.98, density: 0.75, types: ['low', 'car', 'high'], long: 0.3, moving: 0.25, rush: 0.5, hint: '限高横幅要蹲，还有迎面开来的车' },
  { city: '佛山', length: 1000, speed: 20, gap: 0.9, density: 0.82, types: ['low', 'car', 'high'], long: 0.6, moving: 0.35, rush: 0.6, hint: '长车变多，早点换道' },
  { city: '深圳', length: 1200, speed: 22, gap: 0.82, density: 0.9, types: ['low', 'car', 'high'], long: 0.6, moving: 0.45, rush: 0.7, hint: '夜跑提速，反应要快' },
  { city: '香港', length: 1500, speed: 24, gap: 0.74, density: 0.95, types: ['low', 'car', 'high'], long: 0.7, moving: 0.55, rush: 0.8, hint: '维港黄昏：又长又快又挤' },
  { city: '澳门', length: 1500, speed: 24.5, gap: 0.74, density: 0.95, types: ['low', 'car', 'high'], long: 0.7, moving: 0.6, rush: 0.8, hint: '夜色里迎面来车更多' },
  { city: '东莞', length: 1550, speed: 25, gap: 0.73, density: 0.96, types: ['low', 'car', 'high'], long: 0.5, moving: 0.6, rush: 0.85, hint: '虎门大桥下，一路提速' },
  { city: '惠州', length: 1600, speed: 25.5, gap: 0.73, density: 0.96, types: ['low', 'car', 'high'], long: 0.7, moving: 0.6, rush: 0.85, hint: '西湖边的长车阵' },
  { city: '中山', length: 1650, speed: 26, gap: 0.72, density: 0.97, types: ['low', 'car', 'high'], long: 0.6, moving: 0.65, rush: 0.85, hint: '跳和蹲接得很紧' },
  { city: '江门', length: 1700, speed: 26.5, gap: 0.72, density: 0.97, types: ['low', 'car', 'high'], long: 0.7, moving: 0.65, rush: 0.9, hint: '碉楼田野，几乎没有喘息' },
  { city: '肇庆', length: 1800, speed: 27, gap: 0.72, density: 0.98, types: ['low', 'car', 'high'], long: 0.7, moving: 0.7, rush: 0.9, hint: '最后一关：跑完就集齐大湾区' },
];
// 速度档：只改跑得多快，赛道不变；中速是关卡的原设定
export const PACES = { slow: { name: '慢速', factor: 0.75 }, mid: { name: '中速', factor: 1 }, fast: { name: '快速', factor: 1.2 } };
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

/**
 * 生成赛道。每一排都留着一条“安全路线”：相邻两排最多横移一条道，路线上只放能跳能蹲的东西。
 * 迎面开来的车在到达它那一排之前会画在更远处，所以它那条道后面两排不再放东西，免得穿模。
 */
export function buildTrack(cfg, rand) {
  const rows = [];
  const tarts = [];
  const items = [];
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const busy = { '-1': 0, 0: 0, 1: 0 };
  let path = 0;
  let z = 40;
  let n = 0;
  while (z < cfg.length - 30) {
    const step = cfg.speed * (cfg.gap + rand() * 0.25);
    const from = path;
    if (rand() < 0.65) {
      const dir = rand() < 0.5 ? -1 : 1;
      path = Math.abs(path + dir) > 1 ? path - dir : path + dir;
    }
    const obstacles = [];
    const add = (lane, type) => {
      if (busy[lane] > 0) return;
      const obstacle = { lane, type, z, len: 0.6, v: 0, hit: false };
      if (type === 'car') {
        obstacle.len = rand() < cfg.long ? CAR_LONG : CAR_SHORT;
        if (rand() < cfg.moving) obstacle.v = cfg.rush;
      }
      obstacles.push(obstacle);
    };
    const soft = cfg.types.filter((t) => t !== 'car');
    if (rand() < 0.6) add(path, pick(soft));
    const others = [-1, 0, 1].filter((lane) => lane !== path);
    for (const lane of others) if (rand() < cfg.density) add(lane, pick(cfg.types));
    if (!obstacles.length) add(pick(others), 'car');
    for (const lane of [-1, 0, 1]) busy[lane] -= 1;
    for (const o of obstacles) if (o.v) busy[o.lane] = 2;
    rows.push({ z, path, obstacles });
    // 两排之间：蛋挞沿着安全路线走，偶尔换成道具
    const start = z - step * 0.55;
    if (n % 9 === 6) items.push({ lane: path, z: start + 4, type: ITEMS[Math.floor(n / 9) % ITEMS.length], taken: false });
    else if (from === path || n % 2) for (let i = 0; i < 4; i++) tarts.push({ lane: path, z: start + i * 1.8, y: 0, taken: false });
    z += step;
    n += 1;
  }
  return { rows, tarts, items };
}

/** 障碍现在在赛道上的位置。开过来的车在跑手到达 o.z 时正好和他相遇。 */
export const positionOf = (o, d) => (o.v ? o.z + o.v * (o.z - d) : o.z);

export function createGame({ level = 1, seed = Date.now(), pace = 'mid' } = {}) {
  const cfg = LEVELS[level - 1];
  return {
    level, cfg, pace, ...buildTrack(cfg, random(seed)),
    d: 0, lane: 0, x: 0, air: 0, slide: 0, time: 0,
    lives: MAX_LIVES, hits: 0, safe: 0, shield: false, magnet: 0, rush: 0,
    score: 0, eaten: 0, over: null, events: [],
  };
}

export const height = (g) => (g.air > 0 ? Math.sin((1 - g.air / JUMP_TIME) * Math.PI) * JUMP_HEIGHT : 0);
export const speed = (g) => g.cfg.speed * (1 + 0.15 * Math.min(1, g.d / g.cfg.length)) * PACES[g.pace].factor * (g.rush > 0 ? 1.5 : 1);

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
    if (row.z > g.d + 1 || row.z + 12 < before) continue;
    for (const o of row.obstacles) {
      const z = positionOf(o, g.d);
      if (o.hit || o.lane !== at || z > g.d + 0.4 || z + o.len < before - 0.4) continue;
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

export const needed = (g) => Math.ceil(g.tarts.length * 0.7);
/** 过关一星，蛋挞吃够七成一星，一次没撞一星。 */
export const stars = (g) => (g.over === 'win' ? 1 + (g.eaten >= needed(g) ? 1 : 0) + (g.hits === 0 ? 1 : 0) : 0);
