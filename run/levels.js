// 关卡地图，12 行高，用代码摆放。
// '#' 地面  '=' 石阶  'T' 蒸笼/货箱  'B' 砖  '?' 蛋挞砖  'o' 蛋挞
// H 汉堡 F 薯条 C 可乐 S 番薯 L 螺蛳粉 P 补肾丸（顶砖出）
// g 垃圾袋  m 蚊子  a 闹钟（会跳）  r 雨云（会下雨）  Z 台风 Boss
// '-' 左右浮板  '|' 升降浮板  K 存档点  G 终点
const HEIGHT = 12;
const GROUND = 10; // 地面所在行

function build(width, draw) {
  const map = Array.from({ length: HEIGHT }, () => Array(width).fill(' '));
  const put = (x, y, text) => [...text].forEach((ch, i) => { if (ch !== '.') map[y][x + i] = ch; });
  const tools = {
    put,
    ground(from, to) { for (let x = from; x <= to; x++) map[GROUND][x] = map[GROUND + 1][x] = '#'; },
    stack(x, height, ch = 'T', wide = 1) {
      for (let i = 0; i < wide; i++) for (let y = 1; y <= height; y++) map[GROUND - y][x + i] = ch;
    },
    stairs(x, height) { for (let h = 1; h <= height; h++) tools.stack(x + h - 1, h, '='); },
    foe(kind, ...xs) { for (const x of xs) put(x, GROUND - 1, kind); },
    at(kind, x) { put(x, GROUND - 1, kind); },
  };
  draw(tools);
  return map.map((row) => row.join(''));
}

const teaStreet = build(196, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 38);
  put(9, 6, '?');
  put(14, 6, 'BHB?B');
  put(16, 3, 'ooo');
  foe('g', 22, 31);
  stack(27, 1, 'T', 2);
  stack(33, 2, 'T', 2);
  ground(42, 80);
  put(39, 7, 'oo');
  put(46, 6, 'B?F?B');
  put(52, 3, 'BBBBB');
  put(53, 2, 'ooo');
  foe('g', 55, 58);
  put(62, 7, 'm');
  put(66, 6, '?C?');
  stairs(74, 3);
  put(78, 5, 'ooo');
  ground(84, 128);
  at('K', 87);
  put(92, 6, 'BSB');
  put(97, 4, 'oooo');
  put(98, 7, 'BBB');
  foe('g', 101, 104, 124);
  stack(109, 2, 'T', 2);
  put(113, 6, '?H?');
  put(115, 3, 'P');
  put(119, 7, 'm');
  put(131, 8, 'TT');
  put(135, 7, 'TT');
  put(135, 5, 'oo');
  put(139, 8, 'TT');
  ground(143, 195);
  put(147, 6, 'BLB');
  foe('g', 153, 156, 159, 162);
  put(155, 6, 'oooooooo');
  put(168, 7, 'm');
  stairs(174, 4);
  stack(178, 4, '=');
  at('G', 187);
});

// 海上：浮板过水面
const harbor = build(190, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 24);
  put(8, 6, '?H?');
  foe('g', 15, 20);
  put(27, 9, '-');
  put(31, 7, 'oo');
  ground(35, 60);
  put(44, 6, 'BFB');
  foe('g', 50);
  put(54, 7, 'm');
  put(63, 9, '-');
  put(69, 9, '-');
  put(68, 6, 'ooo');
  ground(76, 104);
  at('K', 83);
  put(88, 6, '?C?');
  foe('g', 92, 96);
  stack(100, 2, 'T', 2);
  put(107, 8, '|');
  put(113, 6, 'TTTT');
  put(114, 5, 'oo');
  put(120, 8, '-');
  ground(127, 150);
  put(132, 6, 'B?L?B');
  foe('g', 138, 141, 144);
  put(146, 7, 'm');
  put(153, 9, '-');
  put(160, 8, 'TT');
  put(164, 7, 'TT');
  ground(168, 189);
  put(171, 6, '?P?');
  at('G', 182);
});

// 岭南古镇：闹钟和多层砖台
const oldTown = build(200, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 45);
  put(8, 6, 'B?H?B');
  foe('g', 16);
  foe('a', 24);
  stack(29, 2);
  stack(36, 3);
  put(32, 4, 'ooo');
  foe('g', 33);
  put(40, 6, '?S?');
  ground(49, 95);
  put(53, 7, 'BBB');
  put(58, 4, 'BBFBB');
  put(59, 3, 'ooo');
  foe('a', 66, 74);
  put(70, 6, '?C?');
  stairs(80, 4);
  put(86, 4, 'oooo');
  stack(91, 2, '=', 2);
  ground(100, 140);
  at('K', 103);
  put(108, 6, 'BHB');
  foe('a', 114);
  foe('g', 118, 121);
  put(116, 7, 'm');
  put(124, 6, '?L?');
  put(132, 3, 'P');
  put(129, 6, 'BBBB');
  put(143, 8, 'TT');
  put(148, 7, '|');
  put(154, 5, 'TTT');
  put(155, 4, 'oo');
  ground(160, 199);
  put(165, 6, 'B?F?B');
  foe('a', 172, 179);
  put(176, 7, 'm');
  stairs(184, 4);
  at('G', 193);
});

