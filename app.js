// 首页、设置、主题、声音和成绩。连连看在 game.js，消消乐在 crush.js。
import { startGame } from './game.js';
import { startCrush } from './crush.js';
import { watchImages, preload } from './images.js';

const MODES = {
  link: { name: '连连看', start: startGame },
  crush: { name: '消消乐', start: startCrush },
};
const SETS = {
  body: { dir: 'assets', count: 20, tall: 1.3, distinct: [1, 3, 4, 7, 8, 10, 12, 15, 16, 19] },
  heads: { dir: 'heads', count: 22, tall: 1, distinct: [1, 3, 4, 7, 8, 10, 12, 15, 17, 19] },
};
for (const set of Object.values(SETS)) set.src = (kind) => `${set.dir}/${String(kind).padStart(2, '0')}.webp`;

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
const bestKey = () => `best.v4.${mode === 'crush' ? 'match3' : mode}.${settings.set}.${settings.level}`;
const showBest = (best) => (best === null ? '--' : mode === 'crush' ? best : format(best));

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
  stats(values) {
    const shown = showBest(load(bestKey(), null));
    $('#stats').replaceChildren(...Object.entries({ ...values, 最佳: shown }).map(([label, value]) => {
      const item = document.createElement('span');
      const number = document.createElement('b');
      number.textContent = value;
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
  finish({ title, lines, score, lowerIsBetter }) {
    const best = load(bestKey(), null);
    // 消消乐没过关的分数也算最高分
    const record = best === null || (lowerIsBetter ? score < best : score > best);
    if (record) {
      save(bestKey(), score);
      $('#stats span:last-child b').textContent = showBest(score);
    }
    $('#win-title').textContent = title;
    $('#result').textContent = [`${lines[0]}${record ? '，新纪录！' : ''}`, ...lines.slice(1)].join('\n');
    $('#win img').src = SETS[settings.set].src(pickWinner(SETS[settings.set].count));
    $('#win').hidden = false;
    $('#again').focus();
    [660, 880, 1100].forEach((freq, i) => setTimeout(() => ui.beep(freq), i * 130));
  },
  toast(text) {
    const el = $('#toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => el.classList.remove('show'), 1400);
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

// 用地址里的 #link / #crush 区分页面，手机的返回键能回首页。
function route() {
  const name = location.hash.slice(1);
  mode = name in MODES ? name : null;
  $('#home').hidden = Boolean(mode);
  $('#play').hidden = !mode;
  if (!mode) return stop();
  $('#mode-name').textContent = MODES[mode].name;
  start();
}

function showSettings() {
  const set = SETS[settings.set];
  preload(Array.from({ length: set.count }, (_, i) => set.src(i + 1)));
  document.documentElement.dataset.theme = settings.dark ? 'dark' : 'light';
  for (const name of ['set', 'level']) {
    document.querySelectorAll(`[data-${name}]`).forEach((button) => {
      button.setAttribute('aria-pressed', button.dataset[name] === settings[name]);
    });
  }
  document.querySelectorAll('.theme').forEach((b) => { b.textContent = settings.dark ? '换浅色' : '换黑底'; });
  document.querySelectorAll('.sound').forEach((b) => { b.textContent = settings.sound ? '声音开' : '声音关'; });
}

for (const name of ['set', 'level']) {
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
$('#back').onclick = () => { location.hash = ''; };
$('#home-again').onclick = () => { location.hash = ''; };
$('#again').onclick = start;
$('#restart').onclick = start;
$('#hint').onclick = () => game?.hint();
$('#shuffle').onclick = () => game?.shuffle();

addEventListener('hashchange', route);
new ResizeObserver(() => game?.layout()).observe(stage);

watchImages();
showSettings();
route();
