// 场地画面：背景、大湾鸡、姜丝、炮弹和特效。画面高 900，宽 W 随屏幕变；场地居中。
import { PIXEL, ART } from './art-mode.js?v=163b589d3d';
import { rangeOf } from './game.js?v=163b589d3d';
import { MAPS, ENEMIES, TOWERS, SKILLS, MAX_LEVEL } from './levels.js?v=163b589d3d';

const images = new Map();
export function image(path) {
  if (!images.has(path)) {
    const img = new Image();
    img.src = `${ART}${path}.webp?v=163b589d3d`;
    images.set(path, img);
  }
  return images.get(path);
}
export const chicken = (n) => image(`chars/${String(n).padStart(2, '0')}`);
/** 主帅占了某只鸡时，炮塔换下一只。 */
export const faceOf = (type, chief) => (TOWERS[type].face === chief ? TOWERS[type].face + 1 : TOWERS[type].face);
/** 进场前先把这张地图要用的图下载好。 */
export function preload(map, chief) {
  image(`art/bg-${map + 1}`);
  for (const key of Object.keys(ENEMIES)) image(`art/e-${key}`);
  for (const key of Object.keys(TOWERS)) { image(`art/s-${key}`); chicken(faceOf(key, chief)); }
  chicken(chief);
}

const FONT = (size) => `800 ${size}px ui-rounded, "PingFang SC", "Microsoft YaHei", sans-serif`;
const ready = (img) => img.complete && img.naturalWidth;

function write(c, text, x, y, size, fill, stroke = '#35303f') {
  c.font = FONT(size);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = size * 0.22;
  c.strokeStyle = stroke;
  c.strokeText(text, x, y);
  c.fillStyle = fill;
  c.fillText(text, x, y);
}

function oval(c, x, y, rx, ry, fill, stroke, width = 5) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

/** 脚底在 (x, y) 的立绘；sx、sy 用来做挤压和翻面。 */
function standing(c, img, x, y, h, sx = 1, sy = 1, tilt = 0) {
  if (!ready(img)) return;
  const w = (h * img.naturalWidth) / img.naturalHeight;
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(sx, sy);
  c.drawImage(img, -w / 2, -h, w, h);
  c.restore();
}

/** 3 星脚下转动的金光。 */
function aura(c, x, y, time) {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.55);
  c.rotate(time * 0.9);
  c.fillStyle = '#ffe34d66';
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(76, -13);
    c.lineTo(76, 13);
    c.fill();
  }
  c.restore();
  oval(c, x, y, 52, 28, null, '#ffc22e', 5);
}

function flames(c, x, y, time, spread) {
  for (let i = 0; i < 5; i++) {
    const k = (time * 2.2 + i * 0.2) % 1;
    const at = x + Math.sin(i * 2.4) * spread;
    c.globalAlpha = 0.85 * (1 - k);
    oval(c, at, y - k * 52, 9 * (1 - k) + 3, 15 * (1 - k) + 4, i % 2 ? '#ff7a1a' : '#ffd23a');
  }
  c.globalAlpha = 1;
}

function tower(c, g, t, x, y, time, chief) {
  const since = g.time - t.fired;
  const kick = since < 0.18 ? Math.sin((since / 0.18) * Math.PI) : 0;
  oval(c, x, y + 14, 40, 13, '#35303f40');
  if (t.level >= MAX_LEVEL) aura(c, x, y + 8, time);
  if (g.frenzy > 0) flames(c, x, y + 16, time + x, 46);
  standing(c, chicken(faceOf(t.type, chief)), x, y + 18 - kick * 12, 124, t.face * (1 + kick * 0.08), 1 + Math.sin(time * 2.4 + x) * 0.015 - kick * 0.06);
  const weapon = image(`art/s-${t.type}`);
  if (ready(weapon)) c.drawImage(weapon, x + t.face * (34 + kick * 14) - 31, y - 44, 62, 62);
  for (let i = 0; i < t.level; i++) write(c, '★', x + (i - (t.level - 1) / 2) * 24, y + 36, 26, '#ffe34d');
}

