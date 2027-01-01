// 页面部分：选座位、掷骰子、画棋盘和动画。规则在 game.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=b75ce65423';
import { whenFontReady } from './pixel-canvas.js?v=b75ce65423';
import { createGame, roll, move, pass, movable, choose, HANGAR, DONE } from './game.js?v=b75ce65423';
import { SIZE, CELLS, colorOfCell, home, readySpot, hangarSpot, corner, spot } from './board.js?v=b75ce65423';
import { unlock, play, say, hush, setMuted, muted } from './sound.js?v=b75ce65423';
import * as fx from './effects.js?v=b75ce65423';
import { nameOf } from './names.js?v=b75ce65423';

const $ = (s) => document.querySelector(s);
document.body.classList.toggle('pixel', PIXEL);
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });
const src = (n) => `${ART}heads/${String(n).padStart(2, '0')}.webp?v=b75ce65423`;
const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-ludo.${name}`)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem(`dawanji-ludo.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};

const NAMES = ['红方', '黄方', '蓝方', '绿方'];
const FILL = ['#f0465a', '#ffb21f', '#2f9be8', '#2eb85c'];
const LIGHT = ['#ffc9cf', '#ffe7ad', '#bfe1fb', '#bfeccc'];
const KINDS = { human: '玩家', cpu: '电脑', off: '不玩' };

const setup = load('setup', {});
const seats = Array.isArray(setup.seats) && setup.seats.length === 4 && setup.seats.every((s) => KINDS[s]) ? setup.seats : ['human', 'cpu', 'cpu', 'cpu'];
const faces = Array.isArray(setup.faces) && setup.faces.length === 4 && setup.faces.every((n) => n >= 1 && n <= 22) ? setup.faces : [1, 19, 7, 5];
let count = setup.count === 2 ? 2 : 4;
setMuted(load('muted', false) === true);

const images = new Map();
function image(n) {
  if (!images.has(n)) {
    const img = new Image();
    img.src = src(n);
    images.set(n, img);
  }
  return images.get(n);
}

// ---- 首页 ----
function seatRows() {
  $('#seats').textContent = '';
  seats.forEach((kind, p) => {
    const row = document.createElement('div');
    row.className = `seat p${p}`;
    const face = document.createElement('button');
    face.className = 'face';
    face.setAttribute('aria-label', `${NAMES[p]}换形象`);
    const img = document.createElement('img');
    img.alt = '';
    img.src = src(faces[p]);
    const badge = document.createElement('i');
    badge.textContent = '换';
    face.append(img, badge);
    face.onclick = () => { unlock(); pick(p); };
    const name = document.createElement('b');
    name.textContent = NAMES[p];
    const who = document.createElement('small');
    who.textContent = nameOf(faces[p]);
    name.append(who);
    const choice = document.createElement('span');
    choice.className = 'choice';
    for (const [key, label] of Object.entries(KINDS)) {
      const button = document.createElement('button');
      button.textContent = label;
      button.setAttribute('aria-pressed', String(kind === key));
      button.onclick = () => { seats[p] = key; remember(); seatRows(); };
      choice.append(button);
    }
    row.append(face, name, choice);
    $('#seats').append(row);
  });
  const enough = seats.filter((s) => s !== 'off').length >= 2;
  $('#start').disabled = !enough;
  $('#start').textContent = enough ? '开始' : '至少选两方';
  for (const button of $('#count').children) button.setAttribute('aria-pressed', String(Number(button.dataset.n) === count));
  $('#continue').hidden = !saved();
}
const remember = () => save('setup', { seats, faces, count });

function pick(p) {
  $('#picker-title').textContent = `${NAMES[p]}选谁？`;
  $('#heads').textContent = '';
  for (let n = 1; n <= 22; n++) {
    const button = document.createElement('button');
    const img = document.createElement('img');
    img.alt = '';
    img.src = src(n);
    const label = document.createElement('small');
    label.textContent = nameOf(n);
    button.append(img, label);
    button.setAttribute('aria-label', nameOf(n));
    const owner = faces.indexOf(n);
    if (owner >= 0 && owner !== p) {
      button.disabled = true;
      button.className = `p${owner}`;
    }
    button.setAttribute('aria-pressed', String(faces[p] === n));
    button.onclick = () => {
      faces[p] = n;
      remember();
      seatRows();
      say('pick');
      $('#picker').hidden = true;
    };
    $('#heads').append(button);
  }
  $('#picker').hidden = false;
}

