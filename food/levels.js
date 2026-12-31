// 五座城市的菜、关卡和升级。

// 每家店四样东西，按出现顺序：第一样、饮品、第二样（和第一样用同一种灶）、另一种灶的一样。
// 五家店同一个位置上的菜火候和价钱一样，换的是花样。
const ROLES = [
  { station: 'steam', cook: 5, burn: 7, price: 12 },
  { station: 'tea', cook: 1.5, burn: Infinity, price: 6 },
  { station: 'steam', cook: 6, burn: 7, price: 15 },
  { station: 'roll', cook: 4, burn: 5, price: 18 },
];

// a、b 是两种灶：art 是灶的图，verb 用在提示里；wall 是店堂，pot 是倒饮品的壶
const shops = [
  { id: 'gz', name: '广州早茶', wall: 'wall', pot: 'pot', a: { art: 'steamer', name: '蒸笼', verb: '蒸' }, b: { art: 'pan', name: '拉肠炉', source: 'jar' },
    dishes: [['hargow', '虾饺'], ['tea', '普洱茶'], ['siumai', '烧卖'], ['cheung', '肠粉']] },
  { id: 'hk', name: '香港茶餐厅', wall: 'wall-hk', pot: 'pot-hk', a: { art: 'bake', name: '烤盘', verb: '烤' }, b: { art: 'soup', name: '汤锅' },
    dishes: [['bolo', '菠萝油'], ['milktea', '丝袜奶茶'], ['toast', '西多士'], ['fishball', '咖喱鱼蛋']] },
  { id: 'fs', name: '佛山甜品', wall: 'wall-fs', pot: 'pot', a: { art: 'steamer', name: '蒸笼', verb: '蒸' }, b: { art: 'pan', name: '煎锅' },
    dishes: [['skin', '双皮奶'], ['herbal', '凉茶'], ['trotter', '扎蹄'], ['fishcake', '煎鱼饼']] },
  { id: 'mo', name: '澳门饼家', wall: 'wall-mo', pot: 'pot-mo', a: { art: 'bake', name: '烤盘', verb: '烤' }, b: { art: 'pan', name: '煎锅' },
    dishes: [['tart', '葡挞'], ['coffee', '咖啡'], ['almond', '杏仁饼'], ['porkbun', '猪扒包']] },
  { id: 'sz', name: '深圳大排档', wall: 'wall-sz', pot: 'pot-sz', a: { art: 'grill', name: '烤架', verb: '烤' }, b: { art: 'soup', name: '砂锅' },
    dishes: [['pigeon', '烤乳鸽'], ['lemontea', '柠檬茶'], ['oyster', '生蚝'], ['coconut', '椰子鸡']] },
];

export const DISHES = {};
export const CITIES = shops.map((shop, k) => ({
  ...shop,
  dishes: shop.dishes.map(([id, name], role) => {
    DISHES[id] = { ...ROLES[role], name, price: Math.round(ROLES[role].price * (1 + 0.1 * k)), drink: ROLES[role].station === 'tea' };
    return id;
  }),
  // 越往后的城市客人来得稍密、耐心稍差
  rush: 1 - 0.015 * k,
}));
export const cityOf = (id) => CITIES.find((c) => c.id === id) || CITIES[0];

// count 这一关卖几样，guests 客人数，gap 隔几秒来一位，patience 肯等几秒，most 一单最多几样
export const LEVELS = [
  { count: 1, guests: 6, gap: 7, patience: 32, most: 1, tip: '点{A}下面的{0}，{V}好了点一下端给客人' },
  { count: 2, guests: 8, gap: 6.5, patience: 32, most: 2, tip: '客人要喝{1}，点茶壶' },
  { count: 3, guests: 9, gap: 6, patience: 32, most: 2, tip: '新菜：{2}，比{0}多{V}一会儿' },
  { count: 3, guests: 10, gap: 5.5, patience: 30, most: 2, tip: '{V}好太久会糊，糊了点一下倒掉' },
  { count: 4, guests: 10, gap: 5.5, patience: 32, most: 2, tip: '新菜：{3}，用{B}做' },
  { count: 4, guests: 11, gap: 5.2, patience: 30, most: 2, tip: '没人要的可以先放保温台' },
  { count: 4, guests: 13, gap: 4.4, patience: 28, most: 3, tip: '大单来了，一位点三样' },
  { count: 4, guests: 14, gap: 4.2, patience: 28, most: 3, tip: '5 秒内连着招呼好客人有连击' },
  { count: 4, guests: 15, gap: 3.9, patience: 27, most: 3, tip: '忙不过来就先升级' },
  { count: 4, guests: 18, gap: 3.6, patience: 27, most: 3, tip: '人最多的时候，撑住！' },
];

export function tipOf(city, n) {
  const words = { A: city.a.name, B: city.b.name, V: city.a.verb };
  city.dishes.forEach((d, i) => { words[i] = DISHES[d].name; });
  return LEVELS[n].tip.replace(/\{(\w)\}/g, (_, key) => words[key]);
}

export const UPGRADES = [
  { id: 'steamers', name: '灶位', text: '多一个蒸笼/烤盘', values: [2, 3, 4], cost: [200, 500] },
  { id: 'fire', name: '猛火灶', text: '做得更快', values: [1, 0.85, 0.72], cost: [250, 600] },
  { id: 'tray', name: '保温台', text: '多放一份', values: [1, 2, 3], cost: [120, 300] },
  { id: 'food', name: '好食材', text: '菜价更高', values: [1, 1.15, 1.3], cost: [300, 700] },
  { id: 'decor', name: '靓装修', text: '客人肯多等', values: [1, 1.15, 1.3], cost: [200, 500] },
];
