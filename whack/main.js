// 页面部分：选关、蒸笼、操作和结算。规则在 game.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=edd6efe284';
import { createGame, update, whack, checks, stars, multiplier, HEARTS, BOSS, PENALTY, PRINCE_TIME } from './game.js?v=edd6efe284';
import { LEVELS, COLS, starText, unlocked } from './levels.js?v=edd6efe284';
import { unlock, play, setMuted, muted } from './sound.js?v=edd6efe284';
import { createPad } from './pad.js?v=edd6efe284';
import * as fx from './effects.js?v=edd6efe284';

const $ = (s) => document.querySelector(s);
const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-whack.${name}`)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem(`dawanji-whack.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};
const element = (tag, className = '', text = '') => {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
};

document.body.classList.toggle('pixel', PIXEL);
// 按返回键回到旧页面时，画风改过就重新载入
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });

const head = (n) => `${ART}heads/${String(n).padStart(2, '0')}.webp?v=edd6efe284`;
const art = (name) => `${ART}art/${name}.webp?v=edd6efe284`;
const picture = (h) => (h.face ? head(h.face) : art(h.kind));
// 叠在头上的配件：安全帽、闪电、高礼帽（鸡王）、皇冠（王子）
const GEAR = { helmet: 'hat', runner: 'bolt', king: 'tophat', prince: 'crown' };

const earned = load('stars', {});
let game = null;
let chosen = 1;
let mode = 'home'; // home / ready / play / paused / result
let countdown = 0;
let cursor = 0;
let holes = [];
let shown = {};

// ---------- 选关 ----------
function refreshHome() {
  $('#sound').textContent = muted ? '声音关' : '声音开';
  $('#total').textContent = `★ ${Object.values(earned).reduce((a, b) => a + b, 0)} / ${LEVELS.length * 3}`;
  $('#levels').textContent = '';
  for (const level of LEVELS) {
    const open = unlocked(earned, level.id);
    const button = element('button', `level${level.boss ? ' boss' : ''}`);
    button.dataset.level = level.id;
    button.disabled = !open;
    const thumb = element('img');
    thumb.src = head(level.boss ? BOSS : level.id);
    thumb.alt = '';
    button.append(thumb, element('b', '', `${level.id}. ${level.city}`), element('small', '', open ? starText(earned[level.id] || 0) : '先过上一关'));
    button.onclick = () => brief(level.id);
    $('#levels').append(button);
  }
}

const SHEETS = ['brief', 'help', 'pause', 'result'];
function sheet(id) {
  for (const s of SHEETS) $(`#${s}`).hidden = s !== id;
  $('#shade').hidden = !id;
}

function checklist(box, list, done) {
  box.textContent = '';
  list.forEach((c, i) => {
    const li = element('li', done && c.ok ? 'ok' : '');
    li.append(element('b', '', done && !c.ok ? '☆' : '★'), element('span', '', `${i ? '加分' : '过关'}：${c.text}`));
    box.append(li);
  });
}

function brief(n) {
  unlock();
  chosen = n;
  const level = LEVELS[n - 1];
  $('#brief h2').textContent = `第 ${n} 关 · ${level.city}`;
  $('#brief .note').textContent = `${level.tip}。本关王子出场 ${level.princes} 次${level.boss ? `，拍到他还扣 ${PRINCE_TIME} 秒` : ''}`;
  checklist($('#brief .checks'), checks(level), false);
  sheet('brief');
}

// ---------- 一局 ----------
function buildBoard() {
  const board = $('#board');
  board.textContent = '';
  holes = game.holes.map((_, i) => {
    const button = element('button', 'hole');
    button.setAttribute('aria-label', `第 ${i + 1} 个蒸笼`);
    const back = element('img', 'pot');
    back.src = art('steamer');
    back.alt = '';
    const well = element('span', 'well');
    const mole = element('span', 'pop');
    const pop = element('img', 'face');
    pop.alt = '';
    const gear = element('img', 'gear');
    gear.alt = '';
    mole.append(pop, gear);
    well.append(mole);
    const front = element('span', 'front');
    const lip = element('img');
    lip.src = back.src;
    lip.alt = '';
    front.append(lip);
    button.append(back, well, front);
    button.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(i); });
    board.append(button);
    return { button, pop, gear, kind: '' };
  });
}

