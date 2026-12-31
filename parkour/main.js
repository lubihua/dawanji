// 页面部分：首页、操作、伪 3D 画面、声音。规则在 game.js。
import { PIXEL, ART, readArt } from './art-mode.js';
import { blocky, whenFontReady } from './pixel-canvas.js';
import { createGame, tick, move, jump, slide, stars, needed, height, LEVELS, MAX_LIVES } from './game.js?v=18bd909dce';
import { icon, sprite } from './art.js?v=18bd909dce';
import { scenery } from './scenery.js?v=18bd909dce';

const $ = (s) => document.querySelector(s);
document.body.classList.toggle('pixel', PIXEL);
// 按返回键回到旧页面时，画风改过就重新载入
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });
const src = (n) => `${ART}chars/${String(n).padStart(2, '0')}.webp?v=18bd909dce`;
const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-parkour.${name}`)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem(`dawanji-parkour.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};

const INK = '#35303f';
const POWER = { potato: '番薯：蛋挞自己飞过来', pill: '补肾丸：挡一次', cola: '可乐：无敌冲刺！', burger: '汉堡包：回一颗心' };
// 每座城市的配色：路边、路面、车道线、楼、窗、车
const THEMES = {
  广州: { side: '#a6e28c', road: '#8d93a6', line: '#fff', walls: ['#b7d4f0', '#f6c9a8', '#cfe8c4'], glass: '#fff', car: '#2eb85c' },
  珠海: { side: '#ffe3a3', road: '#9aa3b5', line: '#fff', walls: ['#fff3e0', '#bfe6f5', '#ffd0d8'], glass: '#5cb8e8', car: '#2f9be8' },
  佛山: { side: '#e9ddcc', road: '#a39a92', line: '#fff3c4', walls: ['#b9bcc4', '#d9b9a0', '#a9b7b0'], glass: '#5a6b7a', car: '#e8932f' },
  深圳: { side: '#3d3f7a', road: '#2a2c52', line: '#54e0ff', walls: ['#353a78', '#2b2f66', '#4a3f86'], glass: '#ffd96b', car: '#8f5cf0' },
  香港: { side: '#d9a877', road: '#6f6878', line: '#ffe08a', walls: ['#40457a', '#8a93c8', '#b4636a'], glass: '#ffe08a', car: '#d8362c' },
};

const runners = Array.from({ length: 22 }, (_, i) => {
  const image = new Image();
  image.src = src(i + 1);
  return image;
});

const canvas = $('#board');
const ctx = canvas.getContext('2d');
let unlocked = Math.max(1, Math.min(LEVELS.length, load('unlocked', 1)));
let level = load('level', 1);
if (!(level >= 1 && level <= unlocked)) level = unlocked;
let runner = load('runner', 1);
if (!(runner >= 1 && runner <= 22)) runner = 1;
let sound = load('sound', true);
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
const DEPTH = 7; // 越小透视越强
const FAR = 80;
let view = { w: 1, h: 1, horizon: 0, ground: 0, lane: 1, ratio: 1 };

function layout() {
  const box = $('#arena').getBoundingClientRect();
  if (!box.width || !box.height) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(box.width * ratio);
  const h = Math.round(box.height * ratio);
  canvas.width = w;
  canvas.height = h;
  view = { w, h, ratio, horizon: h * 0.34, ground: h * 0.84, lane: Math.min(w * 0.27, h * 0.2) };
}
addEventListener('resize', layout);

