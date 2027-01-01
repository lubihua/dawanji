// 地图、炮塔、姜丝怪和关卡。场地宽 1400、高 900；tools/td.py 按同一份 MAPS 画背景。

export const MAPS = [
  { name: '珠江河畔', ground: '#8ed36a', road: '#e8c88a', edge: '#b98d54', deco: 'water',
    path: [[-320, 300], [260, 300], [260, 650], [660, 650], [660, 290], [1060, 290], [1060, 620], [1300, 620]],
    slots: [[140, 420], [380, 420], [140, 750], [380, 530], [540, 530], [540, 760], [780, 410], [940, 410], [780, 180], [940, 180], [1180, 450], [940, 650]] },
  { name: '佛山祖庙', ground: '#d9c8a0', road: '#b8b0a4', edge: '#8a8278', deco: 'temple',
    path: [[-320, 700], [310, 700], [310, 260], [710, 260], [710, 570], [960, 570], [960, 310], [1300, 310]],
    slots: [[180, 580], [180, 380], [440, 380], [440, 550], [580, 380], [180, 820], [440, 690], [840, 440], [840, 690], [590, 650], [1100, 430], [1100, 190]] },
  { name: '深圳湾', ground: '#7fcf9a', road: '#7d8594', edge: '#d9d3c6', deco: 'city',
    path: [[-320, 220], [1010, 220], [1010, 450], [310, 450], [310, 700], [1300, 700]],
    slots: [[200, 335], [440, 335], [600, 335], [760, 335], [880, 335], [1140, 335], [180, 570], [440, 580], [620, 580], [800, 580], [980, 580], [600, 815]] },
  { name: '维港夜色', ground: '#4a5a8a', road: '#c9b06a', edge: '#8a7440', deco: 'night',
    path: [[-320, 480], [220, 480], [220, 240], [570, 240], [570, 730], [900, 730], [900, 330], [1140, 330], [1140, 560], [1300, 560]],
    slots: [[100, 360], [100, 600], [340, 360], [450, 360], [450, 520], [340, 560], [690, 420], [690, 600], [780, 300], [1020, 450], [1020, 650], [780, 830]] },
  { name: '澳门老街', ground: '#e6b98a', road: '#efe6d8', edge: '#9a8a78', deco: 'macau',
    path: [[-320, 760], [1150, 760], [1150, 520], [210, 520], [210, 260], [1300, 260]],
    slots: [[330, 640], [520, 640], [710, 640], [900, 640], [1030, 640], [1270, 640], [330, 390], [520, 390], [710, 390], [900, 390], [1090, 390], [90, 390]] },
];

// dmg/rate/range 是一级的数值；slow 减速到几成，splash 溅射半径，pierce 无视护甲
export const TOWERS = {
  tart: { name: '蛋挞炮手', text: '打得快，价钱实惠', cost: 80, dmg: 18, rate: 0.75, range: 200, face: 2 },
  tea: { name: '凉茶师', text: '泼凉茶，让姜丝走不动', cost: 100, dmg: 10, rate: 1.1, range: 185, slow: 0.5, splash: 60, face: 9 },
  bun: { name: '菠萝包投手', text: '一砸砸一片', cost: 140, dmg: 44, rate: 1.5, range: 200, splash: 105, face: 18 },
  dart: { name: '竹签神射', text: '射得远，专破硬壳', cost: 160, dmg: 130, rate: 1.7, range: 340, pierce: true, face: 12 },
};
export const MAX_LEVEL = 3;
// 升到 3 星解锁的绝招
export const ACES = {
  tart: { name: '蛋挞三连', text: '一次打三个' },
  tea: { name: '透心凉', text: '每第 3 下把姜丝冻住' },
  bun: { name: '滚油菠萝', text: '砸中的姜丝会一直掉血' },
  dart: { name: '穿云一签', text: '每第 3 下暴击' },
};
export const DAMAGE = [1, 1.9, 3.2];
export const REACH = [0, 20, 40];

// armor 每一下少掉这么多血；harm 漏过去扣几颗心
export const ENEMIES = {
  healer: { name: '姜糖婆', hp: 170, speed: 46, bounty: 16, armor: 2, harm: 2, size: 108, heal: 0.07, reach: 150 },
  shred: { name: '姜丝', hp: 45, speed: 70, bounty: 6, armor: 0, harm: 1, size: 78 },
  runner: { name: '嫩姜飞毛腿', hp: 38, speed: 125, bounty: 7, armor: 0, harm: 1, size: 76 },
  slice: { name: '姜片盾兵', hp: 100, speed: 52, bounty: 10, armor: 10, harm: 1, size: 92 },
  bundle: { name: '姜丝团', hp: 160, speed: 52, bounty: 12, armor: 0, harm: 2, size: 104, split: 3 },
  old: { name: '老姜', hp: 380, speed: 38, bounty: 26, armor: 9, harm: 3, size: 124 },
  king: { name: '姜王', hp: 2000, speed: 30, bounty: 150, armor: 9, harm: 10, size: 200, boss: true },
};

export const ULT = { need: 160, dmg: 140, stun: 2.2 };
export const LIVES = 20;

// 主动技能：cd 冷却秒数，first 开战后多久能第一次用
export const SKILLS = {
  rain: { name: '蛋挞雨', text: '点一下场上，一片蛋挞砸下来', cd: 26, first: 8, radius: 160, ticks: 12, dmg: 15, aim: true },
  frost: { name: '凉茶冰封', text: '全场姜丝冻住几秒', cd: 45, first: 18, stun: 2.8 },
  frenzy: { name: '打鸡血', text: '所有大湾鸡出手快一倍', cd: 40, first: 14, time: 6 },
};

// mix 是这一关会出现的姜；boss 是最后一波姜王的数量
export const LEVELS = [
  { map: 0, waves: 5, coins: 220, mix: ['shred'], tip: '点圆台放大湾鸡，再点“开战”' },
  { map: 0, waves: 6, coins: 240, mix: ['shred', 'shred', 'slice'], tip: '姜片有硬壳，竹签神射专治它' },
  { map: 1, waves: 6, coins: 260, mix: ['shred', 'runner', 'slice'], tip: '嫩姜跑得快，请凉茶师减速' },
  { map: 1, waves: 7, coins: 280, mix: ['shred', 'runner', 'slice', 'old'], tip: '老姜皮厚，试试左上角的技能' },
  { map: 2, waves: 7, coins: 320, mix: ['shred', 'runner', 'slice', 'bundle'], boss: 1, tip: '姜王来了！能量满了就放无双' },
  { map: 2, waves: 7, coins: 320, mix: ['runner', 'slice', 'bundle', 'healer', 'shred'], tip: '姜糖婆会给同伴回血，先打她' },
  { map: 3, waves: 8, coins: 340, mix: ['shred', 'runner', 'old', 'healer', 'bundle'], tip: '提前叫下一波有奖金' },
  { map: 3, waves: 8, coins: 360, mix: ['shred', 'slice', 'runner', 'healer', 'old', 'bundle'], tip: '硬的和快的一起上' },
  { map: 4, waves: 8, coins: 380, mix: ['runner', 'slice', 'old', 'healer', 'bundle', 'shred'], tip: '长长的回头路，中间的位置最划算' },
  { map: 4, waves: 9, coins: 420, mix: ['runner', 'slice', 'old', 'healer', 'bundle'], boss: 2, tip: '决战：两位姜王' },
];
