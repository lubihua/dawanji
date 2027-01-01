// 音效现场合成：击掌声用过滤的噪声，鸡叫用带颤音的滑音，铃声用几个泛音叠起来。
let audio = null;
let bus = null;
let noise = null;
export let muted = false;
export const setMuted = (value) => { muted = value; };

/** 总线：压一下峰值，几个声音叠在一起也不破。 */
export function chain(ctx) {
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 16;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  // 放大之后超出的峰值柔和地压回去，不会劈啪破音
  const clip = ctx.createWaveShaper();
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * 1.8);
  clip.curve = curve;
  limiter.connect(clip);
  clip.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 4.5;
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
  // iPhone 拨到静音时网页音效默认没声，告诉系统这是游戏声音（iOS 16.4 起）
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  if (!audio) {
    audio = new Ctx();
    ({ out: bus, buffer: noise } = chain(audio));
  }
  if (audio.state !== 'running') audio.resume();
  const node = audio.createBufferSource();
  node.buffer = audio.createBuffer(1, 1, 22050);
  node.connect(audio.destination);
  node.start(0);
}

// 一声的音量：很快起来，再按指数衰减
function envelope(s, at, length, volume, attack = 0.004) {
  const gain = s.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(s.out);
  return gain;
}

/** 一个音：从 from 滑到 to。 */
function tone(s, at, { from, to = from, length, volume, type = 'sine', attack, vibrato }) {
  const t = s.t + at;
  const osc = s.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from * s.pitch, t);
  osc.frequency.exponentialRampToValueAtTime(to * s.pitch, t + length);
  if (vibrato) {
    const lfo = s.ctx.createOscillator();
    const depth = s.ctx.createGain();
    lfo.frequency.value = vibrato[0];
    depth.gain.value = vibrato[1];
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + length);
  }
  osc.connect(envelope(s, t, length, volume, attack));
  osc.start(t);
  osc.stop(t + length + 0.02);
}

/** 一段过滤过的噪声：拍、炸、噼啪。 */
function hiss(s, at, { type, from, to = from, q = 1, length, volume, attack = 0.002 }) {
  const t = s.t + at;
  const source = s.ctx.createBufferSource();
  source.buffer = s.buffer;
  const filter = s.ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + length);
  source.connect(filter);
  filter.connect(envelope(s, t, length, volume, attack));
  source.start(t, (at * 7.3) % 0.4);
  source.stop(t + length + 0.02);
}

// 铃声：基音加两个偏一点的泛音
function bell(s, at, freq, length, volume) {
  tone(s, at, { from: freq, length, volume });
  tone(s, at, { from: freq * 2.01, length: length * 0.6, volume: volume * 0.35 });
  tone(s, at, { from: freq * 3.98, length: length * 0.3, volume: volume * 0.18 });
}

// 两只手掌拍在一起：很短很脆的一下，带一点点回响
function clap(s, volume = 1) {
  hiss(s, 0, { type: 'bandpass', from: 1500, to: 1200, q: 0.9, length: 0.06, volume: 0.9 * volume, attack: 0.001 });
  hiss(s, 0.012, { type: 'highpass', from: 2600, length: 0.035, volume: 0.45 * volume, attack: 0.001 });
  hiss(s, 0.03, { type: 'bandpass', from: 1000, to: 800, q: 1.5, length: 0.1, volume: 0.22 * volume });
  tone(s, 0, { from: 320, to: 160, length: 0.06, volume: 0.25 * volume });
}

