// 练习节拍：自己合成的鼓点和小旋律（不是任何歌曲），没有歌曲文件时用来试玩。
export const RATE = 22050;

export function practice(bpm, root, seconds = 60) {
  const out = new Float32Array(Math.floor(RATE * seconds));
  const beat = 60 / bpm;
  const add = (time, length, wave) => {
    const start = Math.floor(time * RATE);
    for (let i = 0; i < length * RATE && start + i < out.length; i++) out[start + i] += wave(i / RATE);
  };
  let noise = 1;
  const hiss = () => { noise = (noise * 16807) % 2147483647; return noise / 1073741823 - 1; };
  const scale = [0, 3, 5, 7, 10, 12];
  for (let n = 0; n * beat < seconds - 1; n++) {
    const t = n * beat;
    add(t, 0.18, (x) => 0.7 * Math.sin(2 * Math.PI * (45 + 60 * Math.exp(-x * 30)) * x) * Math.exp(-x * 16)); // 底鼓
    if (n % 2) add(t, 0.14, (x) => 0.3 * hiss() * Math.exp(-x * 28)); // 军鼓
    add(t + beat / 2, 0.05, (x) => 0.1 * hiss() * Math.exp(-x * 80)); // 踩镲
    if (n < 4) continue;
    const bar = Math.floor(n / 4);
    const freq = root * 2 ** (scale[(n * 5 + bar * 3) % scale.length] / 12);
    add(t, beat * 0.9, (x) => 0.14 * Math.sign(Math.sin(2 * Math.PI * freq * x)) * Math.exp(-x * 5));
    if (bar % 2 && n % 4 === 2) add(t + beat / 2, beat * 0.4, (x) => 0.12 * Math.sin(2 * Math.PI * freq * 1.5 * x) * Math.exp(-x * 8));
    add(t, beat, (x) => 0.16 * Math.sin(2 * Math.PI * (root / 4) * 2 ** ((bar % 4 === 2 ? 5 : bar % 4 === 3 ? 7 : 0) / 12) * x) * Math.exp(-x * 3));
  }
  return out;
}
