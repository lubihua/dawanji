// 茶楼画面：客人、灶台、动画。画面高 900，宽 W 随屏幕变。
import { PIXEL, ART } from './art-mode.js?v=d1891a83db';
import { progress, stars, SEATS, PRINCE } from './game.js?v=d1891a83db';
import { DISHES, LEVELS, cityOf, tipOf } from './levels.js?v=d1891a83db';
import { nameOf } from './names.js?v=d1891a83db';

const images = new Map();
export function image(path) {
  if (!images.has(path)) {
    const img = new Image();
    img.src = `${ART}${path}.webp?v=d1891a83db`;
    images.set(path, img);
  }
  return images.get(path);
}
export const art = (name) => image(`art/${name}`);
const chef = (n) => image(`chars/${String(n).padStart(2, '0')}`);
/** 进店前先把这家要用的图下载好。 */
export function preload(city) {
  const shop = cityOf(city);
  const names = [shop.wall, 'counter', shop.a.art, shop.b.art, shop.pot, 'bin', shop.b.source];
  for (const d of shop.dishes) names.push(...(DISHES[d].drink ? [d] : [d, `${d}-raw`, `${d}-burnt`, `plate-${d}`]));
  names.filter(Boolean).forEach(art);
}

const SEAT_X = [-540, -180, 180, 540];
const FONT = (size, weight = 800) => `${weight} ${size}px ui-rounded, "PingFang SC", "Microsoft YaHei", sans-serif`;

/** 这一关卖的几样。 */
export const menuOf = (shift) => cityOf(shift.city).dishes.slice(0, LEVELS[shift.level].count);

/** 各个可点的位置。x 是相对画面中线的偏移。 */
export function spots(shift) {
  const [first, drink, second, other] = cityOf(shift.city).dishes;
  const on = menuOf(shift);
  const list = [];
  shift.steam.forEach((_, i) => list.push({ kind: 'steam', i, x: -610 + i * 170, y: 645, r: 85 }));
  if (on.includes(other)) shift.roll.forEach((_, i) => list.push({ kind: 'roll', i, x: 115 + i * 185, y: 645, r: 90 }));
  if (on.includes(drink)) {
    list.push({ kind: 'tea', i: 0, x: 462, y: 650, r: 78 });
    list.push({ kind: 'bin', dish: drink, x: 462, y: 812, r: 88 });
  }
  shift.tray.forEach((_, i) => list.push({ kind: 'tray', i, x: 628, y: 590 + i * 115, r: 62 }));
  list.push({ kind: 'bin', dish: first, x: -525, y: 810, r: 100 });
  if (on.includes(second)) list.push({ kind: 'bin', dish: second, x: -270, y: 810, r: 100 });
  if (on.includes(other)) list.push({ kind: 'bin', dish: other, x: 210, y: 812, r: 95 });
  return list;
}

export const seatPoint = (i) => ({ x: SEAT_X[i], y: 300 });

// ---- 光影（见 ../dawanji-sling/ART.md）：一束左上来的暖光，东西脚下都有影子 ----
const derived = new Map();
/** 在一张图的副本上叠色，缓存起来。没加载完或没有 DOM 时原样返回。 */
function remake(img, key, fill) {
  if (!img.complete || !img.naturalWidth) return img;
  const id = `${key} ${img.src}`;
  let out = derived.get(id);
  if (!out) {
    out = document.createElement('canvas');
    out.width = img.naturalWidth;
    out.height = img.naturalHeight;
    const c = out.getContext('2d');
    c.drawImage(img, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = fill(c, out.width, out.height);
    c.fillRect(0, 0, out.width, out.height);
    derived.set(id, out);
  }
  return out;
}
const lit = (img) => (PIXEL ? img : remake(img, 'lit', (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255, 214, 140, 0.2)');
  g.addColorStop(0.45, 'rgba(255, 214, 140, 0)');
  g.addColorStop(1, 'rgba(120, 50, 70, 0.28)');
  return g;
}));
const silhouette = (img) => remake(img, 'dark', () => '#3a1420');

