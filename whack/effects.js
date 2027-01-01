// 打击特效：大锤、爆炸星、大字、飞星和震屏。都画在蒸笼上面单独一层，不挡点击。
import { ART } from './art-mode.js?v=9c270eaadd';

const src = (name) => `${ART}art/${name}.webp?v=9c270eaadd`;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// 先下载好，第一下敲下去就有图
export const preload = () => ['hammer', 'pow', 'star'].forEach((name) => { new Image().src = src(name); });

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

export function hammer(layer, { x, y, size }) {
  const h = size * 0.95;
  // 转轴在柄的末端：砸到底时锤头正好落在角色上
  const el = picture(layer, 'hammer', x + h * 0.62, y + h * 0.5, h * 0.74);
  run(el, [
    { transform: 'translate(-50%, -100%) rotate(35deg) scale(1.15)', opacity: 1 },
    { transform: 'translate(-50%, -100%) rotate(-55deg) scale(1.25)', opacity: 1, offset: 0.3 },
    { transform: 'translate(-50%, -100%) rotate(-50deg) scale(1.2)', opacity: 1, offset: 0.65 },
    { transform: 'translate(-50%, -100%) rotate(-5deg) scale(1)', opacity: 0 },
  ], { duration: 300, easing: 'ease-out' });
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
