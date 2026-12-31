// 蛋挞和补肾丸用画布现画（32×32）；汉堡、可乐、番薯用 Fluent Emoji（MIT）。
import { ART, PIXEL } from './art-mode.js?v=4feeed991d';
import { blocky } from './pixel-canvas.js?v=4feeed991d';

const INK = '#35303f';

function paint(c, fill, stroke = INK, width = 1.6) {
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = width;
  c.strokeStyle = stroke;
  c.lineJoin = 'round';
  c.stroke();
}
function shape(c, points) {
  c.beginPath();
  points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
  c.closePath();
}

const DRAW = {
  tart(c) {
    shape(c, [[3, 13], [29, 13], [24, 28], [8, 28]]);
    paint(c, '#d98a32');
    for (const x of [10, 16, 22]) { c.beginPath(); c.moveTo(x, 17); c.lineTo(x, 26); c.strokeStyle = '#a9641c'; c.lineWidth = 1.4; c.stroke(); }
    c.beginPath(); c.ellipse(16, 13, 13, 6, 0, 0, Math.PI * 2); paint(c, '#f4b54a');
    c.beginPath(); c.ellipse(16, 13, 9.5, 3.8, 0, 0, Math.PI * 2); paint(c, '#ffe14a', '#e0a21a', 1);
  },
  pill(c) {
    shape(c, [[10, 2], [22, 2], [22, 9], [10, 9]]); paint(c, '#d8362c');
    shape(c, [[6, 9], [26, 9], [26, 31], [6, 31]]); paint(c, '#8a4f24');
    shape(c, [[8, 13], [24, 13], [24, 27], [8, 27]]); paint(c, '#fff5da', '#c9a24a', 1);
    c.fillStyle = '#b01e18'; c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('补肾', 16, 17.5); c.fillText('丸', 16, 23.5);
  },
};

const images = {};
for (const name of ['burger', 'cola', 'potato']) {
  images[name] = new Image();
  images[name].src = `${ART}img/${name}.png?v=4feeed991d`;
}

const cache = {};
/** 返回能直接 drawImage 的图。 */
export function icon(name) {
  if (images[name]) return images[name];
  if (!cache[name]) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const c = canvas.getContext('2d');
    c.scale(3, 3);
    DRAW[name](c);
    cache[name] = PIXEL ? blocky(canvas, 3) : canvas;
  }
  return cache[name];
}

/** 把图缩到指定高度并缓存。一步缩太多会有锯齿，所以每次最多缩一半。 */
const scaled = new Map();
export function sprite(image, size) {
  const full = image.naturalHeight || image.height;
  if (!full) return null;
  const want = Math.max(1, Math.round(size));
  const key = `${image.src}|${want}`;
  if (!scaled.has(key)) {
    let from = image;
    let w = image.naturalWidth || image.width;
    let h = full;
    do {
      const next = Math.max(want, Math.ceil(h / 2));
      w = Math.max(1, Math.round((w * next) / h));
      h = next;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const c = canvas.getContext('2d');
      c.imageSmoothingQuality = 'high';
      c.drawImage(from, 0, 0, w, h);
      from = canvas;
    } while (h > want);
    scaled.set(key, from);
  }
  return scaled.get(key);
}
