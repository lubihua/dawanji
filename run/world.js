// 游戏世界：只管规则和物理，不碰页面，方便在 Node 里测试。单位：1 格 = 32。
export const TILE = 32;
const GRAVITY = 1800;
const MAX_FALL = 640;
const RUN = 175;
const COLA_RUN = 250;
// 起跳最高约 4.5 格：问号砖悬在离地 3 格处，砖顶是 4 格，要跳得上去
const JUMP = 720;
const COLA_JUMP = 790;
const ACCEL = 1100;
const FRICTION = 1500;
const COYOTE = 0.1; // 走出边缘后还能起跳的时间
const BUFFER = 0.12; // 落地前提早按跳也算数
export const SIZE = { small: [22, 40], big: [28, 58] };
export const BUFFS = { cola: 10, potato: 15, snail: 8 };
const BLOCK_ITEMS = { H: 'burger', F: 'fries', C: 'cola', S: 'potato', L: 'snail', P: 'pill' };
const SOLID = new Set(['#', '=', 'T', 'B', '?', 'U', ...Object.keys(BLOCK_ITEMS)]);

// 浮板来回一趟 4 秒
export const PERIOD = 4;
const PLATFORM = { '-': { axis: 'x', range: 80 }, '|': { axis: 'y', range: 72 } };
const BOSS_HP = 5;

export function createWorld(level, { spawn, power = 'small' } = {}) {
  const tiles = level.rows.map((row) => [...row]);
  const enemies = [];
  const platforms = [];
  let checkpoint = null;
  let goal = null;
  tiles.forEach((row, y) => row.forEach((ch, x) => {
    if (ch === 'g') enemies.push({ type: 'bag', x: x * TILE + 4, y: (y + 1) * TILE - 26, w: 24, h: 26, vx: -45, vy: 0, awake: false });
    else if (ch === 'a') enemies.push({ type: 'clock', x: x * TILE + 4, y: (y + 1) * TILE - 28, w: 24, h: 28, vx: -70, vy: 0, t: 0, awake: false });
    else if (ch === 'm') enemies.push({ type: 'mosquito', x: x * TILE, y: y * TILE, w: 26, h: 20, home: [x * TILE, y * TILE], t: 0, awake: false });
    else if (ch === 'r') enemies.push({ type: 'cloud', x: x * TILE, y: y * TILE, w: 36, h: 24, home: [x * TILE, y * TILE], t: 0, awake: false });
    else if (ch === 'Z') enemies.push({ type: 'boss', x: x * TILE, y: y * TILE, w: 72, h: 52, home: [x * TILE, y * TILE], t: 0, hp: BOSS_HP, safe: 0, awake: false });
    else if (PLATFORM[ch]) platforms.push({ ...PLATFORM[ch], home: [x * TILE, y * TILE], x: x * TILE, y: y * TILE, w: 88, h: 14, dx: 0, dy: 0 });
    else if (ch === 'K') checkpoint = { x: x * TILE, y: (y + 1) * TILE, hit: false };
    else if (ch === 'G') goal = { x: x * TILE, y: (y + 1) * TILE };
    else return;
    row[x] = ' ';
  }));
  const [w, h] = SIZE[power === 'small' ? 'small' : 'big'];
  const start = spawn ?? { x: 2 * TILE, y: 10 * TILE };
  if (checkpoint && start.x >= checkpoint.x) checkpoint.hit = true;
  return {
    tiles,
    width: tiles[0].length * TILE,
    height: tiles.length * TILE,
    player: { x: start.x, y: start.y - h, w, h, vx: 0, vy: 0, face: 1, power, ground: false, coyote: 0, buffer: 0, held: false, air: false, safe: 0, buffs: { cola: 0, potato: 0, snail: 0 }, cooldown: 0 },
    enemies,
    platforms,
    drops: [],
    items: [],
    shots: [],
    checkpoint,
    goal,
    tarts: 0,
    time: 0,
    state: 'play',
    events: [],
  };
}

export const solidAt = (world, tx, ty) => tx < 0 || tx >= world.tiles[0].length || (ty >= 0 && ty < world.tiles.length && SOLID.has(world.tiles[ty][tx]));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const cells = (from, to) => {
  const list = [];
  for (let i = Math.floor(from / TILE); i <= Math.floor((to - 0.001) / TILE); i++) list.push(i);
  return list;
};