/** 上次没下完的一局；数据不对就当没有。 */
function saved() {
  const s = load('game', null);
  const ok = s && s.state && Array.isArray(s.state.planes) && s.state.planes.length === 4 && s.state.winner === -1
    && s.state.seats?.[s.state.turn] && s.state.seats[s.state.turn] !== 'off' && Array.isArray(s.faces);
  return ok ? s : null;
}

// ---- 对局 ----
let game = null;
let shown = null; // 画面上的位置，动画时落后于 game.planes
let moving = null; // {player, plane, from, to, done, time, height, kind, resolve}
let spoke = -1; // 上一次喊过“轮到你”的一方
let picking = [];
let run = 0; // 换局、退出时让旧的动画链作废
let paused = false;

const wait = (ms, id) => new Promise((resolve) => {
  setTimeout(function check() {
    if (id !== run) return;
    if (paused) { setTimeout(check, 100); return; }
    resolve();
  }, ms);
});

function show(screen) {
  for (const id of ['title', 'game']) $(`#${id}`).hidden = id !== screen;
  $('#pause').hidden = true;
  $('#win').hidden = true;
}

function begin(state, chosen) {
  run++;
  paused = false;
  game = state;
  chosen.forEach((n, p) => { faces[p] = n; });
  shown = game.planes.map((planes) => [...planes]);
  moving = null;
  picking = [];
  show('game');
  waiting();
  fx.clear();
  spoke = -1;
  resize();
  $('#confetti').textContent = '';
  turn(run);
}

const persist = () => save('game', game.winner < 0 ? { state: game, faces } : null);

function status(text) { $('#status').textContent = text; }

/** 等玩家动手时的醒目提示。what：'roll' 点骰子，'pick' 点飞机，空着就是不用你管。 */
function waiting(what = '') {
  $('#game').dataset.wait = what;
  if (!what) $('#call').hidden = true;
}
/** 屏幕中间弹一下大字。 */
function call(text) {
  const box = $('#call');
  box.hidden = true;
  box.textContent = text;
  void box.offsetWidth; // 让动画从头播
  box.hidden = false;
  navigator.vibrate?.(120);
}

function face(value) {
  const die = $('#die');
  die.dataset.value = value;
  die.setAttribute('aria-label', value ? `骰子 ${value} 点` : '掷骰子');
}

function turn(id) {
  if (id !== run) return;
  persist();
  const p = game.turn;
  $('#game').className = `p${p}`;
  $('#who-face').src = src(faces[p]);
  $('#who-name').textContent = `${NAMES[p]} · ${nameOf(faces[p])}${game.seats[p] === 'cpu' ? '（电脑）' : ''}`;
  const cpu = game.seats[p] === 'cpu';
  $('#die').disabled = cpu;
  // 掷过了还没走（中途退出再继续）
  if (game.die) { face(game.die); choosePlane(id); return; }
  status(cpu ? '电脑掷骰子…' : '轮到你了，点骰子');
  waiting(cpu ? '' : 'roll');
  draw();
  if (cpu) wait(650, id).then(() => throwDie(id));
  else {
    const alone = game.seats.filter((s) => s === 'human').length === 1;
    call(spoke === p ? '再掷一次！' : alone ? '轮到你啦！' : `轮到${NAMES[p]}！`);
    if (spoke >= 0 && spoke !== p) say('turn');
  }
  spoke = p;
}

async function throwDie(id) {
  if (id !== run || game.die || game.winner >= 0 || $('#die').dataset.rolling) return;
  waiting();
  $('#die').disabled = true;
  $('#die').dataset.rolling = '1';
  play('roll');
  $('#die').classList.add('tumble');
  for (let i = 0; i < 6; i++) {
    face(1 + Math.floor(Math.random() * 6));
    await wait(70, id);
  }
  delete $('#die').dataset.rolling;
  $('#die').classList.remove('tumble');
  const value = 1 + Math.floor(Math.random() * 6);
  face(value);
  const result = roll(game, value);
  if (value === 6 && result !== 'triple') { play('six'); say('six'); fx.shout('6！', FILL[game.turn]); fx.firework([7.5, 7.5]); }
  if (result === 'triple') { say('triple'); fx.shout('三个6', '#35303f'); }
  if (result === 'none' && game.seats[game.turn] === 'human') say('none');
  if (result === 'move') { persist(); choosePlane(id); return; }
  status(result === 'triple' ? '连掷三个 6，这次作废' : game.planes[game.turn].every((p) => p === HANGAR || p === DONE) ? '要掷到 5 或 6 才能起飞' : '没有能走的棋');
  pass(game);
  persist();
  await wait(1000, id);
  turn(id);
}