function enemy(c, e, x, y, time) {
  const spec = ENEMIES[e.type];
  const walking = e.stun <= 0;
  const step = walking ? time * spec.speed * 0.11 * (e.slowTime > 0 ? e.slow : 1) + e.id : 0;
  const hop = Math.abs(Math.sin(step)) * spec.size * 0.08;
  const squash = walking ? Math.cos(step * 2) * 0.04 : 0;
  oval(c, x, y + 26, spec.size * 0.32, spec.size * 0.1, '#35303f40');
  if (e.slowTime > 0) oval(c, x, y + 26, spec.size * 0.4, spec.size * 0.14, '#7ad0ff55', '#3aa8f0', 4);
  if (spec.heal) oval(c, x, y + 26, spec.reach * (0.3 + ((time * 0.7) % 1) * 0.7), spec.reach * (0.3 + ((time * 0.7) % 1) * 0.7) * 0.4, null, '#5dff8a88', 4);
  const hurt = e.hurt > 0 ? 0.12 : 0;
  standing(c, image(`art/e-${e.type}`), x, y + 34 - hop, spec.size * 1.12, 1 + squash + hurt, 1 - squash - hurt, walking ? Math.sin(step) * 0.07 : 0);
  const top = y + 24 - spec.size;
  if (e.burnTime > 0) flames(c, x, y + 14, time + e.id, spec.size * 0.28);
  if (e.frozen > 0) {
    const s = spec.size * 0.86;
    c.fillStyle = '#bfefff99';
    c.strokeStyle = '#ffffffee';
    c.lineWidth = 4;
    c.beginPath();
    [[-0.5, 0], [-0.58, -0.62], [-0.18, -1.08], [0.3, -0.98], [0.56, -0.5], [0.46, 0]].forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](x + a * s, y + 30 + b * s));
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(x - s * 0.32, y + 30 - s * 0.6);
    c.lineTo(x - s * 0.12, y + 30 - s * 0.86);
    c.stroke();
  }
  if (e.hp < e.max) {
    const w = spec.boss ? 150 : spec.size * 0.7;
    c.fillStyle = '#35303fcc';
    c.fillRect(x - w / 2 - 3, top - 3, w + 6, 14);
    c.fillStyle = e.hp / e.max > 0.5 ? '#2eb85c' : e.hp / e.max > 0.25 ? '#ffa51f' : '#f0465a';
    c.fillRect(x - w / 2, top, (w * Math.max(0, e.hp)) / e.max, 8);
  }
  if (!walking && e.frozen <= 0) for (let i = 0; i < 3; i++) write(c, '✦', x + Math.cos(time * 7 + i * 2.1) * 34, top - 16 + Math.sin(time * 7 + i * 2.1) * 10, 26, '#ffe34d');
}

function shot(c, s, ox) {
  const t = Math.min(1, s.age / s.life);
  const x = s.x0 + (s.x - s.x0) * t + ox;
  const arc = s.type === 'dart' ? 0 : Math.sin(t * Math.PI) * (s.type === 'bun' ? 110 : 60);
  const y = s.y0 + (s.y - s.y0) * t - arc;
  const img = image(`art/s-${s.type}`);
  if (!ready(img)) return;
  // 拖尾
  for (let i = 1; i <= 4; i++) {
    const back = Math.max(0, t - i * 0.07);
    const lift = s.type === 'dart' ? 0 : Math.sin(back * Math.PI) * (s.type === 'bun' ? 110 : 60);
    c.globalAlpha = 0.5 - i * 0.1;
    oval(c, s.x0 + (s.x - s.x0) * back + ox, s.y0 + (s.y - s.y0) * back - lift, 14 - i * 2, 14 - i * 2, s.crit ? '#ff3b30' : BURST[s.type]);
  }
  c.globalAlpha = 1;
  c.save();
  c.translate(x, y);
  // 竹签图本身朝右上 35 度
  c.rotate(s.type === 'dart' ? Math.atan2(s.y - s.y0, s.x - s.x0) + 0.62 : t * 7);
  const size = s.crit ? 104 : s.type === 'bun' ? 76 : 60;
  c.drawImage(img, -size / 2, -size / 2, size, size);
  c.restore();
}

const BURST = { tart: '#ffd23a', tea: '#8fe08a', bun: '#ffa51f', dart: '#ffffff' };

const LIMIT = 320; // 特效太多时丢掉最早的，手机上不卡

