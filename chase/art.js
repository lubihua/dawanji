import { ART, PIXEL } from './art-mode.js?v=c6e8fba8ad';
import { blocky } from './pixel-canvas.js?v=c6e8fba8ad';
// 补肾丸和老鹰用画布现画；汉堡、可乐、螺蛳粉用 Fluent Emoji（MIT）。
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

// 画在 32×32 里
const DRAW = {
  pill(c) {
    path(c, [['M', 10, 2], ['L', 22, 2], ['L', 22, 9], ['L', 10, 9]]); paint(c, '#d8362c');
    path(c, [['M', 6, 12], ['Q', 6, 8, 11, 8], ['L', 21, 8], ['Q', 26, 8, 26, 12], ['L', 26, 27], ['Q', 26, 31, 22, 31], ['L', 10, 31], ['Q', 6, 31, 6, 27]]); paint(c, '#8a4f24');
    path(c, [['M', 8, 13], ['L', 24, 13], ['L', 24, 27], ['L', 8, 27]]); paint(c, '#fff5da', '#c9a24a', 1);
    c.fillStyle = '#b01e18'; c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('补肾', 16, 17.5); c.fillText('丸', 16, 23.5);
  },
};

const images = {};
for (const name of ['burger', 'cola', 'snail']) {
  images[name] = new Image();
  images[name].src = `${ART}img/${name}.png?v=c6e8fba8ad`;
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

/** 一只翅膀（右侧），根部在原点。lift 是扇翅角度。 */
function wing(c, lift, tuck) {
  c.save();
  c.translate(12, -4);
  c.rotate(lift);
  c.scale(1 - tuck * 0.35, 1);
  // 外层飞羽：一根根分开的羽尖
  path(c, [['M', 0, -6], ['C', 16, -30, 40, -34, 58, -24], ['Q', 52, -19, 45, -18], ['Q', 56, -15, 57, -8], ['Q', 47, -7, 40, -9], ['Q', 49, -3, 47, 4], ['Q', 38, 3, 32, -1], ['Q', 37, 7, 33, 12], ['Q', 24, 10, 20, 6], ['Q', 14, 14, 0, 10]]);
  const g = c.createLinearGradient(0, -20, 58, 0);
  g.addColorStop(0, '#8a4b22');
  g.addColorStop(1, '#4a2814');
  paint(c, g, INK, 2.6);
  // 内层覆羽
  path(c, [['M', 1, -6], ['C', 13, -24, 30, -27, 42, -22], ['Q', 36, -15, 31, -16], ['Q', 33, -9, 26, -9], ['Q', 25, -1, 16, -2], ['Q', 12, 6, 1, 6]]);
  c.fillStyle = '#b86a30';
  c.fill();
  c.strokeStyle = '#e59a55';
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(6, -10);
  c.quadraticCurveTo(20, -24, 38, -22);
  c.stroke();
  c.restore();
}

/** 正面扑过来的卡通老鹰。beat 扇翅相位（-1~1），mood: calm | angry | dizzy。总宽约 140。 */
export function eagle(c, beat, mood, tuck = 0) {
  c.lineJoin = 'round';
  const lift = beat * 0.32 - tuck * 0.75;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    wing(c, lift, tuck);
    c.restore();
  }
  // 尾羽
  path(c, [['M', -9, 12], ['L', -15, 34], ['Q', -9, 31, -6, 37], ['Q', 0, 32, 6, 37], ['Q', 9, 31, 15, 34], ['L', 9, 12]]);
  paint(c, '#5a3118', INK, 2.4);
  // 爪子
  c.lineCap = 'round';
  for (const x of [-9, 9]) {
    for (const [width, color] of [[6, INK], [3, '#ffb81f']]) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.beginPath();
      for (const dx of [-5, 0, 5]) { c.moveTo(x, 22); c.lineTo(x + dx, 31 + (tuck ? 4 : 0) - Math.abs(dx) * 0.3); }
      c.stroke();
    }
  }
  // 身子和胸毛
  const body = c.createRadialGradient(-5, -2, 3, 0, 6, 26);
  body.addColorStop(0, '#a9602c');
  body.addColorStop(1, '#6b3818');
  oval(c, 0, 8, 19, 21); paint(c, body, INK, 2.8);
  path(c, [['M', -11, 3], ['Q', -13, 18, -6, 17], ['Q', -5, 25, 0, 22], ['Q', 5, 25, 6, 17], ['Q', 13, 18, 11, 3]]);
  c.fillStyle = '#e9b56a';
  c.fill();
  // 白头：脖子一圈尖毛，头顶两撮翘毛
  path(c, [['M', -17, -14], ['C', -20, -34, -8, -38, -4, -36], ['L', -7, -44], ['L', 1, -37], ['L', 7, -43], ['L', 7, -35], ['C', 19, -31, 20, -22, 17, -13], ['L', 21, -6], ['L', 13, -6], ['L', 13, 2], ['L', 6, -2], ['L', 0, 6], ['L', -6, -2], ['L', -13, 2], ['L', -13, -6], ['L', -21, -6]]);
  const head = c.createLinearGradient(0, -38, 0, 4);
  head.addColorStop(0, '#ffffff');
  head.addColorStop(1, '#e6dccd');
  paint(c, head, INK, 2.6);
  // 眼睛
  for (const side of [-1, 1]) {
    const x = side * 8;
    if (mood === 'dizzy') {
      c.strokeStyle = INK;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(x - 4, -24); c.lineTo(x + 4, -16);
      c.moveTo(x + 4, -24); c.lineTo(x - 4, -16);
      c.stroke();
      continue;
    }
    oval(c, x, -19, 6, 6.5); paint(c, mood === 'angry' ? '#ffe14a' : '#ffffff', INK, 2);
    oval(c, x - side * 1.6, -18, 3, 3.4); c.fillStyle = mood === 'angry' ? '#c4161c' : INK; c.fill();
    oval(c, x - side * 2.6, -19.6, 1.1, 1.1); c.fillStyle = '#fff'; c.fill();
    // 倒八字眉
    path(c, [['M', side * 17, -31], ['L', side * 2, -24], ['L', side * 2, -20], ['L', side * 16, -25]]);
    paint(c, '#5a3118', INK, 1.6);
  }
  // 钩嘴
  if (mood === 'angry') {
    path(c, [['M', -6, -6], ['Q', 0, 9, 6, -6]]);
    paint(c, '#e8392f', INK, 2);
  }
  path(c, [['M', -8, -13], ['Q', 0, -18, 8, -13], ['Q', 9, -6, 3, -3], ['Q', 2, 3, -1, 4], ['Q', 0, -1, -3, -3], ['Q', -9, -6, -8, -13]]);
  const beak = c.createLinearGradient(0, -16, 0, 4);
  beak.addColorStop(0, '#ffd84a');
  beak.addColorStop(1, '#f08c00');
  paint(c, beak, INK, 2.2);
  oval(c, -3.5, -11.5, 1, 1.4); c.fillStyle = INK; c.fill();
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
