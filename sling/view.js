// 把游戏状态画到画布上。逻辑画面 1600×900，地面在 y=780；屏幕比例不同时左右或上方多露一点背景。
import { ART, PIXEL } from './art-mode.js?v=a6fbef1cfc';
import { ANCHOR, BIRDS, MAX_PULL, S, trajectory } from './game.js?v=a6fbef1cfc';
import { CITIES } from './levels.js?v=a6fbef1cfc';

const GROUND = 780;
const COLORS = { bamboo: ['#e6bd58', '#b98a2e', '#8a6420'], ice: ['#d8f4ff', '#8fd8f7', '#5fbde8'], stone: ['#b9bcc6', '#868a96', '#5d6170'], barrel: ['#d9261c', '#f5b921', '#7a1208'] };
const cache = new Map();
// 每座城市的环境光：角色和木块背光那面染上这个颜色，才像摆在同一个场景里（见 ART.md）
// sink 是背景往地面以下沉多少，dim 是背景压暗多少；clay 是黏土沙盘场景（飘云、薄雾、黏土地面），water 是有江有湖（游船、水光）
const SCENE = {
  gz: { shade: '112, 58, 132', key: '255, 196, 130', sink: 0.035, dim: 0.06, clay: true, water: true },
  fs: { shade: '120, 84, 60', key: '255, 236, 190', sink: 0.1, dim: 0.24 },
  hk: { shade: '48, 60, 150', key: '255, 170, 220', sink: 0.1, dim: 0.24 },
  mo: { shade: '120, 62, 90', key: '255, 200, 130', sink: 0.1, dim: 0.24 },
  sz: { shade: '74, 56, 140', key: '200, 220, 255', sink: 0.1, dim: 0.24 },
  zh: { shade: '74, 74, 150', key: '255, 206, 150', sink: 0.035, dim: 0.06, clay: true, water: true },
  dg: { shade: '110, 78, 110', key: '255, 214, 140', sink: 0.035, dim: 0.06, clay: true, water: true },
  hz: { shade: '86, 76, 140', key: '255, 206, 170', sink: 0.035, dim: 0.06, clay: true, water: true },
  zs: { shade: '80, 88, 140', key: '255, 224, 160', sink: 0.035, dim: 0.06, clay: true, water: true },
  jm: { shade: '112, 56, 122', key: '255, 184, 120', sink: 0.035, dim: 0.08, clay: true },
  zq: { shade: '70, 88, 136', key: '255, 214, 180', sink: 0.035, dim: 0.06, clay: true, water: true },
};
const groundArt = (city) => (SCENE[city].clay ? 'ground-gz' : 'ground');
const tinted = new Map();
/** 打上这座城市的光：左上暖、右下带环境色。像素版保持原色。 */
function lit(img, city) {
  if (PIXEL) return img;
  const id = `${city} ${img.src}`;
  let out = tinted.get(id);
  if (!out) {
    out = document.createElement('canvas');
    out.width = img.naturalWidth;
    out.height = img.naturalHeight;
    const c = out.getContext('2d');
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    const g = c.createLinearGradient(0, 0, out.width, out.height);
    g.addColorStop(0, `rgba(${SCENE[city].key}, 0.16)`);
    g.addColorStop(0.45, `rgba(${SCENE[city].key}, 0)`);
    g.addColorStop(1, `rgba(${SCENE[city].shade}, 0.36)`);
    c.fillStyle = g;
    c.fillRect(0, 0, out.width, out.height);
    tinted.set(id, out);
  }
  return out;
}
// 每只大湾鸡两只眼睛在头像里的位置和大小（占图片的比例），表情画在这上面
export const EYES = {
  '01': [[0.22, 0.62, 0.07], [0.77, 0.695, 0.068]],
  '02': [[0.3, 0.67, 0.085], [0.79, 0.44, 0.078]],
  '03': [[0.29, 0.57, 0.055], [0.7, 0.59, 0.052]],
  '04': [[0.19, 0.57, 0.07], [0.75, 0.7, 0.078]],
  '05': [[0.24, 0.475, 0.075], [0.795, 0.64, 0.07]],
  '06': [[0.255, 0.7, 0.068], [0.79, 0.54, 0.072]],
  '07': [[0.32, 0.46, 0.09], [0.755, 0.76, 0.068]],
  '08': [[0.21, 0.69, 0.082], [0.8, 0.66, 0.08]],
  '09': [[0.22, 0.645, 0.075], [0.81, 0.67, 0.072]],
  '10': [[0.17, 0.54, 0.078], [0.855, 0.57, 0.072]],
  '11': [[0.2, 0.54, 0.068], [0.76, 0.615, 0.07]],
  '12': [[0.28, 0.635, 0.068], [0.76, 0.745, 0.065]],
  '13': [[0.31, 0.69, 0.072], [0.83, 0.64, 0.062]],
  '14': [[0.19, 0.62, 0.065], [0.74, 0.62, 0.068]],
  '15': [[0.255, 0.65, 0.07], [0.81, 0.615, 0.066]],
  '16': [[0.25, 0.64, 0.065], [0.79, 0.48, 0.072]],
  '17': [[0.16, 0.53, 0.072], [0.71, 0.67, 0.088]],
  '18': [[0.175, 0.69, 0.055], [0.69, 0.525, 0.075]],
  '19': [[0.19, 0.655, 0.082], [0.74, 0.625, 0.085]],
  '20': [[0.18, 0.66, 0.068], [0.73, 0.52, 0.072]],
  '21': [[0.25, 0.47, 0.07], [0.74, 0.72, 0.072]],
  '22': [[0.23, 0.6, 0.07], [0.77, 0.69, 0.068]],
};
// 有本领的鸡挂个小牌，换了样子也认得出
export const BADGES = { dash: ['冲', '#ff6a2a'], split: ['分', '#2f9be8'], bomb: ['爆', '#d9182f'], heavy: ['胖', '#7a4fd0'] };
export const MOODS = ['', 'scared', 'hurt', 'laugh'];

