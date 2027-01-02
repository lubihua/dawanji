// 首页、设置、主题、声音和成绩。连连看在 game.js，消消乐在 crush.js。
import { startGame } from './game.js?v=163b589d3d';
import { startCrush, FREE } from './crush.js?v=163b589d3d';
import { LEVELS } from './levels.js?v=163b589d3d';
import { watchImages, preload } from './images.js?v=163b589d3d';
import { pack, unpack } from './backup.js?v=163b589d3d';

const MODES = {
  link: { name: '连连看', start: startGame },
  crush: { name: '自由模式', start: (o) => startCrush({ ...o, config: FREE[o.level] }) },
  level: { name: '闯关', start: (o) => startCrush({ ...o, config: LEVELS[levelId - 1], id: levelId }) },
};
const SETS = {
  body: { dir: 'assets', count: 20, tall: 1.3, distinct: [1, 3, 4, 7, 8, 10, 12, 15, 16, 19] },
  heads: { dir: 'heads', count: 22, tall: 1, distinct: [1, 3, 4, 7, 8, 10, 12, 15, 17, 19] },
};
// 像素版的图放在 pixel/ 下，文件名一样
const artDir = () => (settings.art === 'pixel' ? 'pixel/' : '');
for (const set of Object.values(SETS)) set.src = (kind) => `${artDir()}${set.dir}/${String(kind).padStart(2, '0')}.webp?v=163b589d3d`;

const $ = (selector) => document.querySelector(selector);
const stage = $('#stage');
const boardEl = $('#board');

