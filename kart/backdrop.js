// 天边的远景：分层的山、楼群剪影和城市标志，画在一圈跟着镜头走的圆筒上。
import * as T from './three.js?v=6abde51bf7';
import { canvasTexture, rnd, pick, shade } from './kit.js?v=6abde51bf7';

const W = 4096;
const H = 256;
const R = 520;
const mix = (a, b, k) => `#${new T.Color(a).lerp(new T.Color(b), k).getHexString()}`;

/** 一道首尾相接的山脊线。 */
function ridge(c, base, height, waves, color) {
  const phases = waves.map(() => rnd(0, 6.28));
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) {
    const a = (x / W) * Math.PI * 2;
    const v = waves.reduce((sum, [freq, amp], i) => sum + Math.sin(a * freq + phases[i]) * amp, 0);
    c.lineTo(x, base - height * Math.max(0.08, 0.55 + v));
  }
  c.lineTo(W, H);
  c.fill();
}

function skyline(c, { base, count, min, max, body, lit, litShare }) {
  for (let i = 0; i < count; i++) {
    const w = rnd(18, 54);
    const x = rnd(0, W - w);
    const h = rnd(min, max);
    c.fillStyle = pick(body);
    c.fillRect(x, base - h, w, h + 40);
    const kind = rnd();
    if (kind < 0.25) c.fillRect(x + w * 0.25, base - h - 12, w * 0.5, 13);
    else if (kind < 0.4) c.fillRect(x + w / 2 - 1.5, base - h - 26, 3, 27);
    else if (kind < 0.5) { c.beginPath(); c.moveTo(x, base - h); c.lineTo(x + w / 2, base - h - 20); c.lineTo(x + w, base - h); c.fill(); }
    for (let y = base - h + 5; y < base - 4; y += 8) {
      for (let px = x + 4; px < x + w - 5; px += 8) {
        if (rnd() < litShare) { c.fillStyle = pick(lit); c.fillRect(px, y, 4, 4); }
      }
    }
  }
}

export function createBackdrop(scene, info) {
  const night = info.theme === 'night';
  const horizon = info.sky[1];
  const base = H - 40; // 地平线在贴图里的高度
  const map = canvasTexture(W, H, (c) => {
    const far = (k, color) => mix(horizon, color, k);
    const green = night ? '#1a1550' : info.theme === 'town' ? '#8a5a48' : info.theme === 'macau' ? '#4a4a78' : '#2f7a78';
    // 云
    if (!night) {
      for (let i = 0; i < 46; i++) {
        const x = rnd(60, W - 160);
        const y = rnd(20, 130);
        c.fillStyle = info.theme === 'town' || info.theme === 'macau' ? '#fff0dcb0' : '#ffffffb8';
        for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + k * 22, y + rnd(-5, 4), rnd(16, 34), rnd(8, 17), 0, 0, 6.29); c.fill(); }
      }
    }
    ridge(c, base, 112, [[3, 0.22], [7, 0.16], [17, 0.07]], far(0.34, green));
    if (info.theme === 'city' || info.theme === 'river' || night) {
      skyline(c, {
        base, count: night ? 190 : 110, min: 30, max: night ? 150 : 120,
        body: night ? ['#1d1a52', '#261c5c', '#17204e'] : [far(0.5, '#3a5a90'), far(0.42, '#6a5a9a'), far(0.56, '#2f6a8a')],
        lit: night ? ['#ffe27a', '#7ae8ff', '#ff8ad8'] : ['#ffffff90', '#fff4c890'], litShare: night ? 0.4 : 0.18,
      });
    }
    if (info.theme === 'town' || info.theme === 'macau') {
      skyline(c, { base, count: 150, min: 10, max: 34, body: [far(0.6, '#7a4a3a'), far(0.5, '#a86a4a'), far(0.55, '#5a4a6a')], lit: ['#ffd86a'], litShare: 0.2 });
    }
    ridge(c, base + 4, 62, [[5, 0.2], [11, 0.17], [29, 0.08]], far(0.62, green));
    // 近处一层树冠
    c.fillStyle = far(0.75, shade(green, 0.9));
    for (let x = 0; x < W; x += 9) { c.beginPath(); c.arc(x, base + 6 + Math.sin(x / 47) * 3, rnd(5, 13), 0, 6.29); c.fill(); }
    // 贴地的一层薄雾，接上地面的雾色
    const haze = c.createLinearGradient(0, base - 26, 0, base + 12);
    const clear = new T.Color(horizon).getStyle().replace('rgb', 'rgba').replace(')', ',0)');
    haze.addColorStop(0, clear);
    haze.addColorStop(1, horizon);
    c.fillStyle = haze;
    c.fillRect(0, base - 26, W, H);
  });
  map.wrapS = T.RepeatWrapping;
  const height = (H / W) * Math.PI * 2 * R;
  const ring = new T.Mesh(
    new T.CylinderGeometry(R, R, height, 72, 1, true),
    new T.MeshBasicMaterial({ map, side: T.BackSide, transparent: true, depthWrite: false, fog: false }),
  );
  ring.position.y = height / 2 - (height * (H - base)) / H;
  ring.renderOrder = -1;
  scene.add(ring);
  return ring;
}
