// 页面部分：选关、战场上的按钮和弹窗。塔防逻辑在 game.js，画面在 view.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=b274d8e9a4';
import { whenFontReady } from './pixel-canvas.js?v=b274d8e9a4';
import { createGame, update, build, upgrade, sell, callWave, unleash, cast, grab, skillReady, upgradeCost, sellValue, stars, EARLY_BONUS } from './game.js?v=b274d8e9a4';
import { MAPS, TOWERS, LEVELS, ENEMIES, ULT, SKILLS, ACES, MAX_LEVEL } from './levels.js?v=b274d8e9a4';
import { unlock, play, setMuted, muted } from './sound.js?v=b274d8e9a4';
import { paint, createFx, preload, faceOf } from './view.js?v=b274d8e9a4';
import { nameOf } from './names.js?v=b274d8e9a4';

const FACES = 22;
const $ = (s) => document.querySelector(s);
document.body.classList.toggle('pixel', PIXEL);
if (PIXEL) document.querySelectorAll('.skill img').forEach((img) => { img.src = ART + img.getAttribute('src'); });
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });

const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-td.${name}`)) ?? fallback; } catch { return fallback; }
};
const store = (name, value) => {
  try { localStorage.setItem(`dawanji-td.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};
const record = LEVELS.map((_, i) => Math.min(3, Number(load('stars', [])[i]) || 0));
let chief = load('chief', 1);
if (!(chief >= 1 && chief <= FACES)) chief = 1;
setMuted(load('muted', false) === true);
const face = (n) => `${ART}chars/${String(n).padStart(2, '0')}.webp?v=b274d8e9a4`;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---- 画面大小：固定高 900，竖着拿手机时整个转 90° ----
const stage = $('#stage');
const canvas = $('#canvas');
const context = canvas.getContext('2d');
let W = 1600;
function resize() {
  const turned = innerHeight > innerWidth;
  const long = turned ? innerHeight : innerWidth;
  const short = turned ? innerWidth : innerHeight;
  const scale = Math.min(short / 900, long / 1400);
  W = Math.round(Math.min(1950, long / scale));
  stage.style.width = `${W}px`;
  stage.style.transform = `translate(-50%, -50%) rotate(${turned ? 90 : 0}deg) scale(${scale})`;
  const sharp = Math.min(2, scale * (window.devicePixelRatio || 1));
  canvas.width = Math.round(W * sharp);
  canvas.height = Math.round(900 * sharp);
  context.setTransform(sharp, 0, 0, sharp, 0, 0);
  pick(null);
}

// ---- 弹窗和选关 ----
let game = null;
let fx = createFx();
let paused = false;
let speed = 1;
let clock = 0;
let picked = null; // { slot, type }
let aiming = false; // 正在给蛋挞雨选落点

const PANELS = ['chiefs', 'result', 'pause', 'help'];
function panel(name) {
  for (const id of PANELS) $(`#${id}`).hidden = id !== name;
  $('#shade').hidden = !name;
}

function showHome() {
  game = null;
  panel(null);
  pick(null);
  $('#home').hidden = false;
  $('#battle').hidden = true;
  $('#total').textContent = `★ ${record.reduce((a, b) => a + b, 0)}/${LEVELS.length * 3}`;
  $('#chief-open img').src = face(chief);
  parade();
  const grid = $('#level-grid');
  grid.textContent = '';
  LEVELS.forEach((level, n) => {
    const button = element('button', 'level');
    const thumb = `${ART}art/thumb-${level.map + 1}.webp?v=b274d8e9a4`;
    button.style.backgroundImage = `url(${thumb})`;
    button.append(element('b', '', `${n + 1}${level.boss ? ' 姜王' : ''}`), element('span', '', MAPS[level.map].name), element('small', '', '★'.repeat(record[n]) + '☆'.repeat(3 - record[n])));
    button.onclick = () => { unlock(); begin(n); };
    grid.append(button);
  });
}

