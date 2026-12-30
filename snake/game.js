// 贪吃鸡的规则：只管格子和数值，不碰页面，方便在 Node 里测试。
export const COUNT = 22;
export const LEVELS = {
  easy: { name: '简单', step: 0.26, floor: 0.19, wrap: true, bags: 0, maxBags: 0, every: 0, limit: 150 },
  normal: { name: '普通', step: 0.2, floor: 0.12, wrap: false, bags: 0, maxBags: 6, every: 4, limit: 120 },
  hard: { name: '困难', step: 0.15, floor: 0.09, wrap: false, bags: 4, maxBags: 14, every: 3, limit: 90 },
};
// 速度档：数值是每步用时的倍数
export const SPEEDS = { slow: 1.5, mid: 1.15, fast: 0.85 };
export const GRACE = 0.35; // 眼看要撞上时多等这么久，还来得及拐弯
/** 这一局的限时（秒）：慢速按比例多给时间。 */
export const limitOf = (level, speed = 'mid') => Math.round(LEVELS[level].limit * Math.max(1, SPEEDS[speed] / SPEEDS.mid));
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const BUFFS = { cola: 6, potato: 6, snail: 6 };
const SPECIAL_TTL = 8;
const SPECIAL_EVERY = 7;

const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const pick = (list, rng) => list[Math.floor(rng() * list.length)];

export function createGame({ cols = 13, rows = 17, level = 'normal', speed = 'mid', leader = 1, rng = Math.random } = {}) {
  const y = Math.floor(rows / 2);
  const game = {
    cols, rows, level, speed, rng,
    danger: false, // 正在宽限中：再不拐弯就撞上
    cells: [[3, y]], // 队头在前
    members: [leader], // 和 cells 一一对应的角色编号
    previous: [[3, y]], // 上一步的位置，画面用来做平滑移动
    dir: 'right',
    turns: [],
    items: [],
    bags: [],
    buffs: { cola: 0, potato: 0, snail: 0 },
    shield: false,
    score: 0,
    time: 0,
    left: limitOf(level, speed), // 这一局还剩几秒
    wait: 0, // 距离走下一步还差多久（已累积的时间）
    pause: 0, // 保肾丸救回来后停一下
    nextSpecial: SPECIAL_EVERY / 2,
    completed: false,
    dead: false,
    events: [],
  };
  for (let i = 0; i < LEVELS[level].bags; i++) spawn(game, 'bag');
  spawn(game, 'tart');
  return game;
}

/** 走一步要几秒：队伍越长越快，可乐加速、番薯减速。 */
export function stepTime(game) {
  const { step, floor } = LEVELS[game.level];
  let t = Math.max(floor, step - (game.cells.length - 1) * 0.003);
  if (game.buffs.cola > 0) t *= 0.7;
  if (game.buffs.potato > 0) t *= 1.5;
  return t * SPEEDS[game.speed];
}

export const opposite = (a, b) => DIRS[a][0] + DIRS[b][0] === 0 && DIRS[a][1] + DIRS[b][1] === 0;

export function turn(game, dir) {
  if (!DIRS[dir] || game.dead) return false;
  // 快撞上时，这一下按键说了算，之前预存的不要了
  if (game.danger) game.turns = [];
  const queue = game.turns;
  const last = queue[queue.length - 1] ?? game.dir;
  if (dir === last) return false;
  const before = queue.length > 1 ? queue[queue.length - 2] : game.dir;
  // 最多预存两步；存满了，或者和刚按的正好相反（按错改主意），就换掉最后那一步
  if (queue.length && (queue.length >= 2 || opposite(last, dir))) {
    if (opposite(before, dir)) return false;
    queue.pop();
    if (dir !== before) queue.push(dir);
    return true;
  }
  // 不能原地掉头
  if (opposite(last, dir)) return false;
  queue.push(dir);
  return true;
}

function freeCells(game) {
  const list = [];
  const [hx, hy] = game.cells[0];
  const [dx, dy] = DIRS[game.dir];
  for (let x = 0; x < game.cols; x++) {
    for (let y = 0; y < game.rows; y++) {
      const cell = [x, y];
      if (game.cells.some((c) => same(c, cell))) continue;
      if (game.items.some((i) => same(i.cell, cell)) || game.bags.some((b) => same(b, cell))) continue;
      // 队头正前方几格不放东西，免得冷不丁撞上
      if ([1, 2, 3, 4].some((n) => hx + dx * n === x && hy + dy * n === y)) continue;
      list.push(cell);
    }
  }
  return list;
}

