import { createRace, update, use, rank, standings, stars, topSpeed, SPEEDS, ITEMS, RACERS } from './game.js?v=1e4d837acf';
import { TRACKS, trackOf } from './tracks.js?v=1e4d837acf';
import { buildTrack, place } from './track.js?v=1e4d837acf';
import { PIXEL, ART } from './art-mode.js?v=1e4d837acf';
import * as sound from './sound.js?v=1e4d837acf';

const $ = (id) => document.getElementById(id);
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-kart.${key}`)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(`dawanji-kart.${key}`, JSON.stringify(value)); } catch { /* 无痕模式 */ } };

document.body.classList.toggle('pixel', PIXEL);
const COLORS = ['#e8392f', '#2f8fe8', '#2fbf5c', '#ffb800', '#a05ad8', '#ff6fa8'];
const face = (n) => `${ART}chars/${String(n).padStart(2, '0')}.webp?v=1e4d837acf`;

let chef = load('face', 1);
if (!(chef >= 1 && chef <= 22)) chef = 1;
let speed = load('speed', 'slow');
if (!SPEEDS[speed]) speed = 'slow';
const best = load('stars', {});
sound.setMuted(load('muted', false));

// ---------- 首页 ----------

/** 把赛道画成俯视图（左右按开车时看到的方向）。 */
function outline(ctx, shape, w, h, pad) {
  const minX = Math.min(...shape.x);
  const maxX = Math.max(...shape.x);
  const minZ = Math.min(...shape.z);
  const maxZ = Math.max(...shape.z);
  const scale = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxZ - minZ));
  const to = (x, z) => [w / 2 - (x - (minX + maxX) / 2) * scale, h / 2 - (z - (minZ + maxZ) / 2) * scale];
  ctx.beginPath();
  shape.x.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](...to(x, shape.z[i])));
  ctx.closePath();
  return to;
}

function trackCard(t) {
  const button = document.createElement('button');
  button.className = 'track';
  button.dataset.id = t.id;
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 180;
  const c = canvas.getContext('2d');
  const sky = c.createLinearGradient(0, 0, 0, 180);
  sky.addColorStop(0, t.sky[0]);
  sky.addColorStop(0.5, t.sky[1]);
  sky.addColorStop(0.5, t.ground);
  sky.addColorStop(1, t.ground);
  c.fillStyle = sky;
  c.fillRect(0, 0, 300, 180);
  const shape = buildTrack(t);
  c.lineJoin = 'round';
  const to = outline(c, shape, 300, 180, 22);
  for (const [color, width] of [['#35303f', 20], ['#ffffff', 15], [t.road, 10]]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  const [x, y] = to(shape.x[0], shape.z[0]);
  c.fillStyle = t.kerb;
  c.beginPath();
  c.arc(x, y, 8, 0, Math.PI * 2);
  c.fill();
  const name = document.createElement('b');
  name.textContent = t.name;
  const got = document.createElement('small');
  button.append(canvas, name, got);
  button.addEventListener('click', () => start(t.id));
  return button;
}

function refreshHome() {
  $('chef-open').querySelector('img').src = face(chef);
  $('sound').textContent = sound.muted ? '声音：关' : '声音：开';
  for (const b of $('speed').children) b.setAttribute('aria-pressed', String(b.dataset.speed === speed));
  for (const card of $('tracks').children) {
    const n = best[card.dataset.id] || 0;
    card.querySelector('small').textContent = '★'.repeat(n) + '☆'.repeat(3 - n);
  }
}

for (const t of TRACKS) $('tracks').append(trackCard(t));
for (const [key, value] of Object.entries(SPEEDS)) {
  const b = document.createElement('button');
  b.dataset.speed = key;
  b.textContent = `${value.name}速`;
  b.addEventListener('click', () => { speed = key; save('speed', key); refreshHome(); });
  $('speed').append(b);
}
for (let n = 1; n <= 22; n++) {
  const b = document.createElement('button');
  const img = document.createElement('img');
  img.loading = 'lazy';
  img.alt = `大湾鸡 ${n}`;
  img.dataset.src = face(n);
  b.append(img);
  b.addEventListener('click', () => { chef = n; save('face', n); close(); refreshHome(); });
  $('chef-grid').append(b);
}

const sheets = ['chefs', 'help', 'pause', 'result'];
function open(id) {
  for (const s of sheets) $(s).hidden = s !== id;
  $('shade').hidden = false;
}
function close() {
  for (const s of sheets) $(s).hidden = true;
  $('shade').hidden = true;
}
$('chef-open').addEventListener('click', () => {
  [...$('chef-grid').children].forEach((b, i) => {
    const img = b.firstChild;
    img.src = img.dataset.src;
    b.setAttribute('aria-pressed', String(i + 1 === chef));
  });
  open('chefs');
});
$('help-open').addEventListener('click', () => open('help'));
$('help').querySelector('[data-close]').addEventListener('click', close);
$('shade').addEventListener('click', () => { if (!$('chefs').hidden || !$('help').hidden) close(); });
$('sound').addEventListener('click', () => { sound.setMuted(!sound.muted); save('muted', sound.muted); sound.unlock(); refreshHome(); });

// ---------- 比赛 ----------

const ICONS = {
  tart: '<svg viewBox="0 0 40 40"><path d="M4 16h32l-5 18H9z" fill="#e0a04a" stroke="#35303f" stroke-width="3"/><ellipse cx="20" cy="16" rx="16" ry="7" fill="#ffd83a" stroke="#35303f" stroke-width="3"/><circle cx="24" cy="15" r="3" fill="#c86a18"/></svg>',
  ginger: '<svg viewBox="0 0 40 40" stroke-linecap="round" fill="none"><path d="M6 30L24 8M12 34L34 16M8 14L30 32M18 6l8 28" stroke="#35303f" stroke-width="7"/><path d="M6 30L24 8M12 34L34 16M8 14L30 32M18 6l8 28" stroke="#f2c83a" stroke-width="3.5"/></svg>',
  tea: '<svg viewBox="0 0 40 40" stroke="#35303f" stroke-width="3"><path d="M9 12h22l-3 24H12z" fill="#3ac8a0"/><path d="M8 12h24v-5H8z" fill="#fff"/><path d="M22 7l5-6" fill="none"/><path d="M20 18l7 3v5q-3 6-7 7q-4-1-7-7v-5z" fill="#fff"/></svg>',
  dumpling: '<svg viewBox="0 0 40 40" stroke="#35303f" stroke-width="3" stroke-linejoin="round"><path d="M3 30Q5 10 20 10T37 30Q20 37 3 30z" fill="#fff0e6"/><path d="M12 14l3 7M20 11v8M28 14l-3 7" fill="none" stroke="#ff9a80"/></svg>',
  zap: '<svg viewBox="0 0 40 40"><path d="M23 2L6 23h11l-3 15 20-24H22z" fill="#ffd83a" stroke="#35303f" stroke-width="3" stroke-linejoin="round"/></svg>',
};

let scene3d = null;
let createScene = null;
let race = null;
let mode = 'home'; // home / loading / race / paused / result
let raceId = 0;
let minimap = null;
const held = { left: false, right: false, drift: false, nitro: false };
const shown = {};

function toast(text, ms = 1300) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { $('toast').hidden = true; }, ms);
}
const put = (id, value, write) => { if (shown[id] !== value) { shown[id] = value; write(value); } };

function release() {
  held.left = held.right = held.drift = false;
  pointers.clear();
  paintSteer();
  $('drift').classList.remove('on');
  $('nitro').classList.remove('on');
}

// 比赛一律按横屏显示：手机竖着拿时，把比赛画面转 90 度
const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
let turned = false;
function layout() {
  turned = touch && innerHeight > innerWidth && mode !== 'home';
  const style = $('race').style;
  style.width = turned ? `${innerHeight}px` : '';
  style.height = turned ? `${innerWidth}px` : '';
  document.body.classList.toggle('turned', turned);
  $('race').classList.toggle('compact', (turned ? innerWidth : innerHeight) <= 500);
  scene3d?.resize();
}

function leave() {
  mode = 'home';
  raceId++;
  sound.stopEngine();
  scene3d?.dispose();
  scene3d = null;
  race = null;
  $('view').textContent = '';
  $('race').hidden = true;
  $('home').hidden = false;
  close();
  layout();
  refreshHome();
}

async function start(trackId) {
  sound.unlock();
  leave();
  const mine = ++raceId;
  mode = 'loading';
  $('home').hidden = true;
  $('race').hidden = false;
  $('loading').hidden = false;
  $('loading').textContent = '赛道铺设中…';
  $('toast').hidden = true;
  $('count').textContent = '';
  release();
  layout();
  try {
    createScene ||= (await import('./scene.js?v=1e4d837acf')).createScene;
    // 让“铺设中”先画出来再开始搭场景
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (mine !== raceId) return;
    race = createRace({ track: trackId, speed, face: chef, seed: 1 + Math.floor(Math.random() * 1e6) });
    const canvas = document.createElement('canvas');
    $('view').append(canvas);
    scene3d = createScene(canvas, race);
    scene3d.render(0);
  } catch (error) {
    console.error(error);
    $('loading').textContent = '这台设备打不开 3D 画面，点这里返回';
    $('loading').onclick = () => { $('loading').onclick = null; leave(); };
    return;
  }
  for (const key of Object.keys(shown)) delete shown[key];
  minimap = makeMap(race);
  mode = 'race';
  $('loading').hidden = true;
  toast(turned ? '请把手机横过来拿' : `${trackOf(trackId).name} · 共 ${race.laps} 圈`, 2200);
}

/** 小地图底图只画一次。 */
function makeMap(r) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 200;
  const c = canvas.getContext('2d');
  c.lineJoin = 'round';
  const to = outline(c, r.shape, 200, 200, 20);
  c.strokeStyle = '#ffffff';
  c.lineWidth = 11;
  c.stroke();
  c.strokeStyle = '#35303f';
  c.lineWidth = 4;
  c.stroke();
  return { canvas, to };
}

function drawMap() {
  const c = $('map').getContext('2d');
  c.clearRect(0, 0, 200, 200);
  c.drawImage(minimap.canvas, 0, 0);
  for (let i = race.karts.length - 1; i >= 0; i--) {
    const k = race.karts[i];
    const p = place(race.shape, k.s, k.d);
    const [x, y] = minimap.to(p.x, p.z);
    c.fillStyle = COLORS[i];
    c.strokeStyle = i ? '#35303f' : '#ffffff';
    c.lineWidth = i ? 3 : 5;
    c.beginPath();
    c.arc(x, y, i ? 8 : 11, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
}

const clockText = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

function refreshHud() {
  const me = race.karts[0];
  put('place', rank(race, me), (v) => { $('place').firstElementChild.textContent = v; $('place').lastElementChild.textContent = '名'; });
  put('lap', Math.max(1, Math.min(race.laps, me.lap + 1)), (v) => { $('lap').textContent = `圈 ${v}/${race.laps}`; });
  put('time', clockText(race.time), (v) => { $('time').textContent = v; });
  put('coins', me.coins, (v) => { $('coins').textContent = `蛋挞 ${v}/10`; });
  const rolling = me.item && me.roll > 0;
  const names = Object.keys(ITEMS);
  const showing = rolling ? names[Math.floor(race.time * 12) % names.length] : me.item;
  put('item', `${showing}|${rolling}`, () => {
    const button = $('item');
    button.firstElementChild.innerHTML = showing ? ICONS[showing] : '';
    button.lastElementChild.textContent = !showing ? '道具' : rolling ? '？？？' : ITEMS[showing].name;
    button.className = !showing ? '' : rolling ? 'rolling' : 'ready';
  });
  put('nitro', Math.round(me.nitro * 50), (v) => {
    $('nitro').firstElementChild.style.height = `${v * 2}%`;
    $('nitro').classList.toggle('empty', v < 4);
  });
  put('lines', me.boost > 0, (v) => $('speedlines').classList.toggle('on', v));
  drawMap();
}

function handle(e) {
  scene3d.effect(e);
  const mine = !e.kart;
  if (e.type === 'count') {
    const box = $('count');
    box.textContent = e.n || '冲！';
    box.classList.remove('pop');
    void box.offsetWidth;
    box.classList.add('pop');
    sound.play(e.n ? 'count' : 'go');
    if (!e.n) setTimeout(() => { if (box.textContent === '冲！') box.textContent = ''; }, 800);
    return;
  }
  if (e.type === 'use') {
    if (e.item === 'zap') { sound.play('zap'); if (!mine) toast('无双雷！全员变小'); } else if (mine) sound.play(e.item === 'tart' ? 'turbo' : e.item);
    return;
  }
  if (!mine) return;
  if (e.type === 'box') sound.play('box');
  else if (e.type === 'coin') sound.play('coin');
  else if (e.type === 'drift') sound.play('drift');
  else if (e.type === 'nitro') sound.play('turbo');
  else if (e.type === 'turbo') { sound.play('turbo'); toast(e.big ? '超级喷射！' : '漂移喷射！', 900); }
  else if (e.type === 'pad') { sound.play('turbo'); toast('加速！', 700); }
  else if (e.type === 'hit') { sound.play('hit'); toast(e.why === 'ginger' ? '踩到姜丝啦！' : '被虾饺飞弹打中！'); }
  else if (e.type === 'block') { sound.play('block'); toast('护盾挡住了！'); }
  else if (e.type === 'wall') sound.play('wall');
  else if (e.type === 'lap') { sound.play('lap'); toast(e.lap === race.laps - 1 ? '最后一圈！' : `第 ${e.lap + 1} 圈`, 1600); }
}

function finish() {
  mode = 'result';
  sound.stopEngine();
  release();
  const place1 = rank(race, race.karts[0]);
  const won = stars(race);
  const id = race.track;
  if (won > (best[id] || 0)) { best[id] = won; save('stars', best); }
  sound.play(won ? 'win' : 'lose');
  toast(`冲线！第 ${place1} 名`, 2000);
  const mine = raceId;
  const done = race;
  setTimeout(() => {
    if (mine !== raceId || mode !== 'result') return;
    $('result').querySelector('h2').textContent = place1 === 1 ? '冠军！' : `第 ${place1} 名`;
    $('result-stars').textContent = '★'.repeat(won) + '☆'.repeat(3 - won);
    $('ranking').textContent = '';
    standings(done).forEach((k, i) => {
      const li = document.createElement('li');
      if (!k.i) li.className = 'me';
      li.innerHTML = `<b>${i + 1}</b><i></i><img alt="" src="${face(k.face)}">${k.i ? '' : '我'}<span>${k.finished ? clockText(k.finished) : '还在跑'}</span>`;
      // 页面的安全策略不许写 style 属性，用脚本设
      li.querySelector('i').style.background = COLORS[k.i];
      $('ranking').append(li);
    });
    open('result');
  }, 2200);
}

function pause() {
  if (mode !== 'race') return;
  mode = 'paused';
  sound.stopEngine();
  release();
  open('pause');
}
$('pause-open').addEventListener('click', pause);
$('resume').addEventListener('click', () => { sound.unlock(); close(); mode = 'race'; });
$('restart').addEventListener('click', () => start(race.track));
$('again').addEventListener('click', () => start(race.track));
$('quit').addEventListener('click', leave);
$('back').addEventListener('click', leave);
$('next').addEventListener('click', () => start(TRACKS[(TRACKS.findIndex((t) => t.id === race.track) + 1) % TRACKS.length].id));

// ---------- 操作 ----------

const pointers = new Map(); // 方向盘上的手指 → -1 / 1
function paintSteer() {
  const ways = [...pointers.values()];
  held.left = ways.includes(-1);
  held.right = ways.includes(1);
  const [left, right] = $('steer').children;
  left.classList.toggle('on', held.left);
  right.classList.toggle('on', held.right);
}
const way = (event) => {
  const box = $('steer').getBoundingClientRect();
  // 画面转过 90 度时，游戏里的左右是屏幕上的上下
  const left = turned ? event.clientY < box.top + box.height / 2 : event.clientX < box.left + box.width / 2;
  return left ? -1 : 1;
};
const capture = (el, id) => { try { el.setPointerCapture(id); } catch { /* 手指已经抬起 */ } };
$('steer').addEventListener('pointerdown', (e) => { e.preventDefault(); capture($('steer'), e.pointerId); pointers.set(e.pointerId, way(e)); paintSteer(); });
$('steer').addEventListener('pointermove', (e) => { if (pointers.has(e.pointerId)) { pointers.set(e.pointerId, way(e)); paintSteer(); } });
for (const type of ['pointerup', 'pointercancel']) {
  $('steer').addEventListener(type, (e) => { pointers.delete(e.pointerId); paintSteer(); });
}
for (const id of ['drift', 'nitro']) {
  const press = (on) => { held[id] = on; $(id).classList.toggle('on', on); };
  $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); capture($(id), e.pointerId); press(true); });
  for (const type of ['pointerup', 'pointercancel']) $(id).addEventListener(type, () => press(false));
}
const useItem = () => { if (mode === 'race') use(race, race.karts[0]); };
$('item').addEventListener('pointerdown', (e) => { e.preventDefault(); useItem(); });
$('race').addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'nitro', w: 'nitro', ' ': 'drift', Shift: 'drift' };
const keys = { left: false, right: false, drift: false, nitro: false };
addEventListener('keydown', (e) => {
  if (mode === 'race' && (KEYS[e.key] || e.key === 'Enter' || e.key === 'x')) {
    e.preventDefault();
    if (KEYS[e.key]) keys[KEYS[e.key]] = true;
    else if (!e.repeat) useItem();
  } else if (e.key === 'Escape') {
    if (mode === 'race') pause();
    else if (mode === 'paused') { close(); mode = 'race'; }
    else close();
  }
});
addEventListener('keyup', (e) => { if (KEYS[e.key]) keys[KEYS[e.key]] = false; });
addEventListener('blur', () => { keys.left = keys.right = keys.drift = keys.nitro = false; release(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', layout);

// ---------- 主循环 ----------

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (!scene3d || (mode !== 'race' && mode !== 'result')) return;
  const input = {
    steer: ((held.right || keys.right) ? 1 : 0) - ((held.left || keys.left) ? 1 : 0),
    drift: held.drift || keys.drift,
    nitro: held.nitro || keys.nitro,
  };
  // 掉帧时分几小步算，手感一样
  const steps = Math.max(1, Math.ceil(dt / (1 / 60)));
  for (let i = 0; i < steps; i++) update(race, dt / steps, input);
  for (const e of race.events.splice(0)) handle(e);
  if (mode === 'race') {
    const me = race.karts[0];
    if (race.countdown <= 0) sound.rev(me.v / topSpeed(race), me.drift !== 0);
    if (race.over) finish();
  }
  refreshHud();
  scene3d.render(dt);
}

refreshHome();
requestAnimationFrame(frame);
