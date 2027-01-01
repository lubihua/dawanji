// 页面部分：选角色、操作、画面、声音。规则在 world.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=c582b3c3e9';
import { whenFontReady } from './pixel-canvas.js?v=c582b3c3e9';
import { createWorld, step, TILE, BUFFS } from './world.js?v=c582b3c3e9';
import { LEVELS } from './levels.js?v=c582b3c3e9';
import { createPad } from './pad.js?v=c582b3c3e9';
import { nameOf } from './names.js?v=c582b3c3e9';
import { sticker, tile, enemy, luckyBlock, background, ready, forget, preloadScene } from './art.js?v=c582b3c3e9';
import { drawStreet, drawMap } from './menu.js?v=c582b3c3e9';

const $ = (s) => document.querySelector(s);
const COUNT = 22;
const VIEW_TOP = 32; // 最上面一行只是天空，裁掉让画面大一点
const BASE_H = 12 * TILE - VIEW_TOP;
const SOIL = 56; // 横屏时地面下多留一截土，让按键不挡住角色
let viewH = BASE_H;
let viewTop = VIEW_TOP;
const DT = 1 / 120;
const LIVES = 3;
const NAMES = { burger: '汉堡包：变大啦！', fries: '薯条：按“丢”打敌人', cola: '可乐：跑得快跳得高', potato: '番薯：空中能再跳一次', snail: '螺蛳粉：臭气护体！', pill: '补肾丸：加一条命' };
const BUFF_NAMES = { cola: '可乐', potato: '番薯', snail: '螺蛳粉' };
document.body.classList.toggle('pixel', PIXEL);
// 按返回键回到旧页面时，画风改过就重新载入
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });
const src = (n) => `${ART}chars/${String(n).padStart(2, '0')}.webp?v=c582b3c3e9`;

const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-run.${name}`)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem(`dawanji-run.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};

const canvas = $('#screen');
const ctx = canvas.getContext('2d', { alpha: false });
let character = load('character', 1);
if (!(character >= 1 && character <= COUNT)) character = 1;
let sound = load('sound', true);
const hero = new Image();
let stage = load('stage', 0); // 当前第几关，从 0 数
if (!LEVELS[stage]) stage = 0;

let world = null;
let lives = LIVES;
let tarts = 0;
let elapsed = 0;
let power = 'small';
let camera = 0;
let viewW = 600;
let effects = [];
let paused = false;
let overAt = 0;
let wonAt = 0;
let introLeft = 0; // 进关黑幕还剩几秒
let irisAt = -1e9; // 圆形转场打开的时刻
let burst = 0;
const CLEAR_MS = 2600;
const IRIS_MS = 550;
let audio = null;

// ---- 声音 ----
function beep(freq, length = 0.1, type = 'square', delay = 0, slide = 0) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!sound || !Ctx) return;
  audio = audio || new Ctx();
  if (audio.state === 'suspended') audio.resume();
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.linearRampToValueAtTime(freq + slide, t + length);
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

const SOUNDS = {
  jump: () => beep(320, 0.14, 'square', 0, 280),
  tart: () => { beep(990, 0.06); beep(1320, 0.12, 'square', 0.06); },
  kill: () => beep(240, 0.12, 'square', 0, -150),
  bump: () => beep(150, 0.08, 'triangle'),
  thud: () => beep(110, 0.07, 'triangle'),
  break: () => beep(90, 0.18, 'sawtooth', 0, -40),
  item: () => beep(300, 0.3, 'triangle', 0, 500),
  power: () => [520, 660, 780, 1040].forEach((f, i) => beep(f, 0.09, 'square', i * 0.07)),
  life: () => [660, 880, 990, 1320].forEach((f, i) => beep(f, 0.12, 'square', i * 0.09)),
  hurt: () => beep(300, 0.3, 'sawtooth', 0, -220),
  die: () => [440, 370, 300, 200].forEach((f, i) => beep(f, 0.18, 'square', i * 0.15)),
  shot: () => beep(700, 0.06, 'square', 0, -300),
  fart: () => beep(130, 0.28, 'sawtooth', 0, -70),
  checkpoint: () => [660, 880].forEach((f, i) => beep(f, 0.12, 'square', i * 0.1)),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, 0.16, 'square', i * 0.14)),
};

// ---- 操作：多指同时按，左右键之间可以滑动 ----
const keys = { left: false, right: false, jump: false, fire: false };
const touches = new Map();