// 夜晚楼顶：坑多，有雨云
const rooftops = build(204, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 20);
  put(9, 6, '?F?');
  foe('g', 16);
  ground(24, 36);
  stack(30, 2, '=', 2);
  ground(40, 52);
  put(44, 6, 'BHB');
  put(48, 2, 'r');
  put(55, 8, 'TT');
  put(60, 7, '-');
  put(63, 4, 'ooo');
  ground(68, 92);
  foe('a', 75);
  put(80, 6, '?S?');
  foe('g', 86);
  stack(90, 3, '=', 2);
  put(94, 7, '|');
  ground(100, 122);
  at('K', 102);
  put(108, 6, 'B?C?B');
  put(112, 2, 'r');
  foe('a', 116, 120);
  put(125, 9, '-');
  put(134, 8, 'TT');
  put(138, 7, 'TT');
  put(139, 5, 'oo');
  put(142, 6, 'TT');
  ground(146, 168);
  put(150, 6, '?L?');
  foe('g', 157, 160, 163);
  put(161, 2, 'r');
  put(166, 3, 'P');
  put(164, 6, 'BBB');
  put(171, 8, '-');
  ground(178, 203);
  put(182, 6, '?H?');
  foe('a', 188);
  at('G', 197);
});

// 台风天：短跑之后打 Boss，打掉 Boss 终点才开
const storm = build(110, ({ put, ground, stack, foe, at }) => {
  ground(0, 24);
  put(8, 6, '?H?');
  foe('g', 16, 20);
  put(22, 2, 'r');
  put(27, 9, '-');
  ground(34, 52);
  put(39, 6, 'BFB');
  foe('a', 46);
  ground(56, 109);
  at('K', 58);
  put(62, 6, '?F?');
  put(72, 7, 'BBB');
  put(72, 2, 'Z');
  put(84, 7, 'BBB');
  put(90, 6, '?P?');
  at('G', 104);
});

// 东莞工厂区：货箱堆上堆下，闹钟多
const factory = build(200, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 36);
  put(8, 6, '?H?');
  stack(14, 1);
  stack(17, 2);
  stack(20, 3);
  put(20, 4, 'o');
  foe('g', 26, 30);
  put(28, 6, 'BCB');
  stack(34, 2, 'T', 2);
  ground(40, 88);
  foe('a', 46, 52);
  put(48, 6, 'BBFBB');
  stack(57, 2, 'T', 2);
  stack(62, 3, 'T', 2);
  stack(67, 4, 'T', 2);
  put(67, 3, 'oo');
  foe('g', 73, 76, 79);
  put(75, 6, '?L?');
  put(83, 7, 'm');
  put(91, 8, '|');
  ground(96, 138);
  at('K', 99);
  put(104, 6, 'B?S?B');
  foe('a', 110, 118);
  put(113, 3, 'oooo');
  put(113, 4, 'TTTT');
  stack(123, 3, 'T', 3);
  put(124, 3, 'P');
  foe('g', 130, 133);
  put(141, 9, '-');
  put(148, 8, 'TTT');
  put(149, 5, 'oo');
  ground(154, 199);
  put(160, 6, '?H?');
  foe('a', 166, 172);
  put(170, 7, 'm');
  stairs(180, 4);
  stack(184, 4, '=');
  at('G', 192);
});

// 惠州西湖：湖面上连着走浮板，蚊子多
const lake = build(196, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 20);
  put(9, 6, '?F?');
  foe('g', 16);
  put(23, 9, '-');
  put(31, 8, 'TT');
  put(36, 7, '|');
  put(37, 3, 'ooo');
  ground(43, 58);
  put(49, 6, 'B?H?B');
  foe('g', 54);
  put(56, 6, 'm');
  put(61, 9, '-');
  put(68, 8, 'TT');
  put(73, 9, '-');
  put(73, 6, 'ooo');
  ground(80, 100);
  at('K', 82);
  put(88, 6, '?C?');
  foe('a', 94);
  put(92, 5, 'm');
  put(103, 9, '-');
  put(110, 7, '|');
  put(116, 7, 'TTT');
  put(117, 5, 'oo');
  put(122, 9, '-');
  put(126, 5, 'm');
  ground(129, 150);
  put(134, 6, 'B?S?B');
  foe('g', 140, 143, 146);
  put(147, 3, 'P');
  put(153, 9, '-');
  put(160, 8, 'TT');
  put(165, 7, '|');
  put(166, 3, 'ooo');
  ground(172, 195);
  put(176, 6, '?P?');
  foe('a', 182);
  at('G', 189);
});

