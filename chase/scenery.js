// 五座城市的场景：上面是天空和地标，下面是小鸡活动的地面。画在 360×560 里，只画一次后缓存。
const INK = '#35303f';
const HORIZON = 190;

function fill(c, color) { c.fillStyle = color; c.fill(); }
function line(c, color, width) { c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
function shape(c, points) {
  c.beginPath();
  points.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y));
  c.closePath();
}
function box(c, x, y, w, h, color, edge = '#35303f66') {
  c.beginPath();
  c.rect(x, y, w, h);
  fill(c, color);
  if (edge) line(c, edge, 1.5);
}
function disc(c, x, y, r, color, ry = r) {
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  fill(c, color);
}
function sky(c, stops, height = HORIZON) {
  const g = c.createLinearGradient(0, 0, 0, height);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  c.fillStyle = g;
  c.fillRect(0, 0, 360, height);
}
function cloud(c, x, y, s, color = '#ffffffd0') {
  for (const [dx, dy, r] of [[0, 0, 13], [15, -6, 17], [33, 0, 12], [16, 4, 15]]) disc(c, x + dx * s, y + dy * s, r * s, color, r * s * 0.8);
}
/** 一栋楼和它的窗户。 */
function tower(c, x, w, h, color, window, base = HORIZON) {
  box(c, x, base - h, w, h, color);
  c.fillStyle = window;
  for (let y = base - h + 7; y < base - 8; y += 11) for (let wx = x + 5; wx < x + w - 6; wx += 9) if ((wx * 7 + y * 3) % 5 > 1) c.fillRect(wx, y, 4, 5);
}
function water(c, top, height, color, shine) {
  c.fillStyle = color;
  c.fillRect(0, top, 360, height);
  c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = (i * 97) % 350;
    const y = top + 6 + ((i * 31) % Math.max(1, height - 10));
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 7, y - 3, x + 14, y);
    line(c, shine, 2);
  }
}

// ---- 广州：广州塔、珠江、木棉花 ----
function cantonTower(c, x, base, h) {
  const top = base - h;
  const half = (t) => 9 + 22 * (t - 0.66) ** 2 * 2.3; // t：0 在顶，1 在底；腰在三分之二高
  c.beginPath();
  for (let i = 0; i <= 20; i++) c[i ? 'lineTo' : 'moveTo'](x - half(i / 20), top + h * (i / 20));
  for (let i = 20; i >= 0; i--) c.lineTo(x + half(i / 20), top + h * (i / 20));
  c.closePath();
  const g = c.createLinearGradient(0, top, 0, base);
  ['#ff8a3d', '#ff5f9e', '#9b6bff', '#4aa8ff'].forEach((color, i) => g.addColorStop(i / 3, color));
  fill(c, g);
  line(c, INK, 1.8);
  c.save();
  c.clip();
  for (let y = top - 30; y < base + 30; y += 14) {
    c.beginPath();
    c.moveTo(x - 34, y); c.lineTo(x + 34, y + 30);
    c.moveTo(x + 34, y); c.lineTo(x - 34, y + 30);
    line(c, '#ffffffb0', 1.3);
  }
  c.restore();
  c.beginPath();
  c.moveTo(x, top); c.lineTo(x, top - 26);
  line(c, INK, 3);
  disc(c, x, top - 27, 3, '#ff5a5f');
  disc(c, x, top, half(0), '#fff5', 4);
}
function kapok(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + 34 * s); c.lineTo(x, y);
  c.moveTo(x, y + 14 * s); c.lineTo(x - 13 * s, y + 2 * s);
  c.moveTo(x, y + 8 * s); c.lineTo(x + 14 * s, y - 5 * s);
  line(c, '#8a5a3a', 4 * s);
  for (const [dx, dy] of [[0, -3], [-14, 0], [15, -8], [-7, -12], [8, 7]]) {
    for (let i = 0; i < 5; i++) disc(c, x + (dx + Math.cos(i * 1.256) * 4) * s, y + (dy + Math.sin(i * 1.256) * 4) * s, 3.6 * s, '#f2463c');
    disc(c, x + dx * s, y + dy * s, 2.4 * s, '#ffc22e');
  }
}
function guangzhou(c) {
  sky(c, ['#7ecbff', '#d6f1ff']);
  cloud(c, 40, 42, 1);
  cloud(c, 160, 78, 0.8);
  [[4, 30, 62], [36, 24, 88], [62, 34, 50], [150, 26, 70], [178, 30, 104], [212, 26, 56], [318, 36, 66]].forEach(([x, w, h], i) => tower(c, x, w, h, i % 2 ? '#9fc4e8' : '#b7d4f0', '#ffffffc0'));
  cantonTower(c, 270, HORIZON, 140);
  water(c, HORIZON, 36, '#5cb8e8', '#ffffffa0');
  shape(c, [[78, 204], [140, 204], [128, 216], [90, 216]]); fill(c, '#e8392f'); line(c, INK, 1.5);
  box(c, 94, 193, 30, 11, '#fff3c4', INK);
  c.fillStyle = '#a6e28c';
  c.fillRect(0, HORIZON + 36, 360, 560);
  c.fillStyle = '#9bda82';
  for (let y = 0; y < 8; y++) c.fillRect(0, HORIZON + 56 + y * 46, 360, 23);
  box(c, 0, HORIZON + 34, 360, 7, '#d9c6a5', '#35303f55');
  kapok(c, 20, 262, 1);
  kapok(c, 342, 330, 1.1);
  kapok(c, 18, 468, 1.15);
  for (let i = 0; i < 26; i++) disc(c, (i * 131) % 350 + 5, 250 + ((i * 83) % 300), 3.4, '#f2463c99', 2.2);
}

