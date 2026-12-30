// 两种玩法共用的界面，都是点两张相同的牌来消除：
// 连连看（anywhere = false）还要求连线不超过两个弯；消消乐（anywhere = true）不看位置。
import { createBoard, findPath, findMove, reshuffle, isSame, findSame, nextCombo } from './logic.js';

// size 是 [短边, 长边]，开局时按屏幕方向决定哪个是列数。
// 对数不超过图片张数（20），所以每局里每种角色只出现一对，不会重复。
const LEVELS = {
  easy: { size: [4, 6], hints: 5, shuffles: 3 },
  normal: { size: [5, 6], hints: 3, shuffles: 2 },
  hard: { size: [5, 8], hints: 3, shuffles: 2 },
};
const LINE_MS = 260;
const MARGIN = 0.4; // 四周给绕外圈的连线留的空位（单位：格）
// 连击的间隔上限。连连看要找路线，放宽一秒。
const COMBO_MS = { link: 5000, crush: 4000 };
const BURST_FROM = 5; // 几连起炸彩色圆点
const COLORS = ['#f0434f', '#ffad2f', '#ffc43d', '#8bdbe6', '#ff7c9a'];

export function startGame({ stage, board: boardEl, line, level, set, ui, anywhere }) {
  const { size: [short, long], hints, shuffles } = LEVELS[level];
  const [rows, cols] = stage.clientWidth > stage.clientHeight ? [short, long] : [long, short];
  const board = createBoard(rows, cols, set.count);
  const state = { left: (rows * cols) / 2, selected: null, hints, shuffles, seconds: 0, timer: null, combo: 0, maxCombo: 0, matchedAt: 0 };
  const margin = anywhere ? 0 : MARGIN;
  const nextMove = () => (anywhere ? findSame(board) : findMove(board));
  let cell;
  let alive = true;

  clearFx();
  boardEl.replaceChildren();
  boardEl.style.gridTemplate = `repeat(${rows}, 1fr) / repeat(${cols}, 1fr)`;
  const tiles = board.map((row, r) => row.map((_, c) => {
    const tile = document.createElement('button');
    tile.className = 'tile';
    tile.dataset.r = r;
    tile.dataset.c = c;
    tile.append(document.createElement('img'));
    tile.onclick = () => choose(r, c);
    boardEl.append(tile);
    return tile;
  }));

  function paint() {
    board.forEach((row, r) => row.forEach((kind, c) => {
      const tile = tiles[r][c];
      tile.className = kind ? 'tile' : 'tile gone';
      if (!kind) return;
      tile.firstChild.src = set.src(kind);
      tile.setAttribute('aria-label', `${r + 1} 行 ${c + 1} 列，${kind} 号`);
    }));
  }

  function layout() {
    const maxWidth = stage.clientWidth / (cols + margin);
    const maxHeight = stage.clientHeight / (rows + margin);
    const width = Math.floor(Math.min(maxWidth, maxHeight, 150));
    cell = { width, height: Math.floor(Math.min(maxHeight, width * set.tall)) };
    ui.place(cell.width * cols, cell.height * rows);
  }

  function stats() {
    ui.stats({ 用时: ui.time(state.seconds), 剩余: `${state.left} 对` });
    ui.tools({
      hint: { count: state.hints, off: !state.hints || !state.left },
      // 消消乐不会出现死局，用不着洗牌
      shuffle: anywhere ? null : { count: state.shuffles, off: !state.shuffles || !state.left },
    });
  }

  // 第一次操作才开始计时；页面切到后台时不累加。
  function startClock() {
    state.timer ??= setInterval(() => {
      if (document.hidden) return;
      state.seconds++;
      stats();
    }, 1000);
  }

  function drawPath(path) {
    // 外圈的点往里收，让线贴着棋盘边走。
    const center = (i, count, size) => (i < 0 ? -MARGIN / 4 : i >= count ? count + MARGIN / 4 : i + 0.5) * size;
    line.setAttribute('points', path.map(([r, c]) =>
      `${boardEl.offsetLeft + center(c, cols, cell.width)},${boardEl.offsetTop + center(r, rows, cell.height)}`).join(' '));
  }

  function addFx(className, x, y, life) {
    const el = document.createElement('div');
    el.className = `fx ${className}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    stage.append(el);
    setTimeout(() => el.remove(), life);
    return el;
  }

  function clearFx() {
    stage.querySelectorAll('.fx').forEach((el) => el.remove());
  }

  // 在刚消掉的那张牌上弹出连击数，连得够多再炸一圈圆点。
  function celebrate(tile) {
    const x = boardEl.offsetLeft + tile.offsetLeft + tile.offsetWidth / 2;
    const y = boardEl.offsetTop + tile.offsetTop + tile.offsetHeight / 2;
    stage.querySelectorAll('.combo').forEach((el) => el.remove());
    const label = addFx('combo', x, y, 900);
    label.textContent = `连击 ×${state.combo}`;
    label.style.fontSize = `${Math.min(20 + state.combo * 2, 40)}px`;
    // 靠边的牌，文字往里收，别超出屏幕
    const half = label.offsetWidth * 0.6; // 弹出时会放大，多留一点
    label.style.left = `${Math.max(half, Math.min(x, stage.clientWidth - half))}px`;
    if (state.combo < BURST_FROM) return;
    for (let i = 0; i < 10; i++) {
      const dot = addFx('dot', x, y, 700);
      const angle = (i / 10) * Math.PI * 2;
      dot.style.background = COLORS[i % COLORS.length];
      dot.style.setProperty('--dx', `${Math.cos(angle) * 60}px`);
      dot.style.setProperty('--dy', `${Math.sin(angle) * 60}px`);
    }
  }

  function choose(r, c) {
    if (!board[r][c]) return;
    startClock();
    const previous = state.selected;
    if (previous) {
      const [pr, pc] = previous;
      tiles[pr][pc].classList.remove('selected');
      state.selected = null;
      if (pr === r && pc === c) return;
      if (anywhere) {
        if (isSame(board, previous, [r, c])) return match(previous, [r, c]);
      } else {
        const path = findPath(board, previous, [r, c]);
        if (path) return match(previous, [r, c], path);
        if (board[pr][pc] === board[r][c]) ui.toast('这两个连不上');
      }
    }
    state.selected = [r, c];
    tiles[r][c].classList.add('selected');
    ui.beep(520);
  }

  function match(a, b, path) {
    const pair = [a, b].map(([r, c]) => tiles[r][c]);
    // 逻辑上立刻清空，动画期间玩家可以继续点别的牌。
    board[a[0]][a[1]] = board[b[0]][b[1]] = 0;
    state.left--;
    tiles.flat().forEach((tile) => tile.classList.remove('hinted'));
    pair.forEach((tile) => tile.classList.add('matched'));
    if (path) drawPath(path);
    const now = Date.now();
    state.combo = nextCombo(state.combo, state.matchedAt, now, anywhere ? COMBO_MS.crush : COMBO_MS.link);
    state.matchedAt = now;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    if (state.combo > 1) celebrate(pair[1]);
    // 每连一次升两个半音，到第九连封顶
    ui.beep(780 * 2 ** (Math.min(state.combo - 1, 8) / 6));
    stats();
    // 现在就记下是不是最后一对：手快时前一对的动画还没播完，剩余数已经是 0 了
    const last = !state.left;
    if (last) clearInterval(state.timer);

    setTimeout(() => {
      pair.forEach((tile) => tile.classList.add('gone'));
      if (!alive) return;
      line.setAttribute('points', '');
      if (last) {
        ui.finish(state.seconds, state.maxCombo);
      } else if (state.left && !nextMove()) {
        shuffleBoard();
        ui.toast('没有能连的了，已自动洗牌');
      }
    }, LINE_MS);
  }

  function shuffleBoard() {
    reshuffle(board);
    state.selected = null;
    line.setAttribute('points', '');
    paint();
  }

  paint();
  layout();
  stats();

  // 网慢时牌面会先空着，给个说明，免得以为坏了。
  const waiting = () => tiles.flat().filter((t) => !t.classList.contains('gone') && !t.firstChild.naturalWidth).length;
  let slow = false;
  const loading = setInterval(() => {
    const count = waiting();
    if (count) ui.toast(`图片加载中，还差 ${count} 张…`);
    else {
      clearInterval(loading);
      if (slow) ui.toast('图片加载好了');
    }
    slow ||= count > 0;
  }, 900);

  return {
    layout,
    hint() {
      const move = nextMove();
      if (!move || !state.hints || boardEl.querySelector('.hinted')) return;
      startClock();
      state.hints--;
      move.forEach(([r, c]) => tiles[r][c].classList.add('hinted'));
      stats();
    },
    shuffle() {
      if (!state.shuffles || !state.left) return;
      startClock();
      state.shuffles--;
      shuffleBoard();
      stats();
    },
    stop() {
      alive = false;
      clearFx();
      clearInterval(loading);
      clearInterval(state.timer);
    },
  };
}
