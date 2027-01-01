// 音效是现场合成的，配音是 voice/ 里的短音频。
let audio = null;
export let muted = false;
export const setMuted = (value) => { muted = value; if (value) hush(); };

// 配音：名字 -> 优先级。正在说的更要紧时，新的一句让路。
const LINES = { start: 3, pick: 3, turn: 1, six: 2, takeoff: 1, jump: 1, fly: 3, hit: 4, ouch: 4, done: 4, none: 1, triple: 2, win0: 5, win1: 5, win2: 5, win3: 5 };
const clips = new Map();
let talking = null; // {source, priority}
let wanted = 0; // 只让最后一次请求出声

function clip(name) {
  if (!clips.has(name)) {
    const loading = fetch(`voice/${name}.mp3?v=1e4d837acf`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      // 旧版 iOS 的 decodeAudioData 只支持回调
      .then((data) => new Promise((resolve, reject) => { audio.decodeAudioData(data, resolve, reject); }))
      .catch(() => { clips.delete(name); return null; });
    clips.set(name, loading);
  }
  return clips.get(name);
}

/** 必须在点击里调用一次，iOS 才会出声。 */
export function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const first = !audio;
  audio = audio || new Ctx();
  if (audio.state !== 'running') audio.resume();
  const node = audio.createBufferSource();
  node.buffer = audio.createBuffer(1, 1, 22050);
  node.connect(audio.destination);
  node.start(0);
  if (first) Object.keys(LINES).forEach(clip);
}

export function hush() {
  wanted++;
  if (talking) talking.source.stop();
  talking = null;
}

export function say(name) {
  if (muted || !audio) return;
  const priority = LINES[name];
  if (talking && talking.priority > priority) return;
  const mine = ++wanted;
  clip(name).then((buffer) => {
    if (!buffer || muted || mine !== wanted) return;
    if (talking) talking.source.stop();
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    talking = { source, priority };
    source.onended = () => { if (talking?.source === source) talking = null; };
    source.start(0);
  });
}

// 音效：[频率, 开始时间, 时长, 滑到的频率]
const SOUNDS = {
  roll: [[300, 0], [420, 0.06], [360, 0.12], [500, 0.18], [390, 0.24], [540, 0.3]],
  six: [[784, 0], [988, 0.08], [1175, 0.16], [1568, 0.24, 0.25]],
  step: [[620, 0, 0.07, 760]],
  takeoff: [[260, 0, 0.35, 900]],
  jump: [[420, 0, 0.18, 980]],
  fly: [[440, 0], [554, 0.07], [659, 0.14], [880, 0.21], [1109, 0.28], [1319, 0.35, 0.25]],
  hit: [[260, 0, 0.3, 60]],
  done: [[659, 0], [784, 0.1], [1047, 0.2, 0.3]],
  win: [[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [784, 0.56], [1047, 0.7, 0.5]],
};
const NOISE = { takeoff: 0.35, fly: 0.6, hit: 0.3 }; // 带一点“呼”“砰”的噪声

function noise(length) {
  const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * length), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.value = 0.12;
  source.connect(gain);
  gain.connect(audio.destination);
  source.start(0);
}

export function play(name) {
  if (muted || !audio || audio.state !== 'running') return;
  if (NOISE[name]) noise(NOISE[name]);
  for (const [freq, at, length = 0.14, slide] of SOUNDS[name]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = audio.currentTime + at;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + length);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(t);
    osc.stop(t + length + 0.01);
  }
}
