// 页面部分：首页、操作、伪 3D 画面、声音。规则在 game.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=a6fbef1cfc';
import { blocky } from './pixel-canvas.js?v=a6fbef1cfc';
import { createGame, tick, move, jump, slide, stars, needed, height, positionOf, LEVELS, MAX_LIVES, CAR_LONG, PACES } from './game.js?v=a6fbef1cfc';
import { icon, sprite } from './art.js?v=a6fbef1cfc';
import { SPRITES } from './sprites.js?v=a6fbef1cfc';
import { createPad } from './pad.js?v=a6fbef1cfc';
import { nameOf } from './names.js?v=a6fbef1cfc';

const $ = (s) => document.querySelector(s);
document.body.classList.toggle('pixel', PIXEL);
// 按返回键回到旧页面时，画风改过就重新载入
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });
const src = (n) => `${ART}chars/${String(n).padStart(2, '0')}.webp?v=a6fbef1cfc`;
const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-parkour.${name}`)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem(`dawanji-parkour.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};

const INK = '#35303f';
const POWER = { potato: '番薯：蛋挞自己飞过来', pill: '补肾丸：挡一次', cola: '可乐：无敌冲刺！', burger: '汉堡包：回一颗心' };
// 每座城市的图片前缀和地面配色：路边、地砖缝、路面、车道线、路沿两色
const THEMES = {
  广州: { key: 'gz', side: '#9fdc86', joint: '#8cca74', road: '#868da3', line: '#fff', kerb: ['#e8483c', '#fff'] },
  珠海: { key: 'zh', side: '#ffdf9c', joint: '#eec680', road: '#8f9ab0', line: '#fff', kerb: ['#2f9be8', '#fff'] },
  佛山: { key: 'fs', side: '#e8d9c2', joint: '#cdb99b', road: '#98908a', line: '#fff3c4', kerb: ['#a5302a', '#e8c268'] },
  深圳: { key: 'sz', side: '#2e3068', joint: '#4a4fa0', road: '#1f2142', line: '#54e0ff', kerb: ['#ff4fa3', '#54e0ff'] },
  香港: { key: 'hk', side: '#b98d74', joint: '#9d735c', road: '#544f66', line: '#ffe08a', kerb: ['#ffc22e', '#35303f'] },
  澳门: { key: 'mo', side: '#cfc8d8', joint: '#3a3450', road: '#2c2748', line: '#ffd98a', kerb: ['#ffd23a', '#c8323c'] },
  东莞: { key: 'dg', side: '#b8dc94', joint: '#a2c87e', road: '#8a8f9e', line: '#fff', kerb: ['#e8842c', '#fff'] },
  惠州: { key: 'hz', side: '#cfe8d4', joint: '#b3d3bb', road: '#8b98a2', line: '#fff', kerb: ['#2f8f74', '#fff'] },
  中山: { key: 'zs', side: '#f6d9cf', joint: '#e6bfb3', road: '#938c9e', line: '#fff', kerb: ['#d8577a', '#fff'] },
  江门: { key: 'jm', side: '#b9d670', joint: '#dcc860', road: '#9a9084', line: '#fff3c4', kerb: ['#8a5a3a', '#f3ead8'] },
  肇庆: { key: 'zq', side: '#b9dcc0', joint: '#9cc6a6', road: '#848f96', line: '#fff', kerb: ['#3f7a4a', '#e8c268'] },
};