export function image(path) {
  let img = cache.get(path);
  if (!img) {
    img = new Image();
    img.src = ART + path;
    cache.set(path, img);
  }
  return img;
}
const art = (name) => image(`art/${name}.webp?v=a6fbef1cfc`);
export const headPath = (n) => `heads/${n}.webp?v=a6fbef1cfc`;
const head = (n) => image(headPath(n));
const ready = (img) => img.complete && img.naturalWidth > 0;

/** 进关前把这一关要用的图下好。 */
export function preload(level, lineup) {
  const names = [groundArt(CITIES[level.city].id), 'sling-back', 'sling-front', `bg-${CITIES[level.city].id}`];
  for (const [shape, mat] of level.blocks) names.push(shape === 'barrel' ? 'barrel' : `${mat}-${shape}`);
  if (level.ledges) names.push('stone-beam');
  for (const [type] of level.foes) names.push(...MOODS.map((m) => (m ? `${type}-${m}` : type)));
  if (SCENE[CITIES[level.city].id].clay) names.push('cloud', 'boat');
  const list = [...new Set(names)].map(art).concat([...new Set([...lineup.map((b) => b.head), BIRDS.plain.head])].map(head));
  return Promise.all(list.map((img) => img.complete ? null : new Promise((done) => {
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  })));
}

