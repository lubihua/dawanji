// 地形、砖块、敌人用 Kenney 的 CC0 素材，道具图标用 Fluent Emoji（MIT），见 img/ 里的许可证。
// 补肾丸、蛋挞、乌云和台风是画布现画的，远景是 art/ 里的渲染图。不用 roundRect（iOS 16 才有）。
import { TILES, ENEMIES } from './atlas.js?v=163b589d3d';
import { ART, PIXEL } from './art-mode.js?v=163b589d3d';
import { blocky } from './pixel-canvas.js?v=163b589d3d';

const INK = '#35303f';

const grad = (c, y0, y1, ...colors) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
};

function paint(c, fill, stroke, width = 1.2) {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.lineJoin = 'round'; c.stroke(); }
}

function box(c, x, y, w, h, r, fill, stroke, width) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  paint(c, fill, stroke, width);
}

function oval(c, x, y, rx, ry, fill, stroke, turn = 0, width) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  paint(c, fill, stroke, width);
}

// path 里用 ['M',x,y] ['L',x,y] ['Q',..] ['C',..] 描述形状
function shape(c, path, fill, stroke, width) {
  const op = { M: 'moveTo', L: 'lineTo', Q: 'quadraticCurveTo', C: 'bezierCurveTo' };
  c.beginPath();
  for (const [kind, ...args] of path) c[op[kind]](...args);
  c.closePath();
  paint(c, fill, stroke, width);
}

function line(c, points, color, width = 2) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

const shine = (c, x, y, rx, ry, turn = -0.6) => oval(c, x, y, rx, ry, '#ffffffaa', null, turn);

function eyes(c, x, y, gap, size = 3.4) {
  for (const side of [-gap, gap]) {
    oval(c, x + side, y, size, size * 1.15, '#fff', INK, 0, 0.8);
    oval(c, x + side, y + 0.6, size * 0.55, size * 0.65, '#1c1014');
    oval(c, x + side - size * 0.2, y - size * 0.1, size * 0.2, size * 0.2, '#fff');
  }
}

// ---- 道具和敌人：32×32，外面套一圈白色贴纸边，和角色的风格一致 ----
const STICKERS = {
  pill(c) {
    box(c, 10, 1.5, 12, 7.5, 2, grad(c, 1, 9, '#f0574c', '#a3201a'), INK);
    box(c, 6, 8, 20, 23.5, 6, grad(c, 8, 31, '#a86a32', '#5e3413'), INK);
    box(c, 8, 13, 16, 14, 2, '#fff5da', '#c9a24a', 0.8);
    c.fillStyle = '#b01e18'; c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('补肾', 16, 17.5);
    c.fillText('丸', 16, 23.5);
    shine(c, 9, 16, 1.1, 6, 0);
  },
  tart(c) {
    shape(c, [['M', 4, 14], ['L', 28, 14], ['L', 23.5, 27], ['L', 8.5, 27]], grad(c, 14, 27, '#f1b65c', '#bd7622'), INK);
    for (let x = 9.5; x <= 23; x += 4.5) line(c, [[x - 0.6, 18], [x, 25]], '#a5661c', 1.1);
    oval(c, 16, 13.5, 13, 6, grad(c, 8, 20, '#ffd27a', '#d99434'), INK);
    oval(c, 16, 13.5, 10, 4.2, grad(c, 9, 18, '#fff27a', '#ffc414'));
    oval(c, 19, 14.5, 2.6, 1.2, '#d9801c99', null, 0.2);
    shine(c, 11.5, 12, 3, 1.1, -0.2);
  },
  cloud(c) {
    for (const [x, y, r] of [[9, 17, 8], [17, 12, 10], [24, 18, 7.5]]) oval(c, x, y, r, r, '#8d98ad', INK);
    box(c, 3, 16, 27, 10, 5, '#8d98ad');
    for (const [x, y, r] of [[9, 17, 7], [17, 13, 8.5], [23, 18, 6]]) oval(c, x, y - 1, r - 1.5, r - 2, '#a9b4c8');
    eyes(c, 16, 19, 4.6, 2.6);
    line(c, [[8, 15], [14, 17]], INK, 1.5);
    line(c, [[24, 15], [18, 17]], INK, 1.5);
    line(c, [[13, 25], [16, 23.5], [19, 25]], INK, 1.3);
  },
  boss(c) {
    oval(c, 16, 17, 15, 12.5, grad(c, 4, 30, '#8a7fc4', '#3d3468'), INK);
    for (const [r, t] of [[13, 0.2], [10, 2.3], [7, 4.4]]) {
      c.beginPath(); c.ellipse(16, 17, r + 1, r * 0.75, 0, t, t + 2.6);
      c.strokeStyle = '#c9c0f5'; c.lineWidth = 1.4; c.stroke();
    }
    eyes(c, 16, 15, 5, 3.6);
    line(c, [[7, 9], [13.5, 12]], '#ffd23a', 2);
    line(c, [[25, 9], [18.5, 12]], '#ffd23a', 2);
    shape(c, [['M', 10, 21], ['Q', 16, 28, 22, 21], ['Q', 16, 23.5, 10, 21]], '#2a0f1c', INK, 0.8);
    for (const x of [13, 19]) shape(c, [['M', x - 1.2, 22], ['L', x, 24.2], ['L', x + 1.2, 22]], '#fff');
    shape(c, [['M', 24, 25], ['L', 30, 24], ['L', 27, 28], ['L', 31, 28], ['L', 23, 33], ['L', 25, 29], ['L', 22, 29]], '#ffd23a', INK, 0.8);
  },
  drop(c) {
    shape(c, [['M', 16, 2], ['Q', 27, 20, 25, 23], ['C', 23, 33, 9, 33, 7, 23], ['Q', 5, 20, 16, 2]], grad(c, 2, 30, '#bfe9ff', '#2f86d8'), '#1c5a96', 1.5);
    shine(c, 12, 22, 2, 4, 0.3);
  },
};