/** 首页底下：大湾鸡追着姜丝跑。 */
function parade() {
  const box = $('#parade');
  box.textContent = '';
  const chickens = [chief, ...[1, 2, 3, 4, 5].map((i) => ((chief + i * 4 - 1) % FACES) + 1)].slice(0, 4);
  [...chickens.map(face), ...['shred', 'slice', 'old'].map((n) => `${ART}art/e-${n}.webp?v=b274d8e9a4`)].forEach((src, i) => {
    const img = element('img');
    img.src = src;
    img.alt = '';
    img.style.animationDelay = `${-i * 0.13}s`;
    if (i === 4) img.className = 'gap';
    box.append(img);
  });
}

function showChiefs() {
  const grid = $('#chief-grid');
  grid.textContent = '';
  for (let n = 1; n <= FACES; n++) {
    const button = element('button', 'pick');
    const img = element('img');
    img.src = face(n);
    img.alt = '';
    button.append(img, element('small', '', nameOf(n)));
    button.setAttribute('aria-label', nameOf(n));
    button.setAttribute('aria-pressed', n === chief);
    button.onclick = () => { chief = n; store('chief', n); showHome(); };
    grid.append(button);
  }
  panel('chiefs');
}

// ---- 一局 ----
let tipTimer = 0;
function tip(text) {
  const box = $('#tip');
  box.textContent = text;
  box.hidden = false;
  clearTimeout(tipTimer);
  tipTimer = setTimeout(() => { box.hidden = true; }, 3600);
}

function begin(n) {
  game = createGame(n);
  preload(game.map, chief);
  fx = createFx();
  paused = false;
  aiming = false;
  panel(null);
  pick(null);
  $('#home').hidden = true;
  $('#battle').hidden = false;
  tip(LEVELS[n].tip);
  hud();
}

/** 圆台旁边的小菜单：空的选鸡，有鸡的升级或卖掉。 */
function pick(next) {
  picked = next;
  const box = $('#picker');
  box.textContent = '';
  box.hidden = !next || !game;
  if (box.hidden) return;
  const tower = game.towers[next.slot];
  const option = (name, note, cost, img, action) => {
    const button = element('button', 'option');
    if (img) {
      const picture = element('img');
      picture.src = img;
      picture.alt = '';
      button.append(picture);
    }
    button.append(element('b', '', name), element('small', '', note));
    button.dataset.cost = cost;
    button.disabled = cost > game.coins;
    button.onclick = action;
    box.append(button);
    return button;
  };
  const done = () => { pick(null); hud(); };
  if (!tower) {
    for (const [type, spec] of Object.entries(TOWERS)) {
      option(spec.name, `${nameOf(faceOf(type, chief))} · ¥${spec.cost}`, spec.cost, face(faceOf(type, chief)), () => { if (build(game, next.slot, type)) done(); }).title = spec.text;
    }
  } else {
    box.append(element('p', 'who', `${TOWERS[tower.type].name} · ${nameOf(faceOf(tower.type, chief))}`));
    const cost = upgradeCost(tower);
    const ace = ACES[tower.type];
    // 再升一级就出绝招，写明白
    const title = !cost ? ace.name : tower.level === MAX_LEVEL - 1 ? `学${ace.name}` : '升级';
    const note = !cost ? ace.text : tower.level === MAX_LEVEL - 1 ? `¥${cost} ${ace.text}` : `¥${cost}`;
    option(title, note, cost ?? Infinity, null, () => { if (upgrade(game, next.slot)) done(); });
    option('卖掉', `+¥${sellValue(tower)}`, 0, null, () => { sell(game, next.slot); done(); });
  }
  // 放在圆台上面或下面，别出画面
  const [x, y] = MAPS[game.map].slots[next.slot];
  const width = box.offsetWidth;
  const height = box.offsetHeight;
  box.style.left = `${Math.max(10, Math.min(W - width - 10, x + (W - 1400) / 2 - width / 2))}px`;
  box.style.top = `${y > 450 ? y - height - 100 : y + 70}px`;
}

