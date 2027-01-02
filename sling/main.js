import { PIXEL, ART, readArt } from './art-mode.js?v=b274d8e9a4';
import { createGame, knownTypes, limitOf, defaultLineup, checkLineup, BIRDS, ITEMS, MAX_PULL, DT } from './game.js?v=b274d8e9a4';
import { nameOf } from './names.js?v=b274d8e9a4';
import { LEVELS, CITIES } from './levels.js?v=b274d8e9a4';
import { createView, preload, headPath, BADGES } from './view.js?v=b274d8e9a4';
import * as sound from './sound.js?v=b274d8e9a4';
import { createPad } from './pad.js?v=b274d8e9a4';

const $ = (s) => document.querySelector(s);
const KEY = 'dawanji.sling';
const NAMES = Object.keys(ITEMS);

function load() {
  let data = {};
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* 存档坏了就从头来 */ }
  return {
    stars: Array.isArray(data.stars) ? data.stars : [],
    best: Array.isArray(data.best) ? data.best : [],
    items: { aim: 3, big: 2, quake: 1, extra: 2, ...data.items },
    muted: !!data.muted,
    music: data.music !== false,
    lineups: data.lineups && typeof data.lineups === 'object' ? data.lineups : {},
  };
}
const save = load();
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 无痕模式存不了 */ } };
sound.setMuted(save.muted);
sound.setMusic(save.music);

document.body.classList.toggle('pixel', PIXEL);
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });

const view = createView($('#canvas'));
let game = null;
let index = 0;
let paused = false;
let aim = null; // 拉弹弓的向量
let drag = null; // { id, x, y }
let keyAim = { deg: 35, power: 0.85 };
let turned = false;
let ended = false;
let tipTimer = 0;
let loading = 0;
let slow = 0; // 慢动作还剩几秒
let kills = 0; // 这一发干掉几只
let dizzy = new Set();
let showing = 0; // 结算里正在一颗颗亮星星

const unlocked = (i) => i === 0 || save.stars[i - 1] > 0;
const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const itemImg = (name) => `${ART}art/item-${name}.webp?v=b274d8e9a4`;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

// 城市横幅的大图滑到附近才下载，一打开不用把所有城市都下一遍
const banners = window.IntersectionObserver && new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    target.style.backgroundImage = `url(${target.dataset.picture})`;
    banners.unobserve(target);
  }
}, { root: $('#home'), rootMargin: '120px' });

function renderHome() {
  $('#total').textContent = `★ ${save.stars.reduce((a, b) => a + (b || 0), 0)} / ${LEVELS.length * 3}`;
  $('#sound').textContent = save.muted ? '声音：关' : '声音：开';
  $('#music').textContent = save.music ? '音乐：开' : '音乐：关';
  $('#bag').replaceChildren(...NAMES.map((n) => el('li', {}, el('img', { src: itemImg(n), alt: '' }), `${ITEMS[n].name} ×${save.items[n]}`)));
  banners?.disconnect();
  $('#cities').replaceChildren(...CITIES.map((city, c) => {
    const banner = el('h2', {}, city.name, el('small', { textContent: city.sight }));
    const picture = `${ART}art/bg-${city.id}.webp?v=b274d8e9a4`;
    if (banners) { banner.dataset.picture = picture; banners.observe(banner); } else banner.style.backgroundImage = `url(${picture})`;
    const row = el('div', { className: 'row' }, ...LEVELS.map((l, i) => ({ l, i })).filter(({ l }) => l.city === c).map(({ l, i }) => {
      const button = el('button', { className: `level${l.foes.some(([t]) => t === 'king') ? ' boss' : ''}`, disabled: !unlocked(i) },
        el('b', { textContent: `${i + 1}. ${l.name}` }),
        el('small', { textContent: unlocked(i) ? starText(save.stars[i] || 0) : '未解锁' }));
      button.addEventListener('click', () => { sound.unlock(); sound.play('click'); openLineup(i); });
      return button;
    }));
    return el('section', { className: 'city' }, banner, row);
  }));
}

// ---------------- 弹窗 ----------------
const sheets = ['help', 'pause', 'result', 'lineup'];
const openSheet = () => sheets.map((id) => $(`#${id}`)).find((s) => !s.hidden) || null;
function show(id) {
  for (const name of sheets) $(`#${name}`).hidden = name !== id;
  $('#shade').hidden = !id;
}