/** 蒸笼排成几列几行、多大：按场地尺寸算，横屏时十二个排成四列。 */
function layout() {
  if (!game) return;
  const field = $('#field');
  const count = game.holes.length;
  const wide = field.clientWidth > field.clientHeight;
  const cols = count === 12 && wide ? 4 : COLS;
  const rows = count / cols;
  const size = Math.floor(Math.min(field.clientWidth / cols, field.clientHeight / (rows * 0.94 + 0.16), 220));
  const board = $('#board');
  board.style.gridTemplateColumns = `repeat(${cols}, ${size}px)`;
  board.style.setProperty('--size', `${size}px`);
  // 竖屏有富余高度时把行距拉开
  board.style.rowGap = `${Math.max(0, Math.min(size * 0.28, (field.clientHeight - size * (rows * 0.94 + 0.16)) / rows))}px`;
  board.dataset.cols = cols;
}

function begin(n) {
  game = createGame(n, 1 + Math.floor(Math.random() * 1e6));
  chosen = n;
  countdown = 2.4;
  mode = 'ready';
  shown = {};
  cursor = 4;
  sheet(null);
  $('#home').hidden = true;
  $('#game').hidden = false;
  $('#toast').hidden = true;
  $('#combo').hidden = true;
  $('#game').dataset.level = n;
  $('#fx').textContent = '';
  buildBoard();
  layout();
  paint();
}

function leave() {
  game = null;
  mode = 'home';
  sheet(null);
  $('#game').hidden = true;
  $('#home').hidden = false;
  refreshHome();
}

let toastTimer = 0;
function toast(text) {
  const box = $('#toast');
  box.textContent = text;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 1100);
}

const WORDS = ['耶！', '好棒！', '啪！', '给力！', '好耶！'];
const pickWord = () => WORDS[Math.floor(Math.random() * WORDS.length)];

function hit(i) {
  if (mode !== 'play') return;
  const button = holes[i].button;
  button.classList.remove('swing');
  void button.offsetWidth;
  button.classList.add('swing');
  const layer = $('#fx');
  fx.hand(layer, fx.spot(layer, button));
  whack(game, i);
  handle();
}

/** 击掌成功的热闹。 */
function impact(e) {
  const layer = $('#fx');
  const at = fx.spot(layer, holes[e.i].button);
  const above = { x: at.x, y: at.y - at.size * 0.35 };
  const board = $('#board');
  if (e.type === 'boom') {
    play('boom');
    fx.flash(layer, '#ff3b1f');
    fx.burst(layer, at, 2.2);
    fx.stars(layer, at, 14);
    fx.shout(layer, above, '轰！！', { size: at.size * 0.6, className: 'bad', duration: 900 });
    fx.shake(board, 22);
    fx.buzz([90, 40, 120]);
    return;
  }
  if (e.type === 'prince') {
    play('prince');
    fx.flash(layer, '#7b2cff');
    fx.burst(layer, at, 1.8);
    fx.stars(layer, at, 12);
    fx.shout(layer, above, '王子不能随便拍！', { size: at.size * 0.3, className: 'bad', duration: 1100 });
    fx.shout(layer, { x: at.x, y: at.y + at.size * 0.25 }, game.level.boss ? `-${PRINCE_TIME} 秒` : `-${PENALTY}`, { size: at.size * 0.55, className: 'bad', delay: 120, duration: 1100 });
    fx.shake(board, 18);
    fx.buzz([60, 40, 60, 40, 160]);
    return;
  }
  if (e.type === 'crack') {
    play('crack');
    fx.hearts(layer, at, 3);
    fx.shout(layer, above, '害羞啦，再来一次', { size: at.size * 0.2 });
    fx.shake(board, 4);
    fx.buzz(20);
    return;
  }
  const bonus = e.kind === 'tart' || e.kind === 'tea';
  const level = multiplier(game.combo);
  // 连击越多音调越高，再带一点随机，听起来不死板
  play(bonus ? e.kind : 'hit', 1 + Math.min(game.combo, 15) * 0.02 + Math.random() * 0.05);
  fx.bigHeart(layer, at, e.kind === 'king' ? 1.5 : 1);
  fx.hearts(layer, at, e.kind === 'king' ? 14 : 4 + level * 3);
  fx.shout(layer, { x: at.x, y: at.y - at.size * 0.68 }, e.kind === 'tart' ? '+3 秒！' : e.kind === 'tea' ? '时间停！' : pickWord(), { size: at.size * 0.38 });
  if (e.points) fx.shout(layer, { x: at.x, y: at.y + at.size * 0.22 }, `+${e.points}`, { size: at.size * 0.22 + level * 3, className: 'points', delay: 60 });
  fx.shake(board, e.kind === 'king' ? 14 : 5 + level * 2);
  fx.buzz(e.kind === 'king' ? 60 : 25);
}

