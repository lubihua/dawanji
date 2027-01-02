// 击掌特效：手掌、爱心、爆炸星、大字、飞星和震屏。都画在蒸笼上面单独一层，不挡点击。
import { ART } from './art-mode.js?v=b60b1c31a0';

const src = (name) => `${ART}art/${name}.webp?v=b60b1c31a0`;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// 先下载好，第一下敲下去就有图
export const preload = () => ['hand', 'heart', 'pow', 'star'].forEach((name) => { new Image().src = src(name); });

function add(layer, tag, className, x, y) {
  const el = document.createElement(tag);
  el.className = className;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layer.append(el);
  return el;
}
function picture(layer, name, x, y, width) {
  const el = add(layer, 'img', `fx-${name}`, x, y);
  el.src = src(name);
  el.alt = '';
  el.style.width = `${width}px`;
  return el;
}
const run = (el, frames, options) => {
  el.animate(frames, { fill: 'forwards', ...options });
  // 用定时器清理：切到后台时动画事件可能不来
  setTimeout(() => el.remove(), options.duration + (options.delay || 0) + 40);
};

/** 蒸笼里角色的位置（相对特效层）。 */
export function spot(layer, hole) {
  const a = layer.getBoundingClientRect();
  const b = hole.getBoundingClientRect();
  return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.width * 0.36, size: b.width };
}

/** 手掌从右下方伸上来，和鸡击掌。 */
export function hand(layer, { x, y, size }) {
  const el = picture(layer, 'hand', x + size * 0.3, y + size * 0.24, size * 0.6);
  run(el, [
    { transform: `translate(-50%, -50%) translate(${size * 0.7}px, ${size * 0.8}px) rotate(20deg) scale(1.35)`, opacity: 0.6 },
    { transform: 'translate(-50%, -50%) rotate(-14deg) scale(1.15)', opacity: 1, offset: 0.28 },
    { transform: 'translate(-50%, -50%) rotate(-20deg) scale(.92)', opacity: 1, offset: 0.45 },
    { transform: 'translate(-50%, -50%) rotate(-12deg) scale(1.05)', opacity: 1, offset: 0.7 },
    { transform: `translate(-50%, -50%) translate(${size * 0.35}px, ${size * 0.4}px) rotate(8deg) scale(1)`, opacity: 0 },
  ], { duration: 360, easing: 'ease-out' });
}

/** 一颗大爱心砰地跳出来。 */
export function bigHeart(layer, { x, y, size }, scale = 1) {
  const el = picture(layer, 'heart', x, y - size * 0.42, size * 0.72 * scale);
  run(el, [
    { transform: 'translate(-50%, -50%) scale(.2)', opacity: 0.95 },
    { transform: 'translate(-50%, -50%) scale(1.2)', opacity: 0.95, offset: 0.3 },
    { transform: 'translate(-50%, -50%) scale(.95)', opacity: 0.85, offset: 0.5 },
    { transform: 'translate(-50%, -62%) scale(1.35)', opacity: 0 },
  ], { duration: 480, easing: 'ease-out' });
}

/** 小爱心左摇右摆往上飘。 */
export function hearts(layer, { x, y, size }, count = 7) {
  for (let i = 0; i < count; i++) {
    const dx = (i / Math.max(1, count - 1) - 0.5) * size * 1.5 + (Math.random() - 0.5) * size * 0.3;
    const rise = size * (0.8 + Math.random() * 0.9);
    const sway = (i % 2 ? 1 : -1) * size * 0.14;
    const el = picture(layer, 'heart', x, y, size * (0.16 + Math.random() * 0.16));
    run(el, [
      { transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 },
      { transform: `translate(-50%, -50%) translate(${dx * 0.7 + sway}px, ${-rise * 0.45}px) rotate(${sway > 0 ? 16 : -16}deg) scale(1.15)`, opacity: 1, offset: 0.45 },
      { transform: `translate(-50%, -50%) translate(${dx - sway}px, ${-rise}px) rotate(${sway > 0 ? -12 : 12}deg) scale(.9)`, opacity: 0 },
    ], { duration: 750 + Math.random() * 250, easing: 'ease-out' });
  }
}

export function burst(layer, { x, y, size }, scale = 1) {
  const el = picture(layer, 'pow', x, y, size * 1.1 * scale);
  const turn = Math.random() * 40 - 20;
  run(el, [
    { transform: `translate(-50%, -50%) rotate(${turn}deg) scale(.2)`, opacity: 1 },
    { transform: `translate(-50%, -50%) rotate(${turn + 12}deg) scale(1.15)`, opacity: 1, offset: 0.3 },
    { transform: `translate(-50%, -50%) rotate(${turn + 20}deg) scale(1)`, opacity: 0.9, offset: 0.55 },
    { transform: `translate(-50%, -50%) rotate(${turn + 30}deg) scale(1.3)`, opacity: 0 },
  ], { duration: 420, easing: 'ease-out' });
}

export function stars(layer, { x, y, size }, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const far = size * (0.7 + Math.random() * 0.5);
    const el = picture(layer, 'star', x, y, size * (0.16 + Math.random() * 0.14));
    run(el, [
      { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
      { transform: `translate(-50%, -50%) translate(${Math.cos(a) * far * 0.8}px, ${Math.sin(a) * far * 0.8 - size * 0.25}px) rotate(220deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(-50%, -50%) translate(${Math.cos(a) * far}px, ${Math.sin(a) * far + size * 0.15}px) rotate(420deg) scale(.5)`, opacity: 0 },
    ], { duration: 620, easing: 'ease-out' });
  }
}

/** 大字：砸出来、弹一下、往上飘走。 */
export function shout(layer, { x, y }, text, { size, className = '', delay = 0, duration = 700 }) {
  const margin = text.length * size * 0.55;
  const el = add(layer, 'b', `fx-word ${className}`, Math.max(margin, Math.min(layer.clientWidth - margin, x)), y);
  el.textContent = text;
  el.style.fontSize = `${size}px`;
  const tilt = Math.random() * 20 - 10;
  run(el, [
    { transform: `translate(-50%, -50%) rotate(${tilt}deg) scale(2.4)`, opacity: 0 },
    { transform: `translate(-50%, -50%) rotate(${tilt}deg) scale(.85)`, opacity: 1, offset: 0.18 },
    { transform: `translate(-50%, -50%) rotate(${tilt}deg) scale(1.08)`, opacity: 1, offset: 0.32 },
    { transform: `translate(-50%, -80%) rotate(${tilt}deg) scale(1)`, opacity: 1, offset: 0.75 },
    { transform: `translate(-50%, -140%) rotate(${tilt}deg) scale(1)`, opacity: 0 },
  ], { duration, delay, easing: 'ease-out', fill: 'both' });
}

export function shake(board, power) {
  if (calm()) return;
  const frames = [0, 1, -0.8, 0.6, -0.4, 0.2, 0].map((k, i) => ({ transform: `translate(${k * power * (i % 2 ? 0.6 : -0.6)}px, ${k * power}px)` }));
  board.animate(frames, { duration: 120 + power * 14 });
}

export function flash(layer, color) {
  if (calm()) return;
  const el = add(layer, 'div', 'fx-flash', 0, 0);
  el.style.background = color;
  run(el, [{ opacity: 0.75 }, { opacity: 0 }], { duration: 380 });
}

/** 安卓手机顺带震一下（iPhone 不支持）。 */
export function buzz(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* 不能震就算了 */ }
}