function refresh() {
  for (const name of Object.keys(keys)) keys[name] = [...touches.values()].includes(name);
  document.querySelectorAll('[data-key]').forEach((el) => el.classList.toggle('down', keys[el.dataset.key]));
}
const keyAt = (event) => document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-key]')?.dataset.key;

const pad = $('#controls');
pad.addEventListener('pointerdown', (event) => {
  const key = keyAt(event);
  if (!key) return;
  event.preventDefault();
  touches.set(event.pointerId, key);
  refresh();
});
addEventListener('pointermove', (event) => {
  const old = touches.get(event.pointerId);
  if (old !== 'left' && old !== 'right') return;
  const key = keyAt(event);
  if (key === 'left' || key === 'right') touches.set(event.pointerId, key);
  refresh();
});
for (const type of ['pointerup', 'pointercancel']) {
  addEventListener(type, (event) => { if (touches.delete(event.pointerId)) refresh(); });
}
const KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyX: 'fire', KeyJ: 'fire' };
addEventListener('keydown', (event) => {
  const key = KEYMAP[event.code];
  if (!key || !world) return;
  event.preventDefault();
  touches.set(event.code, key);
  refresh();
});
addEventListener('keyup', (event) => { if (touches.delete(event.code)) refresh(); });
const release = () => { touches.clear(); refresh(); };
addEventListener('blur', release);
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- 画面 ----
function resize() {
  const width = innerWidth;
  const portrait = innerHeight > width;
  const height = innerHeight;
  // 手机屏幕密度高，画满 2～3 倍太费劲；1.5 倍肉眼差别不大
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  if (portrait) {
    // 竖屏时地图按宽度定大小，多出来的高度上面给天空、下面给泥土（按键压在泥土上）
    viewH = (height * BASE_H) / Math.min(width * 1.1, height - 190);
    viewTop = VIEW_TOP - (viewH - BASE_H) * 0.45;
  } else {
    viewH = BASE_H + SOIL;
    viewTop = VIEW_TOP;
  }
  viewW = (width / height) * viewH;
}
addEventListener('resize', resize);

const float = (x, y, text) => effects.push({ x, y, vx: 0, vy: -40, life: 1.2, text });
function scatter(x, y, color, n = 8, speed = 150) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    effects.push({ x, y, vx: Math.cos(a) * speed * (0.5 + Math.random()), vy: Math.sin(a) * speed - 80, life: 0.5, color, gravity: 600 });
  }
}

function handle(event) {
  SOUNDS[event.type]?.();
  const { type, x, y } = event;
  if (type === 'locked') float(x, y - 30, '先打掉台风 Boss！');
  if (type === 'bosshit') { scatter(x, y + 20, '#c9c0f5', 14, 180); float(x, y, event.hp ? `还剩 ${event.hp} 下！` : '台风退啦！'); }
  if (type === 'tart') {
    effects.push({ x, y, vx: 0, vy: -120, life: 0.45, image: 'tart' });
    tarts++;
    if (tarts % 100 === 0) { lives++; SOUNDS.life(); float(x, y, '100 个蛋挞，加一条命！'); }
  }
  if (type === 'bump') effects.push({ bump: `${event.tx},${event.ty}`, life: 0.18 });
  if (type === 'break') scatter(x + 16, y + 16, '#d0573c', 10);
  if (type === 'kill') scatter(x + 12, y + 12, '#fff', 8, 110);
  if (type === 'fart') for (let i = 0; i < 6; i++) effects.push({ x: x + Math.random() * 16 - 8, y, vx: Math.random() * 40 - 20, vy: 60, life: 0.5, color: '#c9d86acc', size: 7 });
  if (type === 'power') { float(x, y, NAMES[event.kind]); scatter(x + 12, y + 20, '#ffd23a', 12); }
  if (type === 'life') { lives++; float(x, y, NAMES.pill); }
  if (type === 'checkpoint') float(x, y - 60, '存档点');
  if (type === 'die') { overAt = performance.now() + 900; lives--; power = 'small'; }
  if (type === 'win') { wonAt = performance.now(); overAt = wonAt + CLEAR_MS; }
}

// 原图 256px：分两步缩到实际显示大小（一步缩太多边缘会发毛）
let heroCache = { key: '' };
function scaledHero(width, height) {
  const scale = canvas.height / viewH;
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const key = `${hero.src}|${w}x${h}`;
  if (heroCache.key !== key) {
    const resize = (source, sw, sh) => {
      const image = document.createElement('canvas');
      image.width = sw;
      image.height = sh;
      const c = image.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(source, 0, 0, sw, sh);
      return image;
    };
    const half = resize(hero, Math.max(w, hero.naturalWidth / 2), Math.max(h, hero.naturalHeight / 2));
    heroCache = { key, image: resize(half, w, h) };
  }
  return heroCache.image;
}