function handle() {
  for (const e of game.events.splice(0)) {
    if (e.type === 'up') { if (e.kind === 'king') toast('鸡王冒头了！'); else play('up'); }
    else if (e.type === 'hit') {
      impact(e);
      if (game.combo === 8 || game.combo === 15) {
        play('combo');
        const layer = $('#fx');
        fx.flash(layer, '#ffd83a');
        fx.shout(layer, { x: layer.clientWidth / 2, y: layer.clientHeight * 0.3 }, `${game.combo} 连击 ×${multiplier(game.combo)}！`, { size: Math.min(54, layer.clientWidth / 8), className: 'combo', duration: 1100 });
      }
    } else if (e.type === 'crack' || e.type === 'boom' || e.type === 'prince') impact(e);
    else if (e.type === 'empty') play('empty');
    else if (e.type === 'win' || e.type === 'lose') finish();
  }
  paint();
}

const put = (key, value, write) => { if (shown[key] !== value) { shown[key] = value; write(value); } };

function paint() {
  const level = game.level;
  put('hearts', game.hearts, (v) => { $('#hearts').textContent = '♥'.repeat(v) + '♡'.repeat(HEARTS - v); });
  put('score', game.score, (v) => { $('#score').textContent = level.boss ? `${v} 分` : `${v} / ${level.target}`; });
  put('done', !level.boss && game.score >= level.target, (v) => $('#score').classList.toggle('done', v));
  put('clock', `${Math.ceil(game.left)}|${game.frozen > 0}`, () => {
    $('#clock').textContent = `${Math.ceil(game.left)} 秒`;
    $('#clock').classList.toggle('frozen', game.frozen > 0);
    $('#clock').classList.toggle('low', game.left <= 5);
    if (mode === 'play' && game.left <= 5 && game.left > 0 && !(game.frozen > 0)) play('tick');
  });
  put('boss', level.boss ? game.boss : -1, (v) => {
    $('#boss').hidden = v < 0;
    $('#boss').textContent = v < 0 ? '' : `鸡王还能撑 ${v} 下`;
  });
  put('combo', game.combo >= 3 ? game.combo : 0, (v) => {
    $('#combo').hidden = !v;
    $('#combo').textContent = v ? `${v} 连击${multiplier(v) > 1 ? ` ×${multiplier(v)}` : ''}` : '';
  });
  game.holes.forEach((h, i) => {
    const view = holes[i];
    const key = h ? `${h.kind}|${h.face}|${h.gone ? 'gone' : 'up'}|${h.hp}` : '';
    if (view.kind !== key) {
      view.kind = key;
      // 缩回去时保留图片，才看得到往下沉的动画
      if (h) {
        const src = picture(h);
        if (view.pop.getAttribute('src') !== src) view.pop.src = src;
        const gear = GEAR[h.kind];
        view.gear.hidden = !gear;
        if (gear && view.gear.getAttribute('src') !== art(gear)) view.gear.src = art(gear);
      }
      view.button.classList.toggle('up', !!h);
      view.button.classList.toggle('bonk', !!(h && h.gone));
      view.button.classList.toggle('cracked', !!(h && h.kind === 'helmet' && h.hp === 1));
      view.button.dataset.kind = h ? h.kind : '';
    }
    view.button.classList.toggle('cursor', i === cursor);
  });
}

