// 音效现场合成，配音是 voice/ 里的短音频。
let audio = null;
export let muted = false;
export const setMuted = (value) => { muted = value; if (value) hush(); };

// 名字 -> 优先级：正在说的更要紧时，新的一句让路
const LINES = { open: 4, welcome: 1, yummy: 2, slow: 2, burnt: 3, full: 1, win: 5, lose: 5, upgrade: 3 };
const clips = new Map();
let talking = null;
let wanted = 0;

function clip(name) {
  if (!clips.has(name)) {
    const loading = fetch(`voice/${name}.mp3?v=2718c7f293`)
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
  cook: [[330, 0, 0.12, 520]],
  ready: [[880, 0, 0.1], [1175, 0.09, 0.18]],
  serve: [[620, 0, 0.1, 900]],
  coin: [[1319, 0, 0.07], [1760, 0.07, 0.2]],
  burnt: [[220, 0, 0.3, 90]],
  no: [[200, 0, 0.09]],
  angry: [[330, 0, 0.18, 220], [247, 0.16, 0.25, 150]],
  star: [[784, 0], [988, 0.1], [1319, 0.2, 0.3]],
};

export function play(name) {
  if (muted || !audio || audio.state !== 'running') return;
  for (const [freq, at, length = 0.14, slide] of SOUNDS[name]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = audio.currentTime + at;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + length);
    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(t);
    osc.stop(t + length + 0.01);
  }
}
