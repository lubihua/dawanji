// 判定和计分。时间单位是秒。
export const WINDOWS = [
  { name: '完美', within: 0.06, score: 100, life: 2 },
  { name: '很棒', within: 0.11, score: 70, life: 1 },
  { name: '还行', within: 0.16, score: 40, life: 0 },
];
export const MISS = { name: '漏了', score: 0, life: -7 };
export const LATE = WINDOWS[WINDOWS.length - 1].within;

export function createGame(notes) {
  return {
    notes: notes.map((n) => ({ ...n, done: false })),
    next: 0, score: 0, combo: 0, best: 0, life: 60, over: null,
    count: { 完美: 0, 很棒: 0, 还行: 0, 漏了: 0 },
  };
}

function judge(g, note, verdict) {
  note.done = true;
  note.verdict = verdict.name;
  g.count[verdict.name] += 1;
  g.combo = verdict === MISS ? 0 : g.combo + 1;
  g.best = Math.max(g.best, g.combo);
  g.score += Math.round(verdict.score * (1 + Math.min(g.combo, 50) / 100));
  g.life = Math.max(0, Math.min(100, g.life + verdict.life));
}

/** 按下一个方向。返回判定名；附近没有箭头返回 null（不扣分）。 */
export function hit(g, lane, time) {
  if (g.over) return null;
  for (let i = g.next; i < g.notes.length; i++) {
    const note = g.notes[i];
    if (note.time - time > LATE) break;
    if (note.done || note.lane !== lane || time - note.time > LATE) continue;
    const off = Math.abs(note.time - time);
    const verdict = WINDOWS.find((w) => off <= w.within);
    judge(g, note, verdict);
    return verdict.name;
  }
  return null;
}

/** 处理过了时间还没踩的箭头。返回这次漏掉几个。 */
export function update(g, time, duration) {
  if (g.over) return 0;
  let missed = 0;
  while (g.next < g.notes.length) {
    const note = g.notes[g.next];
    if (!note.done) {
      if (time - note.time <= LATE) break;
      judge(g, note, MISS);
      missed += 1;
    }
    g.next += 1;
  }
  if (g.life <= 0) g.over = 'lose';
  else if (time >= duration || (g.next >= g.notes.length && g.notes.length && time > g.notes[g.notes.length - 1].time + 2)) g.over = 'win';
  return missed;
}

/** 按准确度评级。 */
export function grade(g) {
  const total = g.notes.length || 1;
  const rate = (g.count.完美 + g.count.很棒 * 0.7 + g.count.还行 * 0.4) / total;
  if (g.over !== 'win') return 'D';
  return rate >= 0.93 ? 'S' : rate >= 0.8 ? 'A' : rate >= 0.65 ? 'B' : 'C';
}
