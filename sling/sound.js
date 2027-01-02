// 音效现场合成：拉弹弓、发射、竹子冰块石头的撞击和碎裂、爆炸、姜丝惨叫、过关和失败。
let audio = null;
let bus = null;
let noise = null;
export let muted = false;
export const setMuted = (value) => { muted = value; };

export function chain(ctx) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 16;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  const clip = ctx.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 1.8);
  clip.curve = curve;
  limiter.connect(clip);
  clip.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 3.6;
  master.connect(limiter);
  const length = Math.floor(ctx.sampleRate * 1);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 1;
  for (let i = 0; i < length; i++) {
    seed = (seed * 48271) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return { out: master, buffer };
}

/** 必须在点击里调用一次，iOS 才会出声。 */
export function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  if (!audio) {
    audio = new Ctx();
    ({ out: bus, buffer: noise } = chain(audio));
  }
  if (audio.state !== 'running') audio.resume();
}

function envelope(at, length, volume) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(bus);
  return gain;
}
function tone(type, from, to, length, volume, delay = 0) {
  const at = audio.currentTime + delay;
  const osc = audio.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  osc.connect(envelope(at, length, volume));
  osc.start(at);
  osc.stop(at + length + 0.02);
}
function hiss(filter, from, to, length, volume, delay = 0, q = 1) {
  const at = audio.currentTime + delay;
  const src = audio.createBufferSource();
  src.buffer = noise;
  const f = audio.createBiquadFilter();
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + length);
  src.connect(f);
  f.connect(envelope(at, length, volume));
  src.start(at);
  src.stop(at + length + 0.02);
}

// 小鸡和姜丝的“嗓子”：锯齿波过共振峰，加一点颤音
function voice(from, to, length, volume, delay = 0, formant = 1500, wobble = 0) {
  const at = audio.currentTime + delay;
  const osc = audio.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  if (wobble) {
    const lfo = audio.createOscillator();
    const depth = audio.createGain();
    lfo.frequency.value = wobble;
    depth.gain.value = from * 0.12;
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(at);
    lfo.stop(at + length + 0.02);
  }
  const f = audio.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 3;
  f.frequency.setValueAtTime(formant, at);
  f.frequency.exponentialRampToValueAtTime(formant * 1.5, at + length);
  osc.connect(f);
  f.connect(envelope(at, length, volume));
  osc.start(at);
  osc.stop(at + length + 0.02);
}

