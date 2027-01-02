// 《茉莉花》（江苏传统民歌，公有领域）：按简谱现场合成，配上跳舞用的鼓点。
import { RATE } from './practice.js?v=163b589d3d';

export const BPM = 108;
// [音, 拍数]：简谱 1~7，带 ' 高八度，带 , 低八度
const PHRASE_A = "3:1 3:.5 5:.5 6:.5 1':.5 1':.5 6:.5 | 5:1 5:.5 6:.5 5:2";
const TUNE = [
  PHRASE_A, PHRASE_A,
  '5:1 5:1 5:1 3:.5 5:.5 | 6:1 6:1 5:2',
  '3:1 2:.5 3:.5 5:1 3:.5 2:.5 | 1:1 1:.5 2:.5 1:2',
  "3:.5 2:.5 1:.5 3:.5 2:1.5 3:.5 | 5:1 6:.5 1':.5 5:2",
  "2:1 3:.5 5:.5 2:.5 3:.5 1:.5 6,:.5 | 5,:2 6,:1 1:1",
  '2:1.5 3:.5 1:.5 2:.5 1:.5 6,:.5 | 5,:4',
].join(' | ');

const SEMITONE = { 1: 0, 2: 2, 3: 4, 5: 7, 6: 9 };
const hz = (token) => 293.66 * 2 ** ((SEMITONE[token[0]] + (token.endsWith("'") ? 12 : token.endsWith(',') ? -12 : 0)) / 12);

export const notes = () => TUNE.split(/[\s|]+/).map((part) => {
  const [token, beats] = part.split(':');
  return { freq: hz(token), beats: Number(beats) };
});

export function jasmine() {
  const beat = 60 / BPM;
  const tune = notes();
  const length = tune.reduce((sum, n) => sum + n.beats, 0);
  const lead = 4; // 前面四拍只有鼓
  const total = lead + length * 2;
  const out = new Float32Array(Math.ceil(RATE * (total * beat + 1.5)));
  const add = (time, seconds, wave) => {
    const start = Math.floor(time * RATE);
    for (let i = 0; i < seconds * RATE && start + i < out.length; i++) out[start + i] += wave(i / RATE);
  };
  let noise = 1;
  const hiss = () => { noise = (noise * 16807) % 2147483647; return noise / 1073741823 - 1; };
  for (let n = 0; n < total; n++) {
    const t = n * beat;
    add(t, 0.2, (x) => 0.55 * Math.sin(2 * Math.PI * (45 + 55 * Math.exp(-x * 30)) * x) * Math.exp(-x * 15));
    if (n % 2) add(t, 0.12, (x) => 0.2 * hiss() * Math.exp(-x * 32));
    add(t + beat / 2, 0.05, (x) => 0.07 * hiss() * Math.exp(-x * 80));
  }
  // 弹拨的旋律：基音加两个泛音，很快衰减，像琵琶；第二遍高八度叠一层笛声
  for (let round = 0; round < 2; round++) {
    let at = lead + round * length;
    for (const { freq, beats } of tune) {
      const t = at * beat;
      const seconds = beats * beat;
      const pluck = (x) => (Math.sin(2 * Math.PI * freq * x) + 0.5 * Math.sin(4 * Math.PI * freq * x) * Math.exp(-x * 6) + 0.25 * Math.sin(6 * Math.PI * freq * x) * Math.exp(-x * 10)) * Math.min(1, x * 200) * Math.exp(-x * 2.6);
      add(t, seconds + 0.25, (x) => 0.3 * pluck(x));
      if (round) add(t, seconds, (x) => 0.08 * Math.sin(2 * Math.PI * freq * 2 * x + 0.6 * Math.sin(2 * Math.PI * 5 * x)) * Math.min(1, x * 20) * Math.min(1, (seconds - x) * 20));
      add(t, seconds, (x) => 0.09 * Math.sin(Math.PI * freq * 0.5 * x) * Math.exp(-x * 3));
      at += beats;
    }
  }
  return out;
}
