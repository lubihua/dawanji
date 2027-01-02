// 页面部分：地图、选关、升级、结算，以及一关里的点按。经营逻辑在 game.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=a6fbef1cfc';
import { whenFontReady } from './pixel-canvas.js?v=a6fbef1cfc';
import { createShift, start, tap, tapTray, update, progress, stars, FACES, useSkill, taskOf, taskReward, SKILL_NEED } from './game.js?v=a6fbef1cfc';
import { LEVELS, UPGRADES, DISHES, CITIES, cityOf, costOf, starsOf, MAX_OWNED } from './levels.js?v=a6fbef1cfc';
import { unlock, play, say, hush, setMuted, muted } from './sound.js?v=a6fbef1cfc';
import { paint, spots, seatPoint, createFx, preload, image } from './kitchen.js?v=a6fbef1cfc';
import { nameOf } from './names.js?v=a6fbef1cfc';

const $ = (s) => document.querySelector(s);
document.body.classList.toggle('pixel', PIXEL);
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });

const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-food.${name}`)) ?? fallback; } catch { return fallback; }
};
const store = (name, value) => {
  try { localStorage.setItem(`dawanji-food.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};
const old = load('save', {});
const save = {
  wallet: Number.isFinite(old.wallet) ? old.wallet : 0,
  // 第一版只有广州，stars 是个数组
  stars: Object.fromEntries(CITIES.map((c) => {
    const had = Array.isArray(old.stars) ? (c.id === 'gz' ? old.stars : []) : old.stars?.[c.id];
    return [c.id, LEVELS.map((_, i) => Math.min(3, Number(had?.[i]) || 0))];
  })),
  up: Object.fromEntries(UPGRADES.map((u) => [u.id, Math.min(MAX_OWNED, Math.max(0, Math.floor(Number(old.up?.[u.id]) || 0)))])),
};
const persist = () => store('save', save);
setMuted(load('muted', false) === true);

const earned = (city) => save.stars[city].reduce((a, b) => a + b, 0);
const total = () => CITIES.reduce((a, c) => a + earned(c.id), 0);
const opened = (city, n) => n === 0 || save.stars[city][n - 1] > 0;
let city = 'gz'; // 选关页正在看哪一家
let page = load('page', 1) === 2 ? 2 : 1; // 地图分两页
let cook = load('chef', 1); // 选中的厨师
if (!(cook >= 1 && cook <= FACES)) cook = 1;
const face = (n) => `${ART}chars/${String(n).padStart(2, '0')}.webp?v=a6fbef1cfc`;

if (PIXEL) document.querySelectorAll('#map img[src]').forEach((img) => { img.src = ART + img.getAttribute('src'); });

// ---- 画面大小：固定高 900，竖着拿手机时整个转 90° ----
const stage = $('#stage');
const canvas = $('#canvas');
const context = canvas.getContext('2d');
let W = 1600;

function resize() {
  const vw = innerWidth;
  const vh = innerHeight;
  const turned = vh > vw;
  const long = turned ? vh : vw;
  const short = turned ? vw : vh;
  const scale = Math.min(short / 900, long / 1400);
  W = Math.round(Math.min(1950, long / scale));
  stage.style.width = `${W}px`;
  stage.style.transform = `translate(-50%, -50%) rotate(${turned ? 90 : 0}deg) scale(${scale})`;
  const sharp = Math.min(2, scale * (window.devicePixelRatio || 1));
  canvas.width = Math.round(W * sharp);
  canvas.height = Math.round(900 * sharp);
  context.setTransform(sharp, 0, 0, sharp, 0, 0);
}

// ---- 地图和弹窗 ----
let shift = null;
let fx = createFx();
let paused = false;
let clock = 0;

const PANELS = ['chefs', 'levels', 'shopping', 'result', 'pause', 'help'];
function panel(name) {
  for (const id of PANELS) $(`#${id}`).hidden = id !== name;
  $('#shade').hidden = !name;
}

let toastTimer = 0;
function toast(text) {
  const box = $('#toast');
  box.textContent = text;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.hidden = true; }, 2200);
}