async function choosePlane(id) {
  const p = game.turn;
  const options = movable(game);
  if (!options.length) { pass(game); turn(id); return; }
  // 玩家的棋都自己点，哪怕只有一架能走。只有场上没飞机、掷到起飞点数时自动起飞：机场里的几架没区别
  if (game.seats[p] === 'cpu') {
    status(`掷出 ${game.die}`);
    await wait(500, id);
    go(choose(game), id);
  } else if (options.every((i) => game.planes[p][i] === HANGAR)) {
    status(`掷出 ${game.die}`);
    await wait(250, id);
    go(options[0], id);
  } else {
    picking = options;
    status(`掷出 ${game.die}，点一架飞机`);
    waiting('pick');
    call('选一架飞机！');
    draw();
  }
}

/** 从当前画面位置飞到 pos。 */
function glide(player, plane, pos, time, height, kind) {
  return new Promise((resolve) => {
    moving = { player, plane, pos, from: spot(player, shown[player][plane], plane), to: spot(player, pos, plane), done: 0, t: 0, time, height, kind, resolve };
  });
}

function where() {
  const t = moving.t;
  const lift = Math.sin(t * Math.PI) * moving.height;
  return { lift, at: [moving.from[0] + (moving.to[0] - moving.from[0]) * t, moving.from[1] + (moving.to[1] - moving.from[1]) * t - lift] };
}

let last = 0;
let clock = 0; // 给呼吸光圈用
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (!game || paused || $('#game').hidden) return;
  clock += dt;
  fx.step(dt);
  if (moving) {
    moving.done += dt * 1000;
    moving.t = Math.min(1, moving.done / moving.time);
    if (moving.kind === 'fly' || moving.kind === 'home') fx.trail(where().at, FILL[moving.player]);
    if (moving.t >= 1) {
      const { player, plane, pos, to, kind, resolve } = moving;
      shown[player][plane] = pos;
      moving = null;
      if (kind === 'step') fx.dust(to);
      if (kind === 'jump') fx.sparkle(to, FILL[player]);
      resolve();
    }
  }
  draw();
}
requestAnimationFrame(frame);

async function go(i, id) {
  if (id !== run) return;
  picking = [];
  waiting();
  const p = game.turn;
  const die = game.die;
  status(`掷出 ${die}`);
  const events = move(game, i);
  persist();
  for (const event of events) {
    if (id !== run) return;
    if (event.type === 'takeoff') {
      play('takeoff'); say('takeoff'); status('起飞！'); fx.shout('起飞！', FILL[p]); fx.puff(spot(p, HANGAR, i));
      await glide(p, i, -1, 500, 1.6, 'fly');
      fx.puff(spot(p, -1, i));
    }
    if (event.type === 'walk') {
      for (const pos of event.path) { play('step'); await glide(p, i, pos, 170, 0.5, 'step'); }
    }
    if (event.type === 'jump') { play('jump'); say('jump'); status('同色，跳！'); fx.shout('跳！', FILL[p]); await glide(p, i, event.to, 420, 1.6, 'jump'); }
    if (event.type === 'fly') { play('fly'); say('fly'); status('飞过去！'); fx.shout('飞！', FILL[p]); await glide(p, i, event.to, 800, 2.2, 'fly'); fx.sparkle(spot(p, event.to, i), FILL[p]); }
    if (event.type === 'hit') {
      const victim = spot(event.player, shown[event.player][event.plane], event.plane);
      play('hit'); say(game.seats[event.player] === 'human' ? 'ouch' : 'hit'); status(`撞回了${NAMES[event.player]}的飞机`);
      fx.shout('撞！', '#ff5a36'); fx.boom(victim, FILL[event.player]);
      await glide(event.player, event.plane, HANGAR, 650, 3, 'home');
      fx.puff(spot(event.player, HANGAR, event.plane));
    }
    if (event.type === 'done') {
      play('done'); say('done'); status('到达终点！'); fx.shout('到达！', FILL[p]); fx.firework([7.5, 7.5]);
      await glide(p, i, DONE, 700, 2, 'fly');
      fx.firework(spot(p, DONE, i));
    }
    if (event.type === 'win') { won(p); return; }
  }
  await wait(die === 6 && game.turn === p ? 450 : 300, id);
  turn(id);
}

