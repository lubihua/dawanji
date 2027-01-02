// 页面部分：首页、操作、画面、声音。规则在 game.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=b6833350b5';
import { whenFontReady } from './pixel-canvas.js?v=b6833350b5';
import { createGame, tick, turn, stepTime, opposite, limitOf, COUNT, LEVELS, SPEEDS } from './game.js?v=b6833350b5';
import { icon, sprite } from './art.js?v=b6833350b5';
import { nameOf } from './names.js?v=b6833350b5';

const $ = (s) => document.querySelector(s);
document.body.classList.toggle('pixel', PIXEL);
// 按返回键回到旧页面时，画风改过就重新载入
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });
const src = (n) => `${ART}heads/${String(n).padStart(2, '0')}.webp?v=b6833350b5`;
const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-snake.${name}`)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem(`dawanji-snake.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};

const NAMES = { burger: '汉堡包 +50', cola: '可乐：加速，得分翻倍', potato: '番薯：慢下来喘口气', snail: '螺蛳粉：可以穿过队伍', pill: '补肾丸：撞到时救你一次' };
const BUFF_NAMES = { cola: '可乐', potato: '番薯', snail: '螺蛳粉' };
const START_COUNT = 3; // 出发前数几下
const ABOUT = { easy: '撞墙从另一边穿出来，走得慢', normal: '撞墙结束，会出现垃圾袋', hard: '走得快，垃圾袋多' };
// 每集齐 5 只换一座城
const CITIES = [
  { name: '广州', a: '#a6e88f', b: '#99e083', page: '#8fd4ff' },
  { name: '珠海', a: '#ffe6a8', b: '#ffdd95', page: '#63c6ee' },
  { name: '佛山', a: '#ffcfae', b: '#fec39e', page: '#f59a7a' },
  { name: '深圳', a: '#8d93e0', b: '#848ad9', page: '#3a3f8f' },
  { name: '香港', a: '#9fd6e8', b: '#92cde2', page: '#38589c' },
];
// 队员底盘轮流用的颜色
const PADS = ['#ff6fa5', '#ffc226', '#2fc4b8', '#8f7dff'];
const INK = '#35303f';

const heads = Array.from({ length: COUNT }, (_, i) => {
  const image = new Image();
  image.src = src(i + 1);
  return image;
});

const canvas = $('#board');
const ctx = canvas.getContext('2d');
let level = load('level', 'normal');
if (!LEVELS[level]) level = 'normal';
let speed = load('speed', 'mid');
if (!SPEEDS[speed]) speed = 'mid';
let leader = load('leader', 1);
if (!(leader >= 1 && leader <= COUNT)) leader = 1;
let sound = load('sound', true);
let pad = load('pad', true);
let game = null;
let waiting = false; // 还没滑第一下
let countdown = 0; // 出发倒数还剩几秒
let shown = {}; // 已经响过提示音的秒数
let paused = false;
let floats = [];
let overAt = 0;
let audio = null;
let clock = 0;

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

// ---- 操作 ----
function steer(dir) {
  if (!game || game.dead || paused) return;
  const heading = game.danger ? game.dir : game.turns[game.turns.length - 1] ?? game.dir;
  const moved = turn(game, dir);
  // 按了反方向要说一声，不然像是按键失灵
  if (!moved && opposite(heading, dir) && !floats.some((f) => f.hint)) {
    floats.push({ cell: game.cells[0], text: '不能直接掉头，先拐弯', life: 1.4, hint: true });
  }
  // 还没出发时，任何一个不掉头的方向都算开始
  if (waiting && (moved || dir === game.dir)) {
    waiting = false;
    countdown = START_COUNT;
    shown = {};
  }
}