/** 第二页的图翻到了才下载。 */
function showPage() {
  document.querySelectorAll('.shop').forEach((shop) => {
    shop.hidden = Number(shop.dataset.page) !== page;
    const img = shop.querySelector('img');
    if (!shop.hidden && img.dataset.src) { img.src = ART + img.dataset.src; delete img.dataset.src; }
  });
  const town = `${ART}art/${page === 1 ? 'map' : 'map2'}.webp?v=a6fbef1cfc`;
  if ($('#town').getAttribute('src') !== town) $('#town').src = town;
  $('#boss').hidden = page !== 1;
  $('#turn').textContent = page === 1 ? '更多城市 ›' : '‹ 上一页';
}

function showMap() {
  shift = null;
  hush();
  panel(null);
  $('#map').hidden = false;
  $('#kitchen').hidden = true;
  showPage();
  $('#wallet').textContent = `¥ ${save.wallet}`;
  $('#total').textContent = `★ ${total()}`;
  for (const c of CITIES) {
    $(`#${c.id}-note`).textContent = `★ ${earned(c.id)}/${LEVELS.length * 3}`;
    // 十五关全过了：招牌换成金色
    $(`#${c.id}`).classList.toggle('cleared', save.stars[c.id].every((s) => s > 0));
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showLevels() {
  preload(city); // 看选关页的这几秒先把这家店的图下载好
  $('#levels-title').textContent = cityOf(city).name;
  const grid = $('#level-grid');
  grid.textContent = '';
  LEVELS.forEach((level, n) => {
    const button = element('button', level.kind ? `level ${level.kind}` : 'level');
    const got = save.stars[city][n];
    button.disabled = !opened(city, n);
    button.append(element('b', '', opened(city, n) ? String(n + 1) : '锁'), element('small', '', '★'.repeat(got) + '☆'.repeat(3 - got)));
    if (level.title) button.append(element('em', '', level.title));
    button.onclick = () => begin(n);
    grid.append(button);
  });
  panel('levels');
}

let after = showLevels; // 升级页关掉后回哪里
function showShop(back) {
  after = back;
  $('#money').textContent = `手上有 ¥ ${save.wallet}`;
  const list = $('#upgrade-list');
  list.textContent = '';
  for (const u of UPGRADES) {
    const have = save.up[u.id];
    const full = have >= u.cost.length;
    const price = costOf(u, have);
    const card = element('div', 'upgrade');
    const dots = element('span', 'dots', starsOf(u, have) ? `★ ${starsOf(u, have)} 级` : '●'.repeat(Math.min(have, u.cost.length)) + '○'.repeat(Math.max(0, u.cost.length - have)));
    const button = element('button', 'primary', have >= MAX_OWNED ? '到顶了' : `¥ ${price}`);
    button.disabled = have >= MAX_OWNED || save.wallet < price;
    button.onclick = () => {
      save.wallet -= price;
      save.up[u.id] = have + 1;
      persist();
      play('coin');
      say('upgrade');
      showShop(back);
    };
    card.append(element('b', '', u.name), element('p', '', full ? u.star : u.text), dots, button);
    list.append(card);
  }
  panel('shopping');
}

function showChef() {
  $('#chef-open').lastChild.textContent = `换厨师 · ${nameOf(cook)}`;
  for (const img of [$('#boss'), $('#chef-open img')]) img.src = face(cook);
  image(`chars/${String(cook).padStart(2, '0')}`);
}

/** 22 只里挑一只当厨师；头像打开选单时才下载。 */
function showChefs() {
  const grid = $('#chef-grid');
  grid.textContent = '';
  for (let n = 1; n <= FACES; n++) {
    const button = element('button', 'chef');
    const img = element('img');
    img.src = face(n);
    img.alt = '';
    button.append(img, element('small', '', nameOf(n)));
    button.setAttribute('aria-label', nameOf(n));
    button.setAttribute('aria-pressed', n === cook);
    button.onclick = () => { cook = n; store('chef', n); showChef(); panel(null); };
    grid.append(button);
  }
  panel('chefs');
}

// ---- 一关 ----
function begin(n) {
  unlock();
  shift = createShift(n, save.up, city, cook);
  preload(city);
  fx = createFx();
  paused = false;
  panel(null);
  $('#map').hidden = true;
  $('#kitchen').hidden = false;
  hud();
  say('open');
}

function finish() {
  const got = stars(shift);
  const n = shift.level;
  const task = taskOf(shift);
  const bonus = got && task.ok(shift) ? taskReward(shift) : 0;
  save.wallet += shift.coins + bonus;
  save.stars[shift.city][n] = Math.max(save.stars[shift.city][n], got);
  persist();
  say(got ? 'win' : 'lose');
  if (got) play('star');
  const cleared = got && save.stars[shift.city].every((s) => s > 0);
  $('#result-title').textContent = !got ? '差一点点' : cleared && n === LEVELS.length - 1 ? `${cityOf(shift.city).name}通关啦！` : '打烊啦！';
  $('#result-stars').textContent = '★'.repeat(got) + '☆'.repeat(3 - got);
  $('#result-text').textContent = `赚了 ¥${shift.coins}${shift.lost ? `，走了 ${shift.lost} 位客人` : '，客人全招呼到了'}${got ? '' : `。一星要 ¥${shift.goals[0]}，升级一下再来`}`;
  $('#result-task').textContent = bonus ? `✓ 任务“${task.text}”完成，奖金 ¥${bonus}` : `✗ 任务“${task.text}”${got && !task.ok(shift) ? '没完成' : '要过关才算'}`;
  $('#result-task').classList.toggle('done', bonus > 0);
  $('#next').hidden = !got || n + 1 >= LEVELS.length;
  panel('result');
}

// 任务条和绝招按钮：内容变了才改页面
let shown = '';
function hud() {
  const task = taskOf(shift);
  // 连击、招呼贵客是做到了才打勾；不气走、不烧糊是一直保持着才打勾
  const state = task.ok(shift) ? '✓' : shift.lost && shift.task === 'keep' ? '✗' : shift.burnt && shift.task === 'clean' ? '✗' : '○';
  // 开头几秒那个位置是关卡提示
  $('#task').hidden = shift.time < 6;
  const key = `${state}${shift.task}${shift.charge}${shift.goals[0]}`;
  if (key === shown) return;
  shown = key;
  $('#task').textContent = `${state} 任务：${task.text}　奖 ¥${taskReward(shift)}`;
  const skill = $('#skill');
  const full = shift.charge >= SKILL_NEED;
  skill.disabled = !full;
  skill.classList.toggle('full', full);
  skill.lastElementChild.textContent = full ? '点我！' : `${shift.charge}/${SKILL_NEED}`;
}

/** 第一关手把手：先点虾饺，蒸好了点蒸笼。 */
function hintSpot() {
  if (!shift || shift.level > 1 || save.stars[shift.city][shift.level] > 0 || shift.time > 25) return null;
  const list = spots(shift);
  const first = cityOf(shift.city).dishes[0];
  const ready = shift.steam.findIndex((f) => f && progress(shift, f).state === 'ready');
  if (ready >= 0) return list.find((s) => s.kind === 'steam' && s.i === ready);
  const waiting = shift.seats.some((g) => g && !g.leaving && g.need.includes(first));
  if (waiting && !shift.steam.some(Boolean)) return list.find((s) => s.dish === first);
  return null;
}

function react(events) {
  for (const e of events) {
    if (e.type === 'arrive') {
      if (e.vip) { play('star'); toast(e.vip === 3 ? '王子驾到！付三倍' : '贵客上门，付双倍'); }
      else if (Math.random() < 0.35) say('welcome');
    } else if (e.type === 'skill') {
      play('star');
      fx.float('满堂彩！', 0, 420, '#ffe34d', 96);
      shift.seats.forEach((g, i) => { if (g && !g.leaving) fx.float('耐心回满', seatPoint(i).x, 330, '#8dff9e', 34); });
    }
    else if (e.type === 'ready') play('ready');
    else if (e.type === 'burnt') { play('burnt'); say('burnt'); }
    else if (e.type === 'fly' || e.type === 'store') {
      const list = spots(shift);
      const [kind, i] = e.from;
      const from = list.find((s) => s.kind === kind && s.i === i) || { x: 0, y: 650 };
      const to = e.type === 'fly' ? seatPoint(e.seat) : list.find((s) => s.kind === 'tray' && s.i === e.to);
      fx.fly(e.dish, from, to);
      play('serve');
    } else if (e.type === 'serve') {
      const at = seatPoint(e.seat);
      fx.float(`+${e.price}`, at.x - 60, 330, '#ffe34d');
      fx.sparkle(at.x, 190);
    } else if (e.type === 'happy') {
      const at = seatPoint(e.seat);
      play('coin');
      say('yummy');
      fx.hearts(at.x, 300);
      fx.coins(at.x, 320, e.vip ? 8 : 4);
      if (e.tip) fx.float(`小费 +${e.tip}`, at.x + 40, 390, '#8dff9e', 36);
      if (e.vip) fx.float(e.vip === 3 ? '王子打赏！' : '贵客满意！', at.x, 240, '#ffe34d', 56);
      if (e.combo) fx.float(`${e.combo + 1} 连击！`, at.x, 290, '#ff8a3d', 52);
    } else if (e.type === 'angry') { play('angry'); say('slow'); }
    else if (e.type === 'trash') { play('no'); fx.float('-3', spots(shift).find((s) => s.kind === e.station && s.i === e.i).x, 600, '#ff6b6b'); }
    else if (e.type === 'full') { play('no'); say('full'); toast('保温台放满了'); }
    else if (e.type === 'end') finish();
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (!shift || paused || shift.done) return;
  // offsetX 已经算进了缩放和旋转
  const x = e.offsetX - W / 2;
  const y = e.offsetY;
  let best = null;
  let near = 1;
  for (const s of spots(shift)) {
    const d = Math.hypot(s.x - x, s.y - y) / s.r;
    if (d < near) { near = d; best = s; }
  }
  if (!best) return;
  unlock();
  if (best.kind === 'bin') {
    if (start(shift, best.dish)) play('cook');
    else {
      const { a, b } = cityOf(shift.city);
      const { station } = DISHES[best.dish];
      play('no');
      toast(station === 'steam' ? `${a.name}满了` : station === 'roll' ? `${b.name}满了` : `${DISHES[best.dish].name}已经倒好了`);
    }
  } else if (best.kind === 'tray') react(tapTray(shift, best.i));
  else react(tap(shift, best.kind, best.i));
});

let last = 0;
let steamAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (!shift) return;
  if (!paused && !shift.done) {
    clock += dt;
    react(update(shift, dt));
    fx.step(dt);
    if (clock - steamAt > 0.18) {
      steamAt = clock;
      for (const s of spots(shift)) {
        const item = (s.kind === 'steam' || s.kind === 'roll') && shift[s.kind][s.i];
        if (item) fx.steam(s.x, s.y - 30, progress(shift, item).state === 'burnt');
      }
    }
  }
  hud();
  context.clearRect(0, 0, W, 900);
  paint(context, W, shift, fx, clock, hintSpot());
}

// ---- 按钮 ----
for (const c of CITIES) $(`#${c.id}`).onclick = () => { unlock(); city = c.id; showLevels(); };
$('#turn').onclick = () => { page = 3 - page; store('page', page); showPage(); };
$('#chef-open').onclick = showChefs;
$('#boss').onclick = showChefs;
$('#chefs-close').onclick = () => panel(null);
$('#levels-close').onclick = () => panel(null);
$('#levels-shop').onclick = () => showShop(showLevels);
$('#shop-close').onclick = () => after();
$('#skill').onclick = () => { if (!shift || paused) return; unlock(); react(useSkill(shift)); };
$('#menu').onclick = () => { paused = true; panel('pause'); };
$('#resume').onclick = () => { paused = false; panel(null); };
$('#retry').onclick = () => begin(shift.level);
$('#quit').onclick = () => { showMap(); showLevels(); };
$('#again').onclick = () => begin(shift.level);
$('#next').onclick = () => begin(shift.level + 1);
$('#result-shop').onclick = () => { showMap(); showShop(showLevels); };
$('#to-map').onclick = showMap;
$('#help-open').onclick = () => panel('help');
$('#help-close').onclick = () => { panel(null); store('helped', true); };
const sound = () => { $('#sound').textContent = muted ? '声音关' : '声音开'; };
$('#sound').onclick = () => { setMuted(!muted); store('muted', muted); unlock(); sound(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && shift && !shift.done) { paused = true; panel('pause'); } });
addEventListener('resize', resize);
whenFontReady(() => {});

resize();
sound();
showChef();
showMap();
if (!load('helped', false)) panel('help');
requestAnimationFrame(frame);
// 给自动化测试看状态用
window.dawanjiFood = { get shift() { return shift; } };
