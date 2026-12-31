// 地形、砖块、敌人、远景用 Kenney 的 CC0 素材，道具图标用 Fluent Emoji（MIT），见 img/ 里的许可证。
// 补肾丸、蛋挞、乌云、台风和城市地标是画布现画的。不用 roundRect（iOS 16 才有）。
import { TILES, ENEMIES } from './atlas.js?v=8cb576415d';
import { ART, PIXEL } from './art-mode.js';
import { blocky } from './pixel-canvas.js';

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
const IMAGES = ['tiles', 'enemies', 'bg_clouds', 'bg_color_hills', 'bg_color_trees', 'bg_color_desert', ...ITEM_ICONS];
const images = {};
export let ready = false;
Promise.all(IMAGES.map((name) => new Promise((done) => {
  const image = new Image();
  image.onload = image.onerror = done;
  image.src = `${ART}img/${name}.png?v=8cb576415d`;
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

// ---- 背景：天空、云、城市地标剪影、近处的山，三层视差 ----

function poly(c, points) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}
function dome(c, x, y, rx, ry) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, Math.PI, 0);
  c.fill();
}
function towers(c, list) {
  for (const [x, w, top] of list) c.fillRect(x, top, w, 320 - top);
}

// 地标都是单色剪影，坐标以地面 y=320 为底，横向每 640 重复一次
const LANDMARKS = {
  guangzhou(c) {
    // 广州塔
    c.beginPath();
    c.moveTo(140, 320); c.quadraticCurveTo(178, 205, 150, 90); c.lineTo(186, 90); c.quadraticCurveTo(158, 205, 196, 320);
    c.fill();
    c.fillRect(166, 48, 4, 44);
    towers(c, [[20, 40, 220], [68, 30, 190], [300, 46, 205], [354, 28, 240]]);
    // 早茶楼的飞檐
    for (const [x, y, w] of [[470, 210, 96], [482, 178, 72]]) {
      poly(c, [[x - 16, y - 8], [x + 8, y + 4], [x + w / 2, y - 18], [x + w - 8, y + 4], [x + w + 16, y - 8], [x + w, y + 12], [x, y + 12]]);
      c.fillRect(x + 10, y + 10, w - 20, 320 - y);
    }
  },
  zhuhai(c) {
    // 日月贝大剧院
    for (const [x, rx, ry] of [[190, 62, 130], [290, 44, 90]]) dome(c, x, 300, rx, ry);
    c.fillRect(110, 296, 250, 24);
    // 渔女高举珍珠
    c.beginPath(); c.arc(500, 150, 11, 0, 7); c.fill();
    c.beginPath(); c.arc(500, 188, 12, 0, 7); c.fill();
    poly(c, [[490, 198], [510, 198], [530, 290], [470, 290]]);
    poly(c, [[492, 204], [482, 178], [494, 158], [500, 162], [492, 180], [500, 200]]);
    poly(c, [[508, 204], [520, 178], [508, 158], [502, 162], [510, 180], [500, 200]]);
    dome(c, 500, 320, 70, 36);
  },
  foshan(c) {
    // 塔
    for (let i = 0; i < 5; i++) {
      const w = 76 - i * 10;
      const y = 270 - i * 34;
      c.fillRect(120 - w / 2, y, w, 34);
      poly(c, [[120 - w / 2 - 16, y - 4], [120 - w / 2, y + 8], [120 + w / 2, y + 8], [120 + w / 2 + 16, y - 4], [120, y - 16]]);
    }
    c.fillRect(20, 290, 600, 30);
    // 镬耳屋
    for (const x of [260, 380, 500]) {
      c.fillRect(x, 244, 96, 76);
      for (const sx of [x, x + 72]) { c.fillRect(sx, 222, 24, 24); dome(c, sx + 12, 224, 16, 18); }
    }
  },
  shenzhen(c) {
    poly(c, [[190, 320], [204, 110], [222, 56], [240, 110], [254, 320]]);
    c.fillRect(220, 30, 4, 30);
    towers(c, [[20, 56, 190], [86, 42, 150], [138, 40, 220], [290, 60, 180], [360, 34, 130], [404, 70, 215], [500, 50, 165], [562, 60, 205]]);
    c.fillStyle = '#ffe08a';
    for (const [x, w, top] of [[20, 56, 190], [86, 42, 150], [290, 60, 180], [360, 34, 130], [500, 50, 165], [562, 60, 205]]) {
      for (let wx = x + 7; wx < x + w - 8; wx += 14) for (let wy = top + 12; wy < 290; wy += 17) if ((wx * 7 + wy * 3) % 5 < 2) c.fillRect(wx, wy, 6, 8);
    }
  },
  dongguan(c) {
    // 厂房锯齿顶、烟囱，和篮球中心
    for (const x of [20, 130]) {
      c.fillRect(x, 250, 100, 70);
      for (let i = 0; i < 4; i++) poly(c, [[x + i * 25, 250], [x + i * 25, 226], [x + i * 25 + 25, 250]]);
    }
    towers(c, [[232, 14, 150], [256, 14, 180], [560, 40, 220]]);
    dome(c, 420, 268, 110, 74);
    c.fillRect(310, 264, 220, 56);
    c.beginPath(); c.arc(420, 130, 28, 0, 7); c.fill();
  },
  huizhou(c) {
    // 远山、西湖的塔和拱桥
    for (const [x, rx, ry] of [[90, 130, 90], [520, 150, 110], [320, 110, 60]]) dome(c, x, 320, rx, ry);
    for (let i = 0; i < 6; i++) {
      const w = 48 - i * 5;
      const y = 226 - i * 24;
      c.fillRect(220 - w / 2, y, w, 24);
      poly(c, [[220 - w / 2 - 12, y], [220 + w / 2 + 12, y], [220, y - 10]]);
    }
    c.fillRect(218, 80, 4, 30);
    for (const x of [380, 430, 480]) dome(c, x, 300, 30, 34);
  },
  macau(c) {
    // 大三巴牌坊
    for (const [x, y, w] of [[240, 220, 160], [256, 170, 128], [278, 126, 84]]) {
      c.fillRect(x, y, w, 8);
      for (let px = x + 6; px < x + w - 8; px += (w - 20) / 4) c.fillRect(px, y + 8, 8, 320 - y);
    }
    poly(c, [[280, 126], [320, 88], [360, 126]]);
    c.fillRect(318, 68, 4, 24);
    c.fillRect(310, 76, 20, 4);
    // 旅游塔
    c.fillRect(526, 110, 8, 210);
    dome(c, 530, 138, 26, 22);
    c.fillRect(504, 136, 52, 12);
    c.fillRect(528, 60, 4, 56);
    towers(c, [[30, 50, 220], [96, 62, 250], [170, 40, 196]]);
  },
  hongkong(c) {
    towers(c, [[10, 40, 170], [58, 30, 210], [96, 46, 130], [150, 34, 190], [330, 44, 160], [382, 36, 100], [426, 50, 200], [530, 34, 150], [574, 52, 195]]);
    // 中银大厦那样的斜切高楼
    poly(c, [[216, 320], [216, 140], [244, 74], [244, 120], [276, 150], [276, 320]]);
    c.fillRect(243, 36, 3, 42);
    // 天星小轮
    poly(c, [[466, 292], [520, 292], [506, 312], [478, 312]]);
    c.fillRect(478, 276, 30, 16);
    c.fillStyle = '#ffd86b';
    for (const [x, w, top] of [[10, 40, 170], [96, 46, 130], [330, 44, 160], [382, 36, 100], [426, 50, 200], [530, 34, 150]]) {
      for (let wx = x + 6; wx < x + w - 7; wx += 12) for (let wy = top + 10; wy < 280; wy += 16) if ((wx * 5 + wy * 3) % 7 < 3) c.fillRect(wx, wy, 5, 7);
    }
  },
  finale(c) {
    // 体育场、广州塔和烟花
    dome(c, 320, 300, 170, 70);
    for (let x = 160; x <= 480; x += 32) c.fillRect(x, 244, 6, 60);
    c.fillRect(150, 300, 340, 20);
    c.beginPath();
    c.moveTo(60, 320); c.quadraticCurveTo(90, 215, 66, 110); c.lineTo(98, 110); c.quadraticCurveTo(74, 215, 108, 320);
    c.fill();
    c.fillRect(80, 66, 4, 46);
    towers(c, [[530, 36, 180], [576, 44, 220]]);
    for (const [x, y, r] of [[190, 110, 34], [430, 80, 42], [540, 120, 26]]) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, 3.5, 0, 7); c.fill();
        c.beginPath(); c.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 2.5, 0, 7); c.fill();
      }
    }
  },
  typhoon(c) {
    // 会场穹顶和两边的楼
    dome(c, 320, 290, 130, 90);
    c.fillRect(190, 286, 260, 34);
    c.fillRect(318, 170, 4, 36);
    towers(c, [[30, 54, 210], [100, 40, 240], [500, 48, 195], [566, 50, 235]]);
  },
};

