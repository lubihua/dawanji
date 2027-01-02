// 15 关，五座城市各三关。坐标是像素：x 从左往右，h 是离地高度。
// blocks: [形状, 材料, x, 底边高度, 竖放?]；foes: [种类, x, 脚底高度]；ledges: 固定石台 [x, 底高, 宽, 厚]。

// 两根竖柱加一根横梁的小屋，占 150px 宽、150px 高
const hut = (x, h, mat, top = mat) => [
  ['short', mat, x - 60, h, 1],
  ['short', mat, x + 60, h, 1],
  ['beam', top, x, h + 120],
];
// 一摞方块
const pile = (x, h, mats) => mats.map((m, i) => ['sq', m, x, h + i * 60]);
const barrel = (x, h = 0) => ['barrel', 'barrel', x, h];

export const CITIES = [
  { id: 'gz', name: '广州', sight: '广州塔' },
  { id: 'fs', name: '佛山', sight: '祖庙' },
  { id: 'hk', name: '香港', sight: '维港' },
  { id: 'mo', name: '澳门', sight: '大三巴' },
  { id: 'sz', name: '深圳', sight: '湾区夜色' },
];

export const LEVELS = [
  // 广州：认识弹弓
  {
    name: '开张大吉', birds: ['plain', 'plain', 'plain'],
    blocks: [...hut(1100, 0, 'bamboo')],
    foes: [['ginger', 1100, 0], ['ginger', 1100, 150]],
  },
  {
    name: '两间铺头', birds: ['plain', 'plain', 'plain', 'plain'],
    blocks: [...hut(1000, 0, 'ice'), ...hut(1250, 0, 'bamboo'), ...pile(1250, 150, ['ice'])],
    foes: [['ginger', 1000, 0], ['ginger', 1250, 0], ['ginger', 1000, 150]],
  },
  {
    name: '冲刺上塔', birds: ['dash', 'dash', 'plain', 'plain'],
    blocks: [...hut(1180, 0, 'bamboo'), ...hut(1180, 150, 'bamboo'), ...pile(980, 0, ['ice', 'ice'])],
    foes: [['ginger', 1180, 0], ['ginger', 1180, 150], ['ginger', 1180, 300]],
  },
  // 佛山：分身
  {
    name: '醒狮摆阵', birds: ['split', 'split', 'plain', 'plain'],
    blocks: [...pile(960, 0, ['ice']), ...pile(1100, 0, ['ice', 'ice']), ...pile(1240, 0, ['ice', 'ice', 'ice']), ['short', 'bamboo', 1390, 0]],
    foes: [['ginger', 960, 60], ['ginger', 1100, 120], ['ginger', 1240, 180], ['ginger', 1390, 30]],
  },
  {
    name: '鞭炮开道', birds: ['plain', 'dash', 'split', 'plain'],
    blocks: [...hut(1050, 0, 'stone', 'bamboo'), ...hut(1270, 0, 'bamboo'), barrel(1160), barrel(1270, 150), ...pile(1050, 150, ['bamboo', 'bamboo'])],
    foes: [['ginger', 1050, 0], ['ginger', 1270, 0], ['ginger', 1385, 0]],
  },
  {
    name: '祖庙姜王', birds: ['dash', 'split', 'plain', 'plain', 'plain'],
    blocks: [...hut(1150, 0, 'stone', 'bamboo'), ...hut(1150, 150, 'bamboo'), ...pile(970, 0, ['bamboo', 'ice']), ...pile(1330, 0, ['bamboo', 'ice'])],
    foes: [['king', 1150, 300], ['ginger', 1150, 0], ['ginger', 970, 120], ['ginger', 1330, 120]],
  },
  // 香港：炸弹
  {
    name: '维港爆竹', birds: ['bomb', 'plain', 'plain', 'bomb'],
    blocks: [...hut(1100, 0, 'stone'), ...hut(1100, 150, 'stone', 'bamboo'), ...pile(1300, 0, ['stone', 'stone'])],
    foes: [['ginger', 1100, 0], ['helmet', 1100, 150], ['ginger', 1300, 120]],
  },
  {
    name: '高台看船', birds: ['bomb', 'dash', 'split', 'plain'],
    ledges: [[1200, 150, 300, 30]],
    blocks: [...hut(1200, 180, 'bamboo', 'ice'), ...pile(960, 0, ['ice', 'bamboo', 'ice']), ['brick', 'stone', 1200, 0]],
    foes: [['helmet', 1200, 180], ['ginger', 1200, 330], ['ginger', 1200, 60], ['ginger', 960, 180]],
  },
  {
    name: '大胖压楼', birds: ['heavy', 'plain', 'heavy', 'split', 'bomb'],
    blocks: [...hut(1000, 0, 'bamboo'), ...hut(1000, 150, 'ice'), ...hut(1260, 0, 'bamboo'), ...hut(1260, 150, 'bamboo'), ['beam', 'bamboo', 1130, 300]],
    foes: [['ginger', 1000, 0], ['ginger', 1000, 150], ['helmet', 1260, 0], ['ginger', 1260, 150], ['ginger', 1130, 0]],
  },
  // 澳门：混搭
  {
    name: '牌坊之下', birds: ['heavy', 'bomb', 'dash', 'plain', 'plain', 'bomb'],
    blocks: [...hut(1000, 0, 'stone'), ...hut(1200, 0, 'stone'), ...hut(1100, 150, 'stone', 'bamboo'), ...pile(1370, 0, ['ice', 'ice', 'ice'])],
    foes: [['helmet', 1000, 0], ['helmet', 1200, 0], ['ginger', 1100, 150], ['ginger', 1370, 180], ['king', 1100, 300]],
  },
  {
    name: '葡挞铺子', birds: ['split', 'bomb', 'dash', 'heavy'],
    ledges: [[1380, 90, 160, 30]],
    blocks: [...hut(960, 0, 'ice'), ...hut(960, 150, 'ice'), ...hut(1170, 0, 'bamboo'), barrel(1170, 150), ...pile(1380, 120, ['bamboo', 'bamboo'])],
    foes: [['ginger', 960, 0], ['ginger', 960, 150], ['helmet', 1170, 0], ['ginger', 1380, 240], ['ginger', 1060, 0]],
  },
  {
    name: '石阵难关', birds: ['bomb', 'heavy', 'dash', 'bomb', 'plain'],
    blocks: [...pile(940, 0, ['stone', 'stone']), ...hut(1100, 0, 'stone'), ...hut(1100, 150, 'stone'), ['beam', 'stone', 1330, 0], ['beam', 'stone', 1330, 30], ...hut(1330, 60, 'bamboo', 'stone'), barrel(1208)],
    foes: [['helmet', 1100, 0], ['helmet', 1100, 150], ['ginger', 1330, 60], ['ginger', 1330, 210], ['ginger', 940, 120]],
  },
  // 深圳：总决战
  {
    name: '科技园区', birds: ['split', 'dash', 'bomb', 'heavy', 'plain'],
    blocks: [...hut(940, 0, 'ice'), ...hut(1140, 0, 'bamboo'), ...hut(1340, 0, 'ice'), ...hut(1040, 150, 'bamboo', 'ice'), ...hut(1240, 150, 'bamboo', 'ice'), ...hut(1140, 300, 'ice')],
    foes: [['ginger', 940, 0], ['ginger', 1140, 0], ['ginger', 1340, 0], ['helmet', 1040, 150], ['helmet', 1240, 150], ['ginger', 1140, 300]],
  },
  {
    name: '火药仓库', birds: ['dash', 'split', 'plain', 'heavy'],
    ledges: [[1150, 190, 200, 30]],
    blocks: [...hut(1000, 0, 'stone'), barrel(1000), ...hut(1300, 0, 'stone'), barrel(1300), ...hut(1150, 220, 'bamboo'), barrel(1150), ...pile(1000, 150, ['stone']), ...pile(1300, 150, ['stone'])],
    foes: [['helmet', 1150, 220], ['ginger', 1150, 370], ['ginger', 1090, 0], ['ginger', 1210, 0], ['ginger', 1420, 0]],
  },
  {
    name: '决战姜王', birds: ['heavy', 'bomb', 'split', 'dash', 'bomb', 'plain'],
    blocks: [
      ...hut(980, 0, 'stone'), ...hut(980, 150, 'bamboo'), ...hut(1180, 0, 'stone'), ...hut(1180, 150, 'stone'), ...hut(1180, 300, 'bamboo'),
      ...hut(1380, 0, 'stone'), ...hut(1380, 150, 'bamboo'), barrel(1080), barrel(1280),
    ],
    foes: [['helmet', 980, 0], ['ginger', 980, 300], ['king', 1180, 450], ['helmet', 1180, 150], ['ginger', 1180, 0], ['helmet', 1380, 0], ['ginger', 1380, 300]],
  },
].map((l, i) => ({ ...l, city: Math.floor(i / 3) }));
