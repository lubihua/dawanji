// 把控制点连成闭合的圆滑赛道，按路程取位置、朝向和弯度。
const STEP = 2;
const MIN_RADIUS = 26;

function spline(p0, p1, p2, p3, t) {
  const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

const cache = new Map();
/** { length, n, x[], z[], yaw[], curv[] }。curv 右弯为正。 */
export function buildTrack(track) {
  if (cache.has(track.id)) return cache.get(track.id);
  const pts = track.points.map(([x, z]) => [x * track.scale, z * track.scale]);
  const dense = [];
  pts.forEach((p, i) => {
    const at = (k) => pts[(i + k + pts.length) % pts.length];
    for (let j = 0; j < 40; j++) dense.push(spline(at(-1), p, at(1), at(2), j / 40));
  });
  dense.push(dense[0]);
  const run = [0];
  for (let i = 1; i < dense.length; i++) run.push(run[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
  let length = run[run.length - 1];
  const n = Math.round(length / STEP);
  const x = [];
  const z = [];
  for (let i = 0, j = 0; i < n; i++) {
    const s = (i * length) / n;
    while (run[j + 1] < s) j++;
    const k = (s - run[j]) / (run[j + 1] - run[j] || 1);
    x.push(dense[j][0] + (dense[j + 1][0] - dense[j][0]) * k);
    z.push(dense[j][1] + (dense[j + 1][1] - dense[j][1]) * k);
  }
  // 太急的弯磨圆，直到最小半径够开车
  for (let round = 0; round < 400; round++) {
    const step = length / n;
    const sharp = [];
    for (let i = 0; i < n; i++) {
      const a = (i - 3 + n) % n;
      const b = (i + 3) % n;
      const u = Math.atan2(x[i] - x[a], z[i] - z[a]);
      const v = Math.atan2(x[b] - x[i], z[b] - z[i]);
      if (Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) / (3 * step) > 1 / MIN_RADIUS) sharp.push(i);
    }
    if (!sharp.length) break;
    for (const i of sharp) {
      for (let k = -3; k <= 3; k++) {
        const j = (i + k + n) % n;
        const a = (j - 1 + n) % n;
        const b = (j + 1) % n;
        x[j] = x[j] * 0.5 + (x[a] + x[b]) * 0.25;
        z[j] = z[j] * 0.5 + (z[a] + z[b]) * 0.25;
      }
    }
  }
  let real = 0;
  for (let i = 0; i < n; i++) real += Math.hypot(x[(i + 1) % n] - x[i], z[(i + 1) % n] - z[i]);
  length = real;
  const yaw = x.map((_, i) => Math.atan2(x[(i + 1) % n] - x[(i - 1 + n) % n], z[(i + 1) % n] - z[(i - 1 + n) % n]));
  const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const raw = yaw.map((_, i) => -turn(yaw[(i + 1) % n] - yaw[(i - 1 + n) % n]) / ((2 * length) / n));
  // 抹平一点，方向盘手感不抖
  const curv = raw.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((a, k) => a + raw[(i + k + n) % n], 0) / 7);
  const built = { length, n, x, z, yaw, curv };
  cache.set(track.id, built);
  return built;
}

export function sample(t, s) {
  const u = ((((s % t.length) + t.length) % t.length) / t.length) * t.n;
  const i = Math.floor(u) % t.n;
  const j = (i + 1) % t.n;
  const k = u - Math.floor(u);
  const mix = (a) => a[i] + (a[j] - a[i]) * k;
  const dy = Math.atan2(Math.sin(t.yaw[j] - t.yaw[i]), Math.cos(t.yaw[j] - t.yaw[i]));
  return { x: mix(t.x), z: mix(t.z), yaw: t.yaw[i] + dy * k, curv: mix(t.curv) };
}

/** 离中线 d（右为正）处的世界坐标。 */
export function place(t, s, d) {
  const p = sample(t, s);
  return { x: p.x - Math.cos(p.yaw) * d, z: p.z + Math.sin(p.yaw) * d, yaw: p.yaw };
}