function won(p) {
  play('win');
  say(`win${p}`);
  persist();
  confetti();
  $('#win-face').src = src(faces[p]);
  $('#win-title').textContent = `${NAMES[p]} · ${nameOf(faces[p])}赢了！`;
  $('#win').hidden = false;
}

/** 赢了撒彩纸。 */
function confetti() {
  const box = $('#confetti');
  box.textContent = '';
  for (let i = 0; i < 70; i++) {
    const piece = document.createElement('i');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = FILL[i % 4];
    piece.style.animationDelay = `${Math.random() * 1.6}s`;
    piece.style.animationDuration = `${1.8 + Math.random() * 1.6}s`;
    box.append(piece);
  }
}

// ---- 画棋盘 ----
const canvas = $('#board');
const context = canvas.getContext('2d');
const background = document.createElement('canvas');
let unit = 0; // 一格多少画布像素

function resize() {
  const box = $('#arena').getBoundingClientRect();
  const side = Math.floor(Math.min(box.width, box.height));
  if (side <= 0) return;
  const scale = Math.min(window.devicePixelRatio || 1, 3);
  canvas.style.width = `${side}px`;
  canvas.style.height = `${side}px`;
  canvas.width = background.width = Math.round(side * scale);
  canvas.height = background.height = canvas.width;
  unit = canvas.width / SIZE;
  paintBoard();
  draw();
}