const shown = {};
const put = (id, text) => { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } };
function hud() {
  if (!game) return;
  put('#lives', `♥ ${game.lives}`);
  put('#coins', `¥ ${game.coins}`);
  put('#wave', `第 ${game.wave}/${game.waves.length} 波`);
  put('#speed', `${speed}倍速`);
  const call = $('#call');
  const last = game.wave >= game.waves.length;
  call.disabled = last || game.spawning.length > 0;
  put('#call', game.wave === 0 ? '开战！' : last ? '最后一波' : game.spawning.length ? '来袭中' : `下一波 +¥${Math.ceil(game.nextIn || 0) * EARLY_BONUS}`);
  const ult = $('#ult');
  const k = Math.round((game.energy / ULT.need) * 100);
  ult.classList.toggle('full', k >= 100);
  ult.querySelector('i').style.width = `${k}%`;
  for (const button of $('#picker').children) button.disabled = Number(button.dataset.cost) > game.coins;
  for (const button of document.querySelectorAll('.skill')) {
    const name = button.dataset.skill;
    const left = game.wave ? game.cool[name] / SKILLS[name].cd : 1;
    button.classList.toggle('ready', skillReady(game, name));
    button.classList.toggle('aim', aiming && name === 'rain');
    button.querySelector('i').style.background = left > 0 ? `conic-gradient(#1a1622b0 ${Math.ceil(left * 360)}deg, transparent 0)` : 'none';
  }
}

function finish() {
  const got = stars(game);
  const n = game.level;
  record[n] = Math.max(record[n], got);
  store('stars', record);
  play(got ? 'win' : 'lose');
  pick(null);
  $('#result-title').textContent = !got ? '茶楼失守了' : n === LEVELS.length - 1 ? '天下无双！' : '守住啦！';
  $('#result-stars').textContent = '★'.repeat(got) + '☆'.repeat(3 - got);
  $('#result-text').textContent = got ? `还剩 ${game.lives} 颗心，最高 ${game.best} 连杀` : `撑到第 ${game.wave} 波。试试多放几只，或者先升级`;
  $('#next').hidden = !got || n + 1 >= LEVELS.length;
  panel('result');
}

const SHREDS = ['#ffe27a', '#d9a441', '#fff3b0'];
const wallet = () => $('#coins').offsetLeft + $('#coins').offsetWidth / 2;

