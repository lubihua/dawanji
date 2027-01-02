// 大湾区 11 座城市的菜、关卡和升级。

// 每家店四样东西，按出现顺序：第一样、饮品、第二样（和第一样用同一种灶）、另一种灶的一样。
// 各家店同一个位置上的菜火候一样，换的是花样；越靠后的城市价钱越高。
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
  { id: 'zh', name: '珠海海鲜档', wall: 'wall-zh', pot: 'pot-zh', a: { art: 'steamer', name: '蒸笼', verb: '蒸' }, b: { art: 'grill', name: '烤架' },
    dishes: [['scallop', '蒜蓉扇贝'], ['coconutmilk', '椰汁'], ['crab', '清蒸膏蟹'], ['squid', '烤鱿鱼']] },
  { id: 'dg', name: '东莞腊味铺', wall: 'wall-dg', pot: 'pot-dg', a: { art: 'steamer', name: '蒸笼', verb: '蒸' }, b: { art: 'soup', name: '汤锅' },
    dishes: [['sausage', '腊肠'], ['soymilk', '豆浆'], ['fishbun', '鱼包'], ['laifen', '厚街濑粉']] },
  { id: 'hz', name: '惠州客家菜', wall: 'wall-hz', pot: 'pot-hz', a: { art: 'steamer', name: '蒸笼', verb: '蒸' }, b: { art: 'pan', name: '煎锅' },
    dishes: [['kourou', '梅菜扣肉'], ['chrysanthemum', '菊花茶'], ['saltchicken', '盐焗鸡'], ['tofu', '酿豆腐']] },
  { id: 'zs', name: '中山茶果铺', wall: 'wall-zs', pot: 'pot-zs', a: { art: 'steamer', name: '蒸笼', verb: '蒸' }, b: { art: 'pan', name: '煎锅' },
    dishes: [['chaguo', '茶果'], ['plum', '酸梅汤'], ['fish', '脆肉鲩'], ['tarocake', '芋头糕']] },
  { id: 'jm', name: '江门烧鹅档', wall: 'wall-jm', pot: 'pot-jm', a: { art: 'steamer', name: '蒸笼', verb: '蒸' }, b: { art: 'grill', name: '烤架' },
    dishes: [['ribs', '陈皮骨'], ['cane', '甘蔗汁'], ['eelrice', '黄鳝饭'], ['goose', '烧鹅']] },
  { id: 'zq', name: '肇庆裹蒸铺', wall: 'wall-zq', pot: 'pot-zq', a: { art: 'steamer', name: '蒸笼', verb: '蒸' }, b: { art: 'soup', name: '砂锅' },
    dishes: [['zongzi', '裹蒸粽'], ['osmanthus', '桂花茶'], ['qianshi', '芡实糕'], ['veggie', '鼎湖上素']] },
];

export const DISHES = {};
export const CITIES = shops.map((shop, k) => ({
  ...shop,
  dishes: shop.dishes.map(([id, name], role) => {
    DISHES[id] = { ...ROLES[role], name, price: Math.round(ROLES[role].price * (1 + 0.1 * k)), drink: ROLES[role].station === 'tea' };
    return id;
  }),
  // 越往后的城市客人来得稍密、耐心稍差
  rush: Math.max(0.92, 1 - 0.015 * k),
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
  // 第 11 关起是挑战关，kind 决定这一关的花样（见 game.js 的 guestList），title 显示在选关页
  { count: 4, guests: 20, gap: 2.8, patience: 26, most: 2, kind: 'rush', title: '早市', tip: '早市高峰：客人一拨一拨地来' },
  { count: 4, guests: 18, gap: 3.0, patience: 25, most: 2, kind: 'vip', title: '贵客', tip: '贵客宴：金色气泡特别多，先招呼他们' },
  { count: 4, guests: 20, gap: 3.0, patience: 17, most: 2, kind: 'hurry', title: '急单', tip: '赶时间：客人不肯久等' },
  { count: 4, guests: 14, gap: 4.0, patience: 28, most: 3, kind: 'feast', title: '大胃', tip: '大胃王：每位都点三样' },
  { count: 4, guests: 24, gap: 2.7, patience: 25, most: 3, kind: 'final', title: '大宴', tip: '收官大宴：一拨接一拨，还有两位王子' },
];

export function tipOf(city, n) {
  const words = { A: city.a.name, B: city.b.name, V: city.a.verb };
  city.dishes.forEach((d, i) => { words[i] = DISHES[d].name; });
  return LEVELS[n].tip.replace(/\{(\w)\}/g, (_, key) => words[key]);
}

// values / cost 是原来的几级；满级后还能一直升（“星级”），每级的好处见 star，数值见 starValues
export const UPGRADES = [
  { id: 'steamers', name: '灶位', text: '多一个蒸笼/烤盘', star: '更不容易糊', values: [2, 3, 4], cost: [200, 500] },
  { id: 'fire', name: '猛火灶', text: '做得更快', star: '再快一点', values: [1, 0.85, 0.72], cost: [250, 600] },
  { id: 'tray', name: '保温台', text: '多放一份', star: '小费更多', values: [1, 2, 3], cost: [120, 300] },
  { id: 'food', name: '好食材', text: '菜价更高', star: '菜价再涨', values: [1, 1.15, 1.3], cost: [300, 700] },
  { id: 'decor', name: '靓装修', text: '客人肯多等', star: '再多等会', values: [1, 1.15, 1.3], cost: [200, 500] },
];

export const MAX_OWNED = 999;
/** 超过原来的满级几级。 */
export const starsOf = (u, have) => Math.max(0, have - u.cost.length);
/** 下一级要多少钱：满级后从最后一级的价钱起，每级贵两成五，凑成 50 的整数。 */
export function costOf(u, have) {
  if (have < u.cost.length) return u.cost[have];
  return Math.round((u.cost.at(-1) * 1.25 ** (starsOf(u, have) + 1)) / 50) * 50;
}
