// 音效现场合成：引擎声跟着车速走。
let audio = null;
let engine = null;
export let muted = false;
export const setMuted = (value) => { muted = value; if (value) stopEngine(); };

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

/** ratio：车速占最高速的比例；drift：是否在漂移。 */
export function rev(ratio, drift) {
  if (muted || !audio || audio.state !== 'running') return;
  if (!engine) {
    const osc = audio.createOscillator();
    const low = audio.createBiquadFilter();
    const gain = audio.createGain();
    osc.type = 'sawtooth';
    low.type = 'lowpass';
    gain.gain.value = 0;
    osc.connect(low);
    low.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    engine = { osc, low, gain };
  }
  const t = audio.currentTime;
  engine.osc.frequency.setTargetAtTime(48 + ratio * 105, t, 0.05);
  engine.low.frequency.setTargetAtTime(drift ? 1500 : 320 + ratio * 500, t, 0.05);
  engine.gain.gain.setTargetAtTime(drift ? 0.05 : 0.028 + ratio * 0.018, t, 0.08);
}
export function stopEngine() {
  if (!engine) return;
  engine.osc.stop();
  engine.gain.disconnect();
  engine = null;
}

// [频率, 开始时间, 时长, 滑到的频率, 音量]
const SOUNDS = {
  count: [[440, 0, 0.22]],
  go: [[880, 0, 0.5]],
  box: [[660, 0, 0.07], [880, 0.07, 0.07], [1100, 0.14, 0.1]],
  coin: [[1320, 0, 0.07, 1760, 0.07]],
  drift: [[300, 0, 0.18, 180, 0.05]],
  turbo: [[260, 0, 0.4, 1300, 0.14]],
  hit: [[420, 0, 0.35, 80, 0.2]],
  block: [[900, 0, 0.18, 1600]],
  wall: [[120, 0, 0.14, 60, 0.18]],
  ginger: [[500, 0, 0.12, 250]],
  tea: [[700, 0, 0.2, 1200]],
  dumpling: [[200, 0, 0.3, 900]],
  zap: [[1500, 0, 0.5, 90, 0.18]],
  lap: [[784, 0, 0.12], [1047, 0.12, 0.25]],
  win: [[784, 0, 0.12], [988, 0.12, 0.12], [1175, 0.24, 0.12], [1568, 0.36, 0.5]],
  lose: [[330, 0, 0.3, 220], [220, 0.28, 0.5, 110]],
};
const last = {};

export function play(name) {
  if (muted || !audio || audio.state !== 'running' || !SOUNDS[name]) return;
  if (audio.currentTime - (last[name] || -1) < 0.09) return;
  last[name] = audio.currentTime;
  for (const [freq, at, length = 0.14, slide, volume = 0.11] of SOUNDS[name]) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = audio.currentTime + at;
    osc.type = name === 'turbo' || name === 'zap' ? 'square' : 'triangle';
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