function load(name, fallback) {
  try {
    return JSON.parse(localStorage.getItem(`dawanji.${name}`)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(name, value) {
  try {
    localStorage.setItem(`dawanji.${name}`, JSON.stringify(value));
  } catch { /* 隐私模式下存不了，不影响游戏 */ }
}

const settings = {
  set: load('set', 'body'),
  level: load('level', 'normal'),
  sound: load('sound', true),
  art: load('art', 'photo'), // 画风，所有游戏共用
  dark: load('dark', false),
};
// 旧的头像版链接 heads.html 会带着 ?set=heads 跳过来。
const wanted = new URLSearchParams(location.search).get('set');
if (wanted in SETS) settings.set = wanted;
if (!(settings.set in SETS)) settings.set = 'body';
if (!['easy', 'normal', 'hard'].includes(settings.level)) settings.level = 'normal';

let mode = null;
let game = null;
let lastWinner = 0;
let levelId = 0;

// 闯关进度：{ 关卡号: { stars, score } }。两种形象共用。
const progress = () => load('progress', {});
const unlocked = (id, done = progress()) => id === 1 || Boolean(done[id - 1]);

// 首页卡片上的头像：每次回到首页随机换，互不相同，尽量不和上一次的重样
function shuffleCards() {
  const last = load('cards', []);
  const images = [...document.querySelectorAll('.card img')];
  const mixed = Array.from({ length: SETS.heads.count }, (_, i) => [Math.random(), i + 1]).sort((a, b) => a[0] - b[0]).map(([, kind]) => kind);
  // 卡片比“上次没用过的”多时，不够的从上次里补，不能空着
  const picks = [...mixed.filter((k) => !last.includes(k)), ...mixed.filter((k) => last.includes(k))].slice(0, images.length);
  images.forEach((img, i) => { img.src = SETS.heads.src(picks[i]); });
  save('cards', picks);
}

// 胜利弹窗里随机换一只，并且不和上一局重样。
function pickWinner(count) {
  let kind;
  do kind = 1 + Math.floor(Math.random() * count);
  while (kind === lastWinner);
  lastWinner = kind;
  return kind;
}

const format = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// 棋盘大小或规则改过就升版本号，旧成绩不可比。
const bestKey = () => `best.v4.${mode === 'link' ? mode : 'match3'}.${settings.set}.${settings.level}`;
const showBest = (best) => (best === null ? '--' : mode === 'link' ? format(best) : best);

const ui = {
  time: format,
  place(width, height) {
    Object.assign(boardEl.style, {
      width: `${width}px`,
      height: `${height}px`,
      left: `${(stage.clientWidth - width) / 2}px`,
      top: `${(stage.clientHeight - height) / 2}px`,
    });
  },
  stats(values, { best = true } = {}) {
    const all = best ? { ...values, 最佳: showBest(load(bestKey(), null)) } : values;
    $('#stats').replaceChildren(...Object.entries(all).map(([label, value]) => {
      const item = document.createElement('span');
      const number = document.createElement('b');
      number.append(value);
      item.append(label, number);
      return item;
    }));
  },
  tools(state) {
    for (const name of ['hint', 'shuffle']) {
      const button = $(`#${name}`);
      button.hidden = !state[name];
      if (!state[name]) continue;
      button.querySelector('b').textContent = state[name].count;
      button.disabled = state[name].off;
    }
  },
  finish({ title, lines, score, lowerIsBetter, stars }) {
    let record = false;
    let next = false;
    if (mode === 'level') {
      // 闯关只记过关的成绩，星数和分数各取最好
      if (stars) {
        const done = progress();
        const old = done[levelId];
        record = Boolean(old) && score > old.score;
        done[levelId] = { stars: Math.max(stars, old?.stars ?? 0), score: Math.max(score, old?.score ?? 0) };
        save('progress', done);
        next = levelId < LEVELS.length;
      }
    } else {
      const best = load(bestKey(), null);
      // 消消乐没过关的分数也算最高分
      record = best === null || (lowerIsBetter ? score < best : score > best);
      if (record) {
        save(bestKey(), score);
        $('#stats span:last-child b').textContent = showBest(score);
      }
    }
    $('#next').hidden = !next;
    $('#again').classList.toggle('primary', !next);
    $('#win-title').textContent = title;
    $('#result').textContent = [`${lines[0]}${record ? '，新纪录！' : ''}`, ...lines.slice(1)].join('\n');
    $('#win img').src = SETS[settings.set].src(pickWinner(SETS[settings.set].count));
    $('#win').hidden = false;
    $(next ? '#next' : '#again').focus();
    [660, 880, 1100].forEach((freq, i) => setTimeout(() => ui.beep(freq), i * 130));
  },
  toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => el.classList.remove('show'), 1400);
  },
  // 每种说明只弹一次，记在浏览器里。
  explain(names, tips) {
    const fresh = [...new Set(names)].filter((name) => !load(`seen.${name}`, false));
    if (!fresh.length) return;
    fresh.forEach((name) => save(`seen.${name}`, true));
    const el = $('#tip');
    // 上一条还没消失就接在后面，别把它顶掉
    el.textContent = [el.hidden ? '' : el.textContent, ...fresh.map((name) => tips[name])].filter(Boolean).join('\n');
    el.hidden = false;
    clearTimeout(ui.tipTimer);
    ui.tipTimer = setTimeout(() => { el.hidden = true; }, 4500);
  },
  beep(freq) {
    if (!settings.sound || !window.AudioContext) return;
    ui.audio ??= new AudioContext();
    ui.audio.resume();
    const osc = ui.audio.createOscillator();
    const gain = ui.audio.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ui.audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ui.audio.currentTime + 0.14);
    osc.connect(gain).connect(ui.audio.destination);
    osc.start();
    osc.stop(ui.audio.currentTime + 0.15);
  },
};

function stop() {
  game?.stop();
  game = null;
  $('#win').hidden = true;
  $('#line polyline').setAttribute('points', '');
  $('#toast').classList.remove('show');
  $('#tip').hidden = true;
}

function start() {
  stop();
  game = MODES[mode].start({
    stage,
    board: boardEl,
    line: $('#line polyline'),
    level: settings.level,
    set: SETS[settings.set],
    ui,
  });
}