// 先走水平再走竖直，撞到实心格就贴边停下。返回撞到了哪边。
function move(world, body, dt) {
  const hit = { wall: false, floor: false, ceiling: null };
  body.x += body.vx * dt;
  if (body.vx) {
    const edge = body.vx > 0 ? body.x + body.w : body.x;
    const tx = Math.floor((body.vx > 0 ? edge - 0.001 : edge) / TILE);
    if (cells(body.y, body.y + body.h).some((ty) => solidAt(world, tx, ty))) {
      body.x = body.vx > 0 ? tx * TILE - body.w : (tx + 1) * TILE;
      hit.wall = true;
    }
  }
  body.y += body.vy * dt;
  if (body.vy > 0) {
    const ty = Math.floor((body.y + body.h - 0.001) / TILE);
    if (cells(body.x, body.x + body.w).some((tx) => solidAt(world, tx, ty))) {
      body.y = ty * TILE - body.h;
      hit.floor = true;
    }
  } else if (body.vy < 0) {
    const ty = Math.floor(body.y / TILE);
    const touched = cells(body.x, body.x + body.w).filter((tx) => solidAt(world, tx, ty));
    if (touched.length) {
      body.y = (ty + 1) * TILE;
      // 顶到两块时，算正中间那块
      const middle = Math.floor((body.x + body.w / 2) / TILE);
      hit.ceiling = [touched.includes(middle) ? middle : touched[0], ty];
    }
  }
  return hit;
}

const emit = (world, type, x, y, extra) => world.events.push({ type, x, y, ...extra });

function resize(player, power) {
  const [w, h] = SIZE[power === 'small' ? 'small' : 'big'];
  player.x += (player.w - w) / 2;
  player.y += player.h - h;
  Object.assign(player, { w, h, power });
}

// 变大时头顶可能卡进砖里：往两边挪一点，实在不行就停在砖下面
function unstick(world) {
  const p = world.player;
  const stuck = () => cells(p.y, p.y + p.h).some((ty) => cells(p.x, p.x + p.w).some((tx) => solidAt(world, tx, ty)));
  if (!stuck()) return;
  const { x, y } = p;
  for (const [dx, dy] of [[-4, 0], [4, 0], [-8, 0], [8, 0], [0, 8], [0, 18], [-12, 0], [12, 0]]) {
    p.x = x + dx;
    p.y = y + dy;
    if (!stuck()) return;
  }
  Object.assign(p, { x, y });
}

function bump(world, [tx, ty]) {
  const ch = world.tiles[ty]?.[tx];
  const x = tx * TILE;
  const y = ty * TILE;
  // 砖上站着的敌人一起掀翻
  for (const enemy of world.enemies) {
    if (!enemy.dead && Math.abs(enemy.y + enemy.h - y) < 4 && enemy.x + enemy.w > x && enemy.x < x + TILE) kill(world, enemy);
  }
  if (ch === '?' || BLOCK_ITEMS[ch]) {
    world.tiles[ty][tx] = 'U';
    emit(world, 'bump', x, y, { tx, ty });
    if (ch === '?') {
      addTart(world, x + TILE / 2, y - 8);
    } else {
      world.items.push({ kind: BLOCK_ITEMS[ch], x: x + 4, y, w: 24, h: 24, vx: 0, vy: 0, rise: TILE - 8 });
      emit(world, 'item', x, y);
    }
  } else if (ch === 'B' && world.player.power !== 'small') {
    world.tiles[ty][tx] = ' ';
    emit(world, 'break', x, y);
  } else if (ch === 'B') {
    emit(world, 'bump', x, y, { tx, ty });
  } else {
    emit(world, 'thud', x, y);
  }
}

function addTart(world, x, y) {
  world.tarts++;
  emit(world, 'tart', x, y);
}

function kill(world, enemy) {
  if (enemy.type === 'boss') {
    // Boss 要打好几下，每下之后有一小段无敌
    if (enemy.safe > 0) return;
    enemy.safe = 0.9;
    enemy.hp--;
    emit(world, 'bosshit', enemy.x + enemy.w / 2, enemy.y, { hp: enemy.hp });
    if (enemy.hp > 0) return;
  }
  enemy.dead = 0.5;
  emit(world, 'kill', enemy.x, enemy.y);
}

function hurt(world) {
  const p = world.player;
  if (p.safe > 0) return;
  if (p.power === 'small') return die(world);
  resize(p, 'small');
  p.safe = 1.6;
  emit(world, 'hurt', p.x, p.y);
}

function die(world) {
  if (world.state !== 'play') return;
  world.state = 'dead';
  emit(world, 'die', world.player.x, world.player.y);
}

function take(world, item) {
  const p = world.player;
  item.taken = true;
  if (item.kind === 'burger' && p.power === 'small') resize(p, 'big');
  else if (item.kind === 'fries') resize(p, 'fries');
  else if (item.kind in BUFFS) p.buffs[item.kind] = BUFFS[item.kind];
  unstick(world);
  emit(world, item.kind === 'pill' ? 'life' : 'power', p.x, p.y, { kind: item.kind });
}

