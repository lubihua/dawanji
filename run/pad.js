// 键盘和手柄的通用支持。卡丁车、大冒险、城市跑酷各放一份，内容要保持一致（test/pad.test.js 会检查）。
// 菜单里：方向键 / 摇杆移动高亮框，回车 / A 确认，Esc / B 返回，手柄 Start 按主按钮。
// 游戏里：键盘沿用各游戏原有按键（这里只管 Esc / P 暂停），手柄按键交给游戏自己映射。

// 手柄标准布局的按键序号
const BUTTONS = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, up: 12, down: 13, left: 14, right: 15 };
const DIRS = ['up', 'down', 'left', 'right'];
const DEAD = 0.18;
const KEY_DIRS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
// 画面转了 90 度时（手机竖着、游戏横着画），游戏里的方向对应屏幕上的方向
const TURNED = { left: 'up', right: 'down', up: 'right', down: 'left' };

/**
 * 从 from 出发朝 dir 方向找最合适的下一个。rects 是屏幕上的矩形；返回下标，没有就是 -1。
 * 先看正前方有多远，再罚偏离的程度。
 */
export function pick(from, rects, dir) {
  const across = dir === 'left' || dir === 'right';
  const sign = dir === 'right' || dir === 'down' ? 1 : -1;
  const mid = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
  const [fx, fy] = mid(from);
  let best = -1;
  let score = Infinity;
  rects.forEach((r, i) => {
    const [x, y] = mid(r);
    const ahead = (across ? x - fx : y - fy) * sign;
    if (ahead < 4) return;
    // 两个矩形在垂直方向上重叠就算正对着
    const gap = across ? Math.max(0, r.top - from.bottom, from.top - r.bottom) : Math.max(0, r.left - from.right, from.left - r.right);
    const off = Math.abs(across ? y - fy : x - fx);
    const s = ahead + gap * 4 + off * 0.5;
    if (s < score) { score = s; best = i; }
  });
  return best;
}

const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const items = (layer) => [...layer.querySelectorAll('button, a[href]')].filter((el) => !el.disabled && shown(el));

/**
 * @param {object} game
 * playing() 正在操控角色；layer() 当前该接收菜单操作的容器（没有就返回 null）；
 * back() 返回上一层；pause() 暂停；press(名字) 游戏中手柄按下一次；
 * preferred(layer) 可选，进入这一层时默认高亮谁；turned() 可选，画面是否转了 90 度。
 */