// ---- 珠海：日月贝、渔女、沙滩 ----
function shellHouse(c, x, base, r, lean) {
  c.save();
  c.translate(x, base);
  c.rotate(lean);
  c.beginPath();
  c.moveTo(-r * 0.55, 0);
  c.bezierCurveTo(-r * 1.15, -r * 0.6, -r * 0.55, -r * 1.55, r * 0.12, -r * 1.45);
  c.bezierCurveTo(r * 0.85, -r * 1.3, r * 1.05, -r * 0.55, r * 0.5, 0);
  c.closePath();
  const g = c.createLinearGradient(0, -r * 1.4, 0, 0);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#cfe4ff');
  fill(c, g);
  line(c, INK, 1.8);
  for (let i = -3; i <= 3; i++) {
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(i * r * 0.13, -r * 0.7, i * r * 0.23, -r * (1.32 - Math.abs(i) * 0.12));
    line(c, '#8fb4e0', 1.4);
  }
  c.restore();
}
function fisherGirl(c, x, base) {
  disc(c, x, base + 2, 34, '#8b8794', 13);
  disc(c, x - 14, base - 3, 14, '#a29ead', 10);
  c.fillStyle = '#e6d3b8';
  c.strokeStyle = INK;
  shape(c, [[x - 6, base - 44], [x + 7, base - 44], [x + 17, base - 8], [x - 13, base - 8]]); fill(c, '#e6d3b8'); line(c, INK, 1.6);
  box(c, x - 6, base - 62, 12, 20, '#e6d3b8', INK);
  disc(c, x, base - 71, 8, '#e6d3b8'); line(c, INK, 1.6);
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - 5, base - 58); c.quadraticCurveTo(x - 22, base - 70, x - 7, base - 90);
  c.moveTo(x + 5, base - 58); c.quadraticCurveTo(x + 22, base - 70, x + 7, base - 90);
  line(c, INK, 5);
  line(c, '#e6d3b8', 2.6);
  disc(c, x, base - 95, 10, '#fff');
  line(c, INK, 1.6);
  disc(c, x - 3, base - 98, 3, '#cdeaff');
}
function palm(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + 46 * s);
  c.quadraticCurveTo(x - 6 * s, y + 22 * s, x + 2 * s, y);
  line(c, '#a9713f', 6 * s);
  for (const [dx, dy] of [[-28, 8], [-22, -14], [2, -24], [25, -12], [29, 10]]) {
    c.beginPath();
    c.moveTo(x + 2 * s, y);
    c.quadraticCurveTo(x + dx * s * 0.5, y + (dy - 16) * s, x + dx * s, y + dy * s);
    c.quadraticCurveTo(x + dx * s * 0.45, y + (dy - 2) * s, x + 2 * s, y);
    fill(c, '#3fae62');
  }
}
function zhuhai(c) {
  sky(c, ['#63c6ee', '#ffeccb'], 150);
  cloud(c, 190, 36, 0.9);
  disc(c, 40, 46, 20, '#ffd84a');
  shape(c, [[0, 150], [60, 118], [120, 150]]); fill(c, '#86b7a0');
  shape(c, [[190, 150], [250, 108], [330, 150]]); fill(c, '#9cc7b0');
  water(c, 150, 78, '#45b4d8', '#ffffffa0');
  disc(c, 118, 160, 78, '#d9c9a8', 8);
  shellHouse(c, 82, 160, 62, -0.16);
  shellHouse(c, 160, 160, 45, 0.22);
  fisherGirl(c, 292, 186);
  c.fillStyle = '#ffe3a3';
  c.fillRect(0, 232, 360, 560);
  c.beginPath();
  c.moveTo(0, 222);
  for (let x = 0; x <= 360; x += 30) c.quadraticCurveTo(x + 15, 244, x + 30, 228);
  c.lineTo(360, 222);
  c.closePath();
  fill(c, '#45b4d8');
  c.beginPath();
  c.moveTo(0, 222);
  for (let x = 0; x <= 360; x += 30) c.quadraticCurveTo(x + 15, 244, x + 30, 228);
  line(c, '#fff', 4);
  for (let i = 0; i < 110; i++) disc(c, (i * 149) % 358, 252 + ((i * 67) % 305), 1.4, '#e0b866');
  for (const [x, y] of [[36, 300], [318, 430], [80, 520]]) {
    c.beginPath();
    for (let i = 0; i < 10; i++) c[i ? 'lineTo' : 'moveTo'](x + Math.cos(i * 0.628 - 1.57) * (i % 2 ? 4 : 10), y + Math.sin(i * 0.628 - 1.57) * (i % 2 ? 4 : 10));
    c.closePath();
    fill(c, '#ff8f6b');
  }
  palm(c, 14, 388, 1.1);
  palm(c, 346, 250, 1);
}