function stepPlayer(world, input, dt) {
  const p = world.player;
  const fast = p.buffs.cola > 0;
  const want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (want) {
    p.face = want;
    const top = want * (fast ? COLA_RUN : RUN);
    p.vx += Math.sign(top - p.vx) * Math.min(Math.abs(top - p.vx), ACCEL * dt);
  } else {
    p.vx -= Math.sign(p.vx) * Math.min(Math.abs(p.vx), FRICTION * dt);
  }

  const pressed = input.jump && !p.held;
  p.held = input.jump;
  p.buffer = pressed ? BUFFER : p.buffer - dt;
  p.coyote = p.ground ? COYOTE : p.coyote - dt;
  const power = fast ? COLA_JUMP : JUMP;
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -power;
    p.buffer = p.coyote = 0;
    p.air = true;
    emit(world, 'jump', p.x, p.y);
  } else if (pressed && !p.ground && p.coyote <= 0 && p.air && p.buffs.potato > 0) {
    // 番薯：空中放个屁，再跳一次
    p.vy = -power * 0.85;
    p.air = false;
    p.buffer = 0;
    emit(world, 'fart', p.x + p.w / 2, p.y + p.h);
  }
  // 松开跳键就提前下落，按得久跳得高
  if (!input.jump && p.vy < -220) p.vy = -220;
  p.vy = Math.min(p.vy + GRAVITY * dt, MAX_FALL);

  // 站在浮板上就跟着走
  if (p.ride) {
    p.x += p.ride.dx;
    p.y = p.ride.y - p.h;
  }
  const feet = p.y + p.h;
  const hit = move(world, p, dt);
  p.ride = null;
  // 浮板只能从上面踩
  if (p.vy >= 0 && !hit.floor) {
    const board = world.platforms.find((b) => p.x + p.w > b.x && p.x < b.x + b.w && feet <= b.y - b.dy + 3 && p.y + p.h >= b.y);
    if (board) {
      p.y = board.y - p.h;
      p.ride = board;
      hit.floor = true;
    }
  }
  p.ground = hit.floor;
  if (hit.floor) { p.vy = 0; p.air = true; }
  if (hit.wall) p.vx = 0;
  if (hit.ceiling) { p.vy = 40; bump(world, hit.ceiling); }

  for (const key of Object.keys(p.buffs)) p.buffs[key] = Math.max(0, p.buffs[key] - dt);
  p.safe = Math.max(0, p.safe - dt);
  p.cooldown = Math.max(0, p.cooldown - dt);

  if (input.fire && p.power === 'fries' && !p.cooldown && world.shots.length < 3) {
    p.cooldown = 0.3;
    world.shots.push({ x: p.x + (p.face > 0 ? p.w : -12), y: p.y + p.h * 0.35, w: 12, h: 12, vx: p.face * 330, vy: 60, life: 1.6 });
    emit(world, 'shot', p.x, p.y);
  }

  for (const ty of cells(p.y, p.y + p.h)) {
    for (const tx of cells(p.x, p.x + p.w)) {
      if (world.tiles[ty]?.[tx] !== 'o') continue;
      world.tiles[ty][tx] = ' ';
      addTart(world, tx * TILE + TILE / 2, ty * TILE + TILE / 2);
    }
  }
  if (p.y > world.height) die(world);
  const { checkpoint, goal } = world;
  if (checkpoint && !checkpoint.hit && p.x >= checkpoint.x) {
    checkpoint.hit = true;
    emit(world, 'checkpoint', checkpoint.x, checkpoint.y);
  }
  const boss = world.enemies.some((e) => e.type === 'boss' && !e.dead);
  if (goal && boss && !world.warned && p.x + p.w >= goal.x - TILE) {
    world.warned = true;
    emit(world, 'locked', p.x, p.y);
  }
  if (goal && !boss && p.x + p.w >= goal.x + 8 && world.state === 'play') {
    world.state = 'won';
    emit(world, 'win', p.x, p.y);
  }
}

function rain(world, x, y) {
  world.drops.push({ x: x - 4, y, w: 8, h: 12, vy: 60 });
}

// 台风：高处来回飘着下雨，每 6 秒俯冲下来一次，这时候能踩到
function stepBoss(world, e, dt) {
  const before = e.t % 6;
  e.t += dt;
  e.safe = Math.max(0, e.safe - dt);
  const phase = e.t % 6;
  e.x = e.home[0] + Math.sin(e.t * 0.8) * 150;
  const high = e.home[1];
  const low = 10 * TILE - e.h;
  const dive = phase < 3.4 ? 0 : phase < 4 ? (phase - 3.4) / 0.6 : phase < 5.4 ? 1 : 1 - (phase - 5.4) / 0.6;
  e.y = high + (low - high) * dive;
  for (const moment of [0.8, 1.8, 2.8]) {
    if (before < moment && phase >= moment) {
      rain(world, e.x + 14, e.y + e.h);
      rain(world, e.x + e.w - 14, e.y + e.h);
    }
  }
}

