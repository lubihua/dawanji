// 页面部分：首页、操作、画面、声音。规则在 game.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=163b589d3d';
import { whenFontReady } from './pixel-canvas.js?v=163b589d3d';
import { createGame, tick, push, flap, roar, stars, reach, needed, LEVELS, W, H, RAGE_FULL } from './game.js?v=163b589d3d';
import { icon, eagle as drawEagle, sprite } from './art.js?v=163b589d3d';
import { scenery, placeName } from './scenery.js?v=163b589d3d';
import { nameOf } from './names.js?v=163b589d3d';

const $ = (s) => document.querySelector(s);
document.body.classList.toggle('pixel', PIXEL);
// 按返回键回到旧页面时，画风改过就重新载入
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });
const src = (n) => `${ART}heads/${String(n).padStart(2, '0')}.webp?v=163b589d3d`;
const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-chase.${name}`)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem(`dawanji-chase.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};

const INK = '#35303f';
const NAMES = { burger: '汉堡包：变大，挡得更宽', cola: '可乐：跑得更快', snail: '螺蛳粉：熏晕老鹰', pill: '补肾丸：挡一次抓捕' };
const BUFF_NAMES = { burger: '变大', cola: '加速' };
// 场地外面的底色
const PAGE = { 广州: '#8fd4ff', 珠海: '#63c6ee', 佛山: '#f59a7a', 深圳: '#262b66', 香港: '#6a5a9e' };
const PADS = ['#ff6fa5', '#ffc226', '#2fc4b8', '#8f7dff'];

const heads = Array.from({ length: 22 }, (_, i) => {
  const image = new Image();
  image.src = src(i + 1);
  return image;
});

const canvas = $('#board');
const ctx = canvas.getContext('2d');
let level = load('level', 1);
if (!LEVELS[level - 1]) level = 1;
let hen = load('hen', 1);
if (!(hen >= 1 && hen <= 22)) hen = 1;
let sound = load('sound', true);
let game = null;
let countdown = 0;
let paused = false;
let floats = [];
let shout = 0; // 发威的冲击波还剩几秒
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

// ---- 操作：手指在场地任意位置拖，鸡妈妈跟着同样的方向走 ----
let view = { scale: 1, x: 0, y: 0, ratio: 1 };
let drag = null;
const playing = () => game && !paused && !game.over && countdown <= 0;

$('#arena').addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const k = (view.ratio / view.scale) * 1.3; // 手指少挪一点就够
  if (playing()) push(game, (e.clientX - drag.x) * k, (e.clientY - drag.y) * k);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (drag?.id === e.pointerId) drag = null; });
$('#wings').addEventListener('pointerdown', (e) => { e.preventDefault(); if (playing()) flap(game); });
$('#rage').addEventListener('pointerdown', (e) => { e.preventDefault(); if (playing()) roar(game); });
const held = new Set();
const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
addEventListener('keydown', (e) => {
  if (!game) return;
  if (KEYS[e.code]) { e.preventDefault(); held.add(e.code); }
  if (e.code === 'Space') { e.preventDefault(); if (playing()) flap(game); }
  if (e.code === 'Enter' && playing()) { e.preventDefault(); roar(game); }
});
addEventListener('keyup', (e) => held.delete(e.code));
addEventListener('blur', () => held.clear());
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- 画面 ----
function layout() {
  const box = $('#arena').getBoundingClientRect();
  if (!box.width || !box.height) return;
  const ratio = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.round(box.width * ratio);
  canvas.height = Math.round(box.height * ratio);
  const scale = Math.min(canvas.width / (W + 6), canvas.height / (H + 6));
  view = { scale, ratio, x: (canvas.width - W * scale) / 2, y: (canvas.height - H * scale) / 2 };
}
addEventListener('resize', layout);

