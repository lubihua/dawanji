// 消消乐的界面：交换相邻两个，连成三个及以上就消除。限定步数，达成目标过关。
// 目标是分数（goal.score）或收集指定的鸡（goal.collect），自由模式和闯关共用。
import { createGrid, findSwap, isAdjacent, swap, playMove, clearMatches, collapse, blast, sprinkle, specials, scoreOf } from './match3.js?v=9a1fdd6188';
import { createFx } from './fx.js?v=9a1fdd6188';

// 自由模式的三档。size 是 [短边, 长边]；stars 是二星、三星分数。分数线按模拟对局定。
export const FREE = {
  easy: { size: [6, 7], kinds: 5, moves: 20, goal: { score: 2000 }, stars: [2800, 3500], hints: 5 },
  normal: { size: [7, 8], kinds: 6, moves: 22, goal: { score: 2000 }, stars: [2700, 3300], hints: 3 },
  hard: { size: [7, 9], kinds: 7, moves: 22, goal: { score: 1600 }, stars: [2200, 2700], hints: 3 },
};
const STEP_MS = 190;
const BONUS_MAX = 8; // 过关后最多有几步剩余步数变成奖励
const PRAISE = ['Good!', 'Great!', 'Excellent!', 'Amazing!', 'Unbelievable!'];
const TINTS = ['#ffd3da', '#ffe39a', '#bfeaf2', '#cdefc0', '#e2d2ff', '#ffd1a8', '#c6d4ff'];
const SPARKS = ['#f0435f', '#f5a800', '#22b8d6', '#4cbb4c', '#8d62e8', '#ff8124', '#4a74ee'];
const NAMES = { row: '横消', col: '竖消', bomb: '炸弹', rainbow: '彩虹' };
// 第一次生成某种特殊棋子时的说明
const TIPS = {
  row: '横消鸡 ↔：消掉它，清一整行',
  col: '竖消鸡 ↕：消掉它，清一整列',
  bomb: '炸弹鸡 ✹：消掉它，炸掉周围一圈',
  rainbow: '彩虹球 ★：和旁边任意一只互换，消掉场上那一种',
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// config 是一关的设置；id 有值表示闯关。
export function startCrush({ stage, board: boardEl, line, config, id, set, ui }) {
  const { size: [short, long], kinds: count, moves, goal, stars, hints = 3 } = config;
  const [rows, cols] = stage.clientWidth > stage.clientHeight ? [short, long] : [long, short];
  // 只从颜色、装扮差别大的角色里挑，免得认错。
  // 闯关时每关用哪几种是固定的，重玩不会变。
  const kinds = id
    ? Array.from({ length: count }, (_, i) => set.distinct[(id * 3 + i) % set.distinct.length])
    : [...set.distinct].sort(() => Math.random() - 0.5).slice(0, count);
  const need = (goal.collect ?? []).map(([index, total]) => ({ kind: kinds[index], left: total }));
  const grid = createGrid(rows, cols, kinds);
  const state = { score: 0, moves, hints, selected: null, busy: false, best: 1 };
  const fx = createFx(stage, boardEl, line.ownerSVGElement);
  const elements = new Map(); // 棋子 → 元素
  let cell = 0;
  let alive = true;

  boardEl.replaceChildren();
  boardEl.style.gridTemplate = 'none';
  boardEl.classList.add('crush');

  function elementOf(piece) {
    let el = elements.get(piece);
    if (el) return el;
    el = document.createElement('button');
    const gem = document.createElement('span');
    const img = document.createElement('img');
    img.alt = '';
    gem.append(img);
    el.append(gem);
    boardEl.append(el);
    elements.set(piece, el);
    dress(piece, el);
    return el;
  }

  // 同一种角色固定一种底色，扫一眼就能分辨。
  function dress(piece, el) {
    el.className = `candy ${piece.special ?? ''}`;
    const [gem] = el.children;
    gem.style.backgroundColor = piece.kind ? TINTS[kinds.indexOf(piece.kind)] : '';
    gem.firstChild.hidden = !piece.kind;
    if (piece.kind) gem.firstChild.src = set.src(piece.kind);
  }

  function put(el, r, c) {
    el.dataset.r = r;
    el.dataset.c = c;
    el.style.width = el.style.height = `${cell}px`;
    // 位置放在外层，缩放动画放在里层的 gem 上，两者不会互相干扰
    el.style.transform = `translate(${c * cell}px, ${r * cell}px)`;
  }

  function render() {
    grid.forEach((row, r) => row.forEach((piece, c) => {
      if (!piece) return;
      const el = elementOf(piece);
      put(el, r, c);
      el.setAttribute('aria-label', `${r + 1} 行 ${c + 1} 列 ${NAMES[piece.special] ?? ''}`);
    }));
  }

  function layout() {
    cell = Math.floor(Math.min(stage.clientWidth / cols, stage.clientHeight / rows, 110));
    ui.place(cell * cols, cell * rows);
    render();
  }

  const reached = () => (goal.score ? state.score >= goal.score : need.every((n) => !n.left));

  // 收集目标：每种鸡的头像加上还差几只
  function goalChips() {
    const box = document.createElement('span');
    box.className = 'goals';
    for (const { kind, left } of need) {
      const img = document.createElement('img');
      img.src = set.src(kind);
      img.alt = `${kind} 号`;
      img.style.backgroundColor = TINTS[kinds.indexOf(kind)];
      box.append(img, left ? String(left) : '✓');
    }
    return box;
  }

  function stats() {
    const target = goal.score ? { 目标: goal.score } : { 收集: goalChips() };
    ui.stats({ 步数: state.moves, 分数: state.score, ...target }, { best: !id });
    ui.tools({ hint: { count: state.hints, off: !state.hints || !state.moves || reached() } });
  }

  const center = ([r, c]) => [boardEl.offsetLeft + (c + 0.5) * cell, boardEl.offsetTop + (r + 0.5) * cell];

  function showEffects(effects) {
    for (const effect of effects) {
      const [x, y] = center(effect.at);
      if (effect.type === 'row') fx.beam(boardEl.offsetLeft, y - cell * 0.3, cell * cols, cell * 0.6, true);
      if (effect.type === 'col') fx.beam(x - cell * 0.3, boardEl.offsetTop, cell * 0.6, cell * rows, false);
      if (effect.type === 'bomb') fx.ring(x, y, cell * (effect.radius * 2 + 1.4));
      if (effect.type === 'rainbow') {
        fx.zap([x, y], effect.targets.map(center));
        fx.shake(4);
      }
    }
    if (effects.length) ui.beep(180);
  }

  // 把一波消除的结果演出来，然后下落补位。
  async function animate(result, chain) {
    state.best = Math.max(state.best, chain);
    const gained = scoreOf(result, chain);
    state.score += gained;
    for (const { piece } of result.cleared) {
      const wanted = need.find((n) => n.kind === piece.kind);
      if (wanted?.left) wanted.left--;
    }
    stats();
    ui.beep(520 * 2 ** (Math.min(chain - 1, 8) / 6));
    showEffects(result.effects);

    for (const { at, piece } of result.cleared) {
      const el = elementOf(piece);
      dress(piece, el); // 组合技可能刚把它变成了特殊棋子
      put(el, ...at);
      el.classList.add('pop');
      elements.delete(piece);
      setTimeout(() => el.remove(), STEP_MS);
      const tint = kinds.indexOf(piece.kind);
      fx.burst(...center(at), SPARKS[tint] ?? '#ffffff', cell);
    }
    const middle = result.cleared[Math.floor(result.cleared.length / 2)];
    if (middle) fx.text(...center(middle.at), `+${gained}`, 'points');
    if (chain > 1) {
      fx.text(stage.clientWidth / 2, stage.clientHeight * 0.4, `${PRAISE[Math.min(chain - 2, PRAISE.length - 1)]} ×${chain}`, 'praise');
    }
    for (const { at, piece } of result.spawned) {
      const el = elementOf(piece);
      put(el, ...at);
      el.classList.add('born');
    }
    ui.explain(result.spawned.map(({ piece }) => piece.special), TIPS);
    await wait(STEP_MS);
    if (!alive) return;

    for (const { piece, c, from } of collapse(grid, kinds)) put(elementOf(piece), from, c); // 先放在棋盘上方
    boardEl.getBoundingClientRect(); // 让起始位置生效，过渡动画才会出现
    render();
    await wait(STEP_MS + 60);
  }

  // 连锁：一波接一波，直到没有三连。
  async function cascade(result, chain) {
    while (result && alive) {
      await animate(result, chain);
      chain++;
      result = alive && clearMatches(grid);
    }
    return chain;
  }

  function select(at) {
    boardEl.querySelector('.selected')?.classList.remove('selected');
    state.selected = at;
    if (at) elementOf(grid[at[0]][at[1]]).classList.add('selected');
  }

  const locked = () => state.busy || !state.moves || reached();

  async function move(a, b) {
    state.busy = true;
    select(null);
    boardEl.querySelectorAll('.hinted').forEach((el) => el.classList.remove('hinted'));
    swap(grid, a, b);
    render();
    await wait(STEP_MS);
    if (!alive) return;
    swap(grid, a, b);

    const result = playMove(grid, a, b);
    if (!result) {
      render(); // 凑不成，换回去
      ui.beep(220);
      await wait(STEP_MS);
      state.busy = false;
      return;
    }
    state.moves--;
    await cascade(result, 1);
    if (!alive) return;

    if (reached()) return win();
    if (!state.moves) return end();
    if (!findSwap(grid)) reset();
    state.busy = false;
  }

  // 过关：剩下的步数变成直线棋子，连同场上的特殊棋子一起引爆。
  async function win() {
    fx.text(stage.clientWidth / 2, stage.clientHeight * 0.4, '过关！', 'praise');
    fx.confetti();
    await wait(600);
    if (!alive) return;
    const bonus = Math.min(state.moves, BONUS_MAX);
    state.moves = 0;
    for (const [r, c] of sprinkle(grid, bonus)) dress(grid[r][c], elementOf(grid[r][c]));
    stats();
    await wait(bonus ? 500 : 0);
    // 连锁里还会生成新的特殊棋子，最多引爆三轮
    for (let round = 0; round < 3 && alive; round++) {
      const left = specials(grid);
      if (!left.length) break;
      await cascade(blast(grid, left), 1);
    }
    if (alive) end();
  }

  // 无步可走：换一盘新的，分数和步数保留。
  function reset() {
    createGrid(rows, cols, kinds).forEach((row, r) => row.forEach((piece, c) => { grid[r][c] = piece; }));
    elements.clear();
    boardEl.replaceChildren();
    render();
    ui.toast('没有能换的了，换一盘');
  }

  function end() {
    const passed = reached();
    const got = passed ? 1 + stars.filter((s) => state.score >= s).length : 0;
    if (passed) fx.confetti();
    const lines = [goal.score ? `得分 ${state.score} / 目标 ${goal.score}` : `得分 ${state.score}`];
    if (id) lines[0] = `第 ${id} 关 · ${lines[0]}`;
    const missing = need.reduce((sum, n) => sum + n.left, 0);
    if (missing) lines.push(`还差 ${missing} 只没收集到`);
    if (state.best > 1) lines.push(`最高连锁 ×${state.best}`);
    ui.finish({
      title: passed ? `${'★'.repeat(got)}${'☆'.repeat(3 - got)}` : '差一点点',
      lines,
      score: state.score,
      lowerIsBetter: false,
      stars: got,
    });
  }

  function choose(at) {
    if (locked()) return;
    const previous = state.selected;
    if (previous && isAdjacent(previous, at)) return move(previous, at);
    if (previous && previous[0] === at[0] && previous[1] === at[1]) return select(null);
    select(at);
    ui.beep(520);
  }

  // 两种操作：依次点两个，或按住往某个方向滑。
  let drag = null;
  const positionOf = (el) => [Number(el.dataset.r), Number(el.dataset.c)];
  boardEl.onpointerdown = (event) => {
    const el = event.target.closest('.candy');
    drag = el && { from: positionOf(el), x: event.clientX, y: event.clientY };
  };
  boardEl.onpointermove = (event) => {
    if (!drag || locked()) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * 0.35) return;
    const [r, c] = drag.from;
    const to = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
    drag = null;
    if (grid[to[0]]?.[to[1]]) move([r, c], to);
  };
  boardEl.onclick = (event) => {
    // 滑动成功后 drag 已清空，这次 click 不再当作点选。
    const el = event.target.closest('.candy');
    if (el && (drag || event.detail === 0)) choose(positionOf(el));
    drag = null;
  };

  fx.clear();
  layout();
  stats();

  return {
    layout,
    hint() {
      const found = !locked() && findSwap(grid);
      if (!found || !state.hints || boardEl.querySelector('.hinted')) return;
      state.hints--;
      found.forEach(([r, c]) => elementOf(grid[r][c]).classList.add('hinted'));
      stats();
    },
    stop() {
      alive = false;
      fx.clear();
      boardEl.classList.remove('crush');
      boardEl.onpointerdown = boardEl.onpointermove = boardEl.onclick = null;
    },
  };
}
