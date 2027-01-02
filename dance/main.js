// 页面部分：选歌、导入、播放、画面和按键。节拍分析在 chart.js，判定在 game.js。
import { PIXEL, ART, readArt } from './art-mode.js?v=d1891a83db';
import { blocky } from './pixel-canvas.js?v=d1891a83db';
import { makeChart, DIFFICULTY } from './chart.js?v=d1891a83db';
import { createGame, hit, update, grade } from './game.js?v=d1891a83db';
import { practice, RATE } from './practice.js?v=d1891a83db';
import { jasmine } from './jasmine.js?v=d1891a83db';
import { saveSong, loadSong, removeSong } from './store.js?v=d1891a83db';
import { nameOf } from './names.js?v=d1891a83db';

const $ = (s) => document.querySelector(s);
document.body.classList.toggle('pixel', PIXEL);
addEventListener('pageshow', (e) => { if (e.persisted && readArt() !== PIXEL) location.reload(); });
const src = (n) => `${ART}chars/${String(n).padStart(2, '0')}.webp?v=d1891a83db`;
const load = (name, fallback) => {
  try { return JSON.parse(localStorage.getItem(`dawanji-dance.${name}`)) ?? fallback; } catch { return fallback; }
};
const save = (name, value) => {
  try { localStorage.setItem(`dawanji-dance.${name}`, JSON.stringify(value)); } catch { /* 存不了不影响玩 */ }
};

// 前四首直接能跳；后三首有版权，要玩家导入自己的文件，没导入时用合成的练习节拍
const SONGS = [
  { id: 'jasmine', name: '《茉莉花》', tag: '传统民歌', synth: jasmine, sky: 'gz-sky' },
  { id: 'shenyang', name: 'Shenyang', tag: '二胡琵琶', file: 'shenyang', sky: 'mo-sky' },
  { id: 'disco', name: 'Disco con Tutti', tag: '迪斯科', file: 'disco', sky: 'gz-sky' },
  { id: 'monkeys', name: 'Monkeys Spinning', tag: '欢快', file: 'monkeys', sky: 'sz-sky' },
  { id: 'rose', name: '《五瓣玫瑰》', own: true, practice: [104, 196], sky: 'mo-sky' },
  { id: 'yesok', name: '《yesok》', own: true, practice: [124, 220], sky: 'sz-sky' },
  { id: 'future', name: '《我的未来式》', own: true, practice: [138, 262], sky: 'gz-sky' },
];
const SPEEDS = { slow: { name: '慢速', travel: 2.2 }, mid: { name: '中速', travel: 1.7 }, fast: { name: '快速', travel: 1.25 } };
const COLORS = ['#f7699b', '#2f9be8', '#2eb85c', '#ffa51f'];
const TURNS = [-Math.PI / 2, Math.PI, 0, Math.PI / 2]; // 箭头原图朝上

let song = SONGS.find((s) => s.id === load('song', 'jasmine')) || SONGS[0];
let level = DIFFICULTY[load('level', 'normal')] ? load('level', 'normal') : 'normal';
let speed = SPEEDS[load('speed', 'mid')] ? load('speed', 'mid') : 'mid';
let offset = Number(load('offset', 0)) || 0; // 毫秒
let leader = load('leader', 1);
if (!(leader >= 1 && leader <= 22)) leader = 1;
const files = {}; // 玩家导入的：id -> { name, data: ArrayBuffer }
const fetched = new Map(); // 内置歌曲下载过的

const dancers = Array.from({ length: 22 }, (_, i) => {
  const image = new Image();
  image.src = src(i + 1);
  return image;
});
const skies = new Map();
function sky(name) {
  if (!skies.has(name)) {
    const entry = { image: null };
    const image = new Image();
    image.onload = () => {
      if (!PIXEL) { entry.image = image; return; }
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d').drawImage(image, 0, 0);
      entry.image = blocky(canvas, 4);
    };
    image.src = `art/${name}.webp?v=d1891a83db`;
    skies.set(name, entry);
  }
  return skies.get(name).image;
}