// 地图：第 1 关在最下面，往上闯。
function showMap() {
  const done = progress();
  const current = LEVELS.findIndex((_, i) => !done[i + 1]) + 1;
  $('#total').textContent = `★ ${Object.values(done).reduce((sum, d) => sum + d.stars, 0)}/${LEVELS.length * 3}`;
  $('#levels').replaceChildren(...LEVELS.map((level, i) => {
    const id = i + 1;
    const item = document.createElement('li');
    const button = document.createElement('button');
    const stars = done[id]?.stars ?? 0;
    button.textContent = id;
    button.disabled = !unlocked(id, done);
    button.className = done[id] ? 'done' : id === current ? 'current' : '';
    button.setAttribute('aria-label', `第 ${id} 关${button.disabled ? '，未解锁' : `，${stars} 星`}`);
    button.onclick = () => { location.hash = `level-${id}`; };
    const note = document.createElement('small');
    note.textContent = done[id] ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : level.goal.collect ? '收集' : '分数';
    item.append(button, note);
    // 左右摆成一条蜿蜒的路
    item.style.transform = `translateX(${Math.round(Math.sin(i * 0.9) * 90)}px)`;
    return item;
  }).reverse());
  // 滚到正在闯的那一关
  const target = $('#levels .current') ?? $('#levels button');
  target.scrollIntoView({ block: 'center' });
}

// 用地址里的 #link / #map / #level-3 / #crush 区分页面，手机的返回键能回上一页。
function route() {
  let name = location.hash.slice(1);
  const level = /^level-(\d+)$/.exec(name);
  if (level) {
    levelId = Number(level[1]);
    // 手改地址跳到没解锁的关，送回地图
    if (!LEVELS[levelId - 1] || !unlocked(levelId)) return location.replace('#map');
    name = 'level';
  }
  mode = name in MODES ? name : null;
  $('#help').hidden = true;
  $('#setup').hidden = true;
  $('#home').hidden = Boolean(mode) || name === 'map';
  $('#map').hidden = name !== 'map';
  $('#play').hidden = !mode;
  if (!mode) {
    stop();
    if (name === 'map') showMap();
    else shuffleCards();
    return;
  }
  const fromMap = mode !== 'link';
  $('#back').textContent = fromMap ? '‹ 地图' : '‹ 首页';
  $('#home-again').textContent = fromMap ? '回地图' : '回首页';
  $('#mode-name').textContent = mode === 'level' ? `第 ${levelId} 关` : MODES[mode].name;
  // 连连看先选形象和难度，点“开始”才发牌
  if (mode === 'link') {
    stop();
    boardEl.replaceChildren();
    $('#stats').replaceChildren();
    $('#hint').hidden = true;
    $('#shuffle').hidden = true;
    $('#setup').hidden = false;
    $('#setup-start').focus();
    return;
  }
  start();
  if (mode === 'level') ui.toast(LEVELS[levelId - 1].goal.collect ? '收集上面这些鸡' : '步数内达到目标分');
}

const leave = () => { location.hash = mode === 'link' ? '' : 'map'; };

function showSettings() {
  const pixel = settings.art === 'pixel';
  document.body.classList.toggle('pixel', pixel);
  $('h1 img').src = pixel ? `pixel/art/banner.webp?v=163b589d3d` : `art/banner.webp?v=163b589d3d`;
  // 卡片上的头像换画风，不换角色
  document.querySelectorAll('.card img').forEach((img) => {
    const kind = img.getAttribute('src').match(/(\d\d)\.webp/);
    if (kind) img.src = SETS.heads.src(Number(kind[1]));
  });
  const set = SETS[settings.set];
  preload(Array.from({ length: set.count }, (_, i) => set.src(i + 1)));
  document.documentElement.dataset.theme = settings.dark ? 'dark' : 'light';
  for (const name of ['set', 'level', 'art']) {
    document.querySelectorAll(`[data-${name}]`).forEach((button) => {
      button.setAttribute('aria-pressed', button.dataset[name] === settings[name]);
    });
  }
  document.querySelectorAll('.theme').forEach((b) => { b.textContent = settings.dark ? '换浅色' : '换黑底'; });
  document.querySelectorAll('.sound').forEach((b) => { b.textContent = settings.sound ? '声音开' : '声音关'; });
}

