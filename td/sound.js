// 音效现场合成。
let audio = null;
export let muted = false;
export const setMuted = (value) => { muted = value; };

/** 必须在点击里调用一次，iOS 才会出声。 */
export function unlock() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = audio || new Ctx();
  if (audio.state !== 'running') audio.resume();
  const node = audio.createBufferSource();
  node.buffer = audio.createBuffer(1, 1, 22050);
  node.connect(audio.destination);
  node.start(0);
}

// [频率, 开始时间, 时长, 滑到的频率, 音量]
const SOUNDS = {
  tart: [[520, 0, 0.07, 300, 0.05]],
  tea: [[700, 0, 0.12, 1100, 0.04]],
  bun: [[180, 0, 0.14, 90, 0.08]],
  dart: [[1400, 0, 0.08, 600, 0.04]],
  die: [[900, 0, 0.08, 1300, 0.07]],
  build: [[440, 0, 0.1, 880], [880, 0.09, 0.12]],
  wave: [[392, 0, 0.16], [523, 0.15, 0.16], [659, 0.3, 0.25]],
  leak: [[300, 0, 0.25, 120, 0.15]],
  ult: [[220, 0, 0.5, 1200, 0.2], [523, 0.35, 0.2], [784, 0.5, 0.2], [1047, 0.65, 0.5]],
  no: [[200, 0, 0.09]],
  win: [[784, 0], [988, 0.12], [1319, 0.24, 0.4]],
  lose: [[330, 0, 0.3, 220], [220, 0.28, 0.5, 110]],
};
const last = {};

export function play(name) {
  if (muted || !audio || audio.state !== 'running') return;
  // 很多只鸡一起开火时别吵成一片
  if (audio.currentTime - (last[name] || -1) < 0.09) return;
  last[name] = audio.currentTime;
  for (const [freq, at, length = 0.14, slide, volume = 0.12] of SOUNDS[name]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = audio.currentTime + at;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + length);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(t);
    osc.stop(t + length + 0.01);
  }
}