// ---- 声音 ----
let audio = null;
let source = null;
/** 必须在点击里调用，iOS 才会解锁声音。 */
function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  audio = audio || new Ctx();
  if (audio.state !== 'running') audio.resume();
  const node = audio.createBufferSource();
  node.buffer = audio.createBuffer(1, 1, 22050);
  node.connect(audio.destination);
  node.start(0);
}
// 旧版 iOS 的 decodeAudioData 只支持回调
const decode = (data) => new Promise((resolve, reject) => { audio.decodeAudioData(data, resolve, reject); });
function stopMusic() {
  if (!source) return;
  source.onended = null;
  source.stop();
  source.disconnect();
  source = null;
}
function mono(buffer) {
  const a = buffer.getChannelData(0);
  if (buffer.numberOfChannels < 2) return a;
  const b = buffer.getChannelData(1);
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = (a[i] + b[i]) / 2;
  return out;
}

// 记的是下载中的任务：选歌时先下着，点开跳时接着等，不会下两遍
function download(name) {
  if (!fetched.has(name)) {
    const task = fetch(`music/${name}.mp3?v=d1891a83db`).then((response) => {
      if (!response.ok) throw new Error(response.status);
      return response.arrayBuffer();
    });
    task.catch(() => fetched.delete(name)); // 没下成，下次重新下
    fetched.set(name, task);
  }
  return fetched.get(name);
}

// ---- 开局 ----
let game = null;
let startAt = 0;
let duration = 0;
let paused = false;
let loading = false;
let pose = { lane: -1, at: -9 };
let word = { text: '', at: -9 };
let flashes = [-9, -9, -9, -9];
let errors = [];
let bpm = 120;
let beatOffset = 0;
let overAt = 0;
let session = 0;

const now = () => audio.currentTime - startAt - offset / 1000;

function show(name) {
  for (const id of ['title', 'game', 'result']) $(`#${id}`).hidden = id !== name;
}
const message = (text) => { $('#ready').textContent = text; $('#ready').hidden = !text; };
const setPause = (value) => {
  paused = value;
  $('#pause').hidden = !value;
  if (audio) value ? audio.suspend() : audio.resume();
};

async function begin() {
  if (loading) return;
  unlock();
  stopMusic();
  const mine = ++session;
  loading = true;
  game = null;
  paused = false;
  $('#pause').hidden = true;
  show('game');
  layout();
  draw();
  const picked = song;
  message(picked.file ? '下载歌曲中…' : '准备中…');
  await new Promise((r) => setTimeout(r, 60)); // 先让提示画出来
  let buffer;
  let samples;
  let failed = '';
  try {
    const data = files[picked.id]?.data || (picked.file && await download(picked.file));
    if (data) {
      if (mine === session) message('分析节拍中…');
      await new Promise((r) => setTimeout(r, 30));
      buffer = await decode(data.slice(0)); // decode 会拿走数据，给它一份副本
      samples = mono(buffer);
    } else {
      samples = picked.synth ? picked.synth() : practice(...picked.practice);
      buffer = audio.createBuffer(1, samples.length, RATE);
      buffer.getChannelData(0).set(samples);
    }
  } catch {
    failed = picked.file ? '歌曲没下载下来，检查网络再试一次' : '这个文件打不开，请换成 mp3 或 m4a 文件';
  }
  if (mine !== session) return; // 中途点了退出
  loading = false;
  if (failed) {
    home();
    $('#about').textContent = failed;
    return;
  }
  const chart = makeChart(samples, buffer.sampleRate, level);
  if (!chart.notes.length) {
    home();
    $('#about').textContent = '这个文件里找不到节拍，换一个试试';
    return;
  }
  bpm = chart.bpm;
  beatOffset = chart.offset;
  game = createGame(chart.notes);
  duration = buffer.duration;
  errors = [];
  overAt = 0;
  word = { text: '', at: -9 };
  source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(audio.destination);
  startAt = audio.currentTime + 2;
  source.start(startAt);
  if (document.hidden) setPause(true);
}

function finish() {
  stopMusic();
  const g = game;
  game = null;
  const win = g.over === 'win';
  const mark = grade(g);
  const key = `${song.id}.${level}`;
  const records = load('best', {});
  const record = win && g.score > (records[key] || 0);
  if (record) { records[key] = g.score; save('best', records); }
  $('#result-title').textContent = win ? `${song.name} 跳完啦` : '舞台能量耗尽';
  $('#grade').textContent = mark;
  $('#result-text').textContent = `${g.score} 分${record ? '（新纪录）' : ''} · 最高连击 ${g.best}\n完美 ${g.count.完美} · 很棒 ${g.count.很棒} · 还行 ${g.count.还行} · 漏了 ${g.count.漏了}`;
  // 按得普遍偏早或偏晚，多半是手机声音延迟，给个一键校准
  const sorted = [...errors].sort((a, b) => a - b);
  const median = sorted.length >= 12 ? sorted[Math.floor(sorted.length / 2)] : 0;
  const drift = Math.round((median * 1000) / 10) * 10;
  $('#calibrate').hidden = Math.abs(drift) < 30;
  $('#calibrate').textContent = `你总是偏${drift > 0 ? '晚' : '早'}约 ${Math.abs(drift)} 毫秒，点这里校准`;
  $('#calibrate').onclick = () => {
    setOffset(offset + drift);
    $('#calibrate').hidden = true;
  };
  show('result');
}