// ---------------- 开打前选鸡 ----------------
const known = () => knownTypes(LEVELS, Math.max(0, ...LEVELS.map((_, i) => (unlocked(i) ? i : 0))));
const lineupOf = (i) => checkLineup(LEVELS[i], save.lineups[i], known());
const face = (who) => {
  const badge = BADGES[who.type];
  const tag = badge ? el('i', { textContent: badge[0] }) : '';
  if (badge) tag.style.background = badge[1];
  return [el('img', { src: ART + headPath(who.head), alt: nameOf(Number(who.head)) }), tag];
};
let plan = null; // { level, lineup, slot }

function openLineup(i) {
  plan = { level: i, lineup: lineupOf(i), slot: 0 };
  $('#lineup h2').textContent = `${i + 1}. ${LEVELS[i].name}`;
  renderLineup();
  show('lineup');
  $('#lineup').scrollTop = 0;
}

function renderLineup() {
  const level = LEVELS[plan.level];
  const mine = plan.lineup[plan.slot];
  const press = (button, on, act) => {
    button.setAttribute('aria-pressed', String(on));
    button.addEventListener('click', () => { sound.play('click'); act(); renderLineup(); });
    return button;
  };
  // 重画会丢焦点，键盘手柄要接得上
  const focused = document.activeElement?.dataset?.key;
  const keyed = (button, key) => { button.dataset.key = key; return button; };
  $('#slots').replaceChildren(...plan.lineup.map((who, i) => keyed(press(
    el('button', { className: 'slot' }, ...face(who), el('small', { textContent: nameOf(Number(who.head)) })),
    i === plan.slot, () => { plan.slot = i; }), `slot${i}`)));
  $('#types').replaceChildren(...known().map((type) => {
    const used = plan.lineup.filter((b, i) => i !== plan.slot && b.type === type).length;
    const button = press(el('button', { textContent: BIRDS[type].name, disabled: used >= limitOf(level, type) }), mine.type === type, () => { mine.type = type; });
    return keyed(button, `type${type}`);
  }));
  $('#skill').textContent = BIRDS[mine.type].tip;
  $('#heads').replaceChildren(...Array.from({ length: 22 }, (_, k) => {
    const n = String(k + 1).padStart(2, '0');
    return keyed(press(el('button', { className: 'head' }, el('img', { src: ART + headPath(n), alt: '' }), el('small', { textContent: nameOf(k + 1) })),
      mine.head === n, () => { mine.head = n; }), `head${n}`);
  }));
  if (focused) $(`#lineup [data-key="${focused}"]`)?.focus();
}

function fight() {
  save.lineups[plan.level] = plan.lineup;
  store();
  sound.unlock();
  start(plan.level);
}

// ---------------- 场上换鸡 ----------------
let queueShown = '';
function renderQueue() {
  const list = game ? game.queue : [];
  const text = list.map((b) => b.type + b.head).join();
  if (text === queueShown) return;
  queueShown = text;
  $('#queue').replaceChildren(...list.map((who, i) => {
    const button = el('button', { className: i ? 'next' : 'next on', title: `${nameOf(Number(who.head))} · ${BIRDS[who.type].name}` }, ...face(who));
    button.addEventListener('click', () => choose(i));
    return button;
  }));
}
function choose(i) {
  if (!game || paused || openSheet() || !game.choose(i)) return;
  sound.unlock();
  sound.play('click');
  aim = null;
  announce();
}

// ---------------- 横屏 ----------------
function layout() {
  const w = innerWidth;
  const h = innerHeight;
  turned = !$('#game').hidden && h > w;
  document.body.classList.toggle('turned', turned);
  const stage = $('#stage');
  const [sw, sh] = turned ? [h, w] : [w, h];
  stage.style.width = `${sw}px`;
  stage.style.height = `${sh}px`;
  stage.style.transform = turned ? `translate(${w}px, 0) rotate(90deg)` : 'none';
  view.resize(sw, sh);
}
addEventListener('resize', layout);
const local = (e) => (turned ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });

// ---------------- 一局 ----------------
function tip(text, time = 2600) {
  $('#tip').textContent = text;
  $('#tip').hidden = !text;
  clearTimeout(tipTimer);
  if (text && time) tipTimer = setTimeout(() => { $('#tip').hidden = true; }, time);
}

function announce() {
  const type = game.queue[0]?.type;
  if (type) tip(`${BIRDS[type].name} · ${BIRDS[type].tip}`, game.shots ? 2200 : 4000);
}