const SOUNDS = {
  stretch: () => tone('sawtooth', 90, 150, 0.18, 0.07),
  launch: () => { hiss('bandpass', 400, 2400, 0.28, 0.3); tone('sine', 220, 70, 0.14, 0.3); voice(520, 1180, 0.16, 0.5, 0.04); voice(1180, 760, 0.22, 0.45, 0.2, 1900, 22); },
  dizzy: () => voice(760, 320, 0.4, 0.35, 0, 1300, 13),
  scared: () => voice(340, 760, 0.28, 0.4, 0, 900, 30),
  laugh: () => [0, 0.13, 0.26, 0.39, 0.52].forEach((d, i) => voice(330 - i * 14, 250 - i * 12, 0.09, 0.45, d, 800)),
  hurt: () => voice(420, 200, 0.18, 0.4, 0, 700),
  cheer: () => { for (let i = 0; i < 4; i++) voice(700 + i * 120, 1300 + i * 80, 0.14, 0.35, i * 0.12, 1800); },
  combo: () => [880, 1175, 1568, 2093].forEach((f, i) => tone('square', f, f, 0.09, 0.09, i * 0.06)),
  star: () => { tone('triangle', 1319, 1319, 0.35, 0.25); tone('sine', 2637, 2637, 0.25, 0.1); hiss('highpass', 5000, 8000, 0.2, 0.1); },
  firework: () => { tone('sine', 400, 1800, 0.3, 0.1); hiss('highpass', 1800, 700, 0.5, 0.3, 0.3); },
  click: () => tone('triangle', 700, 1000, 0.06, 0.18),
  'hit-bamboo': () => { tone('triangle', 420, 260, 0.08, 0.2); hiss('bandpass', 1200, 900, 0.05, 0.2, 0, 4); },
  'hit-ice': () => tone('sine', 2300, 1900, 0.1, 0.12),
  'hit-stone': () => { tone('sine', 150, 70, 0.12, 0.3); hiss('lowpass', 700, 200, 0.08, 0.2); },
  'hit-foe': () => tone('square', 700, 420, 0.1, 0.1),
  thud: () => tone('sine', 170, 60, 0.13, 0.35),
  'break-bamboo': () => { for (let i = 0; i < 3; i++) { hiss('bandpass', 1500 - i * 250, 500, 0.09, 0.35, i * 0.035, 3); tone('triangle', 360 - i * 60, 130, 0.09, 0.2, i * 0.035); } },
  'break-ice': () => { hiss('highpass', 3000, 6000, 0.25, 0.25); for (let i = 0; i < 5; i++) tone('sine', 1800 + i * 370, 1500 + i * 300, 0.12, 0.09, i * 0.025); },
  'break-stone': () => { hiss('lowpass', 900, 90, 0.35, 0.6); tone('sine', 110, 40, 0.28, 0.45); },
  'break-barrel': () => {},
  boom: () => { hiss('lowpass', 2600, 60, 0.8, 0.9); tone('sine', 120, 28, 0.7, 0.7); for (let i = 0; i < 6; i++) hiss('highpass', 2000, 2000, 0.04, 0.4, 0.06 + i * 0.07); },
  die: () => { tone('square', 900, 1500, 0.09, 0.14); tone('sawtooth', 1400, 180, 0.3, 0.16, 0.08); hiss('bandpass', 900, 300, 0.18, 0.25, 0.05); },
  poof: () => hiss('lowpass', 1200, 200, 0.18, 0.18),
  ability: () => { tone('sine', 600, 1600, 0.16, 0.25); tone('sine', 900, 2200, 0.16, 0.14, 0.04); },
  quake: () => { for (let i = 0; i < 8; i++) { hiss('lowpass', 300, 80, 0.16, 0.6, i * 0.08); tone('sine', 70, 45, 0.14, 0.4, i * 0.08); } },
  item: () => { tone('sine', 880, 880, 0.12, 0.2); tone('sine', 1320, 1320, 0.18, 0.2, 0.08); },
  won: () => [523, 659, 784, 1047, 1319].forEach((f, i) => { tone('triangle', f, f, 0.32, 0.25, i * 0.11); tone('sine', f * 2, f * 2, 0.2, 0.07, i * 0.11); }),
  lost: () => [392, 370, 349, 262].forEach((f, i) => tone('sawtooth', f, f * 0.96, i === 3 ? 0.7 : 0.3, 0.14, i * 0.3)),
};