// ---- 佛山：镬耳屋、牌坊、醒狮、灯笼 ----
function wokHouse(c, x, w, h) {
  const top = HORIZON - h;
  box(c, x, top, w, h, '#b9bcc4', INK);
  for (let y = top + 8; y < HORIZON; y += 9) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); line(c, '#8e929c80', 1); }
  // 两边的镬耳山墙
  for (const side of [x + 9, x + w - 9]) {
    c.beginPath();
    c.moveTo(side - 13, top + 8);
    c.quadraticCurveTo(side - 14, top - 22, side, top - 22);
    c.quadraticCurveTo(side + 14, top - 22, side + 13, top + 8);
    c.closePath();
    fill(c, '#3f4350');
    line(c, '#fff', 1.5);
  }
  box(c, x + 6, top - 2, w - 12, 9, '#4a4f5e', INK);
  box(c, x + w / 2 - 9, HORIZON - 26, 18, 26, '#a5302a', INK);
  box(c, x + 10, HORIZON - 40, 12, 12, '#5a6b7a', INK);
  box(c, x + w - 22, HORIZON - 40, 12, 12, '#5a6b7a', INK);
}
function archway(c, x) {
  for (const dx of [-42, -18, 18, 42]) box(c, x + dx - 4, HORIZON - 70, 8, 70, '#c0392b', INK);
  box(c, x - 50, HORIZON - 80, 100, 16, '#e8c268', INK);
  for (const [cx, y, w] of [[x, HORIZON - 98, 40], [x - 38, HORIZON - 82, 24], [x + 38, HORIZON - 82, 24]]) {
    c.beginPath();
    c.moveTo(cx - w, y + 4);
    c.quadraticCurveTo(cx - w * 0.7, y - 2, cx - w * 0.5, y - 14);
    c.lineTo(cx + w * 0.5, y - 14);
    c.quadraticCurveTo(cx + w * 0.7, y - 2, cx + w, y + 4);
    c.closePath();
    fill(c, '#2f8f74');
    line(c, INK, 1.8);
  }
  c.fillStyle = '#8a1f18';
  c.font = '900 12px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('佛山祖庙', x, HORIZON - 72);
}
function lion(c, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  disc(c, 0, 2, 27, '#fff'); // 白毛边
  disc(c, 0, 0, 23, '#e8392f'); line(c, INK, 2);
  disc(c, 0, -17, 7, '#ffd23a'); line(c, INK, 1.5);
  c.beginPath(); c.moveTo(0, -23); c.lineTo(0, -33); line(c, '#ffd23a', 4);
  for (const side of [-1, 1]) {
    disc(c, side * 10, -5, 8, '#fff'); line(c, INK, 1.8);
    disc(c, side * 9, -4, 3.6, INK);
    disc(c, side * 21, -15, 7, '#ffd23a'); line(c, INK, 1.5);
  }
  disc(c, 0, 8, 6, '#ffd23a', 4); line(c, INK, 1.5);
  c.beginPath(); c.moveTo(-15, 14); c.quadraticCurveTo(0, 28, 15, 14); c.closePath(); fill(c, '#7a1410'); line(c, INK, 1.8);
  c.restore();
}
function foshan(c) {
  sky(c, ['#ffb38a', '#ffe9c9']);
  cloud(c, 90, 70, 0.8, '#fff6e8d0');
  wokHouse(c, 4, 86, 66);
  wokHouse(c, 270, 86, 58);
  archway(c, 180);
  c.beginPath(); c.moveTo(0, 8); c.quadraticCurveTo(180, 44, 360, 8); line(c, INK, 1.5);
  for (let x = 28; x < 360; x += 50) {
    const y = 8 + 36 * 2 * (x / 360) * (1 - x / 360);
    disc(c, x, y + 12, 10, '#e8392f', 12); line(c, INK, 1.5);
    box(c, x - 5, y, 10, 4, '#ffc22e', INK);
    box(c, x - 5, y + 22, 10, 4, '#ffc22e', INK);
    c.beginPath(); c.moveTo(x, y + 26); c.lineTo(x, y + 34); line(c, '#ffc22e', 2);
  }
  c.fillStyle = '#e9ddcc';
  c.fillRect(0, HORIZON, 360, 560);
  for (let row = 0, y = HORIZON; y < 560; row++, y += 37) {
    for (let x = row % 2 ? -36 : 0; x < 360; x += 72) box(c, x + 1, y + 1, 70, 35, (x + row) % 3 ? '#e5d7c4' : '#eee3d4', '#c4b29a');
  }
  c.beginPath(); c.arc(180, 390, 92, 0, Math.PI * 2); line(c, '#c9785a55', 7);
  c.beginPath(); c.arc(180, 390, 74, 0, Math.PI * 2); line(c, '#c9785a40', 2);
  lion(c, 44, 184, 1);
  lion(c, 318, 186, 0.9);
}

