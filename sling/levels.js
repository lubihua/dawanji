// 33 关，大湾区 11 城各三关；第 16 关起是进阶关：给的鸡比最少用量只多两只，要打得准才有三星。坐标是像素：x 从左往右，h 是离地高度。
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
  { id: 'zh', name: '珠海', sight: '渔女与大桥' },
  { id: 'dg', name: '东莞', sight: '榕树老街' },
  { id: 'hz', name: '惠州', sight: '西湖塔影' },
  { id: 'zs', name: '中山', sight: '石岐钟楼' },
  { id: 'jm', name: '江门', sight: '开平碉楼' },
  { id: 'zq', name: '肇庆', sight: '七星岩' },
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
  // 珠海：石头底座
  {
    name: '码头货仓', birds: ['bomb', 'split', 'dash', 'heavy', 'bomb'],
    blocks: [...hut(940, 0, 'stone'), ...hut(940, 150, 'ice'), ...hut(1140, 0, 'stone'), ...hut(1340, 0, 'stone'), ...hut(1340, 150, 'stone', 'bamboo'), barrel(1240)],
    foes: [['helmet', 940, 0], ['ginger', 940, 150], ['helmet', 1140, 0], ['ginger', 1140, 150], ['ginger', 1340, 0], ['helmet', 1340, 150]],
  },
  {
    name: '长桥守卫', birds: ['heavy', 'bomb', 'split', 'bomb', 'dash', 'heavy'],
    ledges: [[1000, 120, 180, 30], [1310, 210, 180, 30]],
    blocks: [...hut(1000, 150, 'stone', 'bamboo'), ...hut(1310, 240, 'stone'), ...pile(1150, 0, ['stone', 'stone', 'bamboo']), ...hut(1310, 0, 'bamboo')],
    foes: [['helmet', 1000, 150], ['ginger', 1000, 300], ['helmet', 1310, 240], ['ginger', 1310, 390], ['ginger', 1150, 180], ['ginger', 1310, 0], ['ginger', 1000, 0]],
  },
  {
    name: '灯塔姜王', birds: ['bomb', 'heavy', 'bomb', 'split', 'heavy'],
    blocks: [...hut(1000, 0, 'stone'), ...hut(1000, 150, 'stone'), ...pile(1000, 300, ['ice']), ...hut(1250, 0, 'stone'), ...hut(1250, 150, 'stone', 'bamboo'), ...hut(1250, 300, 'bamboo'), ...pile(1420, 0, ['stone', 'stone'])],
    foes: [['helmet', 1000, 0], ['helmet', 1000, 150], ['ginger', 1250, 0], ['helmet', 1250, 150], ['king', 1250, 450], ['ginger', 1420, 120]],
  },
  // 东莞：鞭炮桶连环
  {
    name: '腊味作坊', birds: ['heavy', 'bomb', 'split', 'bomb', 'dash'],
    blocks: [...hut(950, 0, 'bamboo'), ...hut(950, 150, 'stone'), ...hut(1180, 0, 'stone'), ...hut(1180, 150, 'stone'), ...hut(1390, 0, 'stone'), barrel(1065), barrel(1390, 150)],
    foes: [['ginger', 950, 0], ['helmet', 950, 150], ['helmet', 1180, 0], ['helmet', 1180, 150], ['ginger', 1180, 300], ['helmet', 1390, 0]],
  },
  {
    name: '龙舟靠岸', birds: ['bomb', 'split', 'dash', 'heavy'],
    ledges: [[1180, 90, 420, 30]],
    blocks: [...hut(1040, 120, 'stone', 'bamboo'), ...hut(1320, 120, 'stone', 'bamboo'), ...hut(1180, 270, 'bamboo'), ...pile(880, 0, ['stone', 'stone']), ['brick', 'stone', 1180, 0], barrel(1180, 120)],
    foes: [['helmet', 1040, 120], ['helmet', 1320, 120], ['ginger', 1180, 420], ['ginger', 1040, 270], ['ginger', 1320, 270], ['helmet', 880, 120], ['ginger', 1060, 0], ['ginger', 1300, 0]],
  },
  {
    name: '榕树大王', birds: ['bomb', 'heavy', 'bomb', 'split', 'heavy'],
    blocks: [...hut(960, 0, 'stone'), ...hut(960, 150, 'stone'), ...hut(1150, 0, 'stone'), ...hut(1340, 0, 'stone'), ...hut(1340, 150, 'stone'), ...hut(1150, 150, 'bamboo'), barrel(1245)],
    foes: [['helmet', 960, 0], ['helmet', 960, 150], ['king', 960, 300], ['helmet', 1150, 0], ['ginger', 1150, 300], ['helmet', 1340, 0], ['helmet', 1340, 150]],
  },
  // 惠州：高台
  {
    name: '湖边凉亭', birds: ['bomb', 'split', 'dash', 'heavy', 'bomb', 'plain'],
    ledges: [[980, 180, 170, 30], [1200, 100, 170, 30], [1420, 240, 170, 30]],
    blocks: [...hut(980, 210, 'stone', 'bamboo'), ...hut(1200, 130, 'stone', 'bamboo'), ...hut(1420, 270, 'stone'), ...pile(860, 0, ['stone', 'stone'])],
    foes: [['helmet', 980, 210], ['ginger', 980, 360], ['helmet', 1200, 130], ['ginger', 1200, 280], ['helmet', 1420, 270], ['ginger', 1420, 420], ['ginger', 860, 120]],
  },
  {
    name: '塔影重重', birds: ['heavy', 'bomb', 'split', 'bomb', 'dash', 'heavy'],
    blocks: [...hut(1060, 0, 'stone'), ...hut(1060, 150, 'stone'), ...hut(1060, 300, 'bamboo'), ...hut(1300, 0, 'stone'), ...hut(1300, 150, 'stone'), ...hut(1300, 300, 'stone', 'bamboo'), ...pile(900, 0, ['stone', 'stone'])],
    foes: [['helmet', 1060, 0], ['ginger', 1060, 150], ['helmet', 1060, 300], ['helmet', 1300, 0], ['helmet', 1300, 150], ['ginger', 1300, 300], ['ginger', 1300, 450], ['ginger', 900, 120]],
  },
  {
    name: '客家围屋', birds: ['bomb', 'heavy', 'bomb', 'split', 'heavy', 'dash'],
    blocks: [...hut(930, 0, 'stone'), ...pile(930, 150, ['stone']), ...hut(1130, 0, 'stone'), ...hut(1130, 150, 'stone'), ...hut(1330, 0, 'stone'), ...pile(1330, 150, ['stone']), ...hut(1130, 300, 'stone', 'bamboo'), barrel(1230)],
    foes: [['helmet', 930, 0], ['helmet', 930, 210], ['king', 1130, 450], ['helmet', 1130, 0], ['helmet', 1130, 150], ['helmet', 1330, 0], ['helmet', 1330, 210]],
  },
  // 中山：石多竹少
  {
    name: '钟楼下面', birds: ['heavy', 'bomb', 'split', 'bomb', 'dash', 'heavy'],
    blocks: [...pile(920, 0, ['stone', 'stone', 'stone']), ...hut(1080, 0, 'stone'), ...hut(1080, 150, 'stone'), ...pile(1230, 0, ['stone', 'stone', 'stone']), ...hut(1380, 0, 'stone'), ...hut(1380, 150, 'bamboo')],
    foes: [['ginger', 920, 180], ['helmet', 1080, 0], ['helmet', 1080, 150], ['ginger', 1080, 300], ['ginger', 1230, 180], ['helmet', 1380, 0], ['helmet', 1380, 150]],
  },
  {
    name: '茶果档口', birds: ['bomb', 'split', 'dash', 'heavy', 'bomb', 'plain', 'heavy'],
    ledges: [[1230, 200, 360, 30]],
    blocks: [...hut(1140, 230, 'stone'), ...hut(1320, 230, 'stone'), ...hut(1230, 380, 'stone', 'bamboo'), ...hut(1000, 0, 'stone'), ...hut(1230, 0, 'stone'), ...pile(1420, 0, ['stone', 'stone'])],
    foes: [['helmet', 1140, 230], ['helmet', 1320, 230], ['ginger', 1230, 530], ['helmet', 1230, 380], ['helmet', 1000, 0], ['ginger', 1000, 150], ['helmet', 1230, 0], ['ginger', 1420, 120]],
  },
  {
    name: '石岐双王', birds: ['bomb', 'heavy', 'bomb', 'split', 'heavy', 'dash'],
    blocks: [...hut(1020, 0, 'stone'), ...hut(1020, 150, 'stone'), ...hut(1320, 0, 'stone'), ...hut(1320, 150, 'stone'), ...pile(1170, 0, ['stone', 'stone']), barrel(1170, 120)],
    foes: [['king', 1020, 300], ['king', 1320, 300], ['helmet', 1020, 0], ['helmet', 1020, 150], ['helmet', 1320, 0], ['helmet', 1320, 150], ['ginger', 1420, 0]],
  },
  // 江门：碉楼，又高又硬
  {
    name: '碉楼一对', birds: ['bomb', 'split', 'dash', 'heavy', 'bomb', 'plain', 'heavy'],
    blocks: [...hut(1000, 0, 'stone'), ...hut(1000, 150, 'stone'), ...hut(1000, 300, 'stone'), ...hut(1310, 0, 'stone'), ...hut(1310, 150, 'stone'), ...hut(1310, 300, 'stone'), ...pile(1155, 0, ['stone', 'stone'])],
    foes: [['helmet', 1000, 0], ['helmet', 1000, 150], ['helmet', 1000, 300], ['ginger', 1000, 450], ['helmet', 1310, 0], ['helmet', 1310, 150], ['helmet', 1310, 300], ['ginger', 1310, 450], ['ginger', 1155, 120]],
  },
  {
    name: '侨乡粮仓', birds: ['heavy', 'bomb', 'split', 'bomb', 'dash'],
    ledges: [[900, 150, 140, 30], [1420, 150, 140, 30]],
    blocks: [...hut(1050, 0, 'stone'), ...hut(1270, 0, 'stone'), ...hut(1160, 150, 'stone'), ...hut(1160, 300, 'stone', 'bamboo'), ...pile(900, 180, ['stone']), ...pile(1420, 180, ['stone']), barrel(1160)],
    foes: [['helmet', 1050, 0], ['helmet', 1270, 0], ['helmet', 1160, 150], ['helmet', 1160, 300], ['ginger', 1160, 450], ['helmet', 900, 240], ['helmet', 1420, 240]],
  },
  {
    name: '烧鹅大王', birds: ['bomb', 'heavy', 'bomb', 'split', 'heavy', 'dash'],
    blocks: [...hut(960, 0, 'stone'), ...hut(960, 150, 'stone'), ...hut(1180, 0, 'stone'), ...hut(1180, 150, 'stone'), ...hut(1180, 300, 'stone'), ...hut(1400, 0, 'stone'), ...hut(1400, 150, 'stone'), barrel(1070), barrel(1290)],
    foes: [['king', 960, 300], ['king', 1400, 300], ['helmet', 960, 0], ['ginger', 960, 150], ['helmet', 1180, 0], ['helmet', 1180, 150], ['helmet', 1180, 300], ['ginger', 1180, 450], ['helmet', 1400, 0], ['ginger', 1400, 150]],
  },
  // 肇庆：收官
  {
    name: '星湖石林', birds: ['bomb', 'split', 'dash', 'heavy', 'bomb', 'plain', 'heavy'],
    ledges: [[950, 100, 150, 30], [1150, 220, 150, 30], [1360, 320, 150, 30]],
    blocks: [...hut(950, 130, 'stone'), ...hut(1150, 250, 'stone'), ...hut(1360, 350, 'stone'), ...hut(1150, 0, 'stone'), ...hut(1360, 0, 'stone'), ...pile(1360, 150, ['stone'])],
    foes: [['helmet', 950, 130], ['ginger', 950, 280], ['helmet', 1150, 250], ['ginger', 1150, 400], ['helmet', 1360, 350], ['ginger', 1360, 500], ['helmet', 1150, 0], ['helmet', 1360, 0]],
  },
  {
    name: '裹蒸大阵', birds: ['heavy', 'bomb', 'split', 'bomb', 'dash', 'heavy'],
    blocks: [...hut(920, 0, 'stone'), ...hut(1110, 0, 'stone'), ...hut(1300, 0, 'stone'), ...hut(1015, 150, 'stone'), ...hut(1205, 150, 'stone'), ...hut(1110, 300, 'stone'), ...pile(1430, 0, ['stone', 'stone', 'stone']), barrel(1205)],
    foes: [['helmet', 920, 0], ['helmet', 1110, 0], ['helmet', 1300, 0], ['helmet', 1015, 150], ['helmet', 1205, 150], ['king', 1110, 450], ['ginger', 1110, 300], ['ginger', 1430, 180]],
  },
  {
    name: '终极姜王', birds: ['bomb', 'heavy', 'bomb', 'split', 'heavy'],
    blocks: [...hut(950, 0, 'stone'), ...hut(950, 150, 'stone'), ...hut(1170, 0, 'stone'), ...hut(1170, 150, 'stone'), ...hut(1170, 300, 'stone'), ...hut(1390, 0, 'stone'), ...hut(1390, 150, 'stone'), barrel(1060), barrel(1280)],
    foes: [['king', 950, 300], ['king', 1170, 450], ['king', 1390, 300], ['helmet', 950, 0], ['helmet', 950, 150], ['helmet', 1170, 0], ['helmet', 1170, 150], ['helmet', 1390, 0], ['helmet', 1390, 150]],
  },
].map((l, i) => ({ ...l, city: Math.floor(i / 3) }));