// ---- 渲染好的图片（Blender，见 tools/city.py） ----
const art = new Map();
/** 第一次用到才下载。返回 { levels: [原图, 半尺寸, 四分之一], ready }。 */
function picture(name) {
  let entry = art.get(name);
  if (entry) return entry;
  entry = { levels: [], ready: false };
  art.set(name, entry);
  const image = new Image();
  image.onload = () => {
    let full = image;
    if (PIXEL) {
      const base = document.createElement('canvas');
      base.width = image.naturalWidth;
      base.height = image.naturalHeight;
      base.getContext('2d').drawImage(image, 0, 0);
      full = blocky(base, name.endsWith('-sky') ? 4 : 3);
    }
    entry.levels = [full];
    // 远处的东西很小，直接用原图缩会闪，先备两档小图
    for (let i = 0; i < 2 && !PIXEL; i++) {
      const from = entry.levels[i];
      const half = document.createElement('canvas');
      half.width = Math.max(1, Math.round(from.width / 2));
      half.height = Math.max(1, Math.round(from.height / 2));
      half.getContext('2d').drawImage(from, 0, 0, half.width, half.height);
      entry.levels.push(half);
    }
    entry.ready = true;
  };
  image.onerror = () => { art.delete(name); };
  image.src = `art/${name}.webp?v=a6fbef1cfc`;
  return entry;
}
const cityArt = (city) => [...Object.keys(SPRITES).filter((n) => n.startsWith(`${THEMES[city].key}-`)), `${THEMES[city].key}-sky`, 'barrier', 'gate'];
/** 这座城市的图是不是都下载好了（顺便开始下载）。 */
const loaded = (city) => cityArt(city).map((name) => picture(name).ready).every(Boolean);

const runners = Array.from({ length: 22 }, (_, i) => {
  const image = new Image();
  image.src = src(i + 1);
  return image;
});

const canvas = $('#board');
const ctx = canvas.getContext('2d');
// 所有城市都直接开放，记住上次选的那座
let level = load('level', 1);
if (!(level >= 1 && level <= LEVELS.length)) level = 1;
let runner = load('runner', 1);
if (!(runner >= 1 && runner <= 22)) runner = 1;
let sound = load('sound', true);
let pace = load('pace', 'mid');
if (!PACES[pace]) pace = 'mid';
let game = null;
let countdown = 0;
let paused = false;
let floats = [];
let overAt = 0;
let clock = 0;
let audio = null;

function beep(freq, length = 0.08, delay = 0, type = 'square') {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!sound || !Ctx) return;
  audio = audio || new Ctx();
  if (audio.state === 'suspended') audio.resume();
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

