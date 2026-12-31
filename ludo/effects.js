// 棋盘上的特效：烟、星星、爆炸、彩纸和大字。坐标以格为单位。
const RAINBOW = ['#f0465a', '#ffb21f', '#2f9be8', '#2eb85c', '#b36bff', '#ff7ab0'];
let bits = [];
let banner = null;
let shake = 0;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function clear() { bits = []; banner = null; shake = 0; }

function add(x, y, colors, n, { speed = 4, size = 0.16, life = 0.6, gravity = 0, shape = 'dot', up = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.65);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, gravity, shape, color: colors[i % colors.length], size: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.6), age: 0, spin: Math.random() * 6 });
  }
}

export const puff = ([x, y]) => add(x, y, ['#ffffff', '#e8e4ef'], 14, { speed: 2.4, size: 0.3, life: 0.6 });
export const dust = ([x, y]) => add(x, y + 0.3, ['#ffffff'], 3, { speed: 1.2, size: 0.14, life: 0.3 });
export const sparkle = ([x, y], color) => add(x, y, [color, '#ffffff', '#ffe34d'], 18, { speed: 4.5, size: 0.24, life: 0.6, shape: 'star' });
export const trail = ([x, y], color) => add(x, y, [color, '#ffe34d', '#ffffff'], 2, { speed: 1.2, size: 0.26, life: 0.5, shape: 'star' });
export function boom([x, y], color) {
  add(x, y, ['#ffb21f', '#ff5a36', '#ffe34d'], 34, { speed: 8, size: 0.24, life: 0.55 });
  add(x, y, [color, '#ffffff'], 14, { speed: 6, size: 0.26, life: 0.8, gravity: 12, shape: 'star', up: 3 });
  if (!calm()) shake = 0.45;
}
export function firework([x, y]) {
  add(x, y, RAINBOW, 44, { speed: 7, size: 0.2, life: 1, gravity: 5, shape: 'star' });
}
export const shout = (text, color) => { banner = { text, color, age: 0 }; };

export function step(dt) {
  for (const b of bits) {
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy += b.gravity * dt;
    b.vx *= 0.96;
    b.spin += dt * 6;
  }
  bits = bits.filter((b) => b.age < b.life);
  if (banner && (banner.age += dt) > 1) banner = null;
  shake = Math.max(0, shake - dt);
}

/** 抖屏的偏移（格）。 */
export const offset = () => (shake ? [(Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake] : [0, 0]);

export function paint(c, unit) {
  for (const b of bits) {
    const left = 1 - b.age / b.life;
    c.globalAlpha = Math.min(1, left * 1.6);
    c.fillStyle = b.color;
    c.beginPath();
    if (b.shape === 'star') {
      for (let i = 0; i < 10; i++) {
        const r = b.size * (i % 2 ? 0.45 : 1) * unit;
        const a = b.spin + (i * Math.PI) / 5;
        c.lineTo(b.x * unit + Math.cos(a) * r, b.y * unit + Math.sin(a) * r);
      }
      c.closePath();
    } else c.ellipse(b.x * unit, b.y * unit, b.size * unit * (0.4 + left * 0.6), b.size * unit * (0.4 + left * 0.6), 0, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  if (banner) {
    const t = banner.age;
    const pop = t < 0.18 ? 0.4 + (t / 0.18) * 0.85 : Math.max(1, 1.25 - (t - 0.18) * 2);
    c.globalAlpha = t > 0.75 ? Math.max(0, (1 - t) * 4) : 1;
    c.font = `900 ${1.7 * pop * unit}px sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 0.34 * unit;
    c.strokeStyle = '#fff';
    c.strokeText(banner.text, 7.5 * unit, 5.2 * unit);
    c.fillStyle = banner.color;
    c.fillText(banner.text, 7.5 * unit, 5.2 * unit);
    c.globalAlpha = 1;
  }
}
