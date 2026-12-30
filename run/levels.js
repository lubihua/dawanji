// 关卡地图，12 行高，用代码摆放。
// '#' 地面  '=' 石阶  'T' 蒸笼/货箱  'B' 砖  '?' 蛋挞砖  'o' 蛋挞
// H 汉堡 F 薯条 C 可乐 S 番薯 L 螺蛳粉 P 保肾丸（顶砖出）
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
  put(48, 4, 'r');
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
  put(112, 3, 'r');
  foe('a', 116, 120);
  put(125, 9, '-');
  put(134, 8, 'TT');
  put(138, 7, 'TT');
  put(139, 5, 'oo');
  put(142, 6, 'TT');
  ground(146, 168);
  put(150, 6, '?L?');
  foe('g', 157, 160, 163);
  put(161, 4, 'r');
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
  put(22, 4, 'r');
  put(27, 9, '-');
  ground(34, 52);
  put(39, 6, 'BFB');
  foe('a', 46);
  ground(56, 109);
  at('K', 58);
  put(62, 6, '?F?');
  put(72, 7, 'BBB');
  put(72, 3, 'Z');
  put(84, 7, 'BBB');
  put(90, 6, '?P?');
  at('G', 104);
});

export const LEVELS = [
  { name: '广州早茶街', theme: 'guangzhou', goal: '早茶楼', rows: teaStreet },
  { name: '珠海海边', theme: 'zhuhai', goal: '渔女码头', rows: harbor },
  { name: '佛山古镇', theme: 'foshan', goal: '祖庙', rows: oldTown },
  { name: '深圳夜景', theme: 'shenzhen', goal: '观景台', rows: rooftops },
  { name: '台风天大决战', theme: 'typhoon', goal: '会场', rows: storm },
];