const scaleAt = (z) => DEPTH / (DEPTH + z);
/** 世界坐标（车道、高度米、前方距离）到屏幕。一条道宽 2 米。 */
function project(lane, up, z) {
  const s = scaleAt(z);
  return [view.w / 2 + lane * view.lane * s, view.horizon + (view.ground - view.horizon - up * (view.lane / 2)) * s, s];
}
function quad(points, color, edge) {
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (!edge) return;
  ctx.lineWidth = 2 * view.ratio;
  ctx.strokeStyle = edge;
  ctx.stroke();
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

// 天空和地标只画一次
let backdrop = null;
function skyline() {
  const key = [game.cfg.city, view.w, view.h].join();
  if (backdrop?.key !== key) {
    let image = document.createElement('canvas');
    image.width = view.w;
    image.height = Math.ceil((view.w * 196) / 360);
    const c = image.getContext('2d');
    c.scale(view.w / 360, view.w / 360);
    scenery(c, game.cfg.city);
    if (PIXEL) image = blocky(image, Math.max(2, view.ratio * 2));
    const top = c.getImageData(1, 1, 1, 1).data;
    backdrop = { key, image, sky: `rgb(${top[0]}, ${top[1]}, ${top[2]})` };
  }
  ctx.fillStyle = backdrop.sky;
  ctx.fillRect(0, 0, view.w, view.horizon);
  ctx.drawImage(backdrop.image, 0, view.horizon - backdrop.image.height);
}

function road(theme) {
  ctx.fillStyle = theme.side;
  ctx.fillRect(0, view.horizon, view.w, view.h - view.horizon);
  const near = -DEPTH * 0.55;
  strip(-1.62, 1.62, near, 400, INK);
  strip(-1.56, 1.56, near, 400, theme.road);
  // 车道虚线跟着跑的距离往后退
  const offset = game.d % 6;
  for (let z = -offset; z < FAR; z += 6) {
    if (z + 3 < near) continue;
    for (const lane of [-0.5, 0.5]) strip(lane - 0.025, lane + 0.025, Math.max(near, z), z + 3, theme.line);
  }
}

/** 路两边的楼。 */
function building(theme, side, k, z) {
  const tall = 4 + ((k * 7 + side * 3 + 20) % 5);
  const left = side * 2.05 - (side < 0 ? 1.5 : 0);
  panel(left, left + 1.5, 0, tall, z, theme.walls[(k + (side > 0 ? 1 : 0)) % theme.walls.length], INK);
  if (z > 45) return;
  for (let up = 1.2; up < tall - 0.6; up += 1.3) for (const dx of [0.18, 0.62, 1.06]) panel(left + dx, left + dx + 0.26, up, up + 0.7, z, theme.glass);
  panel(left + 0.1, left + 1.4, tall, tall + 0.3, z, INK);
}

function obstacle(o, z, theme) {
  const l = o.lane - 0.44;
  const r = o.lane + 0.44;
  if (o.type === 'low') {
    for (const x of [l + 0.06, r - 0.14]) panel(x, x + 0.08, 0, 0.55, z, INK);
    panel(l, r, 0.4, 0.95, z, '#fff', INK);
    for (let i = 0; i < 4; i++) panel(l + 0.02 + i * 0.22, l + 0.13 + i * 0.22, 0.42, 0.93, z, '#e8392f');
    return;
  }
  if (o.type === 'high') {
    for (const x of [l, r - 0.06]) panel(x, x + 0.06, 0, 2.9, z, INK);
    panel(l, r, 1.35, 2.5, z, '#ffc22e', INK);
    const [x, y, s] = project(o.lane, 1.92, z);
    text('蹲 ▼', x, y, view.lane * 0.22 * s, INK, null);
    return;
  }
  // 车：车顶和朝里的侧面做出长度
  const back = z + o.len;
  const front = Math.max(z, -DEPTH * 0.5);
  if (o.lane) {
    const x = o.lane > 0 ? l : r;
    quad([project(x, 0.25, front), project(x, 2.4, front), project(x, 2.4, back), project(x, 0.25, back)], theme.car, INK);
    quad([project(x, 1.3, front), project(x, 2.1, front), project(x, 2.1, back), project(x, 1.3, back)], '#cdeaff');
  }
  const roof = (a, b, color, edge) => quad([project(a, 2.4, front), project(b, 2.4, front), project(b, 2.4, back), project(a, 2.4, back)], color, edge);
  roof(l, r, theme.car, INK);
  roof(o.lane - 0.24, o.lane + 0.24, '#fdfaf0', INK);
  if (z < -DEPTH * 0.5) return;
  panel(l + 0.04, l + 0.2, 0, 0.3, z, INK);
  panel(r - 0.2, r - 0.04, 0, 0.3, z, INK);
  panel(l, r, 0.25, 2.4, z, theme.car, INK);
  panel(l + 0.08, r - 0.08, 1.25, 2.1, z, '#cdeaff', INK);
  panel(o.lane - 0.02, o.lane + 0.02, 1.25, 2.1, z, INK);
  panel(l + 0.08, l + 0.24, 0.5, 0.75, z, '#fff3b0', INK);
  panel(r - 0.24, r - 0.08, 0.5, 0.75, z, '#fff3b0', INK);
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
  skyline();
  road(theme);
  // 所有立着的东西按远近排好，从远画到近
  const scene = [];
  const d = game.d;
  const behind = -DEPTH * 0.5;
  const visible = (z) => z > behind && z < FAR;
  for (let k = Math.floor(d / 9); k * 9 - d < FAR; k++) {
    const z = k * 9 - d;
    if (z > behind) for (const side of [-1, 1]) scene.push([z + 0.1, () => building(theme, side, k, z)]);
  }
  for (const row of game.rows) {
    for (const o of row.obstacles) {
      const z = o.z - d;
      // 撞坏的东西不再画
      if (!o.hit && z < FAR && z + o.len > behind) scene.push([z, () => obstacle(o, z, theme)]);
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
  game = createGame({ level });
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
  if (win && level < LEVELS.length) {
    unlocked = Math.max(unlocked, level + 1);
    save('unlocked', unlocked);
  }
  $('#result-title').textContent = !win ? '撞晕啦' : level === LEVELS.length ? '大湾区跑完啦！' : `${game.cfg.city}过关！`;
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
    if (countdown > 0) countdown -= dt;
    else tick(game, dt);
    $('#ready').hidden = countdown <= 0;
    $('#ready').textContent = String(Math.max(1, Math.ceil(countdown)));
    for (const event of game.events.splice(0)) handle(event);
    for (const f of floats) f.life -= dt;
    floats = floats.filter((f) => f.life > 0);
  }
  if (overAt && performance.now() > overAt) return finish();
  draw();
  hud();
}

// ---- 首页 ----
function choose() {
  document.querySelectorAll('#roster button').forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === runner));
  const all = record();
  $('#levels').querySelectorAll('button').forEach((b, i) => {
    const open = i + 1 <= unlocked;
    b.disabled = !open;
    b.setAttribute('aria-pressed', i + 1 === level);
    b.querySelector('small').textContent = open ? '★'.repeat(all[i + 1] || 0) + '☆'.repeat(3 - (all[i + 1] || 0)) : '未解锁';
  });
  const cfg = LEVELS[level - 1];
  $('#about').textContent = `${cfg.length} 米 · ${cfg.hint}`;
  $('#sound').textContent = sound ? '声音开' : '声音关';
}
$('#roster').append(...runners.map((_, i) => {
  const button = document.createElement('button');
  const img = document.createElement('img');
  img.src = src(i + 1);
  img.alt = '';
  button.append(img);
  button.setAttribute('aria-label', `${i + 1} 号跑手`);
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
// 给自动化测试看状态用
window.dawanjiParkour = { get game() { return game; } };

home();
if (PIXEL) document.querySelectorAll('img[src^="img/"]').forEach((img) => { img.src = `${ART}${img.getAttribute('src')}`; });
whenFontReady(() => { backdrop = null; });
if (!load('seen', false)) help(true);
requestAnimationFrame(frame);
