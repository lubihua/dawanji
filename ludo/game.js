// 飞行棋规则。只管数据，不碰页面。
// 位置 pos：-2 机场，-1 起飞点，0..50 外圈（从自己的起点数起），51..55 自己的终点跑道，56 到达。
export const HANGAR = -2;
export const READY = -1;
export const DONE = 56;
export const TRACK = 52;
export const LAST_OUTER = 50;
export const FLY_FROM = 18;
export const FLY_TO = 30;
export const CROSS = 55; // 飞越对家终点跑道时经过的那一格

export const cellOf = (player, pos) => (player * 13 + pos) % TRACK;
export const takesOff = (die) => die >= 5;

export function createGame(seats, count = 4) {
  if (seats.filter((s) => s !== 'off').length < 2) throw new Error('至少两方');
  return {
    seats: [...seats],
    planes: seats.map((s) => (s === 'off' ? [] : Array(count).fill(HANGAR))),
    turn: seats.findIndex((s) => s !== 'off'),
    die: 0,
    sixes: 0,
    winner: -1,
  };
}

export function movable(state) {
  if (!state.die || state.winner >= 0) return [];
  return state.planes[state.turn]
    .map((pos, i) => (pos !== DONE && (pos !== HANGAR || takesOff(state.die)) ? i : -1))
    .filter((i) => i >= 0);
}

export function nextTurn(state) {
  state.die = 0;
  state.sixes = 0;
  do state.turn = (state.turn + 1) % 4; while (state.seats[state.turn] === 'off');
}

/** 掷出 die。返回 'move'（去选棋子）、'none'（没棋可走）或 'triple'（连续第三个 6）。后两种接着调 pass。 */
export function roll(state, die) {
  state.die = die;
  state.sixes = die === 6 ? state.sixes + 1 : 0;
  if (state.sixes >= 3) return 'triple';
  return movable(state).length ? 'move' : 'none';
}

/** 没棋可走时结束这一掷：掷出 6 还能再掷，第三个 6 除外。 */
export function pass(state) {
  if (state.die === 6 && state.sixes < 3) state.die = 0;
  else nextTurn(state);
}

/**
 * 走第 i 架。返回动画用的事件：
 * {type:'walk', path:[...]}、{type:'takeoff'}、{type:'jump', to}、{type:'fly', to}、
 * {type:'hit', player, plane, from}、{type:'done'}、{type:'win'}
 */
export function move(state, i) {
  if (!movable(state).includes(i)) throw new Error('这架现在走不了');
  const me = state.turn;
  const mine = state.planes[me];
  const events = [];
  const strike = (match) => {
    state.planes.forEach((planes, player) => {
      if (player === me) return;
      planes.forEach((pos, plane) => {
        if (match(player, pos)) {
          planes[plane] = HANGAR;
          events.push({ type: 'hit', player, plane, from: pos });
        }
      });
    });
  };
  const land = (pos) => {
    mine[i] = pos;
    if (pos >= 0 && pos <= LAST_OUTER) strike((player, p) => p >= 0 && p <= LAST_OUTER && cellOf(player, p) === cellOf(me, pos));
  };
  const jump = (to) => { events.push({ type: 'jump', to }); land(to); };
  const fly = () => {
    events.push({ type: 'fly', to: FLY_TO });
    strike((player, p) => player === (me + 2) % 4 && p === CROSS);
    land(FLY_TO);
  };

  const from = mine[i];
  if (from === HANGAR) {
    mine[i] = READY;
    events.push({ type: 'takeoff' });
  } else {
    const path = [];
    let pos = from;
    let step = 1;
    for (let n = 0; n < state.die; n++) {
      if (pos === DONE) step = -1; // 点数多了就在终点折返
      pos += step;
      path.push(pos);
    }
    events.push({ type: 'walk', path });
    land(pos);
    const bounced = step < 0;
    if (!bounced && pos >= 0 && pos < LAST_OUTER && pos % 4 === 2) {
      if (pos === FLY_FROM) {
        fly();
        jump(FLY_TO + 4);
      } else {
        jump(pos + 4);
        if (mine[i] === FLY_FROM) fly();
      }
    }
    if (mine[i] === DONE) events.push({ type: 'done' });
  }

  if (mine.every((p) => p === DONE)) {
    state.winner = me;
    state.die = 0;
    events.push({ type: 'win' });
  } else pass(state);
  return events;
}

/** 对手几个骰子点数内能打到这里。 */
function threats(state, me, pos) {
  if (pos < 0 || pos > LAST_OUTER) return 0;
  const cell = cellOf(me, pos);
  let n = 0;
  state.planes.forEach((planes, player) => {
    if (player === me) return;
    for (const p of planes) {
      if (p < READY || p > LAST_OUTER) continue;
      const gap = (cell - cellOf(player, Math.max(p, 0)) + TRACK) % TRACK + (p === READY ? 1 : 0);
      if (gap >= 1 && gap <= 6) n++;
    }
  });
  return n;
}

/** 电脑挑一架：能赢、能到、能打人优先，其次走得远、别停在别人跟前。 */
export function choose(state, random = Math.random) {
  const me = state.turn;
  let best = -1;
  let top = -Infinity;
  for (const i of movable(state)) {
    const next = structuredCloneSafe(state);
    const before = next.planes[me][i];
    const events = move(next, i);
    const after = next.planes[me][i];
    let score = (after - before) + random();
    if (next.winner === me) score += 1000;
    if (after === DONE) score += 100;
    if (before === HANGAR) score += 30;
    score += events.filter((e) => e.type === 'hit').length * 60;
    if (after > LAST_OUTER && before <= LAST_OUTER) score += 25;
    score += (threats(state, me, before) - threats(next, me, after)) * 18;
    if (score > top) { top = score; best = i; }
  }
  return best;
}

// iOS 15.4 之前没有 structuredClone
function structuredCloneSafe(state) {
  return JSON.parse(JSON.stringify(state));
}