// ---------------- 背景音乐：自己写的五声音阶小调，每座城市一首 ----------------
const NOTE = (n) => 261.63 * 2 ** (n / 12); // 0 是中央 C
const TUNES = [ // bpm、旋律（八分音符，null 是休止）、低音（每四拍换一个）
  { bpm: 112, lead: [7, null, 9, 12, 9, null, 7, 4, 2, 4, 7, null, 4, null, 2, null, 0, 2, 4, 7, 9, null, 12, 9, 7, null, 4, 2, 0, null, null, null], bass: [-24, -19, -22, -24] },
  { bpm: 126, lead: [12, 12, null, 9, 12, null, 14, null, 12, 9, 7, 9, 12, null, null, null, 7, 7, 9, 7, 4, null, 2, 4, 7, 9, 7, 4, 2, null, 0, null], bass: [-24, -17, -19, -17] },
  { bpm: 96, lead: [4, null, null, 7, 9, null, 7, null, 14, null, 12, null, 9, null, null, null, 4, null, 2, 4, 7, null, 9, null, 7, null, 4, 2, 0, null, null, null], bass: [-24, -27, -19, -22] },
  { bpm: 104, lead: [9, null, 12, null, 14, 12, 9, null, 7, 9, 4, null, null, null, 7, null, 2, null, 4, 7, 9, null, 7, 4, 2, null, 4, null, 0, null, null, null], bass: [-27, -22, -20, -24] },
  { bpm: 132, lead: [0, 7, 12, 7, 2, 7, 14, 7, 4, 9, 16, 9, 7, 12, 14, 12, 9, 7, 4, 7, 12, null, 9, null, 7, 4, 2, 4, 0, null, 12, null], bass: [-24, -22, -20, -17] },
  { bpm: 100, lead: [0, null, 4, 7, 9, null, null, 7, 12, null, 9, 7, 4, null, null, null, 2, null, 4, 9, 7, null, null, 4, 2, null, 4, 2, 0, null, null, null], bass: [-24, -20, -17, -19] },
  { bpm: 120, lead: [4, 7, 4, null, 2, 4, 2, null, 0, 2, 4, 7, 9, null, 7, null, 12, 9, 12, null, 14, 12, 9, null, 7, 4, 7, 9, 4, null, 2, null], bass: [-24, -22, -19, -17] },
  { bpm: 90, lead: [9, null, null, null, 7, null, 4, null, 7, null, null, 9, 12, null, null, null, 14, null, 12, null, 9, null, 7, null, 4, null, null, 2, 0, null, null, null], bass: [-27, -20, -22, -24] },
  { bpm: 116, lead: [7, 7, 9, null, 7, 4, 2, null, 4, 4, 7, null, 4, 2, 0, null, 9, 9, 12, null, 9, 7, 4, null, 2, 4, 7, 4, 2, null, 0, null], bass: [-24, -19, -27, -17] },
  { bpm: 138, lead: [12, null, 7, 9, 12, null, 7, 9, 14, null, 9, 12, 14, null, null, null, 16, 14, 12, 9, 12, null, 9, 7, 4, 7, 9, 7, 4, null, 0, null], bass: [-24, -17, -22, -19] },
  { bpm: 108, lead: [2, null, 4, null, 7, 9, 12, null, 14, null, 12, 9, 7, null, null, null, 9, null, 7, 4, 2, null, 4, 7, 9, null, 4, 2, 0, null, null, null], bass: [-22, -24, -19, -24] },
];
export let musicOn = true;
export const setMusic = (value) => { musicOn = value; };
let timer = 0;
let track = -1;
let step = 0;
let due = 0;
let musicBus = null;

function pluck(freq, at, length, volume, type) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain);
  gain.connect(musicBus);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

function schedule() {
  if (!audio || audio.state !== 'running') return;
  const tune = TUNES[track];
  const beat = 30 / tune.bpm;
  if (due < audio.currentTime) due = audio.currentTime + 0.05;
  while (due < audio.currentTime + 0.4) {
    const n = tune.lead[step % tune.lead.length];
    if (n !== null) { pluck(NOTE(n), due, beat * 1.9, 0.11, 'triangle'); pluck(NOTE(n + 12), due, beat, 0.025, 'sine'); }
    const root = tune.bass[Math.floor(step / 8) % tune.bass.length];
    if (step % 4 === 0) pluck(NOTE(root), due, beat * 3, 0.16, 'sine');
    if (step % 4 === 2) pluck(NOTE(root + 7), due, beat * 1.5, 0.08, 'sine');
    if (step % 2 === 0) pluck(step % 8 === 4 ? 190 : 1200, due, 0.04, step % 8 === 4 ? 0.09 : 0.018, 'square');
    step++;
    due += beat;
  }
}

/** 放第几座城市的曲子；传 -1 停。 */
export function music(city) {
  const next = musicOn && !muted ? city : -1;
  if (next === track) return;
  clearInterval(timer);
  if (musicBus) { const old = musicBus; old.gain.setTargetAtTime(0.0001, audio.currentTime, 0.08); setTimeout(() => old.disconnect(), 600); musicBus = null; }
  track = next;
  if (next < 0 || !audio) { track = -1; return; }
  musicBus = audio.createGain();
  musicBus.gain.value = 0.34;
  musicBus.connect(bus);
  step = 0;
  due = 0;
  timer = setInterval(schedule, 120);
  schedule();
}

const last = {};
export function play(name) {
  if (muted || !audio || !SOUNDS[name]) return;
  // 一堆东西同时倒下时，同一种声音别叠太密
  const now = audio.currentTime;
  if (now - (last[name] || 0) < 0.06) return;
  last[name] = now;
  SOUNDS[name]();
}