export function createFx() {
  let items = [];
  let shake = 0;
  const add = (item) => {
    items.push({ age: 0, ...item });
    if (items.length > LIMIT) items.splice(0, items.length - LIMIT);
  };
  return {
    add,
    shake(power) { shake = Math.max(shake, power); },
    offset() { return shake > 0.5 ? [(Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2] : [0, 0]; },
    /** 一蓬往外飞的小碎片。 */
    sparks(x, y, colors, n, speed = 260) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.65);
        add({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.5, color: colors[i % colors.length], size: 6 + Math.random() * 8, life: 0.45 + Math.random() * 0.35 });
      }
    },
    step(dt) {
      shake *= Math.pow(0.002, dt);
      for (const i of items) i.age += dt;
      items = items.filter((i) => i.age < i.life);
    },
    draw(c, ox, W, time) {
      for (const i of items) {
        const t = i.age / i.life;
        c.globalAlpha = Math.max(0, 1 - t * t);
        if (i.kind === 'burst') {
          const radius = (TOWERS[i.tower].splash || 34) * (0.35 + t * 0.65);
          oval(c, i.x + ox, i.y, radius, radius * 0.6, `${BURST[i.tower]}55`, BURST[i.tower], 6);
        } else if (i.kind === 'spark') {
          c.fillStyle = i.color;
          const size = i.size * (1 - t * 0.5);
          c.fillRect(i.x + ox + i.vx * i.age - size / 2, i.y + i.vy * i.age + 520 * i.age * i.age - size / 2, size, size);
        } else if (i.kind === 'ring') oval(c, i.x + ox, i.y, 20 + t * i.radius, (20 + t * i.radius) * 0.5, null, i.color, 10 * (1 - t) + 2);
        else if (i.kind === 'coin') {
          // 金币飞向顶上的钱袋
          const k = t * t;
          const x = i.x + ox + (i.to - i.x - ox) * k;
          const y = i.y + (44 - i.y) * k - Math.sin(t * Math.PI) * 90;
          c.globalAlpha = 1;
          oval(c, x, y, 13, 13, '#ffd23a', '#a86a00', 4);
        } else if (i.kind === 'tart') {
          const img = image('art/s-tart');
          const fall = Math.min(1, t / 0.7);
          c.globalAlpha = 1;
          if (fall < 1 && ready(img)) {
            c.save();
            c.translate(i.x + ox, i.y - (1 - fall) * 520);
            c.rotate(fall * 6);
            c.drawImage(img, -42, -42, 84, 84);
            c.restore();
          } else {
            c.globalAlpha = 1 - (t - 0.7) / 0.3;
            oval(c, i.x + ox, i.y, 30 + (t - 0.7) * 150, 15 + (t - 0.7) * 70, '#ffd23a88', '#fff3a0', 5);
          }
        } else if (i.kind === 'text') {
          const pop = i.age < 0.15 ? 0.6 + (i.age / 0.15) * 0.4 : 1;
          write(c, i.text, i.x + ox, i.y - t * 50, (i.size || 32) * pop, i.color, i.edge);
        } else if (i.kind === 'banner') {
          const slide = Math.min(1, i.age / 0.25);
          c.globalAlpha = Math.min(1, (1 - t) * 3);
          c.fillStyle = '#1a0a0acc';
          c.fillRect(0, 330, W * slide, 240);
          c.fillStyle = '#e8392f';
          c.fillRect(0, 330, W * slide, 12);
          c.fillRect(0, 558, W * slide, 12);
          standing(c, image('art/e-king'), W * 0.24 * slide, 590, 330, 1 + Math.sin(time * 9) * 0.03);
          write(c, '姜王驾到！', W * 0.6, 450, 110, '#ffd23a', '#c8161d');
        } else if (i.kind === 'flash') {
          c.globalAlpha = 0.5 * (1 - t);
          c.fillStyle = i.color;
          c.fillRect(0, 0, W, 900);
        } else if (i.kind === 'ult') {
          c.fillStyle = `rgba(40, 10, 60, ${0.55 * (1 - t)})`;
          c.fillRect(0, 0, W, 900);
          c.save();
          c.translate(W / 2, 520);
          c.rotate(i.age * 1.5);
          c.fillStyle = `rgba(255, 220, 80, ${0.4 * (1 - t)})`;
          for (let k = 0; k < 12; k++) {
            c.rotate(Math.PI / 6);
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(1300, -90);
            c.lineTo(1300, 90);
            c.fill();
          }
          c.restore();
          for (let k = 0; k < 3; k++) {
            const r = Math.max(1, t * 1300 - k * 140);
            oval(c, W / 2, 520, r, r * 0.6, null, '#fff', 16);
          }
          c.globalAlpha = Math.min(1, (1 - t) * 2.5);
          standing(c, chicken(i.chief), W / 2, 740, 430 + Math.sin((Math.min(1, t * 3) * Math.PI) / 2) * 80);
          write(c, '期待无双！', W / 2, 240, 90 + Math.min(1, t * 4) * 50, '#ffe34d', '#c8161d');
        }
        c.globalAlpha = 1;
      }
    },
  };
}