function react(events) {
  for (const e of events) {
    if (e.type === 'shoot') play(e.tower);
    else if (e.type === 'hit') {
      fx.add({ kind: 'burst', tower: e.tower, x: e.x, y: e.y, life: 0.25 });
      if (e.tower === 'bun') { fx.sparks(e.x, e.y, ['#ffa51f', '#ffe34d'], 7, 220); fx.shake(3); }
      if (e.crit) {
        fx.add({ kind: 'text', text: `暴击 ${e.dmg}`, x: e.x, y: e.y - 80, color: '#ff4a3a', edge: '#fff', size: 44, life: 0.8 });
        fx.sparks(e.x, e.y, ['#fff', '#ff4a3a'], 10, 320);
        fx.shake(6);
      }
    } else if (e.type === 'die') {
      play('die');
      const boss = ENEMIES[e.enemy].boss;
      fx.sparks(e.x, e.y - 20, SHREDS, boss ? 70 : 9, boss ? 560 : 250);
      for (let i = 0; i < (boss ? 12 : 1); i++) fx.add({ kind: 'coin', x: e.x + i * 9, y: e.y - 20, to: wallet(), life: 0.55 + i * 0.05 });
      fx.add({ kind: 'text', text: `+${e.bounty}`, x: e.x, y: e.y - 60, color: '#ffe34d', life: 0.8 });
      if (boss) {
        fx.shake(24);
        fx.add({ kind: 'flash', color: '#fff', x: 0, y: 0, life: 0.5 });
        fx.add({ kind: 'text', text: '姜王倒下！', x: 700, y: 300, color: '#ffe34d', edge: '#c8161d', size: 90, life: 1.8 });
      }
    } else if (e.type === 'combo') {
      play('build');
      const word = e.n >= 20 ? '天下无双' : e.n >= 15 ? '势不可挡' : e.n >= 10 ? '大杀四方' : '连杀';
      fx.add({ kind: 'text', text: `${e.n} ${word}！+${e.bonus}`, x: 700, y: 250, color: '#ffe34d', edge: '#c8161d', size: 62, life: 1.3 });
    } else if (e.type === 'leak') { play('leak'); fx.shake(14); fx.add({ kind: 'flash', color: '#ff2a2a', x: 0, y: 0, life: 0.35 }); }
    else if (e.type === 'build') { play('build'); const t = game.towers[e.slot]; fx.add({ kind: 'ring', x: t.x, y: t.y + 10, color: '#fff', radius: 80, life: 0.4 }); }
    else if (e.type === 'upgrade') {
      play('build');
      const t = game.towers[e.slot];
      fx.add({ kind: 'ring', x: t.x, y: t.y + 10, color: '#ffd23a', radius: 140, life: 0.6 });
      fx.sparks(t.x, t.y - 40, ['#ffd23a', '#fff'], 16, 260);
      if (e.level >= MAX_LEVEL) fx.add({ kind: 'text', text: `${ACES[t.type].name}！`, x: t.x, y: t.y - 120, color: '#ffe34d', edge: '#c8161d', size: 46, life: 1.4 });
    } else if (e.type === 'wave') {
      play('wave');
      if (game.waves[e.n - 1].some((w) => w.type === 'king')) {
        fx.add({ kind: 'banner', x: 0, y: 0, life: 2.2 });
        fx.shake(16);
      } else fx.add({ kind: 'text', text: `第 ${e.n} 波`, x: 700, y: 180, color: '#fff', size: 64, life: 1.6 });
    } else if (e.type === 'skill') {
      play(e.name === 'frost' ? 'tea' : e.name === 'rain' ? 'bun' : 'wave');
      const name = { rain: '蛋挞雨！', frost: '凉茶冰封！', frenzy: '打鸡血！' }[e.name];
      fx.add({ kind: 'text', text: name, x: 700, y: 330, color: e.name === 'frost' ? '#bfefff' : '#ffe34d', edge: e.name === 'frost' ? '#1c6aa8' : '#c8161d', size: 82, life: 1.2 });
      if (e.name === 'frost') fx.add({ kind: 'flash', color: '#bfefff', x: 0, y: 0, life: 0.6 });
      if (e.name === 'frenzy') fx.add({ kind: 'flash', color: '#ff9a2a', x: 0, y: 0, life: 0.4 });
    } else if (e.type === 'drop') {
      const r = SKILLS.rain.radius * Math.sqrt(Math.random());
      const a = Math.random() * Math.PI * 2;
      const x = e.x + Math.cos(a) * r;
      const y = e.y + Math.sin(a) * r * 0.62;
      fx.add({ kind: 'tart', x, y, life: 0.45 });
      fx.sparks(x, y, ['#ffd23a', '#e0a046'], 3, 180);
      fx.shake(5);
      play('tart');
    } else if (e.type === 'heal') fx.add({ kind: 'text', text: '+回血', x: e.x, y: e.y - 110, color: '#7aff9a', size: 30, life: 0.8 });
    else if (e.type === 'grab') {
      play('win');
      fx.sparks(e.x, e.y, ['#e8392f', '#ffd23a'], 24, 340);
      for (let i = 0; i < 8; i++) fx.add({ kind: 'coin', x: e.x + i * 8 - 32, y: e.y, to: wallet(), life: 0.5 + i * 0.06 });
      fx.add({ kind: 'text', text: `利是 +${e.coins}`, x: e.x, y: e.y - 70, color: '#ffe34d', edge: '#c8161d', size: 48, life: 1.1 });
    } else if (e.type === 'ult') {
      play('ult');
      fx.shake(20);
      fx.add({ kind: 'ult', chief, x: 0, y: 0, life: 1.5 });
    } else if (e.type === 'end') finish();
  }
}