async function start(i) {
  const ticket = ++loading;
  index = i;
  game = null;
  ended = false;
  paused = false;
  aim = drag = null;
  slow = 0;
  kills = 0;
  dizzy = new Set();
  showing++;
  show(null);
  $('#home').hidden = true;
  $('#game').hidden = false;
  layout();
  view.clear();
  view.frame(LEVELS[i]);
  $('#title').textContent = `${i + 1}. ${LEVELS[i].name}`;
  $('#left').textContent = '';
  $('#score').textContent = '';
  $('#items').replaceChildren();
  queueShown = '';
  $('#queue').replaceChildren();
  tip('图片加载中…', 0);
  const lineup = lineupOf(i);
  await preload(LEVELS[i], lineup);
  if (ticket !== loading) return;
  game = createGame(window.planck, LEVELS[i], lineup);
  sound.music(LEVELS[i].city);
  renderItems();
  announce();
  window.dawanjiSling = { game, save };
}

function renderItems() {
  $('#items').replaceChildren(...NAMES.map((name, i) => {
    const button = el('button', { className: 'item', title: `${ITEMS[name].name}：${ITEMS[name].tip}` },
      el('img', { src: itemImg(name), alt: ITEMS[name].name }), el('b', { textContent: save.items[name] }));
    button.dataset.item = name;
    button.setAttribute('aria-keyshortcuts', String(i + 1));
    button.addEventListener('click', () => use(name));
    return button;
  }));
}

function use(name) {
  if (!game || paused || openSheet()) return;
  sound.unlock();
  if (save.items[name] <= 0) return tip(`${ITEMS[name].name}用完了，过新关或拿三星会再送`);
  if (!game.useItem(name)) return;
  save.items[name]--;
  store();
  renderItems();
  tip(`${ITEMS[name].name}：${ITEMS[name].tip}`);
}

function fire(x, y) {
  if (!game.launch(x, y)) return false;
  aim = null;
  tip(BIRDS[game.birds[0].type].tip.startsWith('没有') ? '' : BIRDS[game.birds[0].type].tip);
  return true;
}

function finish(won) {
  ended = true;
  const note = [];
  let stars = 0;
  if (won) {
    stars = game.stars;
    const before = save.stars[index] || 0;
    // 第一次过关、第一次拿三星各送一个道具
    const give = (name) => { save.items[name]++; note.push(`获得道具：${ITEMS[name].name} +1`); };
    if (!before) give(NAMES[(index + 1) % NAMES.length]);
    if (stars === 3 && before < 3) give(NAMES[(index + 3) % NAMES.length]);
    save.stars[index] = Math.max(before, stars);
    if (game.score > (save.best[index] || 0)) {
      if (save.best[index]) note.push('新纪录！');
      save.best[index] = game.score;
    }
    store();
    if (index === LEVELS.length - 1) note.push('姜王被打跑了，全部通关！');
  } else note.push('换个角度试试，或者用个道具');
  $('#result h2').textContent = won ? '过关！' : '姜丝还没倒';
  $('#result-stars').replaceChildren(...(won ? [0, 1, 2].map((i) => el('span', { textContent: i < stars ? '★' : '☆', className: i < stars ? 'got' : '' })) : []));
  $('#result-score').textContent = `${game.score} 分`;
  $('#result-note').textContent = note.join('　');
  $('#next').hidden = !won || index === LEVELS.length - 1;
  $('#again').classList.toggle('primary', !won);
  sound.music(-1);
  const ticket = ++showing;
  const still = () => ticket === showing && ended && !$('#game').hidden;
  if (won) {
    view.celebrate();
    view.shout(['过关！', '好嘢！', '靓仔！'][index % 3], 800, 330, 130);
    sound.play('cheer');
    [400, 1100, 1900].forEach((d) => setTimeout(() => { if (still()) sound.play('firework'); }, d));
    // 剩下的鸡每只加 1000，一只只蹦出来
    for (let i = 0; i < game.left; i++) setTimeout(() => { if (still()) { view.shout('+1000', 150 - i * 30, 640 - i * 36, 46); sound.play('combo'); } }, 250 + i * 250);
  } else sound.play('laugh');
  setTimeout(() => {
    if (!still()) return;
    show('result');
    for (let i = 0; i < stars; i++) setTimeout(() => { if (still()) sound.play('star'); }, 250 + i * 330);
  }, won ? 1500 : 1100);
}