// 给透明图加一圈白色贴纸边，让道具和敌人从背景里跳出来
function outline(source, radius) {
  const white = document.createElement('canvas');
  white.width = source.width;
  white.height = source.height;
  const w = white.getContext('2d');
  w.drawImage(source, 0, 0);
  w.globalCompositeOperation = 'source-in';
  w.fillStyle = '#fff';
  w.fillRect(0, 0, white.width, white.height);
  const out = document.createElement('canvas');
  out.width = source.width + radius * 2;
  out.height = source.height + radius * 2;
  const o = out.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    o.drawImage(white, radius + Math.cos(a) * radius, radius + Math.sin(a) * radius);
  }
  o.drawImage(source, radius, radius);
  return out;
}


const ITEM_ICONS = ['burger', 'fries', 'cola', 'potato', 'snail'];
const IMAGES = ['tiles', 'enemies', ...ITEM_ICONS];
const images = {};
export let ready = false;
Promise.all(IMAGES.map((name) => new Promise((done) => {
  const image = new Image();
  image.onload = image.onerror = done;
  image.src = `${ART}img/${name}.png?v=163b589d3d`;
  images[name] = image;
}))).then(() => { ready = true; });

const cache = new Map();
function make(key, width, height, draw) {
  let canvas = cache.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'));
    // 现画的道具和砖块字压成像素块（图集和背景图本身已经是像素版）
    if (PIXEL && /^(sticker|lucky)/.test(key)) canvas = blocky(canvas, 4);
    cache.set(key, canvas);
  }
  return canvas;
}

// 从图集里单独切出来，缩放时才不会带到旁边的图
function cut(sheet, atlas, name) {
  const [x, y, w, h] = atlas[name];
  return make(`${sheet}:${name}`, w, h, (c) => c.drawImage(images[sheet], x, y, w, h, 0, 0, w, h));
}
export const tile = (name) => cut('tiles', TILES, name);
export const enemy = (name) => cut('enemies', ENEMIES, name);

/** 带“福”字的问号砖。 */
export const luckyBlock = () => make('lucky', 64, 64, (c) => {
  c.drawImage(tile('block_yellow'), 0, 0);
  c.font = 'bold 34px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = 7;
  c.strokeStyle = '#35303f';
  c.strokeText('福', 32, 34);
  c.fillStyle = '#fff';
  c.fillText('福', 32, 34);
});

/** 道具、乌云和台风：正方形，带白色贴纸边。 */
export function sticker(name) {
  const size = name === 'boss' ? 288 : 144;
  return make(`sticker:${name}`, size, size, (c) => {
    const inner = document.createElement('canvas');
    inner.width = inner.height = size - 12;
    const i = inner.getContext('2d');
    if (ITEM_ICONS.includes(name)) {
      i.imageSmoothingQuality = 'high';
      i.drawImage(images[name], 4, 4, size - 20, size - 20);
    } else {
      i.translate(2, 2);
      i.scale((size - 16) / 32, (size - 16) / 32);
      STICKERS[name](i);
    }
    c.drawImage(outline(inner, 6), 0, 0);
  });
}