/** 各张地图飘着的东西：花瓣、落叶、亮点、萤火虫。 */
const AMBIENT = [['#ffb7d0', '#ffffff'], ['#e8a62a', '#c0582a'], ['#ffffff', '#bfefff'], ['#fff27a', '#9affc0'], ['#ff9ab8', '#ffe0a0']];
function ambient(c, W, map, time) {
  c.globalAlpha = 0.75;
  for (let i = 0; i < 18; i++) {
    const x = (i * 211 + time * (18 + (i % 5) * 9)) % (W + 60) - 30;
    const y = (i * 137 + (map === 3 ? 0 : time * (22 + (i % 4) * 8))) % 900 + Math.sin(time * 1.6 + i) * 22;
    const size = map === 3 || map === 2 ? 3 + Math.sin(time * 3 + i) * 2 : 7;
    oval(c, x, y, size, map === 3 || map === 2 ? size : size * 0.5, AMBIENT[map][i % 2]);
  }
  c.globalAlpha = 1;
}

function gift(c, g, x, y, time) {
  c.save();
  c.translate(x, y);
  oval(c, 0, 0, 56 + Math.sin(time * 8) * 6, 56 + Math.sin(time * 8) * 6, '#fff27a55');
  c.rotate(Math.sin(time * 5) * 0.15);
  c.fillStyle = '#e8392f';
  c.strokeStyle = '#35303f';
  c.lineWidth = 5;
  c.fillRect(-32, -42, 64, 84);
  c.strokeRect(-32, -42, 64, 84);
  c.fillStyle = '#c8161d';
  c.fillRect(-32, -42, 64, 24);
  oval(c, 0, -16, 17, 17, '#ffd23a', '#a86a00', 3);
  write(c, '利是', 0, 20, 24, '#ffe34d', '#8a1a10');
  c.restore();
}

export function paint(c, W, g, fx, time, chief, picked, aiming) {
  const ox = (W - 1400) / 2;
  c.imageSmoothingEnabled = !PIXEL;
  c.save();
  c.translate(...fx.offset());
  const bg = image(`art/bg-${g.map + 1}`);
  c.fillStyle = MAPS[g.map].ground;
  c.fillRect(-30, -30, W + 60, 960);
  if (ready(bg)) c.drawImage(bg, ox - 300, 0, 2000, 900);
  MAPS[g.map].slots.forEach(([x, y], i) => {
    if (!g.towers[i] && g.wave === 0) write(c, '＋', x + ox, y - 2 - Math.abs(Math.sin(time * 3)) * 6, 44, '#fff', '#c0392b');
  });
  if (aiming) {
    // 瞄准时把路照亮，点哪里砸哪里
    c.beginPath();
    MAPS[g.map].path.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + ox, y));
    c.lineJoin = 'round';
    c.lineWidth = 60;
    c.strokeStyle = `rgba(255, 226, 77, ${0.25 + Math.abs(Math.sin(time * 4)) * 0.25})`;
    c.stroke();
  }
  if (picked !== null) {
    const [x, y] = MAPS[g.map].slots[picked.slot];
    const type = g.towers[picked.slot]?.type || picked.type;
    if (type) {
      const r = rangeOf(type, g.towers[picked.slot]?.level || 1);
      oval(c, x + ox, y, r, r, '#ffffff30', '#ffffff', 5);
    }
    oval(c, x + ox, y, 66, 44, null, '#ffe34d', 7);
  }
  for (const r of g.rains) oval(c, r.x + ox, r.y, SKILLS.rain.radius, SKILLS.rain.radius * 0.62, '#ffd23a30', '#ffd23a', 5);
  const [ex, ey] = MAPS[g.map].path.at(-1);
  const list = [[ey + 2, () => {
    standing(c, chicken(chief), ex - 4 + ox, ey + 44, 116, -1, 1 + Math.sin(time * 2) * 0.02);
    write(c, `♥ ${g.lives}`, ex - 4 + ox, ey + 62, 34, '#ff6f91');
  }]];
  for (const t of g.towers) if (t) list.push([t.y, () => tower(c, g, t, t.x + ox, t.y, time, chief)]);
  for (const e of g.enemies) list.push([e.y + 1, () => enemy(c, e, e.x + ox, e.y, time)]);
  list.sort((a, b) => a[0] - b[0]);
  for (const [, draw] of list) draw();
  for (const s of g.shots) shot(c, s, ox);
  ambient(c, W, g.map, time);
  if (g.enemies.some((e) => e.frozen > 0)) { c.fillStyle = '#9fdcff2e'; c.fillRect(-30, -30, W + 60, 960); }
  if (g.gift) gift(c, g, g.gift.x + ox, g.gift.y, time);
  fx.draw(c, ox, W, time);
  c.restore();
}