function drawHero(c, p, time) {
  if (!hero.naturalWidth) return;
  const height = p.h * 1.5;
  const width = height * (hero.naturalWidth / hero.naturalHeight);
  // 纸片贴纸：跑动时左右摇摆，起跳拉长，下落压扁
  const running = p.ground && Math.abs(p.vx) > 20;
  const tilt = running ? Math.sin(time * 16) * 0.11 : 0;
  const stretch = p.ground ? (running ? 1 + Math.abs(Math.cos(time * 16)) * 0.05 : 1) : p.vy < 0 ? 1.08 : 0.94;
  c.save();
  c.translate(p.x + p.w / 2, p.y + p.h);
  if (p.ground) {
    c.fillStyle = '#0000002e';
    c.beginPath(); c.ellipse(0, 0, width * 0.3, 3.5, 0, 0, 7); c.fill();
  }
  if (p.buffs.snail > 0) {
    for (let i = 0; i < 6; i++) {
      const a = time * 3 + i;
      c.fillStyle = '#a6d85a66';
      c.beginPath(); c.arc(Math.cos(a) * p.w, -p.h / 2 + Math.sin(a) * p.h * 0.6, 9, 0, 7); c.fill();
    }
  }
  if (p.safe > 0 && Math.floor(time * 12) % 2) c.globalAlpha = 0.35;
  c.rotate(tilt);
  c.scale(p.face * (2 - stretch), stretch);
  c.drawImage(scaledHero(width, height), -width / 2, -height + 2, width, height);
  c.restore();
  if (p.power === 'fries') c.drawImage(sticker('fries'), p.x + p.w / 2 - 9, p.y - height + p.h - 16, 18, 18);
}

// 砖块对应的图；问号类的都画“福”砖
const BLOCKS = { '=': 'terrain_stone_block', T: 'block_planks', B: 'bricks_brown', U: 'block_empty' };
const LUCKY = new Set(['?', 'H', 'F', 'C', 'S', 'L']);
const THEMES = {
  guangzhou: { ground: 'grass', walker: 'mouse', decor: ['bush', 'grass', 'fence', 'mushroom_red'] },
  zhuhai: { ground: 'sand', walker: 'ladybug', decor: ['grass', 'rock', 'bush', 'cactus'], sea: true },
  foshan: { ground: 'dirt', walker: 'slime_normal', decor: ['fence', 'mushroom_brown', 'sign', 'rock'] },
  shenzhen: { ground: 'purple', walker: 'slime_normal', decor: ['rock', 'grass_purple', 'mushroom_red'] },
  typhoon: { ground: 'stone', walker: 'mouse', decor: ['grass', 'fence', 'sign'] },
  dongguan: { ground: 'dirt', walker: 'mouse', decor: ['fence', 'sign', 'rock'] },
  huizhou: { ground: 'grass', walker: 'ladybug', decor: ['bush', 'grass', 'mushroom_red'], sea: true },
  macau: { ground: 'sand', walker: 'slime_normal', decor: ['fence', 'mushroom_brown', 'sign'] },
  hongkong: { ground: 'stone', walker: 'slime_normal', decor: ['rock', 'grass_purple', 'fence'] },
  finale: { ground: 'purple', walker: 'ladybug', decor: ['bush', 'mushroom_red', 'sign'] },
};
// 乌云和台风的画面大小比碰撞框大一圈
const LOOKS = { cloud: 52, boss: 100 };

// 地面按左右有没有邻居、是不是最上层挑图
function terrain(kind, x, y) {
  const row = world.tiles[Math.min(y, world.tiles.length - 1)];
  const left = x > 0 && row[x - 1] !== '#';
  const right = x < row.length - 1 && row[x + 1] !== '#';
  const top = y < world.tiles.length && world.tiles[y - 1][x] !== '#';
  const side = left && !right ? '_left' : right && !left ? '_right' : '';
  return tile(`terrain_${kind}_block${top ? `_top${side}` : side || '_center'}`);
}

// 敌人：返回该画哪一帧。素材默认脸朝左
function enemyFrame(e, walker) {
  const step = Math.floor(world.time * 6) % 2;
  if (e.type === 'mosquito') return e.dead ? 'fly_rest' : step ? 'fly_a' : 'fly_b';
  if (e.type === 'clock') return e.dead ? 'frog_rest' : e.vy ? 'frog_jump' : 'frog_idle';
  if (e.dead) return walker === 'slime_normal' ? 'slime_normal_flat' : `${walker}_rest`;
  return `${walker}_walk_${step ? 'a' : 'b'}`;
}