// ---- 按键 ----
function press(lane) {
  flashes[lane] = performance.now() / 1000;
  if (!game || paused) return;
  if (audio.state !== 'running') audio.resume(); // 来电话等打断后，声音会停住
  const time = now();
  const before = game.notes.find((n) => !n.done && n.lane === lane && Math.abs(n.time - time) <= 0.16);
  const verdict = hit(game, lane, time);
  if (!verdict) return;
  errors.push(time - before.time);
  pose = { lane, at: time };
  word = { text: verdict, at: time };
}
for (const pad of document.querySelectorAll('#pads button')) {
  const lane = Number(pad.dataset.lane);
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pad.classList.add('down'); press(lane); });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) pad.addEventListener(type, () => pad.classList.remove('down'));
}
const KEYS = { ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
addEventListener('keydown', (e) => {
  if (!(e.code in KEYS) || $('#game').hidden) return;
  e.preventDefault();
  if (!e.repeat) press(KEYS[e.code]);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- 画面 ----
const canvas = $('#board');
const ctx = canvas.getContext('2d');
let view = { w: 1, h: 1, ratio: 1 };
function layout() {
  const box = $('#arena').getBoundingClientRect();
  if (!box.width || !box.height) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(box.width * ratio);
  canvas.height = Math.round(box.height * ratio);
  view = { w: canvas.width, h: canvas.height, ratio };
}
addEventListener('resize', layout);

function arrow(x, y, size, lane, fill, edge) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(TURNS[lane]);
  ctx.scale(size / 100, size / 100);
  ctx.beginPath();
  for (const [i, [px, py]] of [[0, -46], [46, 2], [20, 2], [20, 44], [-20, 44], [-20, 2], [-46, 2]].entries()) ctx[i ? 'lineTo' : 'moveTo'](px, py);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.restore();
}
function text(value, x, y, size, color) {
  ctx.font = `900 ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.22;
  ctx.strokeStyle = '#35303f';
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

/** 舞台：背景、灯光和三只跟着拍子跳的大湾鸡。 */
function stage(time, height) {
  const { w } = view;
  const image = sky(song.sky);
  ctx.fillStyle = '#2a2458';
  ctx.fillRect(0, 0, w, height);
  if (image) {
    const k = Math.max(w / image.width, height / (image.height * 0.8));
    ctx.drawImage(image, (w - image.width * k) / 2, height * 0.86 - image.height * k, image.width * k, image.height * k);
  }
  const beat = (time - beatOffset) / (60 / bpm);
  const phase = beat - Math.floor(beat);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const swing = Math.sin(beat * Math.PI / 4 + i * 1.7);
    const top = (w * (i + 0.5)) / 4;
    ctx.fillStyle = ['#ff4fa330', '#37e0ff2c', '#8dff6b24', '#ffd23a2c'][(i + Math.floor(beat)) % 4 & 3];
    ctx.beginPath();
    ctx.moveTo(top, 0);
    ctx.lineTo(top + swing * w * 0.25 - w * 0.09, height);
    ctx.lineTo(top + swing * w * 0.25 + w * 0.09, height);
    ctx.fill();
  }
  ctx.restore();
  // 地板
  const floor = height * 0.86;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = (i + Math.max(0, Math.floor(beat))) % 2 ? '#6a4fd0' : '#f7699b';
    ctx.fillRect((w * i) / 12, floor, w / 12 + 1, height - floor);
  }
  const combo = game?.combo || 0;
  const since = time - pose.at;
  const tall = Math.min(height * 0.62, w * 0.34);
  const others = [(leader % 22) + 1, ((leader + 9) % 22) + 1];
  [[others[0], 0.2, 0.8], [others[1], 0.8, 0.8], [leader, 0.5, 1]].forEach(([id, at, scale], i) => {
    const image = dancers[id - 1];
    if (!image.naturalWidth) return;
    const h = tall * scale;
    const width = (image.naturalWidth / image.naturalHeight) * h;
    let x = w * at;
    let y = floor + 4;
    let tilt = Math.sin(beat * Math.PI + i) * 0.07;
    let sx = 1;
    let sy = 1 - Math.max(0, 1 - phase * 4) * 0.08; // 每一拍压一下
    y -= Math.abs(Math.sin(beat * Math.PI)) * h * 0.08;
    // 踩中时摆对应方向的动作
    if (since < 0.3) {
      const k = 1 - since / 0.3;
      if (pose.lane === 0) { tilt -= 0.3 * k; x -= h * 0.14 * k; }
      if (pose.lane === 3) { tilt += 0.3 * k; x += h * 0.14 * k; }
      if (pose.lane === 1) { sy -= 0.25 * k; sx += 0.18 * k; }
      if (pose.lane === 2) y -= h * 0.3 * k;
    }
    if (combo >= 20 && Math.floor(beat / 4) % 2) sx *= Math.cos((beat % 1) * Math.PI * 2); // 连击高了转圈
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(sx, sy);
    ctx.drawImage(image, -width / 2, -h, width, h);
    ctx.restore();
  });
}

function draw() {
  const { w, h, ratio } = view;
  const time = game ? now() : 0;
  ctx.clearRect(0, 0, w, h);
  // 横屏时两侧要留给按键
  const wide = w > h && h < 500 * ratio;
  const top = Math.round(h * (wide ? 0.34 : 0.4));
  stage(time, top);
  const track = wide ? Math.min(w - 320 * ratio, 420 * ratio) : Math.min(w, 520 * ratio);
  const left = (w - track) / 2;
  const column = track / 4;
  const size = Math.min(column * 0.68, (h - top) * 0.2);
  const line = h - size * 0.75;
  ctx.fillStyle = '#1b1838';
  ctx.fillRect(0, top, w, h - top);
  const clock = performance.now() / 1000;
  for (let lane = 0; lane < 4; lane++) {
    const x = left + column * (lane + 0.5);
    ctx.fillStyle = clock - flashes[lane] < 0.12 ? `${COLORS[lane]}55` : lane % 2 ? '#ffffff10' : '#ffffff08';
    ctx.fillRect(left + column * lane, top, column, h - top);
    const pop = Math.max(0, 1 - (clock - flashes[lane]) * 8) * 0.12;
    arrow(x, line, size * (1 + pop), lane, null, '#ffffffa0');
  }
  if (game) {
    const travel = SPEEDS[speed].travel;
    for (let i = game.next; i < game.notes.length; i++) {
      const note = game.notes[i];
      const ahead = note.time - time;
      if (ahead > travel) break;
      if (note.done) continue;
      const y = line - (ahead / travel) * (line - top);
      if (y < top) continue;
      arrow(left + column * (note.lane + 0.5), y, size, note.lane, COLORS[note.lane], '#fff');
    }
    const since = time - word.at;
    if (since < 0.5) text(word.text, w / 2, top + (h - top) * 0.34 - since * 20 * ratio, 30 * ratio, word.text === '完美' ? '#ffe14a' : word.text === '漏了' ? '#ff8a8a' : '#fff');
    if (game.combo >= 3) text(`${game.combo} 连击`, w / 2, top + (h - top) * 0.34 + 34 * ratio, 20 * ratio, '#fff');
    const through = Math.max(0, Math.min(1, time / duration));
    ctx.fillStyle = '#ffc22e';
    ctx.fillRect(0, top, w * through, 5 * ratio);
  }
}

let last = 0;
function frame(stamp) {
  requestAnimationFrame(frame);
  if ($('#game').hidden) return;
  if (game && !paused) {
    const time = now();
    if (!game.over) {
      message(time < 0 ? (time < -1.2 ? '预备' : '跳！') : '');
      if (update(game, time, duration)) word = { text: '漏了', at: time };
    } else if (!overAt) overAt = stamp + (game.over === 'win' ? 300 : 900);
    else if (stamp > overAt) return finish();
  }
  draw();
  if (game && stamp - last > 80) {
    last = stamp;
    $('#hud-score').textContent = `${game.score} 分`;
    $('#life i').style.width = `${game.life}%`;
    $('#life').classList.toggle('low', game.life < 30);
  }
}

// ---- 首页 ----
function choose() {
  const records = load('best', {});
  for (const b of document.querySelectorAll('#songs button')) {
    const item = SONGS.find((x) => x.id === b.dataset.id);
    b.setAttribute('aria-pressed', item === song);
    const best = records[`${item.id}.${level}`];
    b.querySelector('small').textContent = best ? `最高 ${best}` : item.own ? (files[item.id] ? '已导入' : '练习节拍') : item.tag;
  }
  if (song.file) download(song.file).catch(() => {}); // 看选项的这几秒先下载，开跳少等
  const file = files[song.id];
  $('#own').hidden = !song.own;
  $('#about').textContent = !song.own ? '点“开跳”就能玩' : file ? `文件：${file.name}` : '还没导入歌曲文件，现在用合成的练习节拍';
  $('#import').textContent = file ? '换一个文件' : '导入这首歌的文件';
  $('#forget').hidden = !file;
  $('#start').textContent = song.own && !file ? '练习开跳' : '开跳';
  document.querySelectorAll('#roster button').forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === leader));
  for (const b of $('#levels').children) b.setAttribute('aria-pressed', b.dataset.key === level);
  for (const b of $('#speeds').children) b.setAttribute('aria-pressed', b.dataset.key === speed);
  $('#offset').textContent = `校准 ${offset > 0 ? '+' : ''}${offset}ms`;
}
function setOffset(value) {
  offset = Math.max(-300, Math.min(300, value));
  save('offset', offset);
  choose();
}
function options(box, table, pick) {
  $(box).append(...Object.entries(table).map(([key, { name }]) => {
    const button = document.createElement('button');
    button.textContent = name;
    button.dataset.key = key;
    button.onclick = () => { pick(key); choose(); };
    return button;
  }));
}
options('#levels', DIFFICULTY, (key) => { level = key; save('level', key); });
options('#speeds', SPEEDS, (key) => { speed = key; save('speed', key); });
for (const s of SONGS) {
  const button = document.createElement('button');
  const name = document.createElement('span');
  name.textContent = s.name;
  button.dataset.id = s.id;
  button.append(name, document.createElement('small'));
  button.onclick = () => { song = s; save('song', s.id); choose(); };
  $(s.own ? '#own-songs' : '#free-songs').append(button);
}
$('#roster').append(...dancers.map((_, i) => {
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

$('#import').onclick = () => $('#file').click();
$('#file').onchange = async () => {
  const picked = $('#file').files[0];
  $('#file').value = '';
  if (!picked) return;
  const target = song;
  $('#about').textContent = '正在读取…';
  unlock();
  try {
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(picked);
    });
    await decode(data.slice(0)); // 能解码才收下
    files[target.id] = { name: picked.name, data };
    choose();
    saveSong(target.id, files[target.id]).catch(() => { $('#about').textContent = `文件：${picked.name}（这台手机存不下，下次要重新导入）`; });
  } catch {
    choose();
    $('#about').textContent = '这个文件打不开，请换成 mp3 或 m4a 文件';
  }
};
$('#forget').onclick = () => {
  delete files[song.id];
  removeSong(song.id).catch(() => {});
  choose();
};
function home() {
  session += 1;
  loading = false;
  stopMusic();
  if (audio && audio.state === 'suspended') audio.resume();
  game = null;
  paused = false;
  show('title');
  choose();
}
$('#start').onclick = begin;
$('#again').onclick = begin;
$('#retry').onclick = () => { setPause(false); begin(); };
$('#home').onclick = home;
$('#quit').onclick = home;
$('#menu').onclick = () => setPause(true);
$('#resume').onclick = () => setPause(false);
$('#offset-down').onclick = () => setOffset(offset - 20);
$('#offset-up').onclick = () => setOffset(offset + 20);
document.addEventListener('visibilitychange', () => { if (document.hidden && game) setPause(true); });
const help = (open) => {
  $('#help').hidden = !open;
  if (open) $('#help .sheet').scrollTop = 0;
  else save('seen', true);
};
$('#help-open').onclick = () => help(true);
$('#help-close').onclick = () => help(false);
// 给自动化测试看状态用
window.dawanjiDance = { get game() { return game; }, get time() { return audio ? now() : 0; }, press, get bpm() { return bpm; } };

choose();
for (const s of SONGS.filter((x) => x.own)) loadSong(s.id).then((record) => { if (record) { files[s.id] = record; choose(); } }).catch(() => {});
if (!load('seen', false)) help(true);
requestAnimationFrame(frame);