// ---- 深圳：夜景高楼 ----
function shenzhen(c) {
  sky(c, ['#171c48', '#3d3b86', '#8a5ba6']);
  for (let i = 0; i < 40; i++) disc(c, (i * 89) % 356, (i * 37) % 120, i % 5 ? 0.9 : 1.8, '#ffffffcc');
  disc(c, 312, 40, 17, '#fff3b0');
  disc(c, 304, 35, 15, '#1f2355');
  [[0, 30, 58], [30, 26, 84], [60, 30, 46], [156, 28, 72], [268, 30, 90], [300, 26, 54], [328, 32, 76]].forEach(([x, w, h], i) => tower(c, x, w, h, i % 2 ? '#2b2f66' : '#353a78', i % 3 ? '#ffd96b' : '#8fe7ff'));
  // 平安金融中心
  shape(c, [[104, HORIZON], [110, 46], [122, 14], [134, 46], [140, HORIZON]]); fill(c, '#5a67b8'); line(c, INK, 1.8);
  for (const x of [113, 122, 131]) { c.beginPath(); c.moveTo(x, 44); c.lineTo(x + (x - 122) * 0.3, HORIZON); line(c, '#a9d8ff', 1.6); }
  c.beginPath(); c.moveTo(122, 14); c.lineTo(122, 2); line(c, '#fff', 2);
  // 春笋
  c.beginPath();
  c.moveTo(204, HORIZON);
  c.quadraticCurveTo(196, 110, 224, 34);
  c.quadraticCurveTo(252, 110, 244, HORIZON);
  c.closePath();
  fill(c, '#4f8fc0');
  line(c, INK, 1.8);
  for (const dx of [-13, -6, 0, 6, 13]) { c.beginPath(); c.moveTo(224 + dx * 1.3, HORIZON); c.quadraticCurveTo(224 + dx * 1.5, 110, 224, 36); line(c, '#cdefffaa', 1); }
  c.fillStyle = '#565a9e';
  c.fillRect(0, HORIZON, 360, 560);
  for (let x = -200; x <= 560; x += 56) { c.beginPath(); c.moveTo(180 + (x - 180) * 0.45, HORIZON); c.lineTo(x, 560); line(c, '#7d86d0', 1.5); }
  for (let y = HORIZON + 14, gap = 16; y < 560; y += gap, gap += 7) { c.beginPath(); c.moveTo(0, y); c.lineTo(360, y); line(c, '#7d86d0', 1.5); }
  box(c, 0, HORIZON - 2, 360, 5, '#54e0ff', null);
}