export function createView(canvas) {
  const ctx = canvas.getContext('2d');
  const plate = document.createElement('canvas');
  let plateKey = '';
  let w = 0;
  let h = 0;
  let scale = 1;
  let ox = 0;
  let oy = 0;
  let ratio = 1;
  let bits = [];
  let texts = [];
  let booms = [];
  let trail = [];
  let shake = 0;
  let seed = 7;
  let clock = 0;
  let rings = [];
  let puffs = [];
  let bubbles = [];
  let flash = 0;
  let city = 'gz';
  let party = false;
  let laughUntil = 0;
  let moods = new Map(); // 姜丝的 id → { hp, hurt: 到什么时候, scared }
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

  function resize(width, height) {
    ratio = Math.min(2, window.devicePixelRatio || 1);
    w = width;
    h = height;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    fit();
  }

  // 镜头只取这一关用得到的那一段，两边空地裁掉，角色才看得清
  let from = 0;
  let to = 1600;
  function fit() {
    scale = Math.min(w / (to - from), h / 760); // 天空可以少露一点
    ox = (w - (from + to) * scale) / 2;
    oy = h - 900 * scale;
  }
  function frame(level) {
    const right = Math.max(...level.blocks.map((b) => b[2] + 90), ...level.foes.map((f) => f[1] + 60), ...(level.ledges || []).map((l) => l[0] + l[2] / 2));
    from = 40;
    to = Math.min(1600, Math.max(1320, right + 60));
    fit();
  }

  /** 画布上的点换成逻辑坐标。 */
  const toWorld = (x, y) => ({ x: (x - ox) / scale, y: (y - oy) / scale });

  function clear() {
    bits = []; texts = []; booms = []; trail = []; rings = []; puffs = []; bubbles = [];
    shake = 0; flash = 0; party = false; laughUntil = 0; moods = new Map();
  }

  /** 冒一句话。同一类的话还没消失就不重复冒。 */
  function say(kind, x, y, text, life = 1.3) {
    if (bubbles.length >= 2 || bubbles.some((b) => b.kind === kind)) return;
    bubbles.push({ kind, x, y, text, life, age: 0 });
  }
  function shout(text, x = 800, y = 300, size = 92) { texts.push({ x, y, text, life: 1.4, size }); }
  function celebrate() { party = true; }

  function smoke(x, y, count, spread, color = '#e9e2d8') {
    for (let i = 0; i < count; i++) puffs.push({ x: x + (random() - 0.5) * spread, y: y + (random() - 0.5) * spread * 0.4, vx: (random() - 0.5) * 120, vy: -30 - random() * 90, r: 12 + random() * 22, life: 0.5 + random() * 0.5, color });
  }
  const ring = (x, y, r, color = '#ffffff', width = 8) => rings.push({ x, y, r, color, width, t: 0 });

  function burst(x, y, colors, count, speed = 320, size = 12) {
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, spin: random() * 10 - 5, a, size: size * (0.5 + random()), life: 0.5 + random() * 0.5, color: colors[i % colors.length] });
    }
  }

  function event(e) {
    const x = e.x;
    const y = GROUND - (e.h || 0);
    if (e.type === 'break') {
      burst(x, y, COLORS[e.mat], 20, 360, 15);
      smoke(x, y, 4, e.w || 60, e.mat === 'ice' ? '#e6f8ff' : '#e9e2d8');
      ring(x, y, 70, COLORS[e.mat][0], 6);
      shake = Math.max(shake, e.mat === 'stone' ? 10 : 5);
    } else if (e.type === 'die') {
      burst(x, y, ['#efc25a', '#c98f2c', '#ffe680', '#ffffff'], 22, 380, 14);
      texts.push({ x, y: y - 30, text: `+${e.points}`, life: 1.1, size: e.foe === 'king' ? 72 : 46 });
      shake = Math.max(shake, e.foe === 'king' ? 18 : 6);
      // 炸开一把姜丝和几颗星星
      for (let i = 0; i < 16; i++) bits.push({ x, y, vx: (random() - 0.5) * 620, vy: -120 - random() * 420, spin: random() * 14 - 7, a: random() * 6, size: 26 + random() * 14, life: 0.9, color: '#ffe680', thin: true });
      for (let i = 0; i < 6; i++) bits.push({ x, y, vx: (random() - 0.5) * 420, vy: -200 - random() * 300, spin: random() * 6 - 3, a: random() * 6, size: 16 + random() * 10, life: 1.1, color: '#fff3a0', star: true });
      smoke(x, y, 7, 70, '#fff0c0');
      ring(x, y, e.foe === 'king' ? 220 : 110, '#fff3a0', 10);
    } else if (e.type === 'boom') {
      booms.push({ x, y, r: e.r, t: 0 });
      burst(x, y, ['#ffd21f', '#ff7a1a', '#e8311f', '#ffffff'], 46, 680, 18);
      texts.push({ x, y: y - 60, text: '轰！', life: 0.9, size: 90 });
      shake = 18;
      flash = 0.4;
      ring(x, y, e.r * 1.35, '#ffffff', 16);
      smoke(x, y, 22, e.r, '#6a5a58');
    } else if (e.type === 'hit') {
      burst(x, y, COLORS[e.mat] || ['#fff'], 6, 200, 8);
      if (e.power > 30) ring(x, y, 60, '#ffffff', 5);
      if (e.mat === 'foe') say('hurt', x, y - 50, '哎呀！', 0.9);
    } else if (e.type === 'poof') {
      burst(x, y, ['#ffffff', '#ffd6e4'], 12, 200, 12);
    } else if (e.type === 'thud') {
      smoke(x, y + 20, 6, 60);
      burst(x, y, ['#ffffff', '#ffd6e4'], 8, 220, 10);
      if (y > GROUND - 70) shake = Math.max(shake, 6);
    } else if (e.type === 'launch') {
      trail = [];
      bubbles = [];
      laughUntil = 0;
      say('launch', ANCHOR.x + 40, GROUND - ANCHOR.h - 70, ['冲呀！', '睇我嘅！', '飞咯～', '走你！'][Math.floor(random() * 4)], 0.8);
      smoke(ANCHOR.x, GROUND - ANCHOR.h, 5, 40);
    } else if (e.type === 'ability') {
      burst(x, y, ['#fff3a0', '#ffffff'], 24, 380, 11);
      ring(x, y, 90, '#fff3a0', 9);
      texts.push({ x, y: y - 50, text: { dash: '嗖！', split: '分！', bomb: '', heavy: '压顶！' }[e.bird] || '', life: 0.8, size: 56 });
    } else if (e.type === 'quake') {
      shake = 40;
      for (let i = 0; i < 12; i++) smoke(620 + i * 75, GROUND, 3, 60, '#c9a878');
    } else if (e.type === 'ready') {
      laughUntil = clock + 2.2;
    } else if (e.type === 'lost') {
      laughUntil = clock + 60;
    }
  }

  const sprite = (img, x, y, bw, bh, angle = 0) => {
    if (!ready(img)) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(img, -bw / 2, -bh / 2, bw, bh);
    ctx.restore();
  };

  function backdrop(level) {
    const scene = SCENE[city];
    const img = art(`bg-${city}`);
    const ground = oy + GROUND * scale;
    const bh = Math.max(ground / 0.9, w / 2);
    const top = ground + bh * scene.sink - bh;
    const left = (w - bh * 2) / 2;
    // 远景不会动：缩放好存一份，每帧原样贴上去；换城市、改窗口大小才重画
    const key = [city, canvas.width, canvas.height, left, top, ready(img)].join();
    if (key !== plateKey) {
      plateKey = key;
      plate.width = canvas.width;
      plate.height = canvas.height;
      const c = plate.getContext('2d');
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.imageSmoothingEnabled = !PIXEL;
      c.fillStyle = '#2a2450';
      c.fillRect(0, 0, w, h);
      if (ready(img)) c.drawImage(img, left, top, bh * 2, bh);
    }
    ctx.drawImage(plate, 0, 0, w, h);
    if (scene.clay) {
      alive(left, top, bh, scene.water);
      // 薄雾：把远处的房子推后，前景的姜丝和木块才跳得出来
      const haze = ctx.createLinearGradient(0, top + bh * 0.45, 0, top + bh * 0.78);
      haze.addColorStop(0, 'rgba(206, 148, 178, 0)');
      haze.addColorStop(1, 'rgba(206, 148, 178, 0.34)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, top + bh * 0.45, w, h);
    }
    // 背景压暗一层，前面的木块和姜丝才看得清
    ctx.fillStyle = `rgba(24, 16, 48, ${scene.dim})`;
    ctx.fillRect(0, 0, w, h);
  }

  /** 黏土场景的活气：云慢慢飘、远处升孔明灯，有水的地方游船开过、水面闪光。都放在背景层，不抢戏。 */
  function alive(left, top, bh, water) {
    const cloud = art('cloud');
    if (ready(cloud)) {
      [[0.08, 0.3, 0.14, 7], [0.52, 0.42, 0.09, 4], [0.86, 0.22, 0.11, 5.5]].forEach(([at, y, size, speed]) => {
        const cw = bh * 2 * size;
        const x = ((at * w + clock * speed + cw) % (w + cw)) - cw;
        ctx.globalAlpha = 0.6;
        ctx.drawImage(cloud, x, top + bh * y, cw, cw * (cloud.naturalHeight / cloud.naturalWidth));
        ctx.globalAlpha = 1;
      });
    }
    for (let i = 0; i < 4; i++) {
      const k = (clock * 0.018 + i * 0.27) % 1;
      const x = w * (0.2 + i * 0.21) + Math.sin(clock * 0.6 + i * 2) * 9;
      const y = top + bh * (0.72 - k * 0.62);
      const r = bh * 0.009 * (1 - k * 0.4);
      ctx.globalAlpha = Math.min(1, k * 6, (1 - k) * 4);
      ctx.fillStyle = 'rgba(255, 170, 80, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(x - r * 0.75, y - r, r * 1.5, r * 2);
      ctx.fillStyle = '#e0533f';
      ctx.fillRect(x - r * 0.75, y + r * 0.6, r * 1.5, r * 0.4);
      ctx.globalAlpha = 1;
    }
    if (!water) { ctx.globalAlpha = 1; return; }
    ctx.fillStyle = '#fff0d6';
    for (let i = 0; i < 26; i++) {
      const glint = Math.sin(clock * (1.4 + (i % 5) * 0.23) + i * 2.4);
      if (glint < 0.3) continue;
      ctx.globalAlpha = (glint - 0.3) * 0.8;
      ctx.fillRect((i * 0.618 % 1) * w, top + bh * (0.885 + (i * 0.377 % 1) * 0.06), bh * 0.016, 1.5);
    }
    ctx.globalAlpha = 1;
    const boat = art('boat');
    if (ready(boat)) {
      const bw = bh * 0.15;
      const high = bw * (boat.naturalHeight / boat.naturalWidth);
      const x = ((clock * 11 + w * 0.55) % (w + bw * 2)) - bw;
      ctx.drawImage(boat, x, top + bh * 0.935 - high + Math.sin(clock * 1.7) * 1.2, bw, high);
    }
  }

  /** 脚下的接触阴影：没有它，东西看着就是贴上去的。 */
  function shadow(x, y, rx, alpha = 0.5) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.translate(x + rx * 0.16, y + 3);
    ctx.scale(1, 0.3);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(32, 12, 40, ${alpha})`);
    g.addColorStop(0.65, `rgba(32, 12, 40, ${alpha * 0.75})`);
    g.addColorStop(1, 'rgba(32, 12, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function floor() {
    const img = art(groundArt(city));
    const left = -ox / scale;
    const right = (w - ox) / scale;
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(left - 50, GROUND + 100, right - left + 100, 80);
    if (ready(img)) for (let x = Math.floor(left / 800) * 800 - 800; x < right + 800; x += 800) ctx.drawImage(img, x, GROUND - 26, 801, 140);
  }

  function slingPart(name) {
    const img = art(name);
    if (ready(img)) ctx.drawImage(img, ANCHOR.x - 60, GROUND - 200, 120, 200);
  }

  function band(from, to) {
    ctx.strokeStyle = '#7a2a1c';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }

  function eye(ex, ey, er, face, left) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#35303f';
    ctx.lineWidth = er * 0.16;
    ctx.beginPath();
    ctx.arc(ex, ey, er * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = er * 0.34;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (face === 'strain') { // > <
      const d = left ? 1 : -1;
      ctx.moveTo(ex - d * er * 0.55, ey - er * 0.55);
      ctx.lineTo(ex + d * er * 0.45, ey);
      ctx.lineTo(ex - d * er * 0.55, ey + er * 0.55);
    } else if (face === 'happy') { // ^ ^
      ctx.moveTo(ex - er * 0.65, ey + er * 0.3);
      ctx.lineTo(ex, ey - er * 0.45);
      ctx.lineTo(ex + er * 0.65, ey + er * 0.3);
    } else { // 晕：转圈眼
      ctx.lineWidth = er * 0.2;
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 4.4 + clock * 9 * (left ? 1 : -1);
        const rr = (i / 40) * er * 0.85;
        const px = ex + Math.cos(a) * rr;
        const py = ey + Math.sin(a) * rr;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
    }
    ctx.stroke();
  }

  /** face：'' 平常、'strain' 使劲、'dizzy' 撞晕、'happy' 开心。 */
  function bird(who, x, y, r, angle = 0, face = '', stretch = 0) {
    const img = head(who.head);
    if (!ready(img)) return;
    const k = (r * 2.5) / Math.max(img.naturalWidth, img.naturalHeight);
    const bw = img.naturalWidth * k;
    const bh = img.naturalHeight * k;
    ctx.save();
    ctx.translate(x, y - r * 0.08);
    ctx.rotate(angle);
    ctx.scale(1 + stretch, 1 - stretch * 0.6);
    ctx.drawImage(lit(img, city), -bw / 2, -bh / 2, bw, bh);
    if (face) EYES[who.head].forEach(([ex, ey, er], i) => eye((ex - 0.5) * bw, (ey - 0.5) * bh, er * bw, face, i === 0));
    ctx.restore();
    const badge = BADGES[who.type];
    if (badge && r > 18) {
      const bx = x + r * 0.72;
      const by = y + r * 0.6;
      ctx.fillStyle = badge[1];
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(r * 0.5)}px "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge[0], bx, by + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }

  /** 这只姜丝现在该是什么表情。 */
  function moodOf(g, f, p) {
    let m = moods.get(f.id);
    if (!m) { m = { hp: f.hp, hurt: 0, scared: false }; moods.set(f.id, m); }
    if (f.hp < m.hp - 0.5) m.hurt = clock + 1.8;
    m.hp = f.hp;
    const threat = g.birds.some((b) => {
      if (b.touched) return false;
      const at = g.at(b.body);
      return Math.hypot(at.x - p.x, at.h - p.h) < 330 && (p.x - at.x) * b.body.getLinearVelocity().x > 0;
    });
    if (threat && !m.scared) say('scared', p.x, GROUND - p.h - f.r - 24, ['唔好啊！', '救命呀！', '佢嚟啦！'][f.id % 3], 0.9);
    m.scared = threat;
    if (m.hurt > clock) return 'hurt';
    if (threat) return 'scared';
    if (laughUntil > clock) return 'laugh';
    return f.hp < f.max * 0.55 ? 'hurt' : '';
  }

  function cracks(o, level) {
    ctx.strokeStyle = o.mat === 'ice' ? '#ffffff' : '#2a1a10';
    ctx.lineWidth = 2.5;
    let n = o.id * 977;
    const next = () => { n = (n * 48271) % 2147483647; return n / 2147483647 - 0.5; };
    for (let i = 0; i < level * 3; i++) {
      let x = next() * o.w * 0.7;
      let y = next() * o.h * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 3; j++) { x += next() * 26; y += next() * 26; ctx.lineTo(Math.max(-o.w / 2, Math.min(o.w / 2, x)), Math.max(-o.h / 2, Math.min(o.h / 2, y))); }
      ctx.stroke();
    }
  }

  function pieces(g) {
    for (const [x, base, lw, th] of g.ledges) {
      const y = GROUND - base - th;
      ctx.fillStyle = '#00000040';
      ctx.fillRect(x - lw / 2 + 6, y + th, lw - 12, 8);
      const img = art('stone-beam');
      if (ready(img)) ctx.drawImage(img, x - lw / 2, y, lw, th);
      // 石台下面两根细柱子，看着不像浮在半空
      ctx.fillStyle = '#6d7180c0';
      for (const dx of [-lw / 2 + 14, lw / 2 - 26]) ctx.fillRect(x + dx, y + th, 12, base);
    }
    // 落在地上的木块，底下压一道影子
    for (const o of g.blocks) {
      const p = g.at(o.body);
      const a = o.body.getAngle();
      const low = p.h - Math.abs(Math.sin(a)) * o.w / 2 - Math.abs(Math.cos(a)) * o.h / 2;
      if (low < 8) shadow(p.x, GROUND + 2, Math.abs(Math.cos(a)) * o.w / 2 + Math.abs(Math.sin(a)) * o.h / 2 + 24, 0.7);
    }
    for (const o of g.blocks) {
      const p = g.at(o.body);
      ctx.save();
      ctx.translate(p.x, GROUND - p.h);
      ctx.rotate(-o.body.getAngle());
      const img = art(o.shape === 'barrel' ? 'barrel' : `${o.mat}-${o.shape}`);
      if (ready(img)) ctx.drawImage(lit(img, city), -o.w / 2 - 0.5, -o.h / 2 - 0.5, o.w + 1, o.h + 1);
      ctx.strokeStyle = '#241418c0';
      ctx.lineWidth = 2.5;
      if (o.mat !== 'barrel') ctx.strokeRect(-o.w / 2, -o.h / 2, o.w, o.h);
      const left = o.hp / o.max;
      if (left < 0.75 && o.mat !== 'barrel') cracks(o, left < 0.4 ? 2 : 1);
      ctx.restore();
    }
    for (const f of g.foes) {
      const p = g.at(f.body);
      const mood = moodOf(g, f, p);
      const img = art(mood ? `${f.type}-${mood}` : f.type);
      // 平时一呼一吸，害怕时发抖，嘲笑时一蹦一蹦
      const breath = Math.sin(clock * 3 + f.id) * 0.025;
      const jitter = mood === 'scared' ? Math.sin(clock * 60) * 2.5 : 0;
      const hop = mood === 'laugh' ? Math.abs(Math.sin(clock * 11 + f.id)) * 7 : 0;
      // 站稳了才有影子，飞起来就淡掉
      const v = f.body.getLinearVelocity();
      shadow(p.x, GROUND - p.h + f.r * 0.98, f.r * 1.7, 0.72 * Math.max(0, 1 - Math.hypot(v.x, v.y) / 3) * (1 - hop / 20));
      ctx.save();
      ctx.translate(p.x + jitter, GROUND - p.h - hop);
      ctx.rotate(-f.body.getAngle());
      ctx.scale(1 - breath, 1 + breath);
      // 身后一团柔光，远远也能认出目标
      const glow = ctx.createRadialGradient(0, 0, f.r * 0.6, 0, 0, f.r * 1.6);
      glow.addColorStop(0, 'rgba(255, 244, 222, 0.6)');
      glow.addColorStop(1, 'rgba(255, 240, 214, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, f.r * 1.6, 0, Math.PI * 2);
      ctx.fill();
      if (ready(img)) ctx.drawImage(lit(img, city), -f.r * 1.45, -f.r * 1.75, f.r * 2.9, f.r * 2.9);
      if (f.hp < f.max * 0.7) { // 挨过打：贴块胶布
        ctx.rotate(-0.6);
        ctx.fillStyle = '#fff6e0';
        ctx.fillRect(-f.r * 0.75, -f.r * 0.5, f.r * 0.55, f.r * 0.18);
        ctx.fillRect(-f.r * 0.57, -f.r * 0.69, f.r * 0.18, f.r * 0.55);
      }
      ctx.restore();
    }
  }

  function effects(dt) {
    for (const q of puffs) {
      q.life -= dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.r += 40 * dt;
      ctx.globalAlpha = Math.max(0, Math.min(0.75, q.life));
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    puffs = puffs.filter((q) => q.life > 0);
    for (const o of rings) {
      o.t += dt;
      const k = Math.min(1, o.t / 0.4);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = o.color;
      ctx.lineWidth = o.width * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.r * (0.15 + 0.85 * Math.sqrt(k)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    rings = rings.filter((o) => o.t < 0.4);
    if (party) { // 过关：彩带往下飘，天上放烟花
      for (let i = 0; i < 2; i++) bits.push({ x: random() * 1600, y: -oy / scale - 20, vx: (random() - 0.5) * 120, vy: 40 + random() * 160, spin: random() * 12 - 6, a: random() * 6, size: 14 + random() * 12, life: 2.4, color: ['#ff4fa0', '#ffd23f', '#45d8e8', '#9aff6a', '#b46cff'][Math.floor(random() * 5)], float: true });
      if (random() < dt * 1.6) {
        const fx = 300 + random() * 1000;
        const fy = 150 + random() * 220;
        burst(fx, fy, [['#ff4fa0', '#ffd6ea'], ['#ffd23f', '#fff6c0'], ['#45d8e8', '#d8fbff']][Math.floor(random() * 3)], 40, 420, 10);
        ring(fx, fy, 130, '#fff6c0', 5);
      }
    }
    for (const b of booms) {
      b.t += dt;
      const k = Math.min(1, b.t / 0.35);
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = '#ffdc5a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * (0.25 + k * 0.75), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    booms = booms.filter((b) => b.t < 0.35);
    for (const p of bits) {
      p.life -= dt;
      p.vy += (p.float ? 60 : 900) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.spin * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2.5));
      ctx.fillStyle = p.color;
      if (p.star) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rr = i % 2 ? p.size * 0.45 : p.size;
          ctx.lineTo(Math.cos((i * Math.PI) / 5) * rr, Math.sin((i * Math.PI) / 5) * rr);
        }
        ctx.fill();
      } else ctx.fillRect(-p.size / 2, p.thin ? -2.5 : -p.size / 4, p.size, p.thin ? 5 : p.size / 2);
      ctx.restore();
    }
    bits = bits.filter((p) => p.life > 0);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const t of texts) {
      t.life -= dt;
      t.y -= 60 * dt;
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 2));
      ctx.font = `900 ${t.size}px ui-rounded, "PingFang SC", sans-serif`;
      ctx.lineWidth = t.size / 6;
      ctx.strokeStyle = '#35303f';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = '#ffe34d';
      ctx.fillText(t.text, t.x, t.y);
      ctx.globalAlpha = 1;
    }
    texts = texts.filter((t) => t.life > 0);
    ctx.font = '900 30px ui-rounded, "PingFang SC", sans-serif';
    ctx.textBaseline = 'middle';
    for (const b of bubbles) {
      b.life -= dt;
      b.age += dt;
      const pop = Math.min(1, b.age / 0.12);
      const bw = ctx.measureText(b.text).width + 34;
      ctx.save();
      ctx.translate(b.x, Math.max(-oy / scale + 90, b.y - 20));
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.max(0, Math.min(1, b.life * 4));
      ctx.fillStyle = '#fffdf6';
      ctx.strokeStyle = '#35303f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-10, 22);
      ctx.lineTo(-18, 40);
      ctx.lineTo(8, 22);
      ctx.lineTo(bw / 2 - 12, 22);
      ctx.quadraticCurveTo(bw / 2, 22, bw / 2, 8);
      ctx.lineTo(bw / 2, -8);
      ctx.quadraticCurveTo(bw / 2, -22, bw / 2 - 12, -22);
      ctx.lineTo(-bw / 2 + 12, -22);
      ctx.quadraticCurveTo(-bw / 2, -22, -bw / 2, -8);
      ctx.lineTo(-bw / 2, 8);
      ctx.quadraticCurveTo(-bw / 2, 22, -bw / 2 + 12, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#35303f';
      ctx.fillText(b.text, 0, 1);
      ctx.restore();
    }
    bubbles = bubbles.filter((b) => b.life > 0);
    ctx.textBaseline = 'alphabetic';
  }

  /** aim 是正在拉弹弓的向量（没在拉就是 null）。 */
  function draw(g, aim, dt) {
    clock += dt;
    city = CITIES[g.level.city].id;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = !PIXEL;
    backdrop(g.level);
    const jolt = shake > 0.5 ? shake : 0;
    shake *= Math.pow(0.002, dt);
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * (ox + (random() - 0.5) * jolt * scale), ratio * (oy + (random() - 0.5) * jolt * scale));
    ctx.imageSmoothingEnabled = !PIXEL;
    floor();

    const rest = { x: ANCHOR.x, y: GROUND - ANCHOR.h };
    let pouch = rest;
    if (aim && g.state === 'aim') {
      const k = Math.min(1, MAX_PULL / (Math.hypot(aim.x, aim.y) || 1));
      pouch = { x: rest.x + aim.x * k, y: rest.y + aim.y * k };
    }
    const next = g.state === 'aim' ? g.queue[0] : null;
    const waiting = g.queue.slice(next ? 1 : 0);
    // 排队的鸡轮流蹦一下；过关了一起欢呼
    const won = g.state === 'won';
    const gap = Math.min(30, 100 / Math.max(1, waiting.length - 1)); // 鸡多就挤一挤，别排出屏幕
    waiting.forEach((who, i) => {
      const beat = (clock * 1.3 + i * 0.37) % 3;
      const hop = won ? Math.abs(Math.sin(clock * 7 + i)) * 46 : beat < 0.45 ? Math.sin((beat / 0.45) * Math.PI) * 26 : 0;
      shadow(150 - i * gap, GROUND + (i % 2) * 8, BIRDS[who.type].r * 1.35, 0.62 * (1 - hop / 70));
      bird(who, 150 - i * gap, GROUND - BIRDS[who.type].r + (i % 2) * 8 - hop, BIRDS[who.type].r * 0.9, 0, won ? 'happy' : '');
    });

    shadow(ANCHOR.x, GROUND + 1, 70, 0.7);
    slingPart('sling-back');
    const size = next ? BIRDS[next.type].r * (g.big ? 1.45 : 1) : 16;
    if (next) band({ x: ANCHOR.x + 22, y: GROUND - 176 }, { x: pouch.x - size * 0.5, y: pouch.y + 4 });
    slingPart('sling-front');
    const power = aim ? Math.min(1, Math.hypot(aim.x, aim.y) / MAX_PULL) : 0;
    if (next) bird(next, pouch.x, pouch.y, size, power > 0.85 ? Math.sin(clock * 55) * 0.05 : 0, power > 0.6 ? 'strain' : '');
    if (next && power >= 0.15) { // 力度
      ctx.textAlign = 'center';
      ctx.font = '900 30px ui-rounded, sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#35303f';
      ctx.strokeText(`${Math.round(power * 100)}%`, ANCHOR.x, GROUND - 245);
      ctx.fillStyle = power > 0.85 ? '#ff7a4a' : '#ffffff';
      ctx.fillText(`${Math.round(power * 100)}%`, ANCHOR.x, GROUND - 245);
    }
    if (next) band({ x: ANCHOR.x - 22, y: GROUND - 172 }, { x: pouch.x - size * 0.5, y: pouch.y + 4 });
    else band({ x: ANCHOR.x - 22, y: GROUND - 172 }, { x: ANCHOR.x + 22, y: GROUND - 176 });

    pieces(g);

    // 上一发的飞行轨迹
    const lead = g.birds.find((b) => !b.clone);
    if (lead && !lead.touched) {
      const p = g.at(lead.body);
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(p.x - last.x, GROUND - p.h - last.y) > 34) trail.push({ x: p.x, y: GROUND - p.h });
    }
    ctx.fillStyle = '#ffffffb0';
    trail.forEach((p, i) => { ctx.beginPath(); ctx.arc(p.x, p.y, i % 2 ? 4 : 6, 0, Math.PI * 2); ctx.fill(); });

    for (const b of g.birds) {
      const p = g.at(b.body);
      const y = GROUND - p.h;
      const v = b.body.getLinearVelocity();
      const speed = Math.hypot(v.x, v.y);
      // 冲刺拖火尾，其他鸡飞快时掉几片羽毛
      if (dt && b.type === 'dash' && b.used && speed > 5) {
        for (let i = 0; i < 3; i++) puffs.push({ x: p.x - v.x * 2.2 + (random() - 0.5) * 20, y: y + v.y * 2.2 + (random() - 0.5) * 20, vx: (random() - 0.5) * 60, vy: (random() - 0.5) * 60, r: 8 + random() * 14, life: 0.25 + random() * 0.2, color: ['#ffd23f', '#ff7a1a', '#ff4a2a'][i] });
      } else if (dt && !b.touched && speed > 9 && random() < dt * 14) bits.push({ x: p.x, y, vx: -v.x * 6, vy: -random() * 80, spin: random() * 8 - 4, a: random() * 6, size: 12, life: 0.6, color: '#ffe3ee', float: true });
      shadow(p.x, GROUND + 2, b.r * 1.2, 0.34 * Math.max(0, 1 - (p.h - b.r) / 420));
      const face = b.touched ? 'dizzy' : b.used ? 'strain' : '';
      bird(b, p.x, y, b.r, b.touched ? -b.body.getAngle() * 0.6 : Math.max(-0.5, Math.min(0.5, -v.y * 0.03)), face, b.touched ? 0 : Math.min(0.14, speed * 0.007));
      const top = -oy / scale + 60;
      if (y < top - 60) { // 飞出画面上方时在顶上指一下
        ctx.fillStyle = '#ffe34d';
        ctx.beginPath();
        ctx.moveTo(p.x, top - 20);
        ctx.lineTo(p.x - 16, top + 8);
        ctx.lineTo(p.x + 16, top + 8);
        ctx.fill();
      }
    }

    if (aim && g.state === 'aim' && Math.hypot(aim.x, aim.y) >= 20) {
      const dots = g.sight ? trajectory(aim.x, aim.y, 70, 4) : trajectory(aim.x, aim.y, 7, 4);
      dots.forEach((d, i) => {
        ctx.fillStyle = g.sight ? '#ffe34d' : '#ffffff';
        ctx.strokeStyle = '#35303f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(d.x, GROUND - d.h, Math.max(3.5, 8 - i * 0.12), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }
    effects(dt);
    if (flash > 0.01) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = `rgba(255, 248, 220, ${flash})`;
      ctx.fillRect(0, 0, w, h);
      flash *= Math.pow(0.002, dt);
    }
  }

  return { resize, frame, toWorld, draw, event, clear, say, shout, celebrate, S };
}