const drain = () => react(game.events.splice(0));

canvas.addEventListener('pointerdown', (e) => {
  if (!game || paused || game.over) return;
  unlock();
  // offsetX 已经算进了缩放和旋转
  const x = e.offsetX - (W - 1400) / 2;
  const y = e.offsetY;
  if (aiming) {
    aiming = false;
    $('#tip').hidden = true;
    cast(game, 'rain', x, y);
    drain();
    hud();
    return;
  }
  if (game.gift && Math.hypot(x - game.gift.x, y - game.gift.y) < 80) {
    grab(game);
    drain();
    hud();
    return;
  }
  // 鸡比圆台高，点身子也算
  const slot = MAPS[game.map].slots.findIndex(([sx, sy], i) => Math.abs(x - sx) < 62 && y - sy < 55 && y - sy > (game.towers[i] ? -110 : -55));
  pick(slot < 0 || picked?.slot === slot ? null : { slot });
});

for (const button of document.querySelectorAll('.skill')) {
  button.onclick = () => {
    unlock();
    const name = button.dataset.skill;
    if (!skillReady(game, name)) {
      play('no');
      tip(game.wave ? `${SKILLS[name].name}还在冷却` : '开战后才能用技能');
      return;
    }
    pick(null);
    if (SKILLS[name].aim) {
      aiming = !aiming;
      if (aiming) tip(SKILLS[name].text);
    } else {
      aiming = false;
      cast(game, name);
    }
    drain();
    hud();
  };
}

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (!game) return;
  if (!paused && !game.over) {
    clock += dt;
    for (let i = 0; i < speed && !game.over; i++) update(game, dt);
    fx.step(dt);
    drain();
    hud();
  } else if (game.over) fx.step(dt);
  context.clearRect(0, 0, W, 900);
  paint(context, W, game, fx, clock, chief, picked, aiming);
}

// ---- 按钮 ----
$('#call').onclick = () => { unlock(); callWave(game); drain(); hud(); };
$('#ult').onclick = () => {
  unlock();
  if (!unleash(game)) { play('no'); tip(game.energy < ULT.need ? '打倒姜丝攒能量，满了才能放无双' : '场上没有姜丝'); }
  drain();
  hud();
};
$('#speed').onclick = () => { speed = speed === 1 ? 2 : 1; hud(); };
$('#menu').onclick = () => { paused = true; pick(null); panel('pause'); };
$('#resume').onclick = () => { paused = false; panel(null); };
$('#retry').onclick = () => begin(game.level);
$('#quit').onclick = showHome;
$('#to-home').onclick = showHome;
$('#again').onclick = () => begin(game.level);
$('#next').onclick = () => begin(game.level + 1);
$('#chief-open').onclick = showChiefs;
$('#chiefs-close').onclick = () => panel(null);
$('#help-open').onclick = () => panel('help');
$('#help-close').onclick = () => { panel(null); store('helped', true); };
const sound = () => { $('#sound').textContent = muted ? '声音关' : '声音开'; };
$('#sound').onclick = () => { setMuted(!muted); store('muted', muted); unlock(); sound(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !game.over) { paused = true; panel('pause'); } });
addEventListener('resize', resize);
whenFontReady(() => {});
// 给自动化测试看状态用
window.dawanjiTd = { get game() { return game; } };

resize();
sound();
showHome();
if (!load('helped', false)) panel('help');
requestAnimationFrame(frame);