function circle(x, y, rx, ry = rx) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}
function rounded(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
/** 图按屏幕实际像素缩好再画，才不会发虚。 */
function put(image, x, y, size) {
  const small = sprite(image, size * view.scale);
  if (small) ctx.drawImage(small, x - size / 2, y - size / 2, size, size);
}
function label(text, x, y, size, color) {
  ctx.font = `900 ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.25;
  const half = ctx.measureText(text).width / 2 + 4;
  const at = Math.max(half, Math.min(W - half, x));
  ctx.strokeStyle = '#fff';
  ctx.strokeText(text, at, y);
  ctx.fillStyle = color;
  ctx.fillText(text, at, y);
}

// 场景画一次存起来，每帧直接贴
let backdrop = null;
function ground() {
  const key = [game.cfg.city, canvas.width, canvas.height].join();
  if (backdrop?.key !== key) {
    const image = document.createElement('canvas');
    // 像素版的场景：一个色块约两个屏幕点
    const scale = PIXEL ? (view.scale / view.ratio) * 0.6 : view.scale;
    image.width = Math.ceil(W * scale);
    image.height = Math.ceil(H * scale);
    const c = image.getContext('2d');
    c.scale(scale, scale);
    scenery(c, game.cfg.city);
    backdrop = { key, image, scale };
  }
  ctx.save();
  rounded(0, 0, W, H, 18);
  ctx.clip();
  ctx.imageSmoothingEnabled = !PIXEL;
  ctx.drawImage(backdrop.image, 0, 0, backdrop.image.width / backdrop.scale, backdrop.image.height / backdrop.scale);
  ctx.imageSmoothingEnabled = true;
  placeName(ctx, game.cfg.city);
  ctx.restore();
  rounded(0, 0, W, H, 18);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function aimLine(e) {
  const dx = e.tx - e.x;
  const dy = e.ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const width = e.t <= game.cfg.lock ? 7 : 4;
  ctx.strokeStyle = '#ffffffd0';
  ctx.lineWidth = width + 4;
  ctx.beginPath();
  ctx.moveTo(e.x, e.y);
  ctx.lineTo(e.tx + (dx / d) * 40, e.ty + (dy / d) * 40);
  ctx.stroke();
  ctx.strokeStyle = '#e8392f';
  ctx.lineWidth = width;
  ctx.setLineDash([12, 9]);
  ctx.lineDashOffset = -clock * 60;
  ctx.beginPath();
  ctx.moveTo(e.x, e.y);
  ctx.lineTo(e.tx + (dx / d) * 40, e.ty + (dy / d) * 40);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 4;
  circle(e.tx, e.ty, 22 + Math.sin(clock * 14) * 3);
  ctx.stroke();
}

function chicken(c, i) {
  const bob = Math.abs(Math.sin(clock * 8 - i)) * 2;
  ctx.fillStyle = '#35303f2e';
  circle(c.x, c.y + 14, 15, 7);
  ctx.fill();
  ctx.fillStyle = PADS[i % PADS.length];
  circle(c.x, c.y + 4, 15, 13);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();
  put(heads[c.id - 1], c.x, c.y - 4 - bob, 36);
}

function wing(side, spread) {
  ctx.save();
  ctx.scale(side, 1);
  ctx.rotate(spread ? -0.15 : 0.45);
  const L = spread ? reach(game) + 8 : 36;
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.quadraticCurveTo(L * 0.7, -26, L, -10);
  ctx.quadraticCurveTo(L * 0.92, 0, L * 0.8, 0);
  ctx.quadraticCurveTo(L * 0.82, 10, L * 0.6, 8);
  ctx.quadraticCurveTo(L * 0.55, 18, 14, 12);
  ctx.closePath();
  ctx.fillStyle = '#fff3c4';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function mother() {
  const { x, y } = game.hen;
  const big = game.buffs.burger > 0 ? 1.3 : 1;
  ctx.fillStyle = '#35303f2e';
  circle(x, y + 26, 28 * big, 11);
  ctx.fill();
  if (game.wings > 0) {
    ctx.fillStyle = '#ffffff55';
    circle(x, y, reach(game));
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y + 6);
  const spread = game.wings > 0;
  wing(1, spread);
  wing(-1, spread);
  ctx.restore();
  ctx.fillStyle = '#fff27a';
  circle(x, y + 9, 24 * big, 21 * big);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  put(heads[game.hen.id - 1], x, y - 8, 62 * big);
  if (game.shield) {
    ctx.strokeStyle = '#ffb300';
    ctx.lineWidth = 4;
    ctx.setLineDash([9, 7]);
    circle(x, y, 40 * big);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

const tiny = document.createElement('canvas');
tiny.width = 80;
tiny.height = 60;
function pixelEagle(beat, mood, tuck) {
  const c = tiny.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 80, 60);
  c.setTransform(0.5, 0, 0, 0.5, 40, 30);
  drawEagle(c, beat, mood, tuck);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tiny, -80, -60, 160, 120);
  ctx.imageSmoothingEnabled = true;
}

function bird(e) {
  ctx.fillStyle = '#35303f30';
  circle(e.x, e.y + 34, 26, 10);
  ctx.fill();
  ctx.save();
  ctx.translate(e.x, e.y);
  const dive = e.state === 'dive';
  // 俯冲时朝飞行方向歪一点、收拢翅膀；瞄准时抖一抖
  if (dive) ctx.rotate(Math.max(-0.7, Math.min(0.7, -Math.atan2(e.vx, Math.abs(e.vy) + 0.3))));
  if (e.state === 'aim') ctx.translate(Math.sin(clock * 45) * 1.5, 0);
  if (e.state === 'stun') ctx.rotate(Math.sin(clock * 9) * 0.25);
  const mood = e.state === 'stun' ? 'dizzy' : e.state === 'aim' || dive ? 'angry' : 'calm';
  const beat = e.state === 'stun' || dive ? 0 : Math.sin(clock * 9);
  if (PIXEL) pixelEagle(beat, mood, dive ? 1 : 0);
  else drawEagle(ctx, beat, mood, dive ? 1 : 0);
  ctx.restore();
  if (e.state === 'stun') for (let i = 0; i < 3; i++) label('★', e.x + Math.cos(clock * 6 + i * 2.1) * 24, e.y - 22 + Math.sin(clock * 6 + i * 2.1) * 7, 17, '#ffb300');
  if (e.state === 'aim') label('!', e.x + 46, e.y - 30, 34, '#e8392f');
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  ground();
  for (const e of game.eagles) if (e.state === 'aim') aimLine(e);
  for (const item of game.items) {
    if (item.ttl < 2 && Math.floor(clock * 8) % 2) continue;
    ctx.fillStyle = '#ffffff80';
    circle(item.x, item.y, 22);
    ctx.fill();
    put(icon(item.type), item.x, item.y + Math.sin(clock * 5) * 3, 40);
  }
  for (const r of game.rice) {
    if (r.ttl < 2 && Math.floor(clock * 8) % 2) continue;
    ctx.fillStyle = '#35303f26';
    circle(r.x, r.y + 7, 12, 5);
    ctx.fill();
    for (const [dx, dy, a] of [[-6, 2, -0.6], [1, -3, 0.4], [7, 3, 1.2], [-1, 6, -1.4]]) {
      ctx.save();
      ctx.translate(r.x + dx, r.y + dy);
      ctx.rotate(a);
      circle(0, 0, 6, 3.6);
      ctx.fillStyle = '#ffd23a';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
  }
  // 牵着小鸡的红绳
  ctx.beginPath();
  ctx.moveTo(game.hen.x, game.hen.y + 8);
  for (const c of game.chicks) ctx.lineTo(c.x, c.y + 4);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, color] of [[10, INK], [6, '#ff5a5f']]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  for (let i = game.chicks.length - 1; i >= 0; i--) chicken(game.chicks[i], i);
  mother();
  for (const e of game.eagles) {
    if (e.carried) {
      chicken(e.carried, 0);
      label('快追！', e.carried.x, e.carried.y + 34, 20, '#e8392f');
    }
    bird(e);
  }
  if (shout > 0) {
    ctx.strokeStyle = `rgba(255, 90, 40, ${shout / 0.7})`;
    ctx.lineWidth = 10;
    circle(game.hen.x, game.hen.y, (0.7 - shout) * 700 + 20);
    ctx.stroke();
  }
  for (const f of floats) label(f.text, f.x, Math.max(20, f.y - (1.4 - f.life) * 40), 20, '#c8161d');
}

let hudText = '';
function hud() {
  const left = Math.ceil(game.left);
  const buffs = Object.keys(game.buffs).filter((k) => game.buffs[k] > 0).map((k) => `${BUFF_NAMES[k]} ${Math.ceil(game.buffs[k])}`);
  const cool = Math.ceil(game.cooldown);
  $('#rage i').style.width = `${(game.rage / RAGE_FULL) * 100}%`;
  $('#rage').classList.toggle('full', game.rage >= RAGE_FULL);
  $('#rage b').textContent = game.rage >= RAGE_FULL ? '发威！' : '怒气';
  const text = [`${left} 秒`, `小鸡 ${game.chicks.length}/${game.cfg.chicks}`, `${game.score} 分`, cool ? `翅膀 ${cool}` : '张开翅膀', buffs.join(' · ')].join('|');
  if (text === hudText) return;
  hudText = text;
  const [time, chicks, score, wings] = text.split('|');
  $('#hud-time').textContent = time;
  $('#hud-chicks').textContent = chicks;
  $('#hud-score').textContent = score;
  $('#wings').textContent = buffs.length ? `${wings}（${buffs.join(' · ')}）` : wings;
  $('#wings').classList.toggle('cooling', cool > 0);
}

function handle(event) {
  const float = (text, at = event.x === undefined ? game.hen : event) => floats.push({ x: at.x, y: at.y - 30, text, life: 1.4 });
  if (event.type === 'flap') beep(300, 0.12, 0, 'triangle');
  if (event.type === 'dive') beep(1100, 0.18, 0, 'sawtooth');
  if (event.type === 'rice') beep(1200, 0.05, 0, 'triangle');
  if (event.type === 'ready') { float('怒气满了，快发威！', game.hen); [784, 1047].forEach((f, i) => beep(f, 0.1, i * 0.09)); }
  if (event.type === 'roar') { shout = 0.7; float(event.back ? '发威！小鸡回来啦' : '发威！', game.hen); [200, 300, 450].forEach((f, i) => beep(f, 0.2, i * 0.08, 'sawtooth')); }
  if (event.type === 'feint') { float('假动作！', game.hen); beep(500, 0.1); }
  if (event.type === 'block') { float(event.combo > 1 ? `连挡 ×${event.combo}！+${event.gain}` : `挡住了！+${event.gain}`); beep(880, 0.07); beep(1320, 0.1, 0.07); }
  if (event.type === 'grab') { float('小鸡被叼走了！'); beep(220, 0.3, 0, 'sawtooth'); }
  if (event.type === 'rescue') { float('抢回来啦！+100'); [660, 880, 1100].forEach((f, i) => beep(f, 0.09, i * 0.07)); }
  if (event.type === 'lost') { float('飞走了…'); beep(160, 0.35, 0, 'sawtooth'); }
  if (event.type === 'shield') { float('补肾丸挡住了！'); beep(330, 0.3, 0, 'triangle'); }
  if (event.type === 'power') { float(NAMES[event.kind]); [520, 660, 880].forEach((f, i) => beep(f, 0.08, i * 0.06)); }
  if (event.type === 'win' || event.type === 'lose') {
    overAt = performance.now() + 900;
    (event.type === 'win' ? [523, 659, 784, 1047] : [440, 330, 220]).forEach((f, i) => beep(f, 0.16, i * 0.13));
  }
}

// ---- 流程 ----
function show(name) {
  for (const id of ['title', 'game', 'result']) $(`#${id}`).hidden = id !== name;
}

function begin() {
  game = createGame({ level, hen });
  countdown = 3;
  paused = false;
  floats = [];
  shout = 0;
  overAt = 0;
  hudText = '';
  held.clear();
  $('#pause').hidden = true;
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
  $('#result-title').textContent = win ? '护住啦！' : '小鸡丢太多了';
  $('#stars').textContent = '★'.repeat(got) + '☆'.repeat(3 - got);
  $('#result-text').textContent = `保住 ${game.chicks.length}/${game.cfg.chicks} 只 · 挡住 ${game.blocks} 次\n${game.score} 分`;
  const safe = new Set(game.chicks.map((c) => c.id));
  $('#family').replaceChildren(...[...safe].map((id) => {
    const img = document.createElement('img');
    img.src = src(id);
    img.alt = '';
    return img;
  }));
  $('#family').hidden = !safe.size;
  if (!win) $('#result-text').textContent += `\n过关要保住 ${needed(game.cfg)} 只`;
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
    if (countdown > 0) {
      countdown -= dt;
      $('#ready').textContent = String(Math.max(1, Math.ceil(countdown)));
    } else {
      for (const code of held) push(game, KEYS[code][0] * 420 * dt, KEYS[code][1] * 420 * dt);
      tick(game, dt);
    }
    $('#ready').hidden = countdown <= 0;
    for (const event of game.events.splice(0)) handle(event);
    shout = Math.max(0, shout - dt);
    for (const f of floats) f.life -= dt;
    floats = floats.filter((f) => f.life > 0);
  }
  if (overAt && performance.now() > overAt) return finish();
  draw();
  hud();
  $('#game').style.backgroundColor = PAGE[game.cfg.city];
}