let swipe = null;
$('#arena').addEventListener('pointerdown', (e) => { swipe = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => {
  if (!swipe || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x;
  const dy = e.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  // 从这里重新量，手指不抬起来也能接着拐弯
  swipe.x = e.clientX;
  swipe.y = e.clientY;
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (swipe?.id === e.pointerId) swipe = null; });
document.querySelectorAll('#pad button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); steer(b.dataset.dir); }));
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
addEventListener('keydown', (e) => {
  if (!game || !KEYS[e.code]) return;
  e.preventDefault();
  steer(KEYS[e.code]);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- 画面 ----
let cell = 20;
let origin = [0, 0];
function layout() {
  if (!game) return;
  const box = $('#arena').getBoundingClientRect();
  if (!box.width || !box.height) return;
  const ratio = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.round(box.width * ratio);
  canvas.height = Math.round(box.height * ratio);
  cell = Math.floor(Math.min(canvas.width / (game.cols + 0.3), canvas.height / (game.rows + 0.3)));
  origin = [Math.round((canvas.width - cell * game.cols) / 2), Math.round((canvas.height - cell * game.rows) / 2)];
}
addEventListener('resize', layout);

const center = ([x, y]) => [origin[0] + (x + 0.5) * cell, origin[1] + (y + 0.5) * cell];

function put(image, at, size) {
  const small = sprite(image, size);
  if (small) ctx.drawImage(small, at[0] - size / 2, at[1] - size / 2, size, size);
}

function circle(x, y, rx, ry = rx) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function rounded(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// 场地不会每帧变化，画好存起来
let board = null;
function background(city) {
  const wrap = LEVELS[game.level].wrap;
  const key = [canvas.width, canvas.height, cell, city.name, wrap].join();
  if (board?.key === key) return board.image;
  const image = document.createElement('canvas');
  image.width = canvas.width;
  image.height = canvas.height;
  const c = image.getContext('2d');
  const [x0, y0] = origin;
  const w = cell * game.cols;
  const h = cell * game.rows;
  const r = cell * 0.45;
  c.save();
  rounded(c, x0, y0, w, h, r);
  c.clip();
  c.fillStyle = city.a;
  c.fillRect(x0, y0, w, h);
  c.fillStyle = city.b;
  for (let x = 0; x < game.cols; x++) for (let y = (x % 2); y < game.rows; y += 2) c.fillRect(x0 + x * cell, y0 + y * cell, cell, cell);
  c.fillStyle = '#ffffff4d';
  c.font = `900 ${Math.round(cell * 3)}px sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(city.name, x0 + w / 2, y0 + h / 2);
  c.restore();
  // 穿墙的难度画虚线边，撞墙的画实线
  rounded(c, x0, y0, w, h, r);
  c.lineWidth = Math.max(3, cell * 0.2);
  c.strokeStyle = INK;
  c.setLineDash(wrap ? [cell * 0.4, cell * 0.3] : []);
  c.stroke();
  board = { key, image };
  return image;
}

/** 把队伍串起来的彩带；穿墙的地方断开。 */
function ribbon(points) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((at, i) => {
    const far = i && Math.hypot(at[0] - points[i - 1][0], at[1] - points[i - 1][1]) > cell * 1.5;
    ctx[i && !far ? 'lineTo' : 'moveTo'](at[0], at[1] + cell * 0.14);
  });
  for (const [width, color] of [[0.56, INK], [0.42, '#ff5a5f'], [0.1, '#ffe27a']]) {
    ctx.lineWidth = cell * width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}

function member(i, at) {
  const lead = i === 0;
  const r = cell * (lead ? 0.66 : 0.47);
  const bob = waiting || countdown > 0 ? 0 : Math.abs(Math.sin((clock * 7) - i * 0.9)) * cell * 0.09;
  const [x, y] = [at[0], at[1] + cell * 0.14];
  ctx.fillStyle = '#35303f2e';
  circle(x, y + r * 0.45, r, r * 0.7);
  ctx.fill();
  ctx.fillStyle = lead ? '#fff27a' : PADS[(i - 1) % PADS.length];
  circle(x, y, r, r * 0.86);
  ctx.fill();
  ctx.lineWidth = Math.max(2, cell * 0.08);
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.globalAlpha = game.buffs.snail > 0 && !lead ? 0.55 : 1;
  put(heads[game.members[i] - 1], [at[0], at[1] - bob - cell * (lead ? 0.2 : 0.08)], cell * (lead ? 1.6 : 1.1));
  ctx.globalAlpha = 1;
  if (lead && game.shield) {
    ctx.strokeStyle = '#ffd23a';
    ctx.lineWidth = cell * 0.14;
    circle(at[0], at[1] - cell * 0.1, cell * 0.95);
    ctx.stroke();
  }
}

/** 道具右上角的剩余秒数。 */
function badge(at, seconds, urgent) {
  const x = Math.min(canvas.width - cell * 0.4, at[0] + cell * 0.52);
  const y = Math.max(cell * 0.4, at[1] - cell * 0.52);
  ctx.fillStyle = urgent ? '#e8392f' : INK;
  circle(x, y, cell * 0.36);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${Math.round(cell * 0.5)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(seconds, x, y + cell * 0.03);
}

/** 快结束的道具效果里，剩得最少的那个。 */
function endingBuff() {
  return Object.keys(game.buffs).filter((k) => game.buffs[k] > 0 && game.buffs[k] <= 3).sort((a, b) => game.buffs[a] - game.buffs[b])[0];
}

function buffCountdown(at) {
  const name = endingBuff();
  if (!name || game.dead) return;
  const text = `${BUFF_NAMES[name]} ${Math.ceil(game.buffs[name])}`;
  ctx.font = `900 ${Math.round(cell * 1.1)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = cell * 0.28;
  const half = ctx.measureText(text).width / 2 + cell * 0.2;
  const x = Math.max(half, Math.min(canvas.width - half, at[0]));
  // 队长贴着上边时改到下面
  const y = at[1] - cell * 1.6 > 0 ? at[1] - cell * 1.4 : at[1] + cell * 1.5;
  ctx.strokeStyle = '#fff';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#e8392f';
  ctx.fillText(text, x, y);
}

/** 秒数变化时响一声。 */
function tickSound() {
  const beat = (key, seconds, freq) => {
    if (shown[key] === seconds) return;
    shown[key] = seconds;
    if (seconds) beep(freq, 0.07, 0, 'triangle');
  };
  if (countdown > 0) return beat('start', Math.ceil(countdown), 520);
  const buff = endingBuff();
  beat('buff', buff ? `${buff}${Math.ceil(game.buffs[buff])}` : 0, 700);
  beat('left', game.left <= 10 ? Math.ceil(game.left) : 0, 990);
}

function draw() {
  const city = CITIES[Math.floor((game.members.length - 1) / 5) % CITIES.length];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(background(city), 0, 0);

  for (const bag of game.bags) put(icon('bag'), center(bag), cell * 1.15);
  for (const item of game.items) {
    // 快消失的道具会闪
    if (item.ttl < 2.5 && Math.floor(clock * 8) % 2) continue;
    const at = center(item.cell);
    ctx.fillStyle = '#ffffff73';
    circle(at[0], at[1], cell * (0.66 + Math.sin(clock * 5) * 0.05));
    ctx.fill();
    put(icon(item.type), [at[0], at[1] + Math.sin(clock * 5) * cell * 0.08], cell * (item.type === 'tart' ? 1.2 : 1.35));
    if (item.type !== 'tart') badge(at, Math.ceil(item.ttl), item.ttl <= 3);
  }

  const t = game.dead || waiting || countdown > 0 || game.pause > 0 ? 1 : Math.min(1, game.wait / stepTime(game));
  const points = game.cells.map((to, i) => {
    const from = game.previous[i] ?? to;
    // 穿墙那一步不做平滑，不然会横扫整个场地
    const jump = Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) > 1;
    return center(jump ? to : [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
  });
  ribbon(points);
  // 靠下的画在上面，看起来有前后层次；队长永远在最上面
  const order = points.map((_, i) => i).slice(1).sort((a, b) => points[a][1] - points[b][1] || b - a);
  for (const i of order) member(i, points[i]);
  member(0, points[0]);
  if (game.danger && !game.dead) badge([points[0][0], points[0][1] - cell * 0.5], '!', true);
  buffCountdown(points[0]);

  ctx.font = `bold ${Math.round(cell * 0.75)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = cell * 0.2;
  ctx.lineJoin = 'round';
  for (const f of floats) {
    const at = center(f.cell);
    const half = ctx.measureText(f.text).width / 2 + 4;
    const x = Math.max(half, Math.min(canvas.width - half, at[0]));
    const y = Math.max(cell, at[1] - (1.4 - f.life) * cell * 1.6 - cell);
    ctx.strokeStyle = '#fff';
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = '#c8161d';
    ctx.fillText(f.text, x, y);
  }
  $('#game').style.backgroundColor = city.page;
}

let hudText = '';
function hud() {
  const buffs = Object.keys(game.buffs).filter((k) => game.buffs[k] > 0).map((k) => `${BUFF_NAMES[k]} ${Math.ceil(game.buffs[k])}`);
  if (game.shield) buffs.push('补肾丸');
  const team = new Set(game.members).size;
  const left = Math.ceil(game.left);
  const clockText = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  $('#hud-time').textContent = clockText;
  $('#hud-time').classList.toggle('urgent', left <= 10);
  const text = [`队伍 ${team}/${COUNT}${game.completed ? ` · ${game.members.length}` : ''}`, `${game.score} 分`, ...buffs].join('|');
  if (text === hudText) return;
  hudText = text;
  $('#hud-team').textContent = text.split('|')[0];
  $('#hud-score').textContent = `${game.score} 分`;
  $('#hud-buffs').replaceChildren(...buffs.map((t) => {
    const el = document.createElement('span');
    el.className = 'chip';
    el.textContent = t;
    return el;
  }));
}

function handle(event) {
  const float = (at, text) => floats.push({ cell: at, text, life: 1.4 });
  if (event.type === 'join') {
    beep(880, 0.07);
    beep(1320, 0.1, 0.07);
    if ((game.members.length - 1) % 5 === 0) float(event.cell, `来到${CITIES[Math.floor((game.members.length - 1) / 5) % CITIES.length].name}！`);
  }
  if (event.type === 'power') { float(event.cell, NAMES[event.kind]); [520, 660, 880].forEach((f, i) => beep(f, 0.08, i * 0.06)); }
  if (event.type === 'saved') { float(game.cells[0], '补肾丸救了你！'); beep(330, 0.3, 0, 'triangle'); }
  if (event.type === 'complete') { float(game.cells[0], '22 只集齐啦！'); [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, 0.15, i * 0.13)); }
  if (event.type === 'die') { overAt = performance.now() + 1100; [440, 330, 220].forEach((f, i) => beep(f, 0.18, i * 0.14, 'sawtooth')); float(game.cells[0], event.hit === 'time' ? '时间到！' : event.hit === 'self' ? '撞到队伍啦' : event.hit === 'bag' ? '撞到垃圾袋啦' : '撞墙啦'); }
}

// ---- 流程 ----
function show(name) {
  for (const id of ['title', 'game', 'result']) $(`#${id}`).hidden = id !== name;
}

function begin() {
  const portrait = innerHeight >= innerWidth;
  game = createGame({ cols: portrait ? 13 : 19, rows: portrait ? 16 : 11, level, speed, leader });
  waiting = true;
  countdown = 0;
  shown = {};
  $('#ready').textContent = '滑一下开始';
  paused = false;
  floats = [];
  overAt = 0;
  hudText = '';
  $('#pause').hidden = true;
  $('#ready').hidden = false;
  $('#pad').hidden = !pad;
  $('#game').classList.toggle('with-pad', pad);
  show('game');
  layout();
  beep(660); // 在点击里发声一次，iOS 才会解锁声音
}

function finish() {
  const team = new Set(game.members).size;
  const best = load(`best.${level}`, { score: 0, team: 1 });
  const record = game.score > best.score;
  save(`best.${level}`, { score: Math.max(best.score, game.score), team: Math.max(best.team, team) });
  $('#result-title').textContent = game.completed ? '全家福达成！' : game.dead === 'time' ? '时间到！' : '排队结束';
  $('#result-text').textContent = `收到 ${team}/${COUNT} 只 · 队伍长度 ${game.members.length}\n${game.score} 分${record ? '，新纪录！' : `（最高 ${best.score}）`}`;
  $('#family').replaceChildren(...heads.map((_, i) => {
    const img = document.createElement('img');
    img.src = src(i + 1);
    img.alt = '';
    if (!game.members.includes(i + 1)) img.className = 'missing';
    return img;
  }));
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
      $('#ready').hidden = countdown <= 0;
    } else if (!waiting) tick(game, dt);
    if (!waiting && !game.dead) tickSound();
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
  document.querySelectorAll('#roster button').forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === leader));
  document.querySelectorAll('[data-level]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.level === level));
  const best = load(`best.${level}`, null);
  document.querySelectorAll('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.speed === speed));
  $('#about').textContent = `限时 ${limitOf(level, speed)} 秒 · ${ABOUT[level]}${best ? ` · 最高 ${best.score} 分，最多 ${best.team} 只` : ''}`;
  $('#sound').textContent = sound ? '声音开' : '声音关';
  $('#pad-toggle').textContent = pad ? '方向键开' : '方向键关';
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
  button.onclick = () => { leader = i + 1; save('leader', leader); choose(); };
  return button;
}));
document.querySelectorAll('[data-level]').forEach((b) => { b.onclick = () => { level = b.dataset.level; save('level', level); choose(); }; });
document.querySelectorAll('[data-speed]').forEach((b) => {
  b.onclick = () => {
    speed = b.dataset.speed;
    save('speed', speed);
    if (game) game.speed = speed; // 暂停里改速度，接着玩就生效
    choose();
  };
});
$('#sound').onclick = () => { sound = !sound; save('sound', sound); choose(); };
$('#pad-toggle').onclick = () => { pad = !pad; save('pad', pad); choose(); };
const home = () => { game = null; show('title'); choose(); $('#roster [aria-pressed="true"]').scrollIntoView({ block: 'nearest', inline: 'center' }); };
$('#start').onclick = begin;
$('#again').onclick = begin;
$('#home').onclick = home;
const setPause = (value) => { paused = value; $('#pause').hidden = !value; };
$('#menu').onclick = () => setPause(true);
$('#resume').onclick = () => setPause(false);
$('#quit').onclick = home;
document.addEventListener('visibilitychange', () => { if (document.hidden && game) setPause(true); });
// 给自动化测试看状态用
window.dawanjiSnake = { get game() { return game; } };

home();
whenFontReady(() => { board = null; });
requestAnimationFrame(frame);