function handle(e) {
  view.event(e);
  if (e.type === 'launch') kills = 0;
  if (e.type === 'die') {
    kills++;
    if (kills >= 2) {
      view.shout(['双响！', '三连！', '一锅端！'][Math.min(kills, 4) - 2], e.x, 780 - e.h - 110, 72);
      sound.play('combo');
    }
    // 最后一只倒下时放慢看清楚
    if (!game.foes.length) slow = 0.9;
  }
  if (e.type === 'hit' && e.mat === 'foe') sound.play('hurt');
  if (e.type === 'boom' && game.foes.length) sound.play('scared');
  if (e.type === 'break' || e.type === 'hit') sound.play(`${e.type}-${e.mat}`);
  else sound.play(e.type);
  if (e.type === 'ready') {
    announce();
    sound.play('laugh');
    const f = game.foes[0];
    if (f) { const p = game.at(f.body); view.say('taunt', p.x, 780 - p.h - f.r - 24, ['打唔中～', '就这？', '姜系老嘅辣！'][game.shots % 3], 1.8); }
  }
  if (e.type === 'won') finish(true);
  if (e.type === 'lost') finish(false);
}

function quit() {
  loading++;
  showing++;
  sound.music(-1);
  game = null;
  aim = drag = null;
  show(null);
  $('#game').hidden = true;
  $('#home').hidden = false;
  layout();
  renderHome();
}

function pause() {
  if (!game || ended || openSheet()) return;
  paused = true;
  aim = drag = null;
  sound.music(-1);
  show('pause');
}
function resume() { paused = false; show(null); if (game && !ended) sound.music(LEVELS[index].city); }

// ---------------- 操作 ----------------
const canvas = $('#canvas');
canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (!game || paused || ended) return;
  e.preventDefault();
  if (game.state === 'fly') { game.tap(); return; }
  if (game.state !== 'aim' || drag) return;
  drag = { id: e.pointerId, ...local(e) };
  aim = { x: 0, y: 0 };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* 老浏览器没有也能玩 */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const p = local(e);
  // 手指拖多远按游戏画面算；小屏幕上放大一点，不用拖很长
  const a = view.toWorld(drag.x, drag.y);
  const b = view.toWorld(p.x, p.y);
  let x = (b.x - a.x) * 0.9;
  let y = (b.y - a.y) * 0.9;
  const len = Math.hypot(x, y);
  if (len > MAX_PULL) { x *= MAX_PULL / len; y *= MAX_PULL / len; }
  if (Math.hypot(aim.x, aim.y) < 20 && len >= 20) sound.play('stretch');
  aim = { x, y };
});
function release(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  drag = null;
  if (cancel || !game || paused || !fire(aim.x, aim.y)) aim = null;
}
canvas.addEventListener('pointerup', (e) => release(e, false));
canvas.addEventListener('pointercancel', (e) => release(e, true));
document.addEventListener('contextmenu', (e) => e.preventDefault());

const keyVector = () => {
  const a = (keyAim.deg * Math.PI) / 180;
  return { x: -Math.cos(a) * keyAim.power * MAX_PULL, y: Math.sin(a) * keyAim.power * MAX_PULL };
};
function nudge(deg, power) {
  if (!game || game.state !== 'aim' || paused) return;
  keyAim.deg = Math.max(-20, Math.min(80, keyAim.deg + deg));
  keyAim.power = Math.max(0.3, Math.min(1, keyAim.power + power));
  aim = keyVector();
}
function shootOrTap() {
  if (!game || paused || ended) return;
  sound.unlock();
  if (game.state === 'fly') game.tap();
  else if (game.state === 'aim') {
    if (aim) fire(aim.x, aim.y);
    else aim = keyVector();
  }
}
const keys = new Set();
addEventListener('keydown', (e) => {
  if ($('#game').hidden || paused || openSheet() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code.startsWith('Arrow')) keys.add(e.code);
  else if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) shootOrTap(); }
  else if (e.code === 'KeyQ') { if (!e.repeat) choose(1); }
  else if (/^(Digit|Numpad)[1-4]$/.test(e.code)) { if (!e.repeat) use(NAMES[Number(e.code.slice(-1)) - 1]); }
  else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const stick = { x: 0, y: 0 };
createPad({
  playing: () => !$('#game').hidden && !paused && !ended && !openSheet(),
  layer: () => openSheet() || ($('#game').hidden ? $('#home') : null),
  turned: () => turned && !!openSheet(),
  // 进关卡页默认停在打到的那一关，而不是返回首页的链接
  preferred: (layer) => (layer.id === 'home' ? [...layer.querySelectorAll('.level:not(:disabled)')].pop() : null),
  back() {
    const sheet = openSheet();
    if (sheet?.id === 'pause') resume();
    else if (sheet?.id === 'help' || sheet?.id === 'lineup') show(null);
    else if (sheet?.id === 'result') quit();
  },
  pause,
  press(name) {
    if (name === 'a') shootOrTap();
    else if (name === 'b') choose(1);
    else if (name === 'x') use('aim');
    else if (name === 'y') use('big');
    else if (name === 'lb') use('quake');
    else if (name === 'rb') use('extra');
  },
  // 公共的 dy 只含十字键；up / down 把摇杆也算上了
  frame(held) { stick.x = held.axis || held.dx; stick.y = (held.down ? 1 : 0) - (held.up ? 1 : 0); },
});