// ---- 首页 ----
function choose() {
  document.querySelectorAll('#roster button').forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === hen));
  const all = record();
  $('#levels').querySelectorAll('button').forEach((b, i) => {
    b.setAttribute('aria-pressed', i + 1 === level);
    b.querySelector('small').textContent = '★'.repeat(all[i + 1] || 0) + '☆'.repeat(3 - (all[i + 1] || 0));
  });
  const cfg = LEVELS[level - 1];
  $('#about').textContent = `${cfg.chicks} 只小鸡至少保住 ${needed(cfg)} 只 · ${cfg.time} 秒 · ${cfg.hint}`;
  $('#sound').textContent = sound ? '声音开' : '声音关';
}
$('#roster').append(...heads.map((_, i) => {
  const button = document.createElement('button');
  const img = document.createElement('img');
  img.src = src(i + 1);
  img.alt = '';
  const label = document.createElement('small');
  label.textContent = nameOf(i + 1);
  button.append(img, label);
  button.setAttribute('aria-label', nameOf(i + 1));
  button.onclick = () => { hen = i + 1; save('hen', hen); choose(); };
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
const setPause = (value) => { paused = value; $('#pause').hidden = !value; };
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
const sample = $('#help-eagle').getContext('2d');
if (PIXEL) Object.assign(sample.canvas, { width: 100, height: 60 });
const zoom = sample.canvas.width / 150;
sample.setTransform(zoom, 0, 0, zoom, 75 * zoom, 50 * zoom);
drawEagle(sample, 0.3, 'angry');
// 给自动化测试看状态用
window.dawanjiChase = { get game() { return game; } };

home();
if (PIXEL) document.querySelectorAll('img[src^="img/"]').forEach((img) => { img.src = `${ART}${img.getAttribute('src')}`; });
whenFontReady(() => { backdrop = null; });
if (!load('seen', false)) help(true);
requestAnimationFrame(frame);