function stepDrops(world, dt) {
  for (const drop of world.drops) {
    drop.vy = Math.min(drop.vy + GRAVITY * 0.25 * dt, 300);
    drop.y += drop.vy * dt;
    const under = solidAt(world, Math.floor((drop.x + 4) / TILE), Math.floor((drop.y + drop.h) / TILE));
    if (under) drop.gone = true;
    if (world.state === 'play' && overlap(world.player, drop)) {
      drop.gone = true;
      if (!world.player.buffs.snail) hurt(world);
    }
  }
  world.drops = world.drops.filter((d) => !d.gone && d.y < world.height);
}

function stepPlatforms(world) {
  const wave = Math.sin((world.time / PERIOD) * Math.PI * 2);
  for (const b of world.platforms) {
    const x = b.home[0] + (b.axis === 'x' ? wave * b.range : 0);
    const y = b.home[1] + (b.axis === 'y' ? wave * b.range : 0);
    b.dx = x - b.x;
    b.dy = y - b.y;
    b.x = x;
    b.y = y;
  }
}

function stepEnemies(world, dt) {
  const p = world.player;
  for (const e of world.enemies) {
    if (e.dead) { e.dead -= dt; continue; }
    // 走到附近才开始动
    e.awake ||= e.x - p.x < 520;
    if (!e.awake) continue;
    if (e.type === 'bag' || e.type === 'clock') {
      if (e.type === 'clock') {
        // 闹钟隔一会儿蹦一下
        e.t += dt;
        if (e.t > 1.5 && e.vy === 0) { e.t = 0; e.vy = -430; }
      }
      e.vy = Math.min(e.vy + GRAVITY * dt, MAX_FALL);
      const hit = move(world, e, dt);
      if (hit.wall) e.vx = -e.vx;
      if (hit.floor) {
        e.vy = 0;
        const ahead = Math.floor((e.vx > 0 ? e.x + e.w + 1 : e.x - 1) / TILE);
        if (!solidAt(world, ahead, Math.floor((e.y + e.h + 1) / TILE))) e.vx = -e.vx;
      }
      if (e.y > world.height) e.dead = 0.01;
    } else if (e.type === 'mosquito') {
      e.t += dt;
      e.x = e.home[0] + Math.sin(e.t * 1.3) * 70;
      e.y = e.home[1] + Math.sin(e.t * 3.1) * 22;
    } else if (e.type === 'cloud') {
      const before = e.t;
      e.t += dt;
      e.x = e.home[0] + Math.sin(e.t * 0.9) * 96;
      if (Math.floor(e.t / 1.7) !== Math.floor(before / 1.7)) rain(world, e.x + e.w / 2, e.y + e.h);
    } else {
      stepBoss(world, e, dt);
    }
    if (world.state !== 'play' || !overlap(p, e)) continue;
    if (p.buffs.snail > 0) kill(world, e);
    else if (p.vy > 0 && p.y + p.h - e.y < 22) {
      kill(world, e);
      p.vy = p.held ? -520 : -340;
      p.air = true;
    } else if (!(e.safe > 0)) hurt(world);
  }
  world.enemies = world.enemies.filter((e) => e.dead === undefined || e.dead > 0);
}

function stepItems(world, dt) {
  for (const item of world.items) {
    if (item.rise > 0) {
      // 从砖里慢慢冒出来
      const up = Math.min(item.rise, 60 * dt);
      item.y -= up;
      item.rise -= up;
      if (item.rise <= 0) item.vx = 55;
      continue;
    }
    item.vy = Math.min(item.vy + GRAVITY * dt, MAX_FALL);
    const hit = move(world, item, dt);
    if (hit.floor) item.vy = 0;
    if (hit.wall) item.vx = -item.vx;
    if (overlap(world.player, item)) take(world, item);
  }
  world.items = world.items.filter((i) => !i.taken && i.y < world.height);
}

function stepShots(world, dt) {
  for (const shot of world.shots) {
    shot.life -= dt;
    shot.vy = Math.min(shot.vy + GRAVITY * 0.6 * dt, 360);
    const hit = move(world, shot, dt);
    if (hit.floor) shot.vy = -250;
    if (hit.wall) shot.life = 0;
    const target = world.enemies.find((e) => !e.dead && overlap(shot, e));
    if (target) {
      kill(world, target);
      shot.life = 0;
    }
  }
  world.shots = world.shots.filter((s) => s.life > 0 && s.y < world.height);
}

export function step(world, input, dt) {
  if (world.state !== 'play') return;
  world.time += dt;
  stepPlatforms(world);
  stepPlayer(world, input, dt);
  stepEnemies(world, dt);
  stepItems(world, dt);
  stepShots(world, dt);
  stepDrops(world, dt);
}