const SCENES = {
  guangzhou: { sky: '#c3e3ff', mark: '#9fcbf0', hills: 'bg_color_trees', tint: '#c3e3ff55' },
  zhuhai: { sky: '#b5e8ff', mark: '#7fc4ec', hills: 'bg_color_hills', tint: '#b5e8ff55' },
  foshan: { sky: '#ffdcb0', mark: '#f0ae86', hills: 'bg_color_desert', tint: '#ffdcb066' },
  shenzhen: { sky: '#232a63', mark: '#3c4690', hills: 'bg_color_hills', tint: '#141a50c4', cloud: '#232a63cc', stars: true },
  typhoon: { sky: '#737d96', mark: '#454d66', hills: 'bg_color_trees', tint: '#343c5890', cloud: '#4a526cb0' },
  dongguan: { sky: '#d5ecff', mark: '#a3c2e6', hills: 'bg_color_hills', tint: '#d5ecff55' },
  huizhou: { sky: '#c4f0ea', mark: '#8fd3cc', hills: 'bg_color_trees', tint: '#c4f0ea55' },
  macau: { sky: '#4b3a78', mark: '#7a60a8', hills: 'bg_color_desert', tint: '#3c2a68b0', cloud: '#4b3a78b0', stars: true },
  hongkong: { sky: '#1b2b52', mark: '#35508a', hills: 'bg_color_hills', tint: '#0f1c44cc', cloud: '#1b2b52cc', stars: true },
  finale: { sky: '#ff9e7a', mark: '#c9648a', hills: 'bg_color_trees', tint: '#ff7a7a3a', cloud: '#ff9e7a55' },
};

