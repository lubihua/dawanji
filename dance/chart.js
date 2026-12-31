// 从一段音乐里找出节拍，排出箭头。纯计算，不碰页面，方便测试。
export const HOP = 512;

/** 每一小段的“起音强度”：总音量和低频（鼓点）突然变大的部分。 */
export function onsets(samples, rate) {
  const frames = Math.floor(samples.length / HOP);
  const flux = new Float32Array(frames);
  const k = 1 - Math.exp((-2 * Math.PI * 160) / rate); // 一阶低通，约 160 Hz
  let low = 0;
  let lastAll = 0;
  let lastLow = 0;
  for (let f = 0; f < frames; f++) {
    let all = 0;
    let bass = 0;
    for (let i = f * HOP; i < (f + 1) * HOP; i++) {
      low += k * (samples[i] - low);
      all += samples[i] * samples[i];
      bass += low * low;
    }
    all = Math.log1p((1000 * all) / HOP);
    bass = Math.log1p((1000 * bass) / HOP);
    flux[f] = f ? Math.max(0, all - lastAll) + 1.5 * Math.max(0, bass - lastLow) : 0;
    lastAll = all;
    lastLow = bass;
  }
  return flux;
}

const at = (flux, x) => {
  const i = Math.floor(x);
  if (i < 0 || i + 1 >= flux.length) return 0;
  return flux[i] + (flux[i + 1] - flux[i]) * (x - i);
};
/** 按这个间隔和起点打拍子，平均每一拍对上多少起音。 */
function comb(flux, period, phase) {
  let sum = 0;
  let n = 0;
  for (let x = phase; x < flux.length - 1; x += period) {
    sum += Math.max(at(flux, x - 1), at(flux, x), at(flux, x + 1));
    n += 1;
  }
  return n ? sum / n : 0;
}

/** 估计速度和第一拍的位置。返回 { bpm, offset(秒) }。 */
export function tempo(flux, rate) {
  const perSecond = rate / HOP;
  const length = Math.min(flux.length, Math.floor(perSecond * 90));
  // 峰太尖时，间隔差半帧就对不上，先抹平一点
  const part = new Float32Array(length);
  for (let i = 0; i < length; i++) part[i] = 0.25 * (flux[i - 2] || 0) + 0.6 * (flux[i - 1] || 0) + flux[i] + 0.6 * (flux[i + 1] || 0) + 0.25 * (flux[i + 2] || 0);
  let best = { score: -1, bpm: 120 };
  for (let bpm = 70; bpm <= 180; bpm += 0.5) {
    const lag = (60 / bpm) * perSecond;
    let score = 0;
    for (let i = 0; i < length - lag * 2; i++) score += part[i] * (at(part, i + lag) + 0.5 * at(part, i + lag * 2));
    score *= Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.8) ** 2); // 一倍和一半速度之间偏向常见的速度
    if (score > best.score) best = { score, bpm };
  }
  // 在附近细调，整首歌跑下来才不会越对越偏
  let fine = { score: -1, bpm: best.bpm, phase: 0 };
  for (let bpm = best.bpm - 2; bpm <= best.bpm + 2; bpm += 0.05) {
    const period = (60 / bpm) * perSecond;
    for (let phase = 0; phase < period; phase += 1) {
      const score = comb(part, period, phase);
      if (score > fine.score) fine = { score, bpm, phase };
    }
  }
  return { bpm: Math.round(fine.bpm * 100) / 100, offset: (fine.phase + 0.5) / perSecond };
}

// every：最少隔几个半拍；keep：候选位置里留下起音最强的多少；pairs：两个箭头一起踩的比例
export const DIFFICULTY = {
  easy: { name: '简单', every: 4, keep: 0.8, pairs: 0 },
  normal: { name: '普通', every: 2, keep: 0.85, pairs: 0.06 },
  hard: { name: '困难', every: 1, keep: 0.7, pairs: 0.14 },
};

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 排谱。返回按时间排好的 [{ time, lane }]，lane 是 0~3（左下上右）。 */
export function makeChart(samples, rate, level = 'normal') {
  const flux = onsets(samples, rate);
  const { bpm, offset } = tempo(flux, rate);
  const perSecond = rate / HOP;
  const rule = DIFFICULTY[level];
  const step = 30 / bpm; // 半拍
  const duration = samples.length / rate;
  const slots = [];
  for (let n = 0, time = offset; time < duration - 0.5; n++, time = offset + n * step) {
    if (time < 1.5 || n % rule.every) continue;
    const x = time * perSecond - 0.5;
    let strength = 0;
    for (let d = -2; d <= 2; d++) strength = Math.max(strength, at(flux, x + d));
    // 半拍上的音要更明显才用，节奏感清楚些
    slots.push({ n, time, strength: n % 2 ? strength * 0.7 : strength });
  }
  const sorted = slots.map((s) => s.strength).sort((a, b) => a - b);
  const floor = Math.max(1e-3, sorted[Math.floor(sorted.length * (1 - rule.keep))] || 0);
  const chosen = slots.filter((s) => s.strength >= floor);
  const strong = sorted[Math.floor(sorted.length * (1 - rule.pairs))] || Infinity;
  const rand = random(Math.round(bpm * 100) + chosen.length);
  const notes = [];
  let last = 1;
  let before = 2;
  for (const slot of chosen) {
    let lane = Math.floor(rand() * 4);
    // 不连着三次同一个方向
    if (lane === last && lane === before) lane = (lane + 1 + Math.floor(rand() * 3)) % 4;
    notes.push({ time: slot.time, lane });
    if (rule.pairs && slot.strength >= strong && !(slot.n % 2)) notes.push({ time: slot.time, lane: 3 - lane });
    before = last;
    last = lane;
  }
  return { bpm, offset, notes };
}