function circle(c, [x, y], r, fill, stroke, line = 0.06) {
  c.beginPath();
  c.ellipse(x * unit, y * unit, r * unit, r * unit, 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = line * unit; c.stroke(); }
}
function tile(c, [x, y], fill) {
  c.fillStyle = fill;
  c.fillRect((x - 0.47) * unit, (y - 0.47) * unit, 0.94 * unit, 0.94 * unit);
}
function write(c, [x, y], text, size, color) {
  c.fillStyle = color;
  c.font = `bold ${size * unit}px sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x * unit, y * unit);
}
/** 指向 to 的小三角。 */
function arrow(c, [x, y], [tx, ty], size, color) {
  const a = Math.atan2(ty - y, tx - x);
  c.beginPath();
  for (const [turnBy, r] of [[0, size], [2.4, size], [-2.4, size]]) c.lineTo((x + Math.cos(a + turnBy) * r) * unit, (y + Math.sin(a + turnBy) * r) * unit);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function paintBoard() {
  const c = background.getContext('2d');
  c.fillStyle = '#fff6e6';
  c.fillRect(0, 0, background.width, background.height);
  for (let p = 0; p < 4; p++) {
    const [cx, cy] = corner(p);
    c.fillStyle = LIGHT[p];
    c.fillRect((cx - 2.9) * unit, (cy - 2.9) * unit, 5.8 * unit, 5.8 * unit);
    c.strokeStyle = FILL[p];
    c.lineWidth = 0.16 * unit;
    c.strokeRect((cx - 2.9) * unit, (cy - 2.9) * unit, 5.8 * unit, 5.8 * unit);
    for (let i = 0; i < 4; i++) circle(c, hangarSpot(p, i), 0.82, '#fff', FILL[p], 0.1);
    circle(c, readySpot(p), 0.5, '#fff', FILL[p], 0.1);
    write(c, readySpot(p), '起', 0.5, FILL[p]);
    for (let s = 0; s < 5; s++) {
      tile(c, home(p, s), FILL[p]);
      circle(c, home(p, s), 0.3, '#ffffffb0');
    }
    // 中间的终点三角：朝着自己那一边（左、上、右、下）
    const [from, to] = [[[6, 9], [6, 6]], [[6, 6], [9, 6]], [[9, 6], [9, 9]], [[9, 9], [6, 9]]][p];
    c.beginPath();
    c.moveTo(from[0] * unit, from[1] * unit);
    c.lineTo(7.5 * unit, 7.5 * unit);
    c.lineTo(to[0] * unit, to[1] * unit);
    c.closePath();
    c.fillStyle = FILL[p];
    c.fill();
  }
  write(c, [7.5, 7.5], '终点', 0.62, '#fff');
  CELLS.forEach((at, n) => {
    const color = colorOfCell(n);
    tile(c, at, FILL[color]);
    circle(c, at, 0.34, '#ffffffc8');
  });
  for (let p = 0; p < 4; p++) {
    // 起点方向、进终点跑道的拐点、飞行航线
    const first = CELLS[p * 13];
    arrow(c, first, CELLS[p * 13 + 1], 0.3, FILL[p]);
    const turnIn = CELLS[(p * 13 + 50) % 52];
    arrow(c, turnIn, home(p, 0), 0.3, FILL[p]);
    const a = CELLS[(p * 13 + 18) % 52];
    const b = CELLS[(p * 13 + 30) % 52];
    c.save();
    c.setLineDash([0.2 * unit, 0.14 * unit]);
    c.beginPath();
    // 两头留空，别压住“飞”字
    c.moveTo((a[0] + (b[0] - a[0]) * 0.22) * unit, (a[1] + (b[1] - a[1]) * 0.22) * unit);
    c.lineTo(b[0] * unit, b[1] * unit);
    c.strokeStyle = FILL[p];
    c.lineWidth = 0.16 * unit;
    c.stroke();
    c.restore();
    write(c, a, '飞', 0.52, FILL[p]);
    arrow(c, b, [b[0] * 2 - a[0], b[1] * 2 - a[1]], 0.3, FILL[p]);
  }
}

/** 一颗棋子：颜色底盘加一个大头像，头像比底盘高出一点。 */
function plane(player, at, r, mine) {
  const [x, y] = at;
  circle(context, [x, y + 0.14], r, '#0004');
  if (mine) {
    // 自己的棋子：金色光圈一呼一吸
    const breath = 0.5 + 0.5 * Math.sin(clock * 5);
    circle(context, at, r + 0.1 + breath * 0.1, `rgba(255, 221, 51, ${0.45 + breath * 0.3})`);
  }
  circle(context, at, r, FILL[player], '#35303f', 0.09);
  circle(context, at, r * 0.74, '#fff');
  const img = image(faces[player]);
  if (!img.complete || !img.naturalWidth) return;
  const k = (r * 2.05 * unit) / Math.max(img.naturalWidth, img.naturalHeight);
  context.drawImage(img, x * unit - (img.naturalWidth * k) / 2, (y - r * 0.12) * unit - (img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
}

/** 哪些棋子算“自己的”：只有一个玩家时是他的；几个人轮流时是当前这位的。 */
function isMine(p) {
  if (game.seats[p] !== 'human') return false;
  return game.seats.filter((s) => s === 'human').length === 1 || p === game.turn;
}

function tag(at, r, text) {
  const y = at[1] - r - 0.34 + Math.sin(clock * 5) * 0.06;
  context.beginPath();
  context.ellipse(at[0] * unit, y * unit, 0.4 * unit, 0.34 * unit, 0, 0, Math.PI * 2);
  context.fillStyle = '#35303f';
  context.fill();
  arrow(context, [at[0], y + 0.36], [at[0], y + 1], 0.2, '#35303f');
  write(context, [at[0], y + 0.02], text, 0.46, '#ffe34d');
}

function draw() {
  if (!game || !unit) return;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  const [dx, dy] = fx.offset();
  context.setTransform(1, 0, 0, 1, dx * unit, dy * unit);
  context.imageSmoothingEnabled = !PIXEL;
  context.drawImage(background, 0, 0);
  // 按所在位置分组，叠在一起的错开
  const groups = new Map();
  shown.forEach((planes, p) => planes.forEach((pos, i) => {
    if (moving && moving.player === p && moving.plane === i) return;
    const at = spot(p, pos, i);
    const key = at.join();
    if (!groups.has(key)) groups.set(key, { at, list: [] });
    groups.get(key).list.push({ p, i, pos });
  }));
  // 自己的、该走的后画，压在别人上面
  const order = [...groups.values()].sort((a, b) => (isMine(a.list[0].p) - isMine(b.list[0].p)) || (a.at[1] - b.at[1]));
  const tags = [];
  const picks = [];
  for (const { at, list } of order) {
    list.forEach(({ p, i, pos }, n) => {
      const parked = pos === HANGAR || pos === DONE;
      const shift = (n - (list.length - 1) / 2) * Math.min(0.4, 1.1 / list.length);
      const mine = isMine(p);
      const can = p === game.turn && picking.includes(i) && !moving;
      const r = (parked ? 0.86 : 0.66) + (mine && !parked ? 0.12 : 0);
      const here = [at[0] + shift, at[1] - Math.abs(shift) * 0.2 - (can ? Math.abs(Math.sin(clock * 7)) * 0.3 : 0)];
      plane(p, here, r, mine);
      if (can) {
        const beat = 0.5 + 0.5 * Math.sin(clock * 7);
        circle(context, here, r + 0.28 + beat * 0.14, null, '#ffd000', 0.24);
        circle(context, here, r + 0.42 + beat * 0.14, null, '#35303f', 0.08);
        picks.push([here, r]);
      }
      if (pos === DONE) {
        circle(context, [here[0] + 0.55, here[1] + 0.55], 0.36, '#35303f');
        write(context, [here[0] + 0.55, here[1] + 0.57], '✓', 0.5, '#fff');
      } else if (mine && !can && n === list.length - 1) tags.push([here, r]);
    });
    if (list.length > 1 && list[0].pos > -1 && list[0].pos < DONE) {
      circle(context, [at[0] + 0.55, at[1] + 0.45], 0.32, '#35303f');
      write(context, [at[0] + 0.55, at[1] + 0.47], String(list.length), 0.45, '#fff');
    }
  }
  for (const [at, r] of tags) tag(at, r, '我');
  for (const [[x, y], r] of picks) {
    const tip = y - r - 0.3 - Math.abs(Math.sin(clock * 7)) * 0.25;
    arrow(context, [x, tip], [x, tip + 1], 0.5, '#35303f');
    arrow(context, [x, tip], [x, tip + 1], 0.34, '#ffd000');
  }
  if (moving) {
    const { lift, at } = where();
    plane(moving.player, at, 0.78 + lift * 0.14, isMine(moving.player));
  }
  fx.paint(context, unit);
}

canvas.addEventListener('pointerdown', (e) => {
  if (!picking.length || paused) return;
  const box = canvas.getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width) * SIZE;
  const y = ((e.clientY - box.top) / box.height) * SIZE;
  let best = -1;
  let near = 1.6;
  for (const i of picking) {
    const [px, py] = spot(game.turn, shown[game.turn][i], i);
    const d = Math.hypot(px - x, py - y);
    if (d < near) { near = d; best = i; }
  }
  if (best >= 0) { unlock(); go(best, run); }
});

// ---- 按钮 ----
$('#die').onclick = () => { unlock(); if (game && game.seats[game.turn] === 'human' && !paused) throwDie(run); };
addEventListener('keydown', (e) => {
  if (e.repeat || $('#game').hidden || !$('#pause').hidden || !$('#win').hidden) return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('#die').click(); }
  const n = Number(e.key);
  if (picking.includes(n - 1)) go(n - 1, run);
});
$('#start').onclick = () => { unlock(); say('start'); begin(createGame(seats, count), faces); };
$('#continue').onclick = () => { unlock(); const s = saved(); if (s) begin(s.state, s.faces); };
for (const button of $('#count').children) button.onclick = () => { count = Number(button.dataset.n); remember(); seatRows(); };
const quit = () => { run++; delete $('#die').dataset.rolling; $('#die').classList.remove('tumble'); moving = null; hush(); $('#confetti').textContent = ''; game = null; show('title'); seatRows(); };
const sound = () => { $('#sound').textContent = muted ? '声音关' : '声音开'; };
$('#sound').onclick = () => { setMuted(!muted); save('muted', muted); unlock(); sound(); };
$('#menu').onclick = () => { paused = true; $('#pause').hidden = false; };
$('#resume').onclick = () => { paused = false; $('#pause').hidden = true; };
$('#quit').onclick = quit;
$('#again').onclick = () => { say('start'); begin(createGame(game.seats, game.planes[game.turn].length), [...faces]); };
$('#home').onclick = quit;
$('#picker-close').onclick = () => { $('#picker').hidden = true; };
$('#help-open').onclick = () => { $('#help').hidden = false; };
$('#help-close').onclick = () => { $('#help').hidden = true; save('helped', true); };
addEventListener('resize', () => { if (!$('#game').hidden) { resize(); draw(); } });
whenFontReady(() => { if (game && !$('#game').hidden) { paintBoard(); draw(); } });

seatRows();
sound();
show('title');
if (!load('helped', false)) $('#help').hidden = false;
