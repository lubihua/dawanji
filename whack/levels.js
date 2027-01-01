// 十二关。stay 是冒头停多久（秒），gap 是隔多久冒下一个，max 是同时最多几个。
// mix 是各种角色出现的权重；target 是过关分数（决战关是打倒姜王）。
export const LEVELS = [
  { id: 1, city: '广州早茶楼', wall: 'wall', time: 30, rows: 3, stay: 1.7, gap: 0.85, max: 2, target: 400, mix: { chick: 9, cracker: 1 }, tip: '大湾鸡冒头就拍，鞭炮不能敲' },
  { id: 2, city: '香港冰室', wall: 'wall-hk', time: 35, rows: 3, stay: 1.6, gap: 0.8, max: 2, target: 600, mix: { chick: 8, cracker: 2, tart: 1, prince: 1 }, tip: '戴皇冠的是王子，打到扣 100 分' },
  { id: 3, city: '佛山祖庙', wall: 'wall-fs', time: 35, rows: 3, stay: 1.45, gap: 0.75, max: 3, target: 900, mix: { chick: 7, runner: 3, cracker: 2, tart: 1, prince: 1 }, tip: '闪电鸡缩得快，分也高' },
  { id: 4, city: '澳门饼家', wall: 'wall-mo', time: 40, rows: 3, stay: 1.45, gap: 0.72, max: 3, target: 1200, mix: { chick: 6, runner: 2, helmet: 2, cracker: 2, tart: 1, prince: 1 }, tip: '戴安全帽的要敲两下' },
  { id: 5, city: '深圳大排档', wall: 'wall-sz', time: 40, rows: 3, stay: 1.35, gap: 0.66, max: 3, target: 1600, mix: { chick: 6, runner: 3, helmet: 2, cracker: 3, tart: 1, tea: 0.7, prince: 1 }, tip: '敲到凉茶，时间停 4 秒' },
  { id: 6, city: '珠海海鲜档', wall: 'wall-zh', time: 35, rows: 3, stay: 1.25, gap: 0.75, max: 3, boss: 18, mix: { chick: 5, runner: 2, cracker: 3, tea: 0.5 }, tip: '鸡王来了！追着拍 18 下' },
  { id: 7, city: '东莞腊味铺', wall: 'wall-dg', time: 40, rows: 4, stay: 1.35, gap: 0.62, max: 4, target: 2000, mix: { chick: 6, runner: 3, helmet: 2, cracker: 3, tart: 1, tea: 0.5, prince: 1 }, tip: '蒸笼变成十二个了' },
  { id: 8, city: '惠州客家楼', wall: 'wall-hz', time: 45, rows: 4, stay: 1.25, gap: 0.58, max: 4, target: 2300, mix: { chick: 5, runner: 4, helmet: 2, cracker: 3, tart: 1, tea: 0.5, prince: 1 }, tip: '闪电鸡多起来了' },
  { id: 9, city: '中山茶果铺', wall: 'wall-zs', time: 45, rows: 4, stay: 1.2, gap: 0.55, max: 4, target: 2500, mix: { chick: 4, runner: 3, helmet: 4, cracker: 3, tart: 1, tea: 0.6, prince: 1 }, tip: '安全帽成群，稳住连击' },
  { id: 10, city: '江门烧鹅档', wall: 'wall-jm', time: 45, rows: 4, stay: 1.15, gap: 0.52, max: 4, target: 2600, mix: { chick: 4, runner: 4, helmet: 3, cracker: 4, tart: 1, tea: 0.6, prince: 1 }, tip: '鞭炮变多了，看清再敲' },
  { id: 11, city: '肇庆裹蒸铺', wall: 'wall-zq', time: 50, rows: 4, stay: 1.1, gap: 0.5, max: 5, target: 2800, mix: { chick: 4, runner: 4, helmet: 3, cracker: 4, tart: 1, tea: 0.6, prince: 1 }, tip: '最后的热身' },
  { id: 12, city: '大湾总决赛', wall: 'wall', time: 45, rows: 4, stay: 1.05, gap: 0.55, max: 4, boss: 30, mix: { chick: 4, runner: 3, helmet: 2, cracker: 4, tart: 1, tea: 0.6 }, tip: '决战鸡王：拍 30 下' },
];
export const COLS = 3;
export const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
export const unlocked = (stars, id) => id === 1 || stars[id - 1] > 0;