function shadow(c, x, y, rx, ry = rx * 0.28, alpha = 0.42) {
  c.save();
  c.translate(x + rx * 0.1, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(48, 16, 24, ${alpha})`);
  g.addColorStop(0.65, `rgba(48, 16, 24, ${alpha * 0.7})`);
  g.addColorStop(1, 'rgba(48, 16, 24, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, rx, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function glow(c, x, y, r, color, alpha) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color}, ${alpha})`);
  g.addColorStop(1, `rgba(${color}, 0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** 两扇拱窗里飘着云（位置和 tools/food.py 的 wall() 一致），灯笼一明一暗。 */
function ambience(c, cx, time) {
  for (const side of [-550, 550]) {
    c.save();
    c.beginPath();
    c.moveTo(cx + side - 140, 306);
    c.lineTo(cx + side - 140, 210);
    c.arc(cx + side, 210, 140, Math.PI, 0);
    c.lineTo(cx + side + 140, 306);
    c.clip();
    c.fillStyle = '#fff2ea';
    [[0, 112, 9], [190, 150, 6]].forEach(([at, y, speed]) => {
      const x = cx + side - 210 + ((at + time * speed + (side > 0 ? 90 : 0)) % 420);
      c.globalAlpha = 0.5;
      for (const [dx, r] of [[-20, 13], [0, 19], [22, 12]]) {
        c.beginPath();
        c.arc(x + dx, y, r, 0, Math.PI * 2);
        c.fill();
      }
    });
    c.restore();
  }
  [-860, -295, 295, 860].forEach((x, i) => glow(c, cx + x, 140, 130, '255, 140, 70', 0.2 + Math.sin(time * 2.4 + i * 1.7) * 0.07));
}

function picture(c, img, x, y, w, h = (w * img.naturalHeight) / img.naturalWidth) {
  if (img.complete && img.naturalWidth) c.drawImage(img, x - w / 2, y - h / 2, w, h);
}

export function write(c, text, x, y, size, fill, stroke, width = size * 0.22) {
  c.font = FONT(size);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (stroke) {
    c.lineJoin = 'round';
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.strokeText(text, x, y);
  }
  c.fillStyle = fill;
  c.fillText(text, x, y);
}

function pill(c, x, y, w, h, fill, stroke) {
  const r = Math.min(h / 2, w / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) { c.lineWidth = 5; c.strokeStyle = stroke; c.stroke(); }
}

function ring(c, x, y, r, k, color) {
  c.lineCap = 'round';
  c.lineWidth = 11;
  c.strokeStyle = '#35303f66';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = color;
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, k));
  c.stroke();
}

const icon = (dish) => (DISHES[dish].drink ? art(dish) : art(`plate-${dish}`));

function guest(c, g, x, time) {
  const img = chef(g.face);
  const since = time - g.age;
  const enter = Math.min(1, since / 0.35);
  const bob = g.leaving === 'happy' ? Math.abs(Math.sin(g.gone * 12)) * 26 : Math.sin(time * 2.2 + g.face) * 4;
  c.globalAlpha = g.leaving ? Math.min(1, g.gone * 2) : enter;
  if (img.complete && img.naturalWidth) {
    const h = 270;
    const w = (h * img.naturalWidth) / img.naturalHeight;
    const shake = g.leaving === 'angry' ? Math.sin(g.gone * 40) * 8 : 0;
    const at = x - w / 2 + shake + (1 - enter) * 80;
    // 投在后墙上的影子，把客人和墙分开
    if (!PIXEL) {
      const alpha = c.globalAlpha;
      c.globalAlpha = alpha * 0.22;
      c.drawImage(silhouette(img), at + 22, 512 - h - bob + 10, w, h);
      c.globalAlpha = alpha;
    }
    c.drawImage(lit(img), at, 512 - h - bob, w, h);
  }
  if (g.leaving) {
    write(c, g.leaving === 'happy' ? '好吃！' : '太慢啦！', x, 190, 46, g.leaving === 'happy' ? '#e8392f' : '#5a4a6a', '#fff');
  } else {
    const n = g.need.length;
    const w = n * 104 + 24;
    const y = 128;
    const k = g.left / g.patience;
    const paper = g.vip ? '#ffe58a' : '#fffdf6';
    pill(c, x - w / 2 + 6, y + 9, w, 124, 'rgba(48, 16, 24, 0.25)');
    pill(c, x - w / 2, y, w, 124, paper, g.vip ? '#d98a00' : '#35303f');
    c.beginPath();
    c.moveTo(x - 16, y + 122);
    c.lineTo(x, y + 146);
    c.lineTo(x + 16, y + 122);
    c.fillStyle = paper;
    c.fill();
    g.need.forEach((dish, i) => picture(c, icon(dish), x - w / 2 + 64 + i * 104, y + 50, 122, 122));
    pill(c, x - w / 2 + 20, y + 98, w - 40, 14, '#e6e0ea');
    pill(c, x - w / 2 + 20, y + 98, Math.max(14, (w - 40) * k), 14, k > 0.5 ? '#2eb85c' : k > 0.25 ? '#ffa51f' : '#f0465a');
  }
  const title = g.vip === 3 ? `${g.face === PRINCE ? '王子' : '大贵客'} ×3` : g.vip ? `贵客 ×2` : nameOf(g.face);
  if (!g.leaving) {
    write(c, title, x + (g.vip ? 20 : 0), 104, 32, g.vip ? '#ffe34d' : '#fff', '#35303f');
    if (g.vip) crown(c, x - c.measureText(title).width / 2 - 14, 104);
  }
  c.globalAlpha = 1;
}

/** 贵客头上的小皇冠。 */
function crown(c, x, y) {
  c.beginPath();
  [[-20, 11], [-23, -11], [-10, -1], [0, -16], [10, -1], [23, -11], [20, 11]].forEach(([dx, dy], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
  c.closePath();
  c.fillStyle = '#ffd23a';
  c.strokeStyle = '#35303f';
  c.lineWidth = 5;
  c.fill();
  c.stroke();
}

/** 厨师站在案板前，戴一顶高帽；刚端出一份时蹦一下。 */
function cook(c, shift, x, time, hop) {
  const img = chef(shift.chef);
  if (!img.complete || !img.naturalWidth) return;
  const h = 150;
  const w = (h * img.naturalWidth) / img.naturalHeight;
  const y = 898 - h - Math.max(Math.sin(time * 3) * 4, hop * 26);
  shadow(c, x, 884, 66, 16, 0.5);
  c.drawImage(lit(img), x - w / 2, y, w, h);
  // 帽子
  c.fillStyle = '#fff';
  c.strokeStyle = '#35303f';
  c.lineWidth = 5;
  for (const [dx, dy, r] of [[-22, -10, 17], [22, -10, 17], [0, -19, 21]]) {
    c.beginPath();
    c.ellipse(x + dx, y + dy, r, r, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  pill(c, x - 27, y - 12, 54, 25, '#fff', '#35303f');
}

/** 锅里的一份：容器、食物、火候圈。 */
function food(c, shift, item, x, y, time) {
  if (!item) return;
  const { state, k } = progress(shift, item);
  const drink = DISHES[item.dish].drink;
  if (drink) {
    if (state === 'cooking') c.globalAlpha = 0.35 + k * 0.5;
    picture(c, art(item.dish), x, y, 150);
    c.globalAlpha = 1;
  } else {
    const name = state === 'burnt' ? `${item.dish}-burnt` : state === 'cooking' && k < 0.6 ? `${item.dish}-raw` : item.dish;
    picture(c, art(name), x, y - 6, 172);
  }
  if (state === 'cooking') ring(c, x + 56, y - 62, 24, k, '#ffa51f');
  else if (state === 'ready') {
    const hop = Math.abs(Math.sin(time * 6)) * 8;
    if (drink) pill(c, x + 34, y - 86 - hop, 48, 48, '#2eb85c', '#fff');
    else ring(c, x + 56, y - 62 - hop, 24, 1 - k, k > 0.6 ? '#f0465a' : '#2eb85c');
    write(c, '✓', x + (drink ? 58 : 56), y - 62 - hop, 34, drink ? '#fff' : '#2eb85c', drink ? null : '#fff');
  } else write(c, '糊了 点掉', x, y - 70, 30, '#fff', '#35303f');
}

// 墙和柜台整关不动：连同四角的暗角按屏幕大小画好各存一张，每帧原样贴上去。
// 全屏渐变和大图缩放每帧做一遍，手机上很吃力。
const plates = new Map();
function plate(c, slot, img, W, top, height) {
  const k = c.getTransform().a;
  const key = [c.canvas.width, c.canvas.height, img.src, img.complete && img.naturalWidth > 0].join();
  let saved = plates.get(slot);
  if (!saved) plates.set(slot, saved = { canvas: document.createElement('canvas'), key: '' });
  const y = Math.floor(top * k);
  if (saved.key !== key) {
    saved.key = key;
    saved.canvas.width = c.canvas.width;
    saved.canvas.height = Math.ceil((top + height) * k) - y;
    const p = saved.canvas.getContext('2d');
    p.setTransform(k, 0, 0, k, 0, -y);
    p.imageSmoothingEnabled = !PIXEL;
    picture(p, img, W / 2, top + height / 2, 2000, height);
    if (!PIXEL) {
      // 四角压暗一点，视线落在中间；只染画上去的东西
      const edge = p.createRadialGradient(W / 2, 430, 420, W / 2, 430, W * 0.68);
      edge.addColorStop(0, 'rgba(40, 10, 30, 0)');
      edge.addColorStop(1, 'rgba(40, 10, 30, 0.34)');
      p.globalCompositeOperation = 'source-atop';
      p.fillStyle = edge;
      p.fillRect(0, top, W, height);
    }
  }
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(saved.canvas, 0, y);
  c.restore();
}

/** 每帧画一次。fx 里是飞行中的点心、飘字和蒸汽。 */
export function paint(c, W, shift, fx, time, hint) {
  const cx = W / 2;
  const shop = cityOf(shift.city);
  c.imageSmoothingEnabled = !PIXEL;
  plate(c, 'wall', art(shop.wall), W, 0, 900);
  if (!PIXEL) ambience(c, cx, time);
  for (let i = 0; i < SEATS; i++) if (shift.seats[i]) guest(c, shift.seats[i], cx + SEAT_X[i], shift.time);
  plate(c, 'counter', art('counter'), W, 460, 440);
  cook(c, shift, cx - 30, time, fx.hop());

  for (const s of spots(shift)) {
    const x = cx + s.x;
    if (s.kind === 'steam' || s.kind === 'roll') shadow(c, x, s.y + 46, 104, 30, 0.5);
    else if (s.kind === 'bin') shadow(c, x, s.y + 40, 112, 30);
    if (s.kind === 'steam') {
      picture(c, art(shop.a.art), x, s.y, 186);
      food(c, shift, shift.steam[s.i], x, s.y, time);
    } else if (s.kind === 'roll') {
      picture(c, art(shop.b.art), x, s.y, 200);
      food(c, shift, shift.roll[s.i], x, s.y, time);
    } else if (s.kind === 'tea') {
      shadow(c, x, s.y + 52, 86, 22, 0.5);
      pill(c, x - 66, s.y + 18, 132, 40, '#b9794f', '#5c3826');
      food(c, shift, shift.tea[0], x, s.y, time);
    } else if (s.kind === 'tray') {
      pill(c, x - 58, s.y - 52, 116, 104, '#ffffff30', '#6e4430');
      const dish = shift.tray[s.i];
      if (dish) picture(c, icon(dish), x, s.y, 112, 112);
      else write(c, '保温', x, s.y, 26, '#7a4a30');
    } else {
      if (DISHES[s.dish].drink) picture(c, art(shop.pot), x, s.y - 14, 190);
      else if (DISHES[s.dish].station === 'roll' && shop.b.source) picture(c, art(shop.b.source), x, s.y - 16, 180);
      else {
        picture(c, art('bin'), x, s.y, 210);
        picture(c, art(`${s.dish}-raw`), x, s.y - 14, 160);
      }
      pill(c, x - 70, s.y + 46, 140, 40, '#35303fdd');
      write(c, DISHES[s.dish].name, x, s.y + 67, 28, '#fff');
    }
  }

  fx.draw(c, cx);

  // 顶栏：这一关赚的钱和三颗星的线
  pill(c, cx - 300, 18, 600, 62, '#35303fe6');
  const top = shift.goals[2];
  pill(c, cx - 270, 38, 400, 22, '#ffffff40');
  if (shift.coins > 0) pill(c, cx - 270, 38, Math.max(22, 400 * Math.min(1, shift.coins / top)), 22, '#ffc22e');
  shift.goals.forEach((g) => write(c, '★', cx - 270 + (400 * g) / top, 49, 40, shift.coins >= g ? '#ffe34d' : '#8d86a0', '#35303f', 6));
  write(c, `¥${shift.coins}`, cx + 215, 50, 36, '#ffe34d');
  pill(c, cx - 690, 18, 250, 62, '#35303fe6');
  write(c, `第 ${shift.level + 1} 关 · 客 ${shift.queue.length + shift.seats.filter((g) => g && !g.leaving).length}`, cx - 565, 50, 30, '#fff');
  if (stars(shift) === 3) write(c, '三星达成！', cx, 104, 30, '#ffe34d', '#35303f');

  if (hint) {
    const bounce = Math.abs(Math.sin(time * 5)) * 22;
    write(c, '▼', cx + hint.x, hint.y - 108 - bounce, 66, '#ffe34d', '#35303f', 12);
  }
  if (shift.time < 6) {
    c.globalAlpha = Math.min(1, 6 - shift.time);
    const tip = tipOf(shop, shift.level);
    c.font = FONT(32);
    const w = c.measureText(tip).width + 60;
    pill(c, cx - w / 2, 466, w, 56, '#fffdf6', '#35303f');
    write(c, tip, cx, 495, 32, '#35303f');
    c.globalAlpha = 1;
  }
}

/** 飞行的点心、飘字、蒸汽。坐标里的 x 都是相对中线。 */
export function createFx() {
  let flights = [];
  let texts = [];
  let puffs = [];
  let bits = [];
  return {
    sparkle(x, y) { for (let i = 0; i < 8; i++) bits.push({ kind: 'star', x, y, a: (i / 8) * Math.PI * 2, age: 0, life: 0.45 }); },
    hearts(x, y) { for (let i = 0; i < 5; i++) bits.push({ kind: 'heart', x: x + (i - 2) * 34, y: y + Math.random() * 30, a: Math.random() * 6, age: -i * 0.05, life: 1 }); },
    coins(x, y, n) { for (let i = 0; i < n; i++) bits.push({ kind: 'coin', x: x + (Math.random() - 0.5) * 70, y: y + (Math.random() - 0.5) * 40, age: -i * 0.06, life: 0.6 }); },
    fly(dish, from, to) { flights.push({ dish, from, to, age: 0 }); },
    // 有点心正在飞出去时，厨师跟着蹦
    hop() { return flights.length ? Math.sin((flights.at(-1).age / 0.35) * Math.PI) : 0; },
    float(text, x, y, color, size = 40) { texts.push({ text, x, y, color, size, age: 0 }); },
    steam(x, y, dark) { puffs.push({ x: x + (Math.random() - 0.5) * 80, y: y - 20, vx: (Math.random() - 0.5) * 20, age: 0, dark }); },
    step(dt) {
      for (const list of [flights, texts, puffs, bits]) for (const item of list) item.age += dt;
      bits = bits.filter((b) => b.age < b.life);
      for (const p of puffs) { p.y -= 60 * dt; p.x += p.vx * dt; }
      flights = flights.filter((f) => f.age < 0.35);
      texts = texts.filter((t) => t.age < 1.1);
      puffs = puffs.filter((p) => p.age < 1.1);
    },
    draw(c, cx) {
      for (const p of puffs) {
        c.globalAlpha = 0.4 * (1 - p.age / 1.1);
        c.beginPath();
        c.ellipse(cx + p.x, p.y, 14 + p.age * 22, 14 + p.age * 22, 0, 0, Math.PI * 2);
        c.fillStyle = p.dark ? '#3a3440' : '#ffffff';
        c.fill();
      }
      c.globalAlpha = 1;
      for (const f of flights) {
        const t = f.age / 0.35;
        const x = f.from.x + (f.to.x - f.from.x) * t;
        const y = f.from.y + (f.to.y - f.from.y) * t - Math.sin(t * Math.PI) * 130;
        picture(c, icon(f.dish), cx + x, y, 130 - t * 40, 130 - t * 40);
      }
      for (const b of bits) {
        if (b.age < 0) continue;
        const k = b.age / b.life;
        if (b.kind === 'star') {
          const d = 20 + k * 80;
          c.globalAlpha = 1 - k;
          write(c, '✦', cx + b.x + Math.cos(b.a) * d, b.y + Math.sin(b.a) * d, 34 * (1 - k * 0.5), '#fff2a0');
        } else if (b.kind === 'heart') {
          c.globalAlpha = Math.min(1, (1 - k) * 2.5);
          write(c, '♥', cx + b.x + Math.sin(b.a + k * 7) * 12, b.y - k * 130, 44, '#ff5a7a', '#fff', 7);
        } else { // 金币：弧线飞到顶上的钱数那里
          const e = k * k;
          const x = cx + b.x + (215 - b.x) * e;
          const y = b.y + (50 - b.y) * e - Math.sin(k * Math.PI) * 60;
          c.globalAlpha = 1;
          c.beginPath();
          c.arc(x, y, 15, 0, Math.PI * 2);
          c.fillStyle = '#ffc22e';
          c.fill();
          c.lineWidth = 4;
          c.strokeStyle = '#a86a10';
          c.stroke();
          write(c, '¥', x, y + 1, 18, '#a86a10');
        }
      }
      c.globalAlpha = 1;
      for (const t of texts) {
        c.globalAlpha = Math.min(1, (1.1 - t.age) * 2.5);
        write(c, t.text, cx + t.x, t.y - t.age * 60, t.size, t.color, '#35303f');
        c.globalAlpha = 1;
      }
    },
  };
}