export function createPad(game) {
  const held = { axis: 0, dx: 0, dy: 0 }; // axis 是摇杆的横向力度，dx / dy 只算十字键
  for (const name in BUTTONS) held[name] = false;
  let before = {};
  let stale = {}; // 在菜单里按下、还没松开的键，回到游戏时不算数
  let wasPlaying = false;
  let repeat = { dir: '', at: 0 };
  const memory = new WeakMap();

  const nav = () => document.body.classList.add('nav');
  function focus(el) {
    el.focus();
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function current(layer) {
    const el = document.activeElement;
    return el && el !== layer && layer.contains(el) && !el.disabled && shown(el) ? el : null;
  }
  function initial(layer) {
    const list = items(layer);
    const old = memory.get(layer);
    return [old, game.preferred?.(layer), list.find((el) => el.classList.contains('primary')), list.find((el) => el.getAttribute('aria-pressed') === 'true'), list[0]]
      .find((el) => el && list.includes(el));
  }
  function move(dir) {
    const layer = game.layer();
    if (!layer) return;
    nav();
    const from = current(layer);
    if (!from) {
      const el = initial(layer);
      if (el) focus(el);
      return;
    }
    const way = game.turned?.() ? TURNED[dir] : dir;
    const list = items(layer).filter((el) => el !== from);
    const i = pick(from.getBoundingClientRect(), list.map((el) => el.getBoundingClientRect()), way);
    if (i >= 0) {
      memory.set(layer, list[i]);
      focus(list[i]);
      return;
    }
    // 那个方向没有按钮了，就滚动（看长说明用）
    const amount = dir === 'up' ? -90 : dir === 'down' ? 90 : 0;
    let box = from;
    while (box && box.scrollHeight <= box.clientHeight + 2) box = box.parentElement;
    (box || document.scrollingElement).scrollBy(0, amount);
  }
  function confirm() {
    const layer = game.layer();
    if (!layer) return;
    nav();
    const el = current(layer);
    if (el) {
      memory.set(layer, el);
      el.click();
    } else {
      const first = initial(layer);
      if (first) focus(first);
    }
  }
  function primary() {
    const layer = game.layer();
    if (!layer) return;
    const el = items(layer).find((b) => b.classList.contains('primary'));
    if (el) el.click(); else confirm();
  }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (game.playing()) {
      if (e.code !== 'Escape' && e.code !== 'KeyP') return;
      if (!e.repeat) { nav(); game.pause(); }
    } else if (KEY_DIRS[e.code]) move(KEY_DIRS[e.code]);
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { if (!e.repeat) confirm(); }
    else if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyP') { if (!e.repeat) game.back(); }
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  // 空格在松开时也会触发点击，菜单里已经点过了
  addEventListener('keyup', (e) => { if (!game.playing() && e.code === 'Space') e.preventDefault(); }, true);
  addEventListener('pointerdown', () => document.body.classList.remove('nav', 'pad-on'), true);

  function read() {
    const now = { axis: 0, dx: 0, dy: 0 };
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      for (const name in BUTTONS) {
        const b = pad.buttons[BUTTONS[name]];
        if (b && (b.pressed || b.value > 0.4)) now[name] = true;
      }
      const down = (n) => (pad.buttons[BUTTONS[n]]?.pressed ? 1 : 0);
      now.dx = now.dx || down('right') - down('left');
      now.dy = now.dy || down('down') - down('up');
      const x = pad.axes[0] || 0;
      const y = pad.axes[1] || 0;
      if (Math.abs(x) > DEAD && Math.abs(x) > Math.abs(now.axis)) now.axis = Math.sign(x) * Math.min(1, (Math.abs(x) - DEAD) / (0.9 - DEAD));
      // 摇杆推过一半也当方向键；取推得多的那个方向，免得斜着推出两个动作
      if (Math.max(Math.abs(x), Math.abs(y)) > 0.55) now[Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down')] = true;
    }
    return now;
  }

  function poll(time) {
    requestAnimationFrame(poll);
    if (document.hidden) return;
    const now = read();
    const playing = game.playing();
    const pressed = Object.keys(BUTTONS).filter((n) => now[n] && !before[n]);
    if (pressed.length || Math.abs(now.axis) > 0.3) document.body.classList.add('pad-on');
    if (playing && !wasPlaying) stale = { ...now };
    for (const name in stale) if (!now[name]) delete stale[name];
    before = now;
    wasPlaying = playing;

    for (const name in BUTTONS) held[name] = playing && !!now[name] && !stale[name];
    held.axis = playing ? now.axis : 0;
    held.dx = playing ? now.dx : 0;
    held.dy = playing && held.up + held.down > 0 ? now.dy : 0;

    if (playing) {
      repeat.dir = '';
      for (const name of pressed) {
        if (name === 'start' || name === 'back') { nav(); game.pause(); break; }
        game.press?.(name);
      }
    } else {
      const dir = DIRS.find((d) => now[d]) || '';
      if (dir && (dir !== repeat.dir || time >= repeat.at)) {
        repeat = { dir, at: time + (dir !== repeat.dir ? 380 : 140) };
        move(dir);
      } else if (!dir) repeat.dir = '';
      if (pressed.includes('a')) confirm();
      else if (pressed.includes('b') || pressed.includes('back')) game.back();
      else if (pressed.includes('start')) primary();
      // 换了一层（弹窗开关、换页）后，把高亮框带过去
      const layer = game.layer();
      if (layer && document.body.classList.contains('nav') && !current(layer)) {
        const el = initial(layer);
        if (el) focus(el);
      }
    }
    game.frame?.(held);
  }
  addEventListener('gamepadconnected', () => {
    const note = document.createElement('div');
    note.id = 'pad-note';
    note.textContent = '手柄已连接';
    document.body.append(note);
    setTimeout(() => note.remove(), 2000);
    nav();
  });
  requestAnimationFrame(poll);
  return { held };
}