// 澳门夜市：砖台层层叠，闹钟和雨云一起来
const macau = build(204, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 30);
  put(8, 6, 'B?H?B');
  put(10, 3, 'ooo');
  foe('g', 18, 24);
  stairs(27, 4);
  ground(34, 72);
  put(38, 6, 'BBBB');
  put(44, 3, 'BBFBB');
  put(44, 2, 'ooooo');
  put(43, 7, 'TT');
  foe('a', 52, 60);
  put(56, 2, 'r');
  put(56, 6, '?C?');
  put(66, 7, 'm');
  stack(70, 3, '=', 3);
  ground(76, 108);
  at('K', 79);
  put(84, 6, '?L?');
  foe('g', 90, 93, 96);
  put(91, 6, 'BBBBB');
  put(100, 2, 'r');
  stack(104, 2, '=', 2);
  put(111, 7, '|');
  ground(117, 140);
  put(122, 6, 'B?S?B');
  foe('a', 128, 134);
  put(132, 6, 'BB');
  put(132, 2, 'P');
  put(143, 9, '-');
  put(150, 7, 'TT');
  put(155, 8, 'TT');
  put(155, 5, 'oo');
  ground(161, 203);
  put(166, 6, '?F?');
  put(171, 2, 'r');
  foe('a', 174, 180);
  foe('g', 177);
  stairs(188, 4);
  at('G', 197);
});

// 香港天台：楼和楼之间坑多，一路下雨
const skyline = build(212, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 16);
  put(8, 6, '?H?');
  ground(20, 30);
  foe('g', 26);
  ground(34, 42);
  put(38, 6, '?F?');
  put(45, 9, '-');
  ground(53, 66);
  foe('a', 60);
  put(62, 2, 'r');
  put(69, 7, '|');
  put(75, 7, 'TT');
  put(75, 4, 'oo');
  put(80, 8, '-');
  ground(87, 112);
  at('K', 89);
  put(95, 6, 'B?C?B');
  foe('g', 100, 104);
  put(102, 2, 'r');
  stack(110, 3, '=', 3);
  put(116, 6, '|');
  put(122, 6, 'TTT');
  put(123, 4, 'oo');
  put(128, 8, '-');
  ground(135, 152);
  put(140, 6, 'B?S?B');
  foe('a', 146, 149);
  put(145, 3, 'P');
  put(155, 8, 'TT');
  put(160, 7, 'TT');
  put(165, 9, '-');
  put(166, 2, 'r');
  put(171, 5, 'oo');
  ground(174, 188);
  put(178, 6, '?L?');
  foe('a', 184);
  put(191, 9, '-');
  ground(199, 211);
  at('G', 206);
});

// 总决赛：先闯一段，再打台风 Boss
const finale = build(176, ({ put, ground, stack, stairs, foe, at }) => {
  ground(0, 28);
  put(8, 6, '?H?');
  foe('g', 16, 19);
  foe('a', 25);
  put(31, 9, '-');
  put(38, 8, 'TT');
  put(38, 5, 'oo');
  ground(43, 66);
  put(48, 6, 'B?F?B');
  put(54, 2, 'r');
  foe('a', 58, 62);
  put(69, 7, '|');
  ground(75, 92);
  put(79, 6, '?S?');
  foe('g', 86, 89);
  put(84, 5, 'm');
  put(95, 9, '-');
  put(102, 7, 'TT');
  put(103, 4, 'oo');
  ground(108, 175);
  at('K', 111);
  put(116, 6, '?F?');
  put(121, 6, '?C?');
  put(132, 7, 'BBB');
  put(133, 2, 'Z');
  put(146, 7, 'BBB');
  put(152, 6, '?P?');
  at('G', 168);
});

export const LEVELS = [
  { name: '广州早茶街', theme: 'guangzhou', goal: '早茶楼', rows: teaStreet },
  { name: '珠海海边', theme: 'zhuhai', goal: '渔女码头', rows: harbor },
  { name: '佛山古镇', theme: 'foshan', goal: '祖庙', rows: oldTown },
  { name: '深圳夜景', theme: 'shenzhen', goal: '观景台', rows: rooftops },
  { name: '台风天大决战', theme: 'typhoon', goal: '会场', rows: storm },
  { name: '东莞工厂区', theme: 'dongguan', goal: '篮球中心', rows: factory },
  { name: '惠州西湖', theme: 'huizhou', goal: '西湖', rows: lake },
  { name: '澳门夜市', theme: 'macau', goal: '大三巴', rows: macau },
  { name: '香港天台', theme: 'hongkong', goal: '天星码头', rows: skyline },
  { name: '大湾区总决赛', theme: 'finale', goal: '开幕式', rows: finale },
];
