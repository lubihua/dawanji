import { ART, PIXEL } from './art-mode.js?v=a6fbef1cfc';
import { blocky } from './pixel-canvas.js?v=a6fbef1cfc';
// 蛋挞、补肾丸、垃圾袋用画布现画；汉堡、可乐、番薯、螺蛳粉用 Fluent Emoji（MIT）。
const INK = '#35303f';

function paint(c, fill, stroke = INK, width = 1.6) {
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = width;
  c.strokeStyle = stroke;
  c.lineJoin = 'round';
  c.stroke();
}
function path(c, ops) {
  const names = { M: 'moveTo', L: 'lineTo', Q: 'quadraticCurveTo', C: 'bezierCurveTo' };
  c.beginPath();
  for (const [op, ...args] of ops) c[names[op]](...args);
  c.closePath();
}
function oval(c, x, y, rx, ry) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

// 都画在 32×32 里
const DRAW = {
  tart(c) {
    // 杯身：上宽下窄，带竖纹
    path(c, [['M', 3.5, 14], ['L', 28.5, 14], ['Q', 26, 27, 23, 28.5], ['Q', 16, 31, 9, 28.5], ['Q', 6, 27, 3.5, 14]]); paint(c, '#e39b3c');
    c.strokeStyle = '#b86f1f'; c.lineWidth = 1.2; c.lineCap = 'round';
    for (const [x1, x2] of [[8, 10], [12, 13], [16, 16], [20, 19], [24, 22]]) { c.beginPath(); c.moveTo(x1, 21); c.lineTo(x2, 27); c.stroke(); }
    // 花边酥皮
    c.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const r = 1 + Math.abs(Math.sin(a * 7)) * 0.09;
      c[i ? 'lineTo' : 'moveTo'](16 + Math.cos(a) * 13 * r, 13.5 + Math.sin(a) * 7 * r);
    }
    paint(c, '#ffc45a', INK, 1.4);
    oval(c, 16, 13.5, 10, 5); paint(c, '#ffd92e', '#d98a10', 1);
    oval(c, 18, 14.5, 3.5, 1.6); c.fillStyle = '#e8961c99'; c.fill();
    oval(c, 11.5, 12, 3, 1.3); c.fillStyle = '#fffbe0'; c.fill();
  },
  pill(c) {
    path(c, [['M', 10, 2], ['L', 22, 2], ['L', 22, 9], ['L', 10, 9]]); paint(c, '#d8362c');
    path(c, [['M', 6, 12], ['Q', 6, 8, 11, 8], ['L', 21, 8], ['Q', 26, 8, 26, 12], ['L', 26, 27], ['Q', 26, 31, 22, 31], ['L', 10, 31], ['Q', 6, 31, 6, 27]]); paint(c, '#8a4f24');
    path(c, [['M', 8, 13], ['L', 24, 13], ['L', 24, 27], ['L', 8, 27]]); paint(c, '#fff5da', '#c9a24a', 1);
    c.fillStyle = '#b01e18'; c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('补肾', 16, 17.5); c.fillText('丸', 16, 23.5);
  },
  bag(c) {
    path(c, [['M', 10, 3], ['L', 16, 9], ['L', 22, 3], ['L', 19, 11], ['L', 13, 11]]); paint(c, '#4a5160');
    path(c, [['M', 12, 9], ['C', -2, 16, 0, 30, 16, 30], ['C', 32, 30, 34, 16, 20, 9]]); paint(c, '#59616e');
    path(c, [['M', 11, 8], ['L', 21, 8], ['L', 21, 11], ['L', 11, 11]]); paint(c, '#ff5a5f');
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(8, 18); c.quadraticCurveTo(9, 15, 12, 14); c.stroke();
  },
};

const images = {};
for (const name of ['burger', 'cola', 'potato', 'snail']) {
  images[name] = new Image();
  images[name].src = `${ART}img/${name}.png?v=a6fbef1cfc`;
}

const cache = {};
/** 返回能直接 drawImage 的图。 */
export function icon(name) {
  if (images[name]) return images[name];
  if (!cache[name]) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d');
    c.scale(4, 4);
    DRAW[name](c);
    cache[name] = PIXEL ? blocky(canvas, 4) : canvas;
  }
  return cache[name];
}

/** 把图缩到指定边长并缓存。一步缩太多会有锯齿，所以每次最多缩一半。 */
const scaled = new Map();
export function sprite(image, size) {
  const full = image.naturalWidth || image.width;
  if (!full) return null;
  const px = Math.max(1, Math.round(size));
  const key = `${image.src}|${px}`;
  if (!scaled.has(key)) {
    let from = image;
    let width = full;
    do {
      width = Math.max(px, Math.ceil(width / 2));
      const next = document.createElement('canvas');
      next.width = next.height = width;
      const c = next.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(from, 0, 0, width, width);
      from = next;
    } while (width > px);
    scaled.set(key, from);
  }
  return scaled.get(key);
}