// ---- 香港：维港黄昏 ----
function junk(c, x, y) {
  shape(c, [[x - 30, y], [x + 32, y - 3], [x + 20, y + 11], [x - 20, y + 11]]); fill(c, '#7a4326'); line(c, INK, 1.6);
  for (const [dx, h, w] of [[-18, 26, 17], [2, 38, 23], [22, 22, 14]]) {
    c.beginPath(); c.moveTo(x + dx, y); c.lineTo(x + dx, y - h - 4); line(c, INK, 1.6);
    c.beginPath();
    c.moveTo(x + dx, y - h);
    c.quadraticCurveTo(x + dx + w, y - h * 0.8, x + dx + w * 0.75, y - 6);
    c.lineTo(x + dx, y - 6);
    c.closePath();
    fill(c, '#e8392f');
    line(c, INK, 1.4);
  }
}
function ferry(c, x, y) {
  shape(c, [[x - 34, y], [x + 34, y], [x + 24, y + 12], [x - 24, y + 12]]); fill(c, '#1f7a4d'); line(c, INK, 1.6);
  box(c, x - 24, y - 12, 48, 12, '#fdfaf0', INK);
  for (let wx = x - 20; wx < x + 20; wx += 9) box(c, wx, y - 9, 5, 5, '#4a6b80', null);
  box(c, x - 5, y - 20, 10, 8, '#1f7a4d', INK);
}
function hongkong(c) {
  sky(c, ['#5a5fb0', '#ff8f7a', '#ffd9a0']);
  disc(c, 62, 112, 24, '#fff0b8');
  cloud(c, 180, 40, 0.9, '#ffd5d0b0');
  c.beginPath();
  c.moveTo(0, 150); c.quadraticCurveTo(70, 70, 150, 130); c.quadraticCurveTo(230, 60, 360, 120); c.lineTo(360, HORIZON); c.lineTo(0, HORIZON);
  fill(c, '#5f5788');
  [[6, 26, 60], [34, 30, 44], [92, 24, 78], [178, 28, 66], [290, 24, 84], [316, 40, 50]].forEach(([x, w, h], i) => tower(c, x, w, h, i % 2 ? '#40457a' : '#4d5290', '#ffe08a'));
  // 中银大厦
  shape(c, [[126, HORIZON], [126, 72], [142, 54], [142, 40], [162, 68], [162, HORIZON]]); fill(c, '#6fb6d6'); line(c, INK, 1.8);
  c.beginPath();
  for (let y = 70; y < HORIZON - 30; y += 36) { c.moveTo(126, y); c.lineTo(162, y + 36); c.moveTo(162, y); c.lineTo(126, y + 36); }
  c.moveTo(144, 58); c.lineTo(144, HORIZON);
  line(c, '#fff', 1.6);
  c.beginPath(); c.moveTo(142, 40); c.lineTo(142, 20); c.moveTo(150, 51); c.lineTo(150, 32); line(c, '#fff', 1.6);
  // 国际金融中心
  shape(c, [[222, HORIZON], [226, 52], [232, 36], [252, 36], [258, 52], [262, HORIZON]]); fill(c, '#8a93c8'); line(c, INK, 1.8);
  for (let x = 228; x <= 256; x += 7) { c.beginPath(); c.moveTo(x, 38); c.lineTo(x, 24); line(c, '#e8ecff', 2.4); }
  for (let y = 62; y < HORIZON; y += 13) { c.beginPath(); c.moveTo(226, y); c.lineTo(259, y); line(c, '#e8ecff80', 1.2); }
  water(c, HORIZON, 52, '#3f6fa8', '#ffc9a0b0');
  junk(c, 66, 224);
  ferry(c, 288, 218);
  c.fillStyle = '#d9a877';
  c.fillRect(0, 242, 360, 560);
  for (let y = 242, i = 0; y < 560; y += 27, i++) {
    c.fillStyle = i % 2 ? '#d29f6e' : '#dfb183';
    c.fillRect(0, y, 360, 27);
    for (let x = (i * 67) % 120; x < 360; x += 120) box(c, x, y, 1.5, 27, '#a9784e', null);
  }
  box(c, 0, 236, 360, 8, '#8a5a3a', INK);
  for (let x = 12; x < 360; x += 42) box(c, x, 236, 6, 22, '#8a5a3a', INK);
}

const SCENES = { 广州: guangzhou, 珠海: zhuhai, 佛山: foshan, 深圳: shenzhen, 香港: hongkong };

export function scenery(c, city) {
  c.save();
  c.lineJoin = 'round';
  SCENES[city](c);
  c.restore();
}

/** 左下角的地名牌。单独画，像素版里字才不糊。 */
export function placeName(c, city) {
  // 左下角挂个地名牌
  c.fillStyle = '#ffffffd9';
  c.fillRect(8, 530, 46, 22);
  c.strokeStyle = INK;
  c.lineWidth = 2;
  c.strokeRect(8, 530, 46, 22);
  c.fillStyle = INK;
  c.font = '900 14px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(city, 31, 542);
}