function draw() {
  const level = LEVELS[stage];
  const scale = canvas.height / viewH;
  ctx.setTransform(scale, 0, 0, scale, 0, -viewTop * scale);
  if (!ready) return;
  const p = world.player;
  const theme = THEMES[level.theme];
  camera = Math.max(0, Math.min(world.width - viewW, p.x - viewW * 0.4));
  background(ctx, level.theme, camera, viewW, scale);
  ctx.save();
  ctx.translate(-Math.round(camera * scale) / scale, 0);

  const bumps = new Set(effects.filter((e) => e.bump).map((e) => e.bump));
  const from = Math.max(0, Math.floor(camera / TILE));
  const to = Math.min(world.tiles[0].length - 1, Math.ceil((camera + viewW) / TILE));
  const rows = world.tiles.length;
  // 坑里：海边是流动的水，其他地方往下越来越黑
  const sea = Boolean(theme.sea);
  const top = (rows - 2) * TILE + 12;
  const depth = ctx.createLinearGradient(0, top, 0, top + 96);
  depth.addColorStop(0, '#2a1830b0');
  depth.addColorStop(1, '#0b0610');
  for (let x = from; x <= to; x++) {
    if (world.tiles[rows - 1][x] === '#') continue;
    if (!sea) {
      ctx.fillStyle = depth;
      ctx.fillRect(x * TILE, top, TILE + 0.5, viewH);
      continue;
    }
    // 水面图向左流动：每格画两半拼起来
    const shift = Math.floor(world.time * 24) % 64;
    for (let i = 0; top + i * TILE < viewTop + viewH; i++) {
      const image = tile(i ? 'water' : 'water_top');
      const split = ((64 - shift) / 64) * TILE;
      ctx.drawImage(image, shift, 0, 64 - shift, 64, x * TILE, top + i * TILE, split + 0.5, TILE + 0.5);
      if (shift) ctx.drawImage(image, 0, 0, shift, 64, x * TILE + split, top + i * TILE, TILE - split + 0.5, TILE + 0.5);
    }
  }
  // 地面上的花草石头，只是装饰；位置由列号决定，每次都一样
  for (let x = from; x <= to; x++) {
    if ((x * 7 + 3) % 11 > 1) continue;
    const y = world.tiles.findIndex((row) => row[x] === '#');
    if (y < 1 || world.tiles[y - 1][x] !== ' ') continue;
    ctx.drawImage(tile(theme.decor[(x * 5) % theme.decor.length]), x * TILE, (y - 1) * TILE + 1, TILE, TILE);
  }
  for (let y = 0; y < rows; y++) {
    for (let x = from; x <= to; x++) {
      const ch = world.tiles[y][x];
      const lift = bumps.has(`${x},${y}`) ? 7 : 0;
      if (ch === '#') ctx.drawImage(terrain(theme.ground, x, y), x * TILE, y * TILE, TILE + 0.5, TILE + 0.5);
      else if (ch === 'o') ctx.drawImage(sticker('tart'), x * TILE + 3, y * TILE + 3 + Math.sin(world.time * 4 + x) * 2, 26, 26);
      else if (LUCKY.has(ch)) ctx.drawImage(luckyBlock(), x * TILE, y * TILE - lift, TILE + 0.5, TILE + 0.5);
      else if (BLOCKS[ch]) ctx.drawImage(tile(BLOCKS[ch]), x * TILE, y * TILE - lift, TILE + 0.5, TILE + 0.5);
      // ch === 'P' 不画：补肾丸藏在空气里，要顶到才知道
    }
  }
  // 地面往下延伸
  for (let x = from; x <= to && viewH > BASE_H; x++) {
    if (world.tiles[rows - 1][x] !== '#') continue;
    for (let i = 0; i * TILE < viewH - BASE_H; i++) ctx.drawImage(terrain(theme.ground, x, rows + i), x * TILE, (rows + i) * TILE, TILE + 0.5, TILE + 0.5);
  }

  for (const b of world.platforms) {
    for (let i = 0; i < 3; i++) ctx.drawImage(tile('bridge'), 0, 0, 64, 32, b.x + (b.w / 3) * i, b.y, b.w / 3 + 0.5, b.w / 6);
  }

  const { checkpoint, goal } = world;
  const wave = Math.floor(world.time * 4) % 2 ? 'a' : 'b';
  if (checkpoint) ctx.drawImage(tile(checkpoint.hit ? `flag_yellow_${wave}` : 'flag_off'), checkpoint.x - 8, checkpoint.y - 48, 48, 48);
  if (goal) {
    // 终点：大门、旗杆和招牌
    ctx.drawImage(tile('door_closed_top'), goal.x + 28, goal.y - 80, 40, 40);
    ctx.drawImage(tile('door_closed'), goal.x + 28, goal.y - 40, 40, 40);
    ctx.fillStyle = '#35303f';
    ctx.fillRect(goal.x + 6, goal.y - 118, 7, 118);
    ctx.fillStyle = '#e8e8ee';
    ctx.fillRect(goal.x + 8, goal.y - 116, 3, 116);
    ctx.drawImage(tile(`flag_red_${wave}`), goal.x - 3, goal.y - 140, 48, 48);
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#35303f';
    ctx.strokeText(level.goal, goal.x + 48, goal.y - 90);
    ctx.fillStyle = '#ffe36b';
    ctx.fillText(level.goal, goal.x + 48, goal.y - 90);
  }

  for (const item of world.items) ctx.drawImage(sticker(item.kind), item.x - 4, item.y - 6, 32, 32);
  for (const e of world.enemies) {
    ctx.save();
    ctx.translate(e.x + e.w / 2, e.y + e.h);
    if (e.safe > 0 && Math.floor(world.time * 14) % 2) ctx.globalAlpha = 0.45;
    const size = LOOKS[e.type];
    if (size) {
      if (e.dead) ctx.scale(1.3, 0.3);
      ctx.rotate(Math.sin(world.time * 9) * (e.type === 'boss' ? 0.05 : 0.08));
      ctx.drawImage(sticker(e.type), -size / 2, -size + (size - e.h) * 0.3, size, size);
    } else {
      if (e.vx > 0) ctx.scale(-1, 1);
      // 老鼠、瓢虫没有压扁的图，自己压
      if (e.dead && !(theme.walker === 'slime_normal' && e.type === 'bag')) ctx.scale(1.15, 0.45);
      ctx.drawImage(enemy(enemyFrame(e, theme.walker)), -20, -39, 40, 40);
    }
    ctx.restore();
    if (e.type === 'boss' && !e.dead) {
      for (let i = 0; i < 5; i++) {
        ctx.drawImage(tile(i < e.hp ? 'hud_heart' : 'hud_heart_empty'), e.x + i * 15 - 2, e.y - 30, 18, 18);
      }
    }
  }
  for (const d of world.drops) ctx.drawImage(sticker('drop'), d.x - 3, d.y - 2, 14, 16);
  for (const s of world.shots) {
    ctx.save();
    ctx.translate(s.x + 6, s.y + 6);
    ctx.rotate(world.time * 18);
    ctx.fillStyle = '#a8720a';
    ctx.fillRect(-10, -3.5, 20, 7);
    ctx.fillStyle = '#ffdc4a';
    ctx.fillRect(-9, -2.5, 18, 5);
    ctx.restore();
  }
  // 过关后原地蹦两下庆祝
  const cheer = world.state === 'won' ? Math.abs(Math.sin((performance.now() - wonAt) / 170)) * 22 : 0;
  if (world.state !== 'dead') drawHero(ctx, { ...p, y: p.y - cheer }, world.time);

  for (const e of effects) {
    if (e.bump) continue;
    if (e.text) {
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#fff';
      const half = ctx.measureText(e.text).width / 2 + 6;
      const x = Math.max(camera + half, Math.min(e.x, camera + viewW - half));
      ctx.strokeText(e.text, x, e.y - 14);
      ctx.fillStyle = '#c8161d';
      ctx.fillText(e.text, x, e.y - 14);
    } else if (e.image) ctx.drawImage(sticker(e.image), e.x - 13, e.y - 13, 26, 26);
    else if (e.confetti) {
      ctx.fillStyle = e.color;
      ctx.fillRect(e.x - 3, e.y - 2, 6, 4 + 3 * Math.abs(Math.sin(e.life * 12)));
    }
    else {
      ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size || 3, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  overlay(p);
}

// 画在最上层的过关横幅和圆形转场（屏幕坐标，单位仍是游戏单位）
function overlay(p) {
  const now = performance.now();
  if (world.state === 'won') {
    const t = Math.min(1, (now - wonAt) / 420);
    const pop = 1 + Math.sin(t * Math.PI) * 0.35;
    ctx.save();
    ctx.translate(viewW / 2, viewTop + viewH * 0.32);
    ctx.scale(t * pop, t * pop);
    ctx.font = '900 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const text = stage < LEVELS.length - 1 ? '过关啦！' : '全部通关！';
    ctx.strokeStyle = '#35303f';
    ctx.lineWidth = 13;
    ctx.strokeText(text, 0, 4);
    ctx.lineWidth = 9;
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = '#ffd23a';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  // 进关时圆圈张开；过关、失手时圆圈合上
  const full = Math.hypot(viewW, viewH);
  let radius = full;
  if (now - irisAt < IRIS_MS) radius = full * ((now - irisAt) / IRIS_MS) ** 2;
  if (overAt && overAt - now < 380) radius = full * Math.max(0, (overAt - now) / 380) ** 2;
  if (radius >= full) return;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.rect(0, viewTop, viewW, viewH);
  ctx.arc(p.x + p.w / 2 - camera, Math.min(p.y + p.h / 2, viewTop + viewH), radius, 0, Math.PI * 2, true);
  ctx.fill();
}

let hudText = '';
function hud() {
  const p = world.player;
  const buffs = Object.keys(BUFFS).filter((k) => p.buffs[k] > 0).map((k) => `${BUFF_NAMES[k]} ${Math.ceil(p.buffs[k])}`);
  const seconds = Math.floor(elapsed + world.time);
  const text = [stage, Math.max(0, lives), tarts, seconds, ...buffs].join('|');
  if (text !== hudText) {
    hudText = text;
    $('#hud-lives').textContent = Math.max(0, lives);
    $('#hud-tarts').textContent = tarts;
    $('#hud-stage').textContent = `第 ${stage + 1} 关`;
    $('#hud-time').textContent = `⏱ ${seconds}`;
    $('#hud-buffs').replaceChildren(...buffs.map((t) => {
      const el = document.createElement('span');
      el.className = 'chip';
      el.textContent = t;
      return el;
    }));
  }
  $('#fire').hidden = p.power !== 'fries';
}

// ---- 流程 ----
function spawnWorld() {
  const checkpoint = world?.checkpoint?.hit ? world.checkpoint : null;
  if (world) elapsed += world.time;
  world = createWorld(LEVELS[stage], { spawn: checkpoint && { x: checkpoint.x, y: checkpoint.y }, power });
  effects = [];
  overAt = 0;
  release();
}

let screen = 'title';
function show(name) {
  screen = name;
  if (name === 'title') shuffleParade();
  for (const id of ['title', 'select', 'map', 'game', 'result']) $(`#${id}`).hidden = id !== name;
  $('#backdrop').hidden = name === 'game';
  if (name === 'map') placeWalker(false);
}

// 进关黑幕：第几关、剩几条命。点一下可以跳过
function intro(seconds) {
  introLeft = seconds;
  irisAt = -1e9;
  $('#intro-stage').textContent = `第 ${stage + 1} 关`;
  $('#intro-name').textContent = LEVELS[stage].name;
  $('#intro-lives').textContent = lives;
  $('#intro-tip').textContent = world.enemies.some((e) => e.type === 'boss') ? '打掉台风 Boss 才能过关' : '';
  $('#intro').hidden = false;
}
function endIntro() {
  introLeft = 0;
  $('#intro').hidden = true;
  irisAt = performance.now();
}

// keep：从上一关接着玩，命、蛋挞和形态带过去
function begin(keep = false) {
  if (!keep) {
    lives = LIVES;
    tarts = 0;
    power = 'small';
  }
  elapsed = 0;
  world = null;
  paused = false;
  $('#pause').hidden = true;
  show('game');
  resize();
  spawnWorld();
  intro(1.7);
  beep(660, 0.1); // 在点击里发声一次，iOS 才会解锁声音
}

function finish(won) {
  const seconds = Math.floor(elapsed + world.time);
  const best = load(`best.${stage}`, null);
  const record = won && (best === null || seconds < best);
  if (record) save(`best.${stage}`, seconds);
  if (won) save(`clear.${stage}`, true);
  const more = won && stage < LEVELS.length - 1;
  $('#result-title').textContent = won ? `${nameOf(character)}${more ? '过关啦！' : '全部通关！'}` : '游戏结束';
  $('#result-text').textContent = won ? `第 ${stage + 1} 关用时 ${seconds} 秒${record ? '，新纪录！' : ''}\n蛋挞 ${tarts} 个 · 剩 ${lives} 条命` : `蛋挞 ${tarts} 个\n再试一次吧`;
  $('#next').hidden = !more;
  $('#again').classList.toggle('primary', !more);
  world = null;
  release();
  show('result');
}

let last = 0;
function advance(dt) {
  step(world, keys, dt);
  if (world.state === 'play') power = world.player.power;
  for (const event of world.events.splice(0)) handle(event);
  for (const e of effects) {
    e.life -= dt;
    if (e.bump) continue;
    e.vy += (e.gravity || 0) * dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }
  effects = effects.filter((e) => e.life > 0);
}

function frame(now) {
  requestAnimationFrame(frame);
  // 切到后台回来时不补跑
  const elapsedFrame = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (!world) return drawMenu(now / 1000);
  if (introLeft > 0) {
    introLeft -= elapsedFrame;
    if (introLeft <= 0) endIntro();
  } else if (!paused && elapsedFrame > 0) {
    // 每帧走的时间和实际间隔完全一致，画面才不会一顿一顿；太长就切成几小步防穿墙
    const parts = Math.ceil(elapsedFrame / DT - 0.01);
    for (let i = 0; i < parts; i++) advance(elapsedFrame / parts);
    if (world.state === 'won' && (burst -= elapsedFrame) <= 0) {
      burst = 0.25;
      confetti();
    }
  }
  if (overAt && performance.now() > overAt) {
    if (world.state === 'won') return finish(true);
    if (lives <= 0) return finish(false);
    spawnWorld();
    intro(1.2);
  }
  draw();
  hud();
}

function confetti() {
  const x = camera + viewW * (0.15 + Math.random() * 0.7);
  const y = viewTop + viewH * (0.12 + Math.random() * 0.3);
  const colors = ['#ff5a5f', '#ffd23a', '#4bb8ee', '#2ecc71', '#c06ce0'];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    effects.push({ x, y, vx: Math.cos(a) * (60 + Math.random() * 90), vy: Math.sin(a) * 90 - 40, gravity: 220, life: 1.1, color: colors[i % colors.length], confetti: true });
  }
}

// ---- 菜单背景和大地图 ----
const backdrop = $('#backdrop');
const back = backdrop.getContext('2d', { alpha: false });
// 首页上的五只：每次回到首页重新随机，互不重复
const parade = Array.from({ length: 5 }, () => new Image());
function shuffleParade() {
  const all = Array.from({ length: COUNT }, (_, i) => i + 1);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  parade.forEach((image, i) => { image.src = src(all[i]); });
}
function drawMenu(time) {
  const ratio = Math.min(devicePixelRatio || 1, 1.5);
  const width = innerWidth;
  const height = innerHeight;
  if (backdrop.width !== Math.round(width * ratio) || backdrop.height !== Math.round(height * ratio)) {
    backdrop.width = Math.round(width * ratio);
    backdrop.height = Math.round(height * ratio);
    if (screen === 'map') placeWalker(false);
  }
  if (screen === 'map') {
    const points = [...document.querySelectorAll('#levels button:not([hidden])')].map((b) => {
      const r = b.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    });
    drawMap(back, width, height, ratio, time, points, $('#board').getBoundingClientRect());
  } else {
    const scale = backdrop.height / (height > width ? 640 : 400);
    drawStreet(back, backdrop.width, backdrop.height, scale, time, screen === 'title' ? parade : []);
  }
}

// 角色站到选中的关卡上
function placeWalker(animate) {
  const button = document.querySelectorAll('#levels button')[stage];
  const walker = $('#walker');
  walker.classList.toggle('moving', animate);
  walker.style.left = `${button.offsetLeft + button.offsetWidth / 2}px`;
  walker.style.top = `${button.offsetTop + 8}px`;
}

function refreshMap() {
  document.querySelectorAll('#levels button').forEach((button, i) => {
    const best = load(`best.${i}`, null);
    button.classList.toggle('cleared', Boolean(load(`clear.${i}`, false)) || best !== null);
    button.querySelector('small').textContent = `${LEVELS[i].name}${best === null ? '' : ` · ${best}秒`}`;
  });
}

// ---- 首页 ----
function choose(n) {
  character = n;
  save('character', n);
  hero.src = src(n);
  $('#current-name').textContent = nameOf(n);
  document.querySelectorAll('.current').forEach((img) => { img.src = src(n); });
  document.querySelectorAll('#roster button').forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === n));
}

