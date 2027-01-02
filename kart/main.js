import { createRace, update, use, rank, standings, stars, topSpeed, SPEEDS, ITEMS } from './game.js?v=b6833350b5';
import { LEVELS, TYPES, SKINS, raceOptions, judge, unlocked, totalStars, goalText, bonusText, progressText, clockText } from './levels.js?v=b6833350b5';
import { createPad } from './pad.js?v=b6833350b5';
import { nameOf } from './names.js?v=b6833350b5';
import { TRACKS, trackOf } from './tracks.js?v=b6833350b5';
import { buildTrack, place } from './track.js?v=b6833350b5';
import { PIXEL, ART } from './art-mode.js?v=b6833350b5';
import * as sound from './sound.js?v=b6833350b5';

const $ = (id) => document.getElementById(id);
const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-kart.${key}`)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(`dawanji-kart.${key}`, JSON.stringify(value)); } catch { /* 无痕模式 */ } };

document.body.classList.toggle('pixel', PIXEL);
const COLORS = ['#e8392f', '#2f8fe8', '#2fbf5c', '#ffb800', '#a05ad8', '#ff6fa8'];
const face = (n) => (n ? `${ART}chars/${String(n).padStart(2, '0')}.webp?v=b6833350b5` : `${ART}art/king.webp?v=b6833350b5`);

let chef = load('face', 1);
if (!(chef >= 1 && chef <= 22)) chef = 1;
let speed = load('speed', 'slow');
if (!SPEEDS[speed]) speed = 'slow';
const best = load('stars', {});
const cup = load('cup', {}); // 锦标赛每关拿到的星
let tab = load('tab', 'cup') === 'free' ? 'free' : 'cup';
let skin = load('skin', 'classic');
if (!SKINS.some((s) => s.id === skin && s.need <= totalStars(cup))) skin = 'classic';
let level = null; // 正在跑的关卡；自由比赛时为 null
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

function trackCard(t, onClick) {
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
  button.addEventListener('click', onClick);
  return button;
}

function refreshHome() {
  $('chef-open').querySelector('img').src = face(chef);
  $('chef-open').querySelector('span').firstChild.textContent = `车手 ${nameOf(chef)}`;
  $('sound').textContent = sound.muted ? '声音：关' : '声音：开';
  for (const b of $('speed').children) b.setAttribute('aria-pressed', String(b.dataset.speed === speed));
  for (const card of $('tracks').children) {
    const n = best[card.dataset.id] || 0;
    card.querySelector('small').textContent = starText(n);
  }
  const cupTab = tab === 'cup';
  for (const b of $('modes').children) b.setAttribute('aria-pressed', String(b.dataset.mode === tab));
  $('cup').hidden = !cupTab;
  $('tracks').hidden = cupTab;
  $('speed').hidden = cupTab;
  $('total').hidden = !cupTab;
  $('total').textContent = `★ ${totalStars(cup)} / ${LEVELS.length * 3}`;
  $('garage-open').querySelector('small').textContent = SKINS.find((s) => s.id === skin).name;
  LEVELS.forEach((l, i) => {
    const card = $('cup').children[i];
    const open = unlocked(cup, l.id);
    card.disabled = !open;
    card.querySelector('small').textContent = open ? starText(cup[l.id] || 0) : '未解锁 · 先过上一关';
  });
}
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

function levelCard(l) {
  const card = trackCard(trackOf(l.track), () => brief(l));
  card.dataset.level = l.id;
  delete card.dataset.id;
  card.querySelector('b').textContent = `${l.id}. ${TYPES[l.type]}`;
  const where = document.createElement('i');
  where.textContent = `${trackOf(l.track).name} · ${SPEEDS[l.speed].name}速`;
  card.insertBefore(where, card.querySelector('small'));
  return card;
}

function checklist(ul, checks, done) {
  ul.textContent = '';
  checks.forEach((c, i) => {
    const li = document.createElement('li');
    const mark = document.createElement('b');
    mark.textContent = done ? (c.ok ? '★' : '☆') : '★';
    const text = document.createElement('span');
    text.textContent = `${i ? '加分' : '过关'}：${c.text}`;
    if (done && c.ok) li.className = 'ok';
    li.append(mark, text);
    ul.append(li);
  });
}

let picked = null;
function brief(l) {
  picked = l;
  $('brief').querySelector('h2').textContent = `第 ${l.id} 关 · ${TYPES[l.type]}`;
  const note = { time: '单人计时，没有对手。', boss: '一对一！姜丝大王会往后撒姜丝。', drift: '过弯按住漂移，火花变橙后松手算一次。', tarts: '蛋挞吃掉几秒后会再长出来。', rank: '' }[l.type];
  $('brief').querySelector('p').textContent = `${trackOf(l.track).name} · ${SPEEDS[l.speed].name}速 · 2 圈。${note}`;
  checklist($('brief').querySelector('ul'), [goalText(l), ...l.bonus.map(bonusText)].map((text) => ({ text })), false);
  open('brief');
}

for (const t of TRACKS) $('tracks').append(trackCard(t, () => { level = null; start(t.id); }));
for (const l of LEVELS) $('cup').append(levelCard(l));
for (const b of $('modes').children) b.addEventListener('click', () => { tab = b.dataset.mode; save('tab', tab); refreshHome(); });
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
  img.alt = '';
  img.dataset.src = face(n);
  const label = document.createElement('small');
  label.textContent = nameOf(n);
  b.append(img, label);
  b.setAttribute('aria-label', nameOf(n));
  b.addEventListener('click', () => { chef = n; save('face', n); close(); refreshHome(); });
  $('chef-grid').append(b);
}

const sheets = ['chefs', 'help', 'pause', 'result', 'garage', 'brief'];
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
$('brief').querySelector('[data-close]').addEventListener('click', close);
$('go').addEventListener('click', () => { level = picked; start(level.track); });
$('shade').addEventListener('click', () => { if (mode === 'home') close(); });
$('garage-open').addEventListener('click', () => {
  $('skins').textContent = '';
  for (const s of SKINS) {
    const b = document.createElement('button');
    b.dataset.skin = s.id;
    b.disabled = totalStars(cup) < s.need;
    b.setAttribute('aria-pressed', String(s.id === skin));
    const name = document.createElement('b');
    name.textContent = s.name;
    const need = document.createElement('small');
    need.textContent = b.disabled ? `还差星星 · ${s.need} 星解锁` : s.id === skin ? '使用中' : '点击换上';
    b.append(name, need);
    b.addEventListener('click', () => { skin = s.id; save('skin', skin); close(); refreshHome(); });
    $('skins').append(b);
  }
  open('garage');
});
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

// 3D 引擎有七百多 KB：进首页就在后台下载，点赛道时多半已经下好了
let engine = null;
function loadEngine() {
  engine ||= import('./scene.js?v=b6833350b5').then((module) => module.createScene);
  engine.catch(() => {});
  return engine;
}

/** 铺设中那块提示换文字；带 action 的可以点。 */
function notice(text, action) {
  $('loading').textContent = text;
  $('loading').onclick = action ? () => { $('loading').onclick = null; action(); } : null;
}

async function start(trackId) {
  sound.unlock();
  leave();
  const mine = ++raceId;
  mode = 'loading';
  $('home').hidden = true;
  $('race').hidden = false;
  $('loading').hidden = false;
  notice('赛道铺设中…');
  $('toast').hidden = true;
  $('count').textContent = '';
  release();
  layout();
  // 网慢时说清楚在等什么，别让人干看着
  const slow = [
    setTimeout(() => { if (mine === raceId && mode === 'loading') notice('网络有点慢，还在下载赛车引擎…（点这里返回）', leave); }, 5000),
    setTimeout(() => { if (mine === raceId && mode === 'loading') notice('下载太久了，点这里刷新重试', () => location.reload()); }, 25000),
  ];
  let step = '下载';
  try {
    const createScene = await loadEngine();
    slow.forEach(clearTimeout);
    if (mine !== raceId) return;
    step = '画面';
    notice('赛道铺设中…');
    // 让“铺设中”先画出来再开始搭场景
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (mine !== raceId) return;
    race = createRace({ ...(level ? raceOptions(level) : { track: trackId, speed }), face: chef, seed: 1 + Math.floor(Math.random() * 1e6) });
    const canvas = document.createElement('canvas');
    $('view').append(canvas);
    scene3d = createScene(canvas, race, skin);
    scene3d.render(0);
    for (const key of Object.keys(shown)) delete shown[key];
    minimap = makeMap(race);
    $('goal').hidden = !level;
    $('place').hidden = race.karts.length < 2;
  } catch (error) {
    slow.forEach(clearTimeout);
    console.error(error);
    if (mine !== raceId) return;
    // 下载失败的模块浏览器会记住，要刷新页面才能重新下
    if (step === '下载') notice('赛车引擎没下载成功，点这里刷新重试', () => location.reload());
    else notice(`这台设备打不开 3D 画面（${String(error?.message || error).slice(0, 60)}），点这里返回`, leave);
    return;
  }
  mode = 'race';
  $('loading').hidden = true;
  toast(turned ? '请把手机横过来拿' : level ? `目标：${goalText(level)}` : `${trackOf(trackId).name} · 共 ${race.laps} 圈`, 2200);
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

function refreshHud() {
  const me = race.karts[0];
  put('place', rank(race, me), (v) => { $('place').firstElementChild.textContent = v; $('place').lastElementChild.textContent = '名'; });
  put('lap', Math.max(1, Math.min(race.laps, me.lap + 1)), (v) => { $('lap').textContent = `圈 ${v}/${race.laps}`; });
  if (level) put('goal', progressText(level, race), (v) => { $('goal').textContent = v; });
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
  const result = level ? judge(level, race) : null;
  const won = result ? result.stars : stars(race);
  let reward = '';
  if (level) {
    const before = totalStars(cup);
    if (won > (cup[level.id] || 0)) { cup[level.id] = won; save('cup', cup); }
    const got = SKINS.filter((s) => s.need > before && s.need <= totalStars(cup));
    if (got.length) reward = `解锁新车身：${got.map((s) => s.name).join('、')}！到车库换上`;
    else if (result.passed && level.id === LEVELS.length) reward = '恭喜！你是大湾区车王！';
  } else if (won > (best[race.track] || 0)) { best[race.track] = won; save('stars', best); }
  const solo = race.karts.length < 2;
  sound.play(won ? 'win' : 'lose');
  toast(solo ? '冲线！' : `冲线！第 ${place1} 名`, 2000);
  const mine = raceId;
  const done = race;
  setTimeout(() => {
    if (mine !== raceId || mode !== 'result') return;
    $('result').querySelector('h2').textContent = result ? (result.passed ? `第 ${level.id} 关过关！` : '差一点，再试一次') : place1 === 1 ? '冠军！' : `第 ${place1} 名`;
    $('result-stars').textContent = starText(won);
    $('result-checks').hidden = !result;
    if (result) checklist($('result-checks'), result.checks, true);
    $('reward').textContent = reward;
    $('reward').hidden = !reward;
    $('ranking').textContent = '';
    $('ranking').hidden = !!result;
    // 锦标赛没过关或已经是最后一关时，没有“下一关”
    $('next').hidden = !!result && (level.id === LEVELS.length || !unlocked(cup, level.id + 1));
    $('next').textContent = result ? '下一关' : '下一条赛道';
    $('again').textContent = result ? '再试一次' : '再跑一次';
    $('back').textContent = result ? '返回关卡' : '换赛道';
    standings(done).forEach((k, i) => {
      const li = document.createElement('li');
      if (!k.i) li.className = 'me';
      li.innerHTML = `<b>${i + 1}</b><i></i><img alt="" src="${face(k.face)}"><em></em><span>${k.finished ? clockText(k.finished) : '还在跑'}</span>`;
      // 页面的安全策略不许写 style 属性，用脚本设
      li.querySelector('i').style.background = COLORS[k.i];
      li.querySelector('em').textContent = `${k.face ? nameOf(k.face) : '姜丝大王'}${k.i ? '' : '（我）'}`;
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
$('next').addEventListener('click', () => {
  if (level) { level = LEVELS[level.id]; start(level.track); } else start(TRACKS[(TRACKS.findIndex((t) => t.id === race.track) + 1) % TRACKS.length].id);
});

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
  }
});
addEventListener('keyup', (e) => { if (KEYS[e.key]) keys[KEYS[e.key]] = false; });
addEventListener('blur', () => { keys.left = keys.right = keys.drift = keys.nitro = false; release(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', layout);

// 手柄，以及用键盘操作菜单（游戏中的键盘按键在上面）
const pad = createPad({
  playing: () => mode === 'race',
  layer: () => {
    const sheet = sheets.find((id) => !$(id).hidden);
    return sheet ? $(sheet) : mode === 'home' ? $('home') : null;
  },
  back: () => {
    if (mode === 'paused') $('resume').click();
    else if (mode === 'result') { if (!$('result').hidden) leave(); }
    else if (mode === 'loading') leave();
    else close();
  },
  pause,
  press: (name) => { if (name === 'x' || name === 'y' || name === 'lb') useItem(); },
  preferred: (layer) => {
    if (layer === $('chefs')) return $('chef-grid').children[chef - 1];
    if (layer !== $('home')) return null;
    return tab === 'cup' ? [...$('cup').children].filter((c) => !c.disabled).pop() : $('tracks').firstElementChild;
  },
  turned: () => turned,
});

// ---------- 主循环 ----------

let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (!scene3d || (mode !== 'race' && mode !== 'result')) return;
  const stick = pad.held;
  const digital = ((held.right || keys.right || stick.dx > 0) ? 1 : 0) - ((held.left || keys.left || stick.dx < 0) ? 1 : 0);
  const input = {
    steer: digital || stick.axis,
    drift: held.drift || keys.drift || stick.b || stick.rb || stick.lt,
    nitro: held.nitro || keys.nitro || stick.a || stick.rt,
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
loadEngine();
requestAnimationFrame(frame);