function finish() {
  mode = 'result';
  const level = game.level;
  const won = game.over === 'win';
  const got = stars(game);
  if (got > (earned[level.id] || 0)) { earned[level.id] = got; save('stars', earned); }
  play(won ? 'win' : 'lose');
  $('#result h2').textContent = won ? (level.id === LEVELS.length ? '鸡王和你击掌啦！' : `第 ${level.id} 关过关！`) : game.hearts <= 0 ? '鞭炮拍太多啦' : '时间到，再来一次';
  $('#result-stars').textContent = starText(got);
  checklist($('#result .checks'), checks(level, game), true);
  $('#result .note').textContent = `${game.score} 分 · 击掌 ${game.stats.hits} 次 · 最高 ${game.best} 连击`;
  $('#next').hidden = !won || level.id === LEVELS.length;
  const mine = game;
  setTimeout(() => { if (game === mine && mode === 'result') sheet('result'); }, 700);
}

function pause() {
  if (mode !== 'play' && mode !== 'ready') return;
  mode = 'paused';
  sheet('pause');
}
function resume() {
  unlock();
  // 回来先倒数，别一睁眼就漏掉
  mode = 'ready';
  countdown = 1.2;
  sheet(null);
}

// ---------- 键盘和手柄 ----------
const playing = () => mode === 'play' || mode === 'ready';
function step(dir) {
  const cols = Number($('#board').dataset.cols);
  const count = game.holes.length;
  const x = cursor % cols;
  const y = Math.floor(cursor / cols);
  const rows = count / cols;
  const nx = (x + (dir === 'right') - (dir === 'left') + cols) % cols;
  const ny = (y + (dir === 'down') - (dir === 'up') + rows) % rows;
  cursor = ny * cols + nx;
  document.body.classList.add('nav');
  paint();
}
const DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
addEventListener('keydown', (e) => {
  if (!playing() || e.ctrlKey || e.metaKey || e.altKey) return;
  // 数字键按小键盘的位置对应九个蒸笼：7 8 9 在上面
  const digit = /^(Digit|Numpad)([1-9])$/.exec(e.code);
  if (DIRS[e.code]) step(DIRS[e.code]);
  else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') { document.body.classList.add('nav'); if (!e.repeat) hit(cursor); }
  else if (digit && game.holes.length === 9) { const n = Number(digit[2]) - 1; if (!e.repeat) hit((2 - Math.floor(n / 3)) * 3 + (n % 3)); }
  else return;
  e.preventDefault();
});
createPad({
  playing,
  layer: () => {
    const open = SHEETS.find((id) => !$(`#${id}`).hidden);
    return open ? $(`#${open}`) : mode === 'home' ? $('#home') : null;
  },
  back: () => {
    if (mode === 'paused') resume();
    else if (mode === 'result') { if (!$('#result').hidden) leave(); }
    else sheet(null);
  },
  pause,
  press: (name) => {
    if (name === 'a' || name === 'x') hit(cursor);
    else if (name === 'up' || name === 'down' || name === 'left' || name === 'right') step(name);
  },
  preferred: (layer) => (layer === $('#home') ? [...$('#levels').children].filter((c) => !c.disabled).pop() : null),
});

// ---------- 按钮 ----------
$('#go').onclick = () => { unlock(); begin(chosen); };
$('#help-open').onclick = () => sheet('help');
document.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => sheet(null); });
$('#sound').onclick = () => { setMuted(!muted); save('muted', muted); unlock(); refreshHome(); };
$('#menu').onclick = pause;
$('#resume').onclick = resume;
$('#restart').onclick = () => begin(chosen);
$('#quit').onclick = leave;
$('#back').onclick = leave;
$('#again').onclick = () => { unlock(); begin(chosen); };
$('#next').onclick = () => { unlock(); begin(chosen + 1); };
addEventListener('resize', layout);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// ---------- 主循环 ----------
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (!game) return;
  if (mode === 'ready') {
    countdown -= dt;
    $('#ready').hidden = countdown <= 0;
    $('#ready').textContent = countdown > 0.6 ? String(Math.ceil(countdown - 0.6)) : '击掌！';
    if (countdown <= 0) mode = 'play';
  } else if (mode === 'play') {
    update(game, dt);
    handle();
  }
  if (mode !== 'ready') $('#ready').hidden = true;
}

setMuted(load('muted', false));
if (PIXEL) document.querySelectorAll('.how img').forEach((img) => { img.src = `${ART}${img.getAttribute('src')}`; });
fx.preload();
refreshHome();
requestAnimationFrame(frame);
// 给自动化测试看状态用
window.dawanjiWhack = { get game() { return game; }, get mode() { return mode; } };
