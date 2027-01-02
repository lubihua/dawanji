// 一关里的经营逻辑，不碰页面。
import { DISHES, LEVELS, UPGRADES, CITIES, cityOf, starsOf } from './levels.js?v=b274d8e9a4';

export const SEATS = 4;
export const PAN_COUNT = 2;
export const COMBO_TIME = 5;
export const FACES = 22;
export const SKILL_NEED = 4; // 招呼好几位客人，绝招充满一次
export const PRINCE = 22;

export function values(owned = {}) {
  const up = Object.fromEntries(UPGRADES.map((u) => [u.id, u.values[Math.min(owned[u.id] || 0, u.values.length - 1)]]));
  const extra = Object.fromEntries(UPGRADES.map((u) => [u.id, starsOf(u, owned[u.id] || 0)]));
  // 灶位和保温台的格子摆不下更多了，满级后改成加别的
  up.burn = 1 + 0.1 * extra.steamers;
  up.tip = 1 + 0.08 * extra.tray;
  up.food += 0.05 * extra.food;
  up.decor += 0.05 * extra.decor;
  // 越升越快，但做菜时间最多减到满级时的一半
  up.fire *= 0.5 + 0.5 * 0.94 ** extra.fire;
  return up;
}

function seeded(seed) {
  let s = seed * 7919 + 17;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

/** 这一关会来的客人，每次玩都一样。 */
export function guestList(n, city = 'gz') {
  const level = LEVELS[n];
  const shop = cityOf(city);
  const dishes = shop.dishes.slice(0, level.count);
  const random = seeded(n + 1 + 100 * CITIES.indexOf(shop));
  const newest = dishes.at(-1);
  const list = Array.from({ length: level.guests }, (_, i) => {
    const size = i < 2 ? 1 : level.kind === 'feast' ? 3 : 1 + Math.floor(random() * level.most);
    const order = Array.from({ length: size }, () => dishes[Math.floor(random() * dishes.length)]);
    if (i === 0) order[0] = newest; // 第一位就点新菜
    // 高峰关：四个一拨，拨和拨之间留出喘气的时间
    const burst = level.kind === 'rush' || level.kind === 'final';
    const at = burst ? Math.floor(i / 4) * 4 * level.gap + (i % 4) * 0.8 : i * level.gap;
    return { order, face: 1 + Math.floor(random() * FACES), at: 0.8 + at * shop.rush, vip: 0 };
  });
  // 贵客：第 3 关起一位付双倍；第 7 关起再来一位王子付三倍。vip 就是付几倍
  if (n >= 2) list[Math.floor(list.length * 0.55)].vip = 2;
  if (n >= 6) Object.assign(list[Math.floor(list.length * 0.8)], { vip: 3, face: PRINCE });
  if (level.kind === 'vip') list.forEach((g, i) => { if (i % 3 === 1 && !g.vip) g.vip = 2; });
  if (level.kind === 'final') Object.assign(list[Math.floor(list.length * 0.35)], { vip: 3, face: PRINCE });
  return list;
}

// 贵客的耐心打几折
const HURRY = { 2: 0.8, 3: 0.75 };

// ---- 每关小任务 ----
const TASKS = {
  keep: { text: '不让任何客人气走', ok: (s) => s.lost === 0 },
  combo: { text: '打出 3 连击', ok: (s) => s.best >= 2 },
  clean: { text: '一锅都不烧糊', ok: (s) => s.burnt === 0 },
  vip: { text: '招呼好每一位贵客', ok: (s) => s.vipServed === s.vips },
};
export const taskOf = (shift) => TASKS[shift.task];
/** 任务奖金：大约是一星线的四分之一，只进钱包，不算星级。 */
export const taskReward = (shift) => Math.round((shift.goals[0] * 0.25) / 5) * 5;

/** 绝招“满堂彩”：锅里的全部刚好熟，在座客人的耐心回满。 */
export function useSkill(shift) {
  if (shift.done || shift.charge < SKILL_NEED) return [];
  shift.charge = 0;
  for (const station of ['steam', 'roll', 'tea']) {
    for (const food of shift[station]) if (food) food.t = DISHES[food.dish].cook * shift.up.fire + 0.001;
  }
  for (const guest of shift.seats) if (guest && !guest.leaving) guest.left = guest.patience;
  return [{ type: 'skill' }];
}

/** 星级线：按菜钱算，三星要靠小费和连击。 */
export function goals(n, city = 'gz') {
  const sales = guestList(n, city).reduce((sum, g) => sum + g.order.reduce((a, d) => a + DISHES[d].price, 0), 0);
  return [0.75, 1.18, 1.5].map((k) => Math.round((sales * k) / 5) * 5);
}

/** 店里同时出现的客人不重样，也不和厨师撞脸：撞了就顺着往后换一只。 */
function freeFace(shift, face) {
  const used = new Set([shift.chef, ...shift.seats.map((g) => g?.face)]);
  while (used.has(face)) face = (face % FACES) + 1;
  return face;
}

export function createShift(n, owned = {}, city = 'gz', chef = 1) {
  const up = values(owned);
  const queue = guestList(n, city);
  const tasks = ['keep', 'combo', 'clean', ...(queue.some((c) => c.vip) ? ['vip'] : [])];
  return {
    task: tasks[(n + CITIES.indexOf(cityOf(city))) % tasks.length],
    charge: 0,
    best: 0,
    burnt: 0,
    vips: queue.filter((c) => c.vip).length,
    vipServed: 0,
    city: cityOf(city).id,
    level: n,
    chef,
    up,
    time: 0,
    coins: 0,
    combo: 0,
    lastDone: -99,
    queue,
    seats: Array(SEATS).fill(null),
    steam: Array(up.steamers).fill(null),
    roll: Array(PAN_COUNT).fill(null),
    tea: [null],
    tray: Array(up.tray).fill(null),
    goals: goals(n, city),
    lost: 0,
    done: false,
  };
}

export const stars = (shift) => shift.goals.filter((g) => shift.coins >= g).length;

export function progress(shift, food) {
  const dish = DISHES[food.dish];
  const cook = dish.cook * shift.up.fire;
  const burn = dish.burn * shift.up.burn;
  if (food.t < cook) return { state: 'cooking', k: food.t / cook };
  if (food.t < cook + burn) return { state: 'ready', k: (food.t - cook) / burn };
  return { state: 'burnt', k: 1 };
}

/** 下锅。没有空位返回 false。 */
export function start(shift, dish) {
  const station = shift[DISHES[dish].station];
  const free = station.indexOf(null);
  if (free < 0 || shift.done) return false;
  station[free] = { dish, t: 0 };
  return true;
}

/** 正在等这道菜、耐心最少的那位。 */
function wants(shift, dish) {
  let best = -1;
  shift.seats.forEach((g, i) => {
    if (!g || g.leaving || !g.need.includes(dish)) return;
    if (best < 0 || g.left / g.patience < shift.seats[best].left / shift.seats[best].patience) best = i;
  });
  return best;
}

function serve(shift, seat, dish, events) {
  const guest = shift.seats[seat];
  const price = Math.round(DISHES[dish].price * shift.up.food * (guest.vip || 1));
  guest.need.splice(guest.need.indexOf(dish), 1);
  guest.paid += price;
  guest.left = Math.min(guest.patience, guest.left + guest.patience * 0.12);
  shift.coins += price;
  events.push({ type: 'serve', seat, dish, price });
  if (guest.need.length) return;
  shift.combo = shift.time - shift.lastDone <= COMBO_TIME ? shift.combo + 1 : 0;
  shift.lastDone = shift.time;
  const tip = Math.round(guest.paid * 0.3 * shift.up.tip * (guest.left / guest.patience)) + Math.min(shift.combo, 5) * 3;
  shift.coins += tip;
  guest.leaving = 'happy';
  shift.best = Math.max(shift.best, shift.combo);
  shift.charge = Math.min(SKILL_NEED, shift.charge + 1);
  if (guest.vip) shift.vipServed++;
  guest.gone = 1;
  events.push({ type: 'happy', seat, tip, combo: shift.combo, vip: guest.vip });
}

/** 点锅里（或蒸笼、茶位）的东西。 */
export function tap(shift, station, i) {
  const events = [];
  const food = shift[station][i];
  if (!food || shift.done) return events;
  const { state } = progress(shift, food);
  if (state === 'cooking') return events;
  if (state === 'burnt') {
    shift[station][i] = null;
    shift.coins = Math.max(0, shift.coins - 3);
    events.push({ type: 'trash', station, i });
    return events;
  }
  const seat = wants(shift, food.dish);
  if (seat >= 0) {
    shift[station][i] = null;
    events.push({ type: 'fly', from: [station, i], seat, dish: food.dish });
    serve(shift, seat, food.dish, events);
    return events;
  }
  const free = shift.tray.indexOf(null);
  if (free < 0) { events.push({ type: 'full' }); return events; }
  shift[station][i] = null;
  shift.tray[free] = food.dish;
  events.push({ type: 'store', from: [station, i], to: free, dish: food.dish });
  return events;
}

export function tapTray(shift, i) {
  const events = [];
  const dish = shift.tray[i];
  if (!dish || shift.done) return events;
  const seat = wants(shift, dish);
  if (seat < 0) return events;
  shift.tray[i] = null;
  events.push({ type: 'fly', from: ['tray', i], seat, dish });
  serve(shift, seat, dish, events);
  return events;
}

export function update(shift, dt) {
  const events = [];
  if (shift.done) return events;
  shift.time += dt;
  for (const station of ['steam', 'roll', 'tea']) {
    shift[station].forEach((food, i) => {
      if (!food) return;
      const before = progress(shift, food).state;
      food.t += dt;
      const after = progress(shift, food).state;
      if (before !== after) events.push({ type: after, station, i });
      if (before !== after && after === 'burnt') shift.burnt++;
    });
  }
  shift.seats.forEach((guest, i) => {
    if (!guest) return;
    if (guest.leaving) {
      if ((guest.gone -= dt) <= 0) shift.seats[i] = null;
      return;
    }
    guest.left -= dt;
    if (guest.left <= 0) {
      guest.leaving = 'angry';
      guest.gone = 1;
      shift.lost++;
      events.push({ type: 'angry', seat: i });
    }
  });
  const free = shift.seats.indexOf(null);
  if (free >= 0 && shift.queue.length && shift.time >= shift.queue[0].at) {
    const next = shift.queue.shift();
    const patience = LEVELS[shift.level].patience * cityOf(shift.city).rush * shift.up.decor * (HURRY[next.vip] || 1);
    shift.seats[free] = { need: [...next.order], face: freeFace(shift, next.face), patience, left: patience, paid: 0, leaving: null, gone: 0, age: shift.time, vip: next.vip };
    events.push({ type: 'arrive', seat: free, vip: next.vip });
  }
  if (!shift.queue.length && shift.seats.every((s) => !s)) {
    shift.done = true;
    events.push({ type: 'end' });
  }
  return events;
}