for (const name of ['set', 'level', 'art']) {
  document.querySelectorAll(`[data-${name}]`).forEach((button) => {
    button.onclick = () => {
      settings[name] = button.dataset[name];
      save(name, settings[name]);
      showSettings();
    };
  });
}
for (const [selector, key] of [['.theme', 'dark'], ['.sound', 'sound']]) {
  document.querySelectorAll(selector).forEach((button) => {
    button.onclick = () => {
      settings[key] = !settings[key];
      save(key, settings[key]);
      showSettings();
    };
  });
}
// 玩法说明只讲当前这个游戏：连连看页面讲连连看，地图、闯关和自由模式讲消消乐
document.querySelectorAll('.help-open').forEach((button) => {
  button.onclick = () => {
    const current = mode === 'link' ? 'link' : 'crush';
    document.querySelectorAll('[data-help]').forEach((part) => { part.hidden = part.dataset.help !== current; });
    $('#help').hidden = false;
    $('#help-close').focus();
  };
});
$('#help-close').onclick = () => { $('#help').hidden = true; };
$('#back').onclick = leave;
$('#setup-back').onclick = leave;
$('#setup-start').onclick = () => { $('#setup').hidden = true; start(); };
$('#home-again').onclick = leave;
// 用 replace：连过几关后按返回键直接回地图，而不是倒着重打
$('#next').onclick = () => { location.replace(`#level-${levelId + 1}`); };
$('#map-back').onclick = () => { location.hash = ''; };
$('#free').onclick = () => { location.hash = 'crush'; };
$('#again').onclick = start;
$('#restart').onclick = start;
$('#hint').onclick = () => game?.hint();
$('#shuffle').onclick = () => game?.shuffle();

// 存档备份
let confirming = false;
const note = (text) => { $('#backup-note').textContent = text; };
const idle = () => { confirming = false; $('#backup-restore').textContent = '恢复存档'; };
$('#backup-open').onclick = () => {
  // 请浏览器别随便清掉本站数据；不支持或不答应也没关系
  navigator.storage?.persist?.().catch(() => {});
  try { $('#backup-code').value = pack(localStorage); } catch { $('#backup-code').value = ''; }
  $('#backup-input').value = '';
  idle();
  note('');
  $('#backup').hidden = false;
};
$('#share-open').onclick = () => {
  const poster = $('#share img');
  if (!poster.src) poster.src = poster.dataset.src; // 海报点开才下载
  $('#share').hidden = false;
};
$('#share-close').onclick = () => { $('#share').hidden = true; };
$('#backup-close').onclick = () => { $('#backup').hidden = true; };
$('#backup-copy').onclick = () => {
  const box = $('#backup-code');
  const byHand = () => { box.focus(); box.setSelectionRange(0, box.value.length); note('请长按选中的文字，选“拷贝”'); };
  if (!navigator.clipboard) return byHand();
  navigator.clipboard.writeText(box.value).then(() => note('已复制，粘贴到备忘录里存好'), byHand);
};
$('#backup-input').oninput = () => { idle(); note(''); };
$('#backup-restore').onclick = () => {
  const data = unpack($('#backup-input').value);
  if (!data) return note('这不是完整的存档码，请整段复制再贴');
  if (!confirming) {
    confirming = true;
    $('#backup-restore').textContent = '确定覆盖';
    return note('本机现有进度会被存档码里的替换，确定就再点一次');
  }
  try {
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  } catch {
    return note('这个浏览器存不了数据（可能是无痕模式）');
  }
  location.reload();
};

addEventListener('hashchange', route);
// 从大冒险按返回键回来时，浏览器可能原样恢复旧页面，这里也换一次
addEventListener('pageshow', (event) => { if (event.persisted && !$('#home').hidden) shuffleCards(); });
new ResizeObserver(() => game?.layout()).observe(stage);

watchImages();
showSettings();
route();