// ---------------- 按钮 ----------------
$('#menu').addEventListener('click', pause);
$('#resume').addEventListener('click', resume);
$('#restart').addEventListener('click', () => start(index));
$('#redo').addEventListener('click', () => { if (game && !paused && !openSheet()) start(index); });
$('#music').addEventListener('click', () => {
  save.music = !save.music;
  sound.setMusic(save.music);
  sound.unlock();
  sound.play('click');
  store();
  renderHome();
});
$('#quit').addEventListener('click', quit);
$('#back').addEventListener('click', quit);
$('#again').addEventListener('click', () => start(index));
$('#next').addEventListener('click', () => { const i = index + 1; quit(); openLineup(i); });
$('#fight').addEventListener('click', fight);
$('#lineup-back').addEventListener('click', () => show(null));
$('#recommend').addEventListener('click', () => { plan.lineup = defaultLineup(LEVELS[plan.level]); renderLineup(); });
$('#shuffle').addEventListener('click', () => {
  const pool = Array.from({ length: 22 }, (_, k) => String(k + 1).padStart(2, '0'));
  for (const who of plan.lineup) who.head = pool.splice(Math.floor(Math.random() * pool.length), 1)[0] || who.head;
  renderLineup();
});
$('#sound').addEventListener('click', () => {
  save.muted = !save.muted;
  sound.setMuted(save.muted);
  sound.unlock();
  sound.play('item');
  store();
  renderHome();
});
$('#help-open').addEventListener('click', () => show('help'));
document.querySelector('#help [data-close]').addEventListener('click', () => show(null));
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); pause(); } });

$('#how-birds').replaceChildren(...Object.values(BIRDS).map((b) => el('li', {}, el('img', { src: ART + headPath(b.head), alt: '' }), el('span', {}, el('b', { textContent: b.name }), `　${b.tip}`))));
$('#how-items').replaceChildren(...NAMES.map((n) => el('li', {}, el('img', { src: itemImg(n), alt: '' }), el('span', {}, el('b', { textContent: ITEMS[n].name }), `　${ITEMS[n].tip}`))));

// ---------------- 主循环：物理固定每秒 60 步 ----------------
let before = 0;
let owed = 0;
function frame(time) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (time - before) / 1000 || 0);
  before = time;
  if (!game || $('#game').hidden) return;
  if (!paused) {
    const turn = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0) - stick.y;
    const push = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0) + stick.x;
    if (turn || push) nudge(turn * 40 * dt, push * 0.5 * dt);
    // 有鸡刚撞晕、有姜丝刚发现鸡冲过来，各叫一声
    for (const b of game.birds) if (b.touched && !dizzy.has(b.id)) { dizzy.add(b.id); sound.play('dizzy'); }
    const lead = game.birds.find((b) => !b.touched && !b.clone);
    if (lead && !dizzy.has(`near${lead.id}`)) {
      const p = game.at(lead.body);
      if (game.foes.some((f) => { const q = game.at(f.body); return q.x > p.x && Math.hypot(q.x - p.x, q.h - p.h) < 300; })) { dizzy.add(`near${lead.id}`); sound.play('scared'); }
    }
    slow = Math.max(0, slow - dt);
    owed += slow ? dt * 0.3 : dt;
    while (owed >= DT) {
      owed -= DT;
      game.step();
      for (const e of game.events.splice(0)) handle(e);
    }
    // 道具等界面上直接触发的事件
    for (const e of game.events.splice(0)) handle(e);
  }
  view.draw(game, aim, paused ? 0 : dt);
  renderQueue();
  for (const b of $('#queue').children) b.disabled = game.state !== 'aim';
  const left = `剩 ${game.queue.length} 只`;
  if ($('#left').textContent !== left) $('#left').textContent = left;
  const score = `${game.score} 分`;
  if ($('#score').textContent !== score) $('#score').textContent = score;
  const idle = game.state === 'aim';
  for (const b of $('#items').children) {
    const name = b.dataset.item;
    b.disabled = !idle || save.items[name] <= 0;
    b.classList.toggle('on', (name === 'aim' && game.sight) || (name === 'big' && game.big));
  }
}

renderHome();
layout();
requestAnimationFrame(frame);
