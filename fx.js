// 消消乐的特效。全部画在 stage 上，带 .fx 类，用完自己移除。

const COLORS = ['#f0434f', '#ffad2f', '#ffc43d', '#8bdbe6', '#ff7c9a', '#7ed957', '#b18cff'];
const SVG = 'http://www.w3.org/2000/svg';

export function createFx(stage, board, svg) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let particles = 0;

  function spawn(className, x, y, parent = stage) {
    const el = document.createElement('div');
    el.className = `fx ${className}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    parent.append(el);
    return el;
  }

  function play(el, frames, options, done) {
    const animation = el.animate(frames, { fill: 'forwards', easing: 'ease-out', ...options });
    animation.onfinish = () => {
      el.remove();
      done?.();
    };
  }

  const shake = (strength) => {
    if (calm) return;
    const s = strength;
    board.animate([[0, 0], [-s, s], [s, -s], [-s, -s], [s, s], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: 280 });
  };

  return {
    shake,

    // 碎片：颜色跟着被消掉的棋子。同屏数量设上限，免得低端手机卡。
    burst(x, y, color, size) {
      if (calm) return;
      for (let i = 0; i < 7 && particles < 140; i++, particles++) {
        const dot = spawn(i % 3 ? 'bit' : 'bit square', x, y);
        dot.style.background = i % 2 ? color : COLORS[(i + particles) % COLORS.length];
        const angle = (i / 7) * Math.PI * 2 + Math.random();
        const far = size * (0.6 + Math.random() * 0.8);
        play(dot, [
          { transform: 'translate(0, 0) scale(1.3)', opacity: 1 },
          { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far + size * 0.5}px) scale(.2) rotate(200deg)`, opacity: 0 },
        ], { duration: 420 + Math.random() * 260 }, () => { particles--; });
      }
    },

    text(x, y, content, className) {
      const el = spawn(className, x, y);
      el.textContent = content;
      // 靠边的文字往里收
      const half = el.offsetWidth * 0.6;
      el.style.left = `${Math.max(half, Math.min(x, stage.clientWidth - half))}px`;
      play(el, [
        { transform: 'translate(-50%, -50%) scale(.4)', opacity: 0 },
        { transform: 'translate(-50%, -70%) scale(1.2)', opacity: 1, offset: 0.2 },
        { transform: 'translate(-50%, -90%) scale(1)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%, -130%) scale(1)', opacity: 0 },
      ], { duration: className === 'praise' ? 900 : 700 });
    },

    // 整行或整列的光束
    beam(x, y, width, height, horizontal) {
      const el = spawn('beam', x, y);
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
      const axis = horizontal ? 'X' : 'Y';
      play(el, [
        { transform: `scale${axis}(.05)`, opacity: 1 },
        { transform: `scale${axis}(1)`, opacity: 1, offset: 0.5 },
        { transform: `scale${axis}(1)`, opacity: 0 },
      ], { duration: 380 });
    },

    ring(x, y, size) {
      const el = spawn('ring', x, y);
      el.style.width = el.style.height = `${size}px`;
      play(el, [
        { transform: 'translate(-50%, -50%) scale(.2)', opacity: 1 },
        { transform: 'translate(-50%, -50%) scale(1.3)', opacity: 0 },
      ], { duration: 420 });
      shake(7);
    },

    // 彩虹：从中心向每个目标拉一道闪电
    zap(from, targets) {
      targets.forEach(([x, y], i) => {
        const line = document.createElementNS(SVG, 'line');
        line.setAttribute('class', 'fx zap');
        line.setAttribute('x1', from[0]);
        line.setAttribute('y1', from[1]);
        line.setAttribute('x2', x);
        line.setAttribute('y2', y);
        line.style.stroke = COLORS[i % COLORS.length];
        svg.append(line);
        setTimeout(() => line.remove(), 380);
      });
    },

    confetti() {
      if (calm) return;
      for (let i = 0; i < 70; i++) {
        const el = spawn('confetti', Math.random() * stage.clientWidth, -20);
        el.style.background = COLORS[i % COLORS.length];
        play(el, [
          { transform: 'translate(0, 0) rotate(0deg)' },
          { transform: `translate(${Math.random() * 120 - 60}px, ${stage.clientHeight + 40}px) rotate(${Math.random() * 900}deg)` },
        ], { duration: 900 + Math.random() * 700, delay: Math.random() * 300, fill: 'both', easing: 'ease-in' });
      }
    },

    clear() {
      document.querySelectorAll('.fx').forEach((el) => el.remove());
      particles = 0;
    },
  };
}