const tinted = (name, color) => make(`tint:${name}:${color}`, 512, 512, (c) => {
  c.drawImage(images[name], 0, 0);
  if (!color) return;
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = color;
  c.fillRect(0, 0, 512, 512);
});

let baked = {};
function landmarks(theme, scale) {
  if (baked.theme !== theme || baked.scale !== scale) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(640 * scale);
    canvas.height = Math.ceil(300 * scale);
    const c = canvas.getContext('2d');
    c.scale(canvas.width / 640, canvas.height / 300);
    c.translate(0, -20);
    c.fillStyle = SCENES[theme].mark;
    LANDMARKS[theme](c);
    baked = { theme, scale, canvas: PIXEL ? blocky(canvas, 4) : canvas };
  }
  return baked.canvas;
}

/** scale 是画布像素与游戏单位的比例。 */
export function background(c, theme, camera, width, scale) {
  const scene = SCENES[theme];
  c.fillStyle = scene.sky;
  c.fillRect(0, -600, width, 1600); // 画面可能比地图高
  if (scene.stars) {
    c.fillStyle = '#ffffffcc';
    for (let i = 0; i < 40; i++) c.fillRect((i * 97) % Math.ceil(width), 44 + ((i * 53) % 110), 1.6, 1.6);
  }
  const repeat = (image, speed, period, y, height) => {
    for (let x = -((camera * speed) % period); x < width; x += period) c.drawImage(image, x, y, period + 0.5, height);
  };
  // 图没下载完就先只画天空：这时去染色会把空白图缓存下来，云和山就再也不出现了
  if (!ready) return;
  repeat(tinted('bg_clouds', scene.cloud), 0.08, 320, -40, 320);
  repeat(landmarks(theme, scale), 0.2, 640, 20, 300);
  repeat(tinted(scene.hills, scene.tint), 0.45, 256, 138, 256);
}

/** 丢掉缓存的画面（像素字体下载完后重画）。 */
export function forget() {
  cache.clear();
  baked = {};
}