export const SOUNDS = {
  // 冒头：气泡“啵”
  up: (s) => tone(s, 0, { from: 300, to: 760, length: 0.07, volume: 0.09 }),
  // 击掌：“啪”，接两声上扬的开心鸡叫
  hit: (s) => {
    clap(s);
    tone(s, 0.07, { from: 1300, to: 2000, length: 0.07, volume: 0.17, type: 'triangle' });
    tone(s, 0.15, { from: 1650, to: 2600, length: 0.11, volume: 0.17, type: 'triangle', vibrato: [30, 60] });
  },
  // 害羞的鸡：轻轻一拍，小声“嗯？”
  crack: (s) => {
    clap(s, 0.6);
    tone(s, 0.08, { from: 1500, to: 1100, length: 0.09, volume: 0.15, type: 'triangle' });
    tone(s, 0.18, { from: 1150, to: 1750, length: 0.14, volume: 0.15, type: 'triangle', vibrato: [20, 70] });
  },
  // 拍空：手挥过去的风声
  empty: (s) => hiss(s, 0, { type: 'bandpass', from: 500, to: 1800, q: 1.6, length: 0.13, volume: 0.22, attack: 0.05 }),
  // 蛋挞：金币一样的两声
  tart: (s) => { clap(s, 0.6); bell(s, 0.02, 988, 0.2, 0.22); bell(s, 0.1, 1319, 0.4, 0.25); },
  // 凉茶：一串清凉的铃声
  tea: (s) => {
    hiss(s, 0, { type: 'highpass', from: 2500, to: 9000, length: 0.5, volume: 0.07, attack: 0.25 });
    [1047, 1319, 1568, 2093, 2637].forEach((f, i) => bell(s, i * 0.07, f, 0.35, 0.14));
  },
  // 鞭炮：一声炸响，后面跟着噼噼啪啪
  boom: (s) => {
    hiss(s, 0, { type: 'lowpass', from: 5000, to: 200, length: 0.45, volume: 0.9 });
    tone(s, 0, { from: 120, to: 35, length: 0.4, volume: 0.7 });
    [0.09, 0.15, 0.2, 0.28, 0.33, 0.43].forEach((at, i) => hiss(s, at, { type: 'highpass', from: 1500 + (i % 3) * 700, length: 0.035, volume: 0.45 - i * 0.04 }));
  },
  // 打到王子：大锣一声，王子惨叫，再来一段“哇——哇——哇——”的丧气喇叭
  prince: (s) => {
    clap(s, 1.2);
    hiss(s, 0, { type: 'highpass', from: 4000, to: 1500, length: 0.6, volume: 0.35 });
    for (const [freq, volume] of [[98, 0.5], [147, 0.3], [233, 0.22], [311, 0.14]]) tone(s, 0, { from: freq, to: freq * 0.96, length: 0.9, volume });
    tone(s, 0.06, { from: 900, to: 1900, length: 0.16, volume: 0.35, type: 'sawtooth' });
    tone(s, 0.22, { from: 1900, to: 350, length: 0.45, volume: 0.32, type: 'sawtooth', vibrato: [22, 160] });
    [[311, 0.7, 0.2], [294, 0.95, 0.2], [277, 1.2, 0.2], [262, 1.45, 0.75]].forEach(([f, at, length]) => {
      for (const detune of [1, 1.012]) tone(s, at, { from: f * detune, to: f * detune * (length > 0.5 ? 0.88 : 0.97), length, volume: 0.2, type: 'sawtooth', attack: 0.04, vibrato: length > 0.5 ? [6, 12] : null });
    });
  },
  combo: (s) => { [784, 988, 1175].forEach((f, i) => bell(s, i * 0.065, f, 0.18, 0.18)); bell(s, 0.2, 1568, 0.45, 0.24); },
  // 最后五秒的木鱼声
  tick: (s) => { tone(s, 0, { from: 1100, to: 900, length: 0.05, volume: 0.14, type: 'triangle' }); hiss(s, 0, { type: 'bandpass', from: 2400, q: 4, length: 0.02, volume: 0.12 }); },
  // 过关：上行号角，最后一个和弦
  win: (s) => {
    [523, 659, 784].forEach((f, i) => { tone(s, i * 0.11, { from: f, length: 0.16, volume: 0.2, type: 'triangle' }); bell(s, i * 0.11, f * 2, 0.18, 0.08); });
    for (const f of [1047, 1319, 1568]) bell(s, 0.34, f, 0.8, 0.14);
  },
  lose: (s) => {
    [[392, 0], [349, 0.2], [311, 0.4]].forEach(([f, at], i) => tone(s, at, { from: f, to: f * 0.96, length: i === 2 ? 0.6 : 0.2, volume: 0.22, type: 'triangle', vibrato: i === 2 ? [7, 9] : null }));
  },
};

/** pitch 大于 1 音调高一点：连击越多鸡叫得越欢。 */
export function play(name, pitch = 1) {
  if (muted || !audio || audio.state !== 'running') return;
  SOUNDS[name]({ ctx: audio, out: bus, buffer: noise, t: audio.currentTime + 0.005, pitch });
}