// ---- 操作：滑一下做一个动作，手指不用抬起来就生效 ----
let swipe = null;
const playing = () => game && !paused && !game.over && countdown <= 0;
$('#arena').addEventListener('pointerdown', (e) => { swipe = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  swipe = null;
  if (!playing()) return;
  if (Math.abs(dx) > Math.abs(dy)) move(game, Math.sign(dx));
  else if (dy < 0) jump(game);
  else slide(game);
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => { swipe = null; });
const KEYS = {
  ArrowLeft: (g) => move(g, -1), KeyA: (g) => move(g, -1), ArrowRight: (g) => move(g, 1), KeyD: (g) => move(g, 1),
  ArrowUp: jump, KeyW: jump, Space: jump, ArrowDown: slide, KeyS: slide,
};
addEventListener('keydown', (e) => {
  if (!game || !KEYS[e.code]) return;
  e.preventDefault();
  if (!e.repeat && playing()) KEYS[e.code](game);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- 伪 3D：z 是离跑手前方几米，lane 是第几条道 ----
const DEPTH = 7; // 和渲染图片用的相机一致
const CAMERA = 5.9; // 相机高度（米），同上
const FAR = 85;
let view = { w: 1, h: 1, horizon: 0, ground: 0, lane: 1, ratio: 1 };

function layout() {
  const box = $('#arena').getBoundingClientRect();
  if (!box.width || !box.height) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(box.width * ratio);
  const h = Math.round(box.height * ratio);
  canvas.width = w;
  canvas.height = h;
  const lane = Math.min(w * 0.27, h * 0.2);
  view = { w, h, ratio, horizon: h * 0.34, ground: h * 0.34 + (CAMERA / 2) * lane, lane };
}
addEventListener('resize', layout);

const scaleAt = (z) => DEPTH / (DEPTH + z);
/** 世界坐标（车道、高度米、前方距离）到屏幕。一条道宽 2 米。 */
function project(lane, up, z) {
  const s = scaleAt(z);
  return [view.w / 2 + lane * view.lane * s, view.horizon + (view.ground - view.horizon - up * (view.lane / 2)) * s, s];
}
function quad(points, color) {
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
/** 一段平铺在地上的带子。 */
function strip(a, b, z0, z1, color) {
  quad([project(a, 0, z0), project(b, 0, z0), project(b, 0, z1), project(a, 0, z1)], color);
}
/** 正对镜头的长方块。 */
function panel(left, right, bottom, top, z, color, edge) {
  const [x0, y0, s] = project(left, bottom, z);
  const [x1, y1] = project(right, top, z);
  ctx.fillStyle = color;
  ctx.fillRect(x0, y1, x1 - x0, y0 - y1);
  if (!edge) return;
  ctx.lineWidth = Math.max(1, 3 * s * view.ratio);
  ctx.strokeStyle = edge;
  ctx.strokeRect(x0, y1, x1 - x0, y0 - y1);
}
function text(value, x, y, size, color, edge = '#fff') {
  ctx.font = `900 ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  if (edge) {
    ctx.lineWidth = size * 0.22;
    ctx.strokeStyle = edge;
    ctx.strokeText(value, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

/** 把渲染图立在赛道上。mirror 用于右边的车和房子。 */
function stand(name, lane, z, mirror = false) {
  const entry = picture(name);
  const meta = SPRITES[name];
  if (!entry.ready || !meta) return;
  const [ax, ay, ppm, w, h] = meta;
  const [x, y, s] = project(lane, 0, z);
  const k = ((view.lane / 2) * s) / ppm;
  const image = entry.levels[k < 0.3 ? 2 : k < 0.6 ? 1 : 0] || entry.levels[0];
  ctx.save();
  ctx.translate(x, y);
  if (mirror) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = !PIXEL || k < 1;
  ctx.drawImage(image, -ax * k, -ay * k, w * k, h * k);
  ctx.restore();
}

// 天空和地标
const skyColor = new Map();
function skyline(theme) {
  const entry = picture(`${theme.key}-sky`);
  ctx.fillStyle = skyColor.get(theme.key) || '#8fd4ff';
  ctx.fillRect(0, 0, view.w, view.horizon);
  if (!entry.ready) return;
  const image = entry.levels[0];
  if (!skyColor.has(theme.key)) {
    const probe = document.createElement('canvas');
    probe.width = probe.height = 1;
    const c = probe.getContext('2d');
    c.drawImage(image, 0, 0, image.width, 8, 0, 0, 1, 1);
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
    skyColor.set(theme.key, `rgb(${r}, ${g}, ${b})`);
  }
  // 竖屏按宽度铺满；横屏太宽时缩小一点保住地标，两边用镜像接上
  const k = Math.min(Math.max(view.w / image.width, view.horizon / image.height), view.horizon / (image.height * 0.82));
  const w = image.width * k;
  const h = image.height * k;
  const left = (view.w - w) / 2;
  const top = view.horizon - h + 1;
  ctx.drawImage(image, left, top, w, h);
  if (left <= 0) return;
  // 两边只镜像最靠边的一条（没有地标），不然会冒出好几个广州塔
  for (const [edge, from, share, dir] of [[left, 0, 0.16, -1], [left + w, 0.86, 0.14, 1]]) {
    const piece = w * share;
    for (let i = 0; dir < 0 ? edge - i * piece > 0 : edge + i * piece < view.w; i++) {
      ctx.save();
      ctx.translate(edge + dir * i * piece, 0);
      // 一正一反地接，接缝处对得上
      ctx.scale(i % 2 ? 1 : -1, 1);
      const x = i % 2 === 0 ? (dir < 0 ? 0 : -piece) : (dir < 0 ? -piece : 0);
      ctx.drawImage(image, image.width * from, 0, image.width * share, image.height, x, top, piece + 1, h);
      ctx.restore();
    }
  }
}

function road(theme) {
  ctx.fillStyle = theme.side;
  ctx.fillRect(0, view.horizon, view.w, view.h - view.horizon);
  const near = -DEPTH * 0.55;
  // 人行道的砖缝
  for (let z = -(game.d % 3); z < 50; z += 3) if (z > near) strip(-9, 9, z, z + 0.14, theme.joint);
  strip(-1.6, 1.6, near, 500, theme.road);
  // 路沿两色相间、车道虚线，都跟着跑的距离往后退
  const offset = game.d % 6;
  for (let z = -offset - 6; z < FAR; z += 3) {
    if (z + 3 < near) continue;
    const color = theme.kerb[Math.round((z + offset) / 3 + 2) % 2];
    for (const lane of [-1.69, 1.6]) strip(lane, lane + 0.09, Math.max(near, z), z + 3, color);
  }
  for (let z = -offset; z < FAR; z += 6) {
    if (z + 3 < near) continue;
    for (const lane of [-0.5, 0.5]) strip(lane - 0.025, lane + 0.025, Math.max(near, z), z + 3, theme.line);
  }
  // 每隔一段一条斑马线
  const cross = 70 - (game.d % 90);
  if (cross > near && cross < FAR) for (let lane = -1.45; lane < 1.45; lane += 0.36) strip(lane, lane + 0.2, cross, cross + 3.2, '#ffffffc0');
}

function obstacle(o, z, theme) {
  if (o.type !== 'car') {
    stand(o.type === 'low' ? 'barrier' : 'gate', o.lane, z);
    return;
  }
  const name = `${theme.key}-${o.len === CAR_LONG ? 'long' : 'short'}-${o.lane ? 'left' : 'mid'}`;
  stand(name, o.lane, z, o.lane > 0);
  // 迎面开来的车亮大灯、顶上挂警示
  if (!o.v || z < 0) return;
  const [x, y, s] = project(o.lane, 3.6, z);
  if (Math.floor(clock * 6) % 2) text('!', x, y, view.lane * 0.55 * s + 8 * view.ratio, '#e8392f');
}

function thing(name, lane, up, z, size) {
  const [x, y, s] = project(lane, up, z);
  const px = view.lane * size * s;
  if (px < 3) return;
  const image = sprite(icon(name), Math.round(px));
  if (image) ctx.drawImage(image, x - px / 2, y - px / 2, px, px);
}

function finishArch(z) {
  for (const x of [-1.75, 1.62]) panel(x, x + 0.13, 0, 3.6, z, '#e8392f', INK);
  panel(-1.75, 1.75, 2.8, 3.9, z, '#ffc22e', INK);
  const [x, y, s] = project(0, 3.35, z);
  text(`${game.cfg.city} 终点`, x, y, view.lane * 0.4 * s, '#c8161d');
}

function hero() {
  const up = height(game);
  const [x, floor] = project(game.x, 0, 0);
  const [, y] = project(game.x, up, 0);
  ctx.fillStyle = '#35303f40';
  ctx.beginPath();
  ctx.ellipse(x, floor, view.lane * 0.34 * (1 - up / 5), view.lane * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  const tall = view.lane * 1.05;
  const image = sprite(runners[runner - 1], tall);
  if (!image) return;
  if (game.rush > 0) {
    ctx.strokeStyle = '#ffffffc0';
    ctx.lineWidth = 4 * view.ratio;
    for (let i = -2; i <= 2; i++) {
      const at = x + i * view.lane * 0.2;
      const start = floor + ((clock * 500 + i * 37) % 30);
      ctx.beginPath();
      ctx.moveTo(at, start);
      ctx.lineTo(at, start + view.lane * 0.35);
      ctx.stroke();
    }
  }
  // 受伤后闪一闪
  if (game.safe > 0 && game.rush <= 0 && Math.floor(clock * 12) % 2) return;
  const running = countdown <= 0 && !up && game.slide <= 0;
  const bounce = running ? Math.abs(Math.sin(clock * 12)) * view.lane * 0.07 : 0;
  ctx.save();
  ctx.translate(x, y - bounce);
  ctx.rotate((game.lane - game.x) * 0.22 + (running ? Math.sin(clock * 12) * 0.05 : 0));
  if (game.slide > 0) ctx.scale(1.2, 0.55);
  const width = (image.width / image.height) * tall;
  ctx.drawImage(image, -width / 2, -tall, width, tall);
  ctx.restore();
  if (game.shield) {
    ctx.strokeStyle = '#ffb300';
    ctx.lineWidth = 4 * view.ratio;
    ctx.beginPath();
    ctx.ellipse(x, y - tall * (game.slide > 0 ? 0.28 : 0.5), tall * 0.48, tall * (game.slide > 0 ? 0.36 : 0.58), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function draw() {
  const theme = THEMES[game.cfg.city];
  ctx.clearRect(0, 0, view.w, view.h);
  skyline(theme);
  road(theme);
  // 所有立着的东西按远近排好，从远画到近
  const scene = [];
  const d = game.d;
  const behind = -DEPTH * 0.5;
  const visible = (z) => z > behind && z < FAR;
  // 两边每 7 米一栋楼，楼之间隔一段摆一棵树或灯柱
  for (let k = Math.floor(d / 7) - 1; k * 7 - d < FAR; k++) {
    const z = k * 7 - d;
    for (const side of [-1, 1]) {
      const house = `${theme.key}-house${(((k * 3 + side) % 4) + 4) % 4}`;
      if (z > behind) scene.push([z + 0.1, () => stand(house, side * 2.1, z, side > 0)]);
      // 横屏两边很空，再往外排两列房子
      for (let row = 1; view.w > view.h && row <= 3; row++) {
        const far = z + row * 3;
        if (visible(far)) scene.push([far + 0.2, () => stand(`${theme.key}-house${(((k + row * 2) % 4) + 4) % 4}`, side * (2.1 + row * 1.8), far, side > 0)]);
      }
      const at = z + 5.5;
      if (visible(at) && (k + (side > 0 ? 1 : 0)) % 2 === 0) scene.push([at, () => stand(`${theme.key}-prop`, side * 1.95, at, side > 0)]);
    }
  }
  for (const row of game.rows) {
    for (const o of row.obstacles) {
      const z = positionOf(o, d) - d;
      // 撞坏的东西不再画
      // 跑过去的东西很快淡掉，不挡着主角
      const fade = z < -0.3 ? Math.max(0, 0.45 + (z + 0.3) / 4) : 1;
      if (!o.hit && z < FAR && z + o.len > behind && fade > 0) {
        scene.push([z, () => { ctx.globalAlpha = fade; obstacle(o, Math.max(z, behind), theme); ctx.globalAlpha = 1; }]);
      }
    }
  }
  for (const t of game.tarts) if (!t.taken && visible(t.z - d)) scene.push([t.z - d, () => thing('tart', t.lane, 0.6, t.z - d, 0.42)]);
  for (const i of game.items) if (!i.taken && visible(i.z - d)) scene.push([i.z - d, () => thing(i.type, i.lane, 0.9 + Math.sin(clock * 6) * 0.15, i.z - d, 0.6)]);
  const goal = game.cfg.length - d;
  if (goal < FAR && goal > behind) scene.push([goal + 0.2, () => finishArch(goal)]);
  scene.push([0, hero]);
  scene.sort((a, b) => b[0] - a[0]);
  for (const [, paintIt] of scene) paintIt();
  for (const f of floats) {
    const size = 17 * view.ratio;
    text(f.text, view.w / 2, view.h * 0.3 - (1.2 - f.life) * 30 * view.ratio, size, '#c8161d');
  }
}

let hudText = '';
function hud() {
  const lives = '♥'.repeat(game.lives) + '♡'.repeat(MAX_LIVES - game.lives);
  const buffs = [game.rush > 0 && `冲刺 ${Math.ceil(game.rush)}`, game.magnet > 0 && `吸蛋挞 ${Math.ceil(game.magnet)}`, game.shield && '护盾'].filter(Boolean).join(' · ');
  $('#progress i').style.width = `${Math.min(100, (game.d / game.cfg.length) * 100)}%`;
  const value = [lives, `蛋挞 ${game.eaten}`, buffs].join('|');
  if (value === hudText) return;
  hudText = value;
  $('#hud-lives').textContent = lives;
  $('#hud-tarts').textContent = `蛋挞 ${game.eaten}`;
  $('#buffs').textContent = buffs;
  $('#buffs').hidden = !buffs;
}

function handle(event) {
  const float = (value) => { floats = [{ text: value, life: 1.2 }]; };
  if (event.type === 'move') beep(420, 0.04, 0, 'triangle');
  if (event.type === 'jump') beep(520, 0.12, 0, 'triangle');
  if (event.type === 'slide') beep(260, 0.12, 0, 'triangle');
  if (event.type === 'tart') beep(1200, 0.05, 0, 'triangle');
  if (event.type === 'power') { float(POWER[event.kind]); [520, 660, 880].forEach((f, i) => beep(f, 0.08, i * 0.06)); }
  if (event.type === 'smash') beep(150, 0.12, 0, 'sawtooth');
  if (event.type === 'shield') { float('补肾丸挡住了！'); beep(330, 0.3, 0, 'triangle'); }
  if (event.type === 'hit') { float('哎哟！'); beep(180, 0.3, 0, 'sawtooth'); }
  if (event.type === 'win' || event.type === 'lose') {
    overAt = performance.now() + 900;
    (event.type === 'win' ? [523, 659, 784, 1047] : [440, 330, 220]).forEach((f, i) => beep(f, 0.16, i * 0.13));
  }
}

// ---- 流程 ----
function show(name) {
  for (const id of ['title', 'game', 'result']) $(`#${id}`).hidden = id !== name;
}
const setPause = (value) => { paused = value; $('#pause').hidden = !value; };

function begin() {
  game = createGame({ level, pace });
  countdown = 3;
  floats = [];
  overAt = 0;
  hudText = '';
  setPause(false);
  show('game');
  layout();
  beep(660); // 在点击里发声一次，iOS 才会解锁声音
}

const record = () => load('stars', {});
function finish() {
  const got = stars(game);
  const all = record();
  all[level] = Math.max(all[level] || 0, got);
  save('stars', all);
  const win = game.over === 'win';
  $('#result-title').textContent = !win ? `${nameOf(runner)}撞晕啦` : LEVELS.every((_, i) => all[i + 1] > 0) ? '大湾区跑完啦！' : `${nameOf(runner)}跑通${game.cfg.city}！`;
  $('#stars').textContent = '★'.repeat(got) + '☆'.repeat(3 - got);
  const meters = Math.min(game.cfg.length, Math.floor(game.d));
  $('#result-text').textContent = `跑了 ${meters}/${game.cfg.length} 米 · 撞了 ${game.hits} 次\n蛋挞 ${game.eaten}（拿星要 ${needed(game)}）· ${game.score} 分`;
  $('#hero').src = src(runner);
  $('#next').hidden = !win || level >= LEVELS.length;
  game = null;
  show('result');
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (!game) return;
  if (!paused) {
    clock += dt;
    // 图没下完不开跑，免得撞上看不见的东西
    const ready = loaded(game.cfg.city);
    if (countdown > 0) countdown -= ready ? dt : 0;
    else tick(game, dt);
    $('#ready').hidden = countdown <= 0;
    $('#ready').textContent = ready ? String(Math.max(1, Math.ceil(countdown))) : '加载中…';
    for (const event of game.events.splice(0)) handle(event);
    for (const f of floats) f.life -= dt;
    floats = floats.filter((f) => f.life > 0);
  }
  if (overAt && performance.now() > overAt) return finish();
  draw();
  hud();
}

// ---- 首页 ----
const markPace = () => document.querySelectorAll('.speeds button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pace === pace));
for (const group of document.querySelectorAll('.speeds')) {
  group.append(...Object.entries(PACES).map(([key, { name }]) => {
    const button = document.createElement('button');
    button.textContent = name;
    button.dataset.pace = key;
    button.onclick = () => {
      pace = key;
      save('pace', pace);
      if (game) game.pace = pace; // 暂停时改，继续跑就生效
      markPace();
    };
    return button;
  }));
}
function choose() {
  document.querySelectorAll('#roster button').forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === runner));
  const all = record();
  $('#levels').querySelectorAll('button').forEach((b, i) => {
    b.setAttribute('aria-pressed', i + 1 === level);
    b.querySelector('small').textContent = '★'.repeat(all[i + 1] || 0) + '☆'.repeat(3 - (all[i + 1] || 0));
  });
  const cfg = LEVELS[level - 1];
  $('#about').textContent = `${cfg.length} 米 · ${cfg.hint}`;
  $('#sound').textContent = sound ? '声音开' : '声音关';
  markPace();
  loaded(cfg.city); // 提前下载选中城市的图
}
$('#roster').append(...runners.map((_, i) => {
  const button = document.createElement('button');
  const img = document.createElement('img');
  img.src = src(i + 1);
  img.alt = '';
  const label = document.createElement('small');
  label.textContent = nameOf(i + 1);
  button.append(img, label);
  button.setAttribute('aria-label', nameOf(i + 1));
  button.onclick = () => { runner = i + 1; save('runner', runner); choose(); };
  return button;
}));
$('#levels').append(...LEVELS.map((cfg, i) => {
  const button = document.createElement('button');
  button.append(cfg.city, document.createElement('small'));
  button.onclick = () => { level = i + 1; save('level', level); choose(); };
  return button;
}));
$('#sound').onclick = () => { sound = !sound; save('sound', sound); choose(); };
const home = () => { game = null; show('title'); choose(); };
$('#start').onclick = begin;
$('#again').onclick = begin;
$('#next').onclick = () => { level += 1; save('level', level); begin(); };
$('#home').onclick = home;
$('#menu').onclick = () => setPause(true);
$('#resume').onclick = () => setPause(false);
$('#quit').onclick = home;
document.addEventListener('visibilitychange', () => { if (document.hidden && game) setPause(true); });
// 玩法说明：第一次来自动弹出
const help = (open) => {
  $('#help').hidden = !open;
  if (open) $('#help .sheet').scrollTop = 0;
  else save('seen', true);
};
$('#help-open').onclick = () => help(true);
$('#help-pause').onclick = () => help(true);
$('#help-close').onclick = () => help(false);
// 手柄，以及用键盘操作菜单（游戏中的键盘按键在 KEYS）
const PAD = { left: KEYS.ArrowLeft, right: KEYS.ArrowRight, up: jump, a: jump, down: slide, b: slide };
createPad({
  playing: () => Boolean(game) && !paused && !game.over && $('#help').hidden,
  layer: () => {
    if (!$('#help').hidden) return $('#help');
    if (game) return paused ? $('#pause') : null;
    return $('#result').hidden ? $('#title') : $('#result');
  },
  back: () => {
    if (!$('#help').hidden) help(false);
    else if (game) setPause(false);
    else if (!$('#result').hidden) home();
  },
  pause: () => setPause(true),
  press: (name) => { if (playing()) PAD[name]?.(game); },
});
// 给自动化测试看状态用
window.dawanjiParkour = { get game() { return game; } };

home();
if (PIXEL) document.querySelectorAll('img[src^="img/"]').forEach((img) => { img.src = `${ART}${img.getAttribute('src')}`; });
if (!load('seen', false)) help(true);
requestAnimationFrame(frame);