// ---- 背景：天色、云、城市地标、近处的树和房子，三层视差 ----
// 后三层是 tools/bg.py 在 Blender 里渲染的图，可以左右无缝平铺，地面线对着游戏里的 y=320。

// sky 是从上到下两种天色；下面那种要和 tools/pack.py 里的 HAZE 一致。orb 是太阳或月亮：[颜色, 光晕]
const SCENES = {
  guangzhou: { sky: ['#8cc8fa', '#d9f1ff'], orb: ['#fff3c4', '255, 220, 150'] },
  zhuhai: { sky: ['#72c6f4', '#e0f6ff'], orb: ['#fff6cc', '255, 230, 160'] },
  foshan: { sky: ['#ffbd8a', '#ffe6c4'], orb: ['#fff0c0', '255, 170, 90'] },
  shenzhen: { sky: ['#141a48', '#4a3f80'], cloud: 0.16, stars: true, orb: ['#f4f2ff', '170, 180, 255'] },
  typhoon: { sky: ['#565f7a', '#8c95ab'], cloud: 0.4 },
  dongguan: { sky: ['#9ed0f8', '#e8f6ff'], orb: ['#fff3c4', '255, 220, 150'] },
  huizhou: { sky: ['#93d8e0', '#e0f8ee'], orb: ['#fffbe0', '255, 235, 170'] },
  macau: { sky: ['#2c2460', '#7a4a88'], cloud: 0.2, stars: true, orb: ['#fff0e0', '255, 160, 190'] },
  hongkong: { sky: ['#121e44', '#5a4a80'], cloud: 0.16, stars: true, orb: ['#f4f2ff', '150, 180, 255'] },
  finale: { sky: ['#f57f86', '#ffc4a0'], cloud: 0.6, orb: ['#fff0c0', '255, 190, 110'] },
};

// 远景图用到哪个场景才下载；1 游戏单位在图里是 2 像素
const layers = new Map();
function layer(name) {
  let image = layers.get(name);
  if (!image) {
    image = new Image();
    image.src = `${ART}art/${name}.webp?v=163b589d3d`;
    layers.set(name, image);
  }
  return image.complete && image.naturalWidth ? image : null;
}

/** 选关时先下载这一关的远景，进去就不会一层层冒出来。 */
export function preloadScene(theme) {
  for (const name of ['clouds', `${theme}-far`, `${theme}-near`]) layer(name);
}

/** scale 是画布像素与游戏单位的比例。 */
export function background(c, theme, camera, width, scale) {
  const scene = SCENES[theme];
  c.fillStyle = grad(c, 0, 300, ...scene.sky);
  c.fillRect(0, -600, width, 1600); // 画面可能比地图高
  if (scene.orb) {
    const [color, glow] = scene.orb;
    const x = width * 0.76;
    const halo = c.createRadialGradient(x, 74, 14, x, 74, 130);
    halo.addColorStop(0, `rgba(${glow}, 0.55)`);
    halo.addColorStop(1, `rgba(${glow}, 0)`);
    c.fillStyle = halo;
    c.fillRect(x - 130, -56, 260, 260);
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, 74, 22, 0, Math.PI * 2);
    c.fill();
  }
  if (scene.stars) {
    c.fillStyle = '#ffffffcc';
    for (let i = 0; i < 40; i++) c.fillRect((i * 97) % Math.ceil(width), 44 + ((i * 53) % 110), 1.6, 1.6);
  }
  const repeat = (name, speed, y) => {
    const image = layer(name);
    if (!image) return;
    const w = image.naturalWidth / 2;
    const h = image.naturalHeight / 2;
    // 先缩到屏幕用的大小存起来，每帧直接贴
    const k = Math.min(2, scale);
    const small = make(`bg:${name}:${k}`, Math.round(w * k), Math.round(h * k), (o) => {
      o.imageSmoothingEnabled = !PIXEL;
      o.imageSmoothingQuality = 'high';
      o.drawImage(image, 0, 0, o.canvas.width, o.canvas.height);
    });
    for (let x = -((camera * speed) % w); x < width; x += w) c.drawImage(small, x, y, w + 0.5, h);
  };
  c.globalAlpha = scene.cloud || 1;
  repeat('clouds', 0.08, 30);
  c.globalAlpha = 1;
  repeat(`${theme}-far`, 0.2, 0);
  repeat(`${theme}-near`, 0.45, 160);
}

/** 丢掉缓存的画面（像素字体下载完后重画）。 */
export function forget() {
  cache.clear();
}