function spawn(game, type) {
  const free = freeCells(game);
  if (!free.length) return;
  const cell = pick(free, game.rng);
  if (type === 'bag') game.bags.push(cell);
  else game.items.push({ type, cell, ttl: type === 'tart' ? Infinity : SPECIAL_TTL });
}

const inside = (game, [x, y]) => x >= 0 && y >= 0 && x < game.cols && y < game.rows;

function target(game, dir) {
  const [dx, dy] = DIRS[dir];
  let [x, y] = [game.cells[0][0] + dx, game.cells[0][1] + dy];
  if (LEVELS[game.level].wrap) [x, y] = [(x + game.cols) % game.cols, (y + game.rows) % game.rows];
  return [x, y];
}

function hits(game, cell, growing) {
  if (!inside(game, cell)) return 'wall';
  if (game.bags.some((b) => same(b, cell))) return 'bag';
  // 不长个的时候队尾这一步会挪走，可以跟着走上去
  const body = growing ? game.cells : game.cells.slice(0, -1);
  if (!game.buffs.snail && body.some((c) => same(c, cell))) return 'self';
  return null;
}

function recruit(game) {
  const all = Array.from({ length: COUNT }, (_, i) => i + 1);
  const missing = all.filter((n) => !game.members.includes(n));
  return pick(missing.length ? missing : all, game.rng);
}

function move(game) {
  if (game.turns.length) game.dir = game.turns.shift();
  const next = target(game, game.dir);
  const item = game.items.find((i) => same(i.cell, next));
  const growing = item?.type === 'tart';
  const hit = hits(game, next, growing);
  if (hit) {
    if (!game.shield) {
      game.dead = hit;
      game.events.push({ type: 'die', hit });
      return;
    }
    // 保肾丸：这一步不走，换一个能走的方向，停一下让人反应
    game.shield = false;
    const safe = Object.keys(DIRS).find((d) => !hits(game, target(game, d), false));
    if (safe) game.dir = safe;
    game.turns = [];
    game.pause = 1;
    game.previous = game.cells.map((c) => [...c]);
    game.events.push({ type: 'saved' });
    return;
  }

  game.previous = game.cells.map((c) => [...c]);
  game.cells.unshift(next);
  if (growing) game.previous.push(game.previous[game.previous.length - 1]);
  else game.cells.pop();
  if (!item) return;

  game.items.splice(game.items.indexOf(item), 1);
  const double = game.buffs.cola > 0 ? 2 : 1;
  if (item.type === 'tart') {
    const kind = recruit(game);
    game.members.push(kind);
    game.score += 10 * double;
    game.events.push({ type: 'join', kind, cell: next });
    const { every, maxBags } = LEVELS[game.level];
    if (every && (game.members.length - 1) % every === 0 && game.bags.length < maxBags) spawn(game, 'bag');
    spawn(game, 'tart');
    if (!game.completed && new Set(game.members).size === COUNT) {
      game.completed = true;
      game.events.push({ type: 'complete' });
    }
    return;
  }
  if (item.type === 'burger') game.score += 50 * double;
  else if (item.type === 'pill') game.shield = true;
  else game.buffs[item.type] = BUFFS[item.type];
  game.events.push({ type: 'power', kind: item.type, cell: next });
}

export function tick(game, dt) {
  if (game.dead) return;
  if (game.pause > 0) { game.pause -= dt; return; }
  game.time += dt;
  game.left = Math.max(0, game.left - dt);
  if (!game.left) {
    game.dead = 'time';
    game.events.push({ type: 'die', hit: 'time' });
    return;
  }
  for (const name of Object.keys(game.buffs)) game.buffs[name] = Math.max(0, game.buffs[name] - dt);
  for (const item of game.items) item.ttl -= dt;
  game.items = game.items.filter((i) => i.ttl > 0);
  game.nextSpecial -= dt;
  if (game.nextSpecial <= 0) {
    game.nextSpecial = SPECIAL_EVERY;
    if (game.items.every((i) => i.type === 'tart')) {
      const roll = game.rng();
      spawn(game, roll < 0.1 ? 'pill' : pick(['burger', 'cola', 'potato', 'snail'], game.rng));
    }
  }
  game.wait += dt;
  const step = stepTime(game);
  if (game.wait < step) return;
  const next = target(game, game.turns[0] ?? game.dir);
  const growing = game.items.some((i) => i.type === 'tart' && same(i.cell, next));
  game.danger = Boolean(hits(game, next, growing));
  if (game.danger && game.wait < step + GRACE) return;
  game.danger = false;
  game.wait = 0;
  move(game);
}