$('#roster').append(...Array.from({ length: COUNT }, (_, i) => {
  const button = document.createElement('button');
  const img = document.createElement('img');
  img.src = src(i + 1);
  img.alt = '';
  const label = document.createElement('small');
  label.textContent = nameOf(i + 1);
  button.append(img, label);
  button.setAttribute('aria-label', nameOf(i + 1));
  button.onclick = () => choose(i + 1);
  return button;
}));

let shownArea = -1;
function setStage(n) {
  stage = n;
  save('stage', n);
  preloadScene(LEVELS[n].theme);
  if (LEVELS[n + 1]) preloadScene(LEVELS[n + 1].theme); // 下一关的远景趁空先下好
  $('#stage-name').textContent = `第 ${n + 1} 关 · ${LEVELS[n].name}`;
  document.querySelectorAll('#levels button').forEach((b, i) => b.setAttribute('aria-pressed', i === n));
  // 地图分两页，每页 5 关；换页时角色直接过去，不走动画
  const area = Math.floor(n / 5);
  const turned = area !== shownArea;
  shownArea = area;
  document.querySelectorAll('#levels button').forEach((b, i) => { b.hidden = Math.floor(i / 5) !== area; });
  $('#map-title').textContent = `大湾区地图 · ${area ? '二区' : '一区'}`;
  $('#area').textContent = area ? '‹ 一区' : '二区 ›';
  if (screen === 'map') placeWalker(!turned);
}
$('#area').onclick = () => setStage(shownArea ? 0 : 5);
$('#levels').append(...LEVELS.map((level, i) => {
  const button = document.createElement('button');
  const number = document.createElement('b');
  number.textContent = i + 1;
  button.append(number, document.createElement('small'));
  button.setAttribute('aria-label', `第 ${i + 1} 关 ${level.name}`);
  button.onclick = () => { setStage(i); beep(520 + i * 60, 0.07); };
  return button;
}));
function openMap() {
  refreshMap();
  show('map');
}

