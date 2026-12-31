// 广州早茶：菜、关卡和升级。
export const DISHES = {
  hargow: { name: '虾饺', station: 'steam', cook: 5, burn: 7, price: 12 },
  siumai: { name: '烧卖', station: 'steam', cook: 6, burn: 7, price: 15 },
  cheung: { name: '肠粉', station: 'roll', cook: 4, burn: 5, price: 18 },
  tea: { name: '普洱茶', station: 'tea', cook: 1.5, burn: Infinity, price: 6 },
};

// guests 客人数，gap 隔几秒来一位，patience 肯等几秒，most 一单最多几样
export const LEVELS = [
  { dishes: ['hargow'], guests: 6, gap: 7, patience: 32, most: 1, tip: '点蒸笼下面的虾饺，蒸好了点一下端给客人' },
  { dishes: ['hargow', 'tea'], guests: 8, gap: 6.5, patience: 32, most: 2, tip: '客人要喝茶，点茶壶' },
  { dishes: ['hargow', 'tea', 'siumai'], guests: 9, gap: 6, patience: 32, most: 2, tip: '新菜：烧卖，比虾饺多蒸一会儿' },
  { dishes: ['hargow', 'tea', 'siumai'], guests: 10, gap: 5.5, patience: 30, most: 2, tip: '蒸好太久会糊，糊了点一下倒掉' },
  { dishes: ['hargow', 'tea', 'siumai', 'cheung'], guests: 10, gap: 5.5, patience: 32, most: 2, tip: '新菜：肠粉，舀米浆上拉肠炉' },
  { dishes: ['hargow', 'tea', 'siumai', 'cheung'], guests: 11, gap: 5.2, patience: 30, most: 2, tip: '没人要的点心可以先放保温台' },
  { dishes: ['hargow', 'tea', 'siumai', 'cheung'], guests: 13, gap: 4.4, patience: 28, most: 3, tip: '大单来了，一位点三样' },
  { dishes: ['hargow', 'tea', 'siumai', 'cheung'], guests: 14, gap: 4.2, patience: 28, most: 3, tip: '5 秒内连着招呼好客人有连击' },
  { dishes: ['hargow', 'tea', 'siumai', 'cheung'], guests: 15, gap: 3.9, patience: 27, most: 3, tip: '忙不过来就先升级' },
  { dishes: ['hargow', 'tea', 'siumai', 'cheung'], guests: 18, gap: 3.6, patience: 27, most: 3, tip: '早市高峰，撑住！' },
];

export const UPGRADES = [
  { id: 'steamers', name: '蒸笼', text: '多一个蒸笼', values: [2, 3, 4], cost: [200, 500] },
  { id: 'fire', name: '猛火灶', text: '做得更快', values: [1, 0.85, 0.72], cost: [250, 600] },
  { id: 'tray', name: '保温台', text: '多放一份', values: [1, 2, 3], cost: [120, 300] },
  { id: 'food', name: '好食材', text: '菜价更高', values: [1, 1.15, 1.3], cost: [300, 700] },
  { id: 'decor', name: '靓装修', text: '客人肯多等', values: [1, 1.15, 1.3], cost: [200, 500] },
];

export const NEXT_KEYS = 15; // 攒够这么多星开下一家