const soundLabel = () => { $('#sound').textContent = sound ? '声音开' : '声音关'; };
$('#sound').onclick = () => { sound = !sound; save('sound', sound); soundLabel(); };
function pick() {
  show('select');
  $('#roster [aria-pressed="true"]').scrollIntoView({ block: 'nearest' });
}
$('#start').onclick = pick;
$('#go').onclick = openMap;
$('#play').onclick = () => begin();
$('#map-back').onclick = pick;
$('#to-map').onclick = () => { if (!$('#next').hidden) setStage(stage + 1); openMap(); };
$('#intro').onclick = endIntro;
$('#back').onclick = () => show('title');
$('#again').onclick = () => begin();
$('#next').onclick = () => { setStage(stage + 1); begin(true); };
$('#home').onclick = pick;
const setPause = (value) => { paused = value; $('#pause').hidden = !value; release(); };
$('#menu').onclick = () => setPause(true);
$('#resume').onclick = () => setPause(false);
$('#quit').onclick = () => { world = null; openMap(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && world) setPause(true); });
// 手柄，以及用键盘操作菜单（游戏中的键盘按键在 KEYMAP）
createPad({
  playing: () => Boolean(world) && !paused,
  layer: () => (world ? (paused ? $('#pause') : null) : $(`#${screen}`)),
  back: () => {
    if (world) setPause(false);
    else $({ select: '#back', map: '#map-back', result: '#to-map' }[screen] || '#none')?.click();
  },
  pause: () => setPause(true),
  press: (name) => { if (name === 'a' && introLeft > 0) endIntro(); },
  preferred: (layer) => (layer === $('#select') ? $('#roster [aria-pressed="true"]') : null),
  // 手柄的按住状态并进触屏和键盘共用的那张表
  frame: (held) => {
    const now = { left: held.left, right: held.right, jump: held.a || held.b || held.dy < 0, fire: held.x || held.y || held.rt };
    let changed = false;
    for (const [name, on] of Object.entries(now)) {
      const id = `pad-${name}`;
      if (on === touches.has(id)) continue;
      if (on) touches.set(id, name); else touches.delete(id);
      changed = true;
    }
    if (changed) refresh();
  },
});
// 给自动化测试看状态用
window.dawanjiRun = { get world() { return world; }, get lives() { return lives; }, get parade() { return parade.map((i) => i.getAttribute('src')); } };

soundLabel();
setStage(stage);
choose(character);
const tartIcon = document.createElement('canvas');
tartIcon.width = tartIcon.height = 144;
tartIcon.getContext('2d').drawImage(sticker('tart'), 0, 0);
$('#hud-tart').prepend(tartIcon);
show('title');
requestAnimationFrame(frame);

whenFontReady(forget);
