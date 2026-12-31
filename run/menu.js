// 菜单后面的动态画面：标题/选角/结算用街景，选关用大地图。
import { background, tile, luckyBlock, ready } from './art.js?v=73461fb953';

/** 街景：云和地标慢慢移动，几只大湾鸡排成一排在地上蹦。 */
export function drawStreet(c, width, height, scale, time, heroes) {
  const viewW = width / scale;
  const viewH = height / scale;
  const camera = time * 26;
  c.setTransform(scale, 0, 0, scale, 0, (viewH - 400) * scale); // 地面固定在离底边 80 的地方
  background(c, 'guangzhou', camera, viewW, scale);
  if (!ready) return;
  for (let i = -1; i * 32 < viewW + 32; i++) {
    const x = i * 32 - (camera % 32);
    for (let row = 0; row < 4; row++) c.drawImage(tile(`terrain_grass_block_${row ? 'center' : 'top'}`), x, 320 + row * 32, 32.5, 32.5);
  }
  const period = viewW + 200;
  for (let i = 0; i < 2; i++) {
    const x = ((i * period) / 2 + period - (camera % period)) % period - 100;
    const lift = Math.abs(Math.sin(time * 2 + i)) * 4;
    for (let n = 0; n < 3; n++) c.drawImage(n === 1 ? luckyBlock() : tile('bricks_brown'), x + n * 32, 190 - (n === 1 ? lift : 0), 32, 32);
  }
  const gap = Math.min(96, viewW / (heroes.length + 0.3)); // 窄屏挤紧一点，保证都在画面里
  heroes.forEach((image, i) => {
    if (!image.naturalWidth) return;
    const size = Math.min(92, gap * 1.2);
    const x = viewW / 2 + (i - (heroes.length - 1) / 2) * gap - size / 2;
    const hop = Math.max(0, Math.sin(time * 3.2 + i * 2.1)) * 22;
    c.drawImage(image, x, 322 - size - hop, size, size);
  });
}

/** 大地图：海上一座岛，虚线小路连起各关。points 是各关圆点中心（页面像素）。 */
export function drawMap(c, width, height, ratio, time, points, box) {
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.fillStyle = '#4bb8ee';
  c.fillRect(0, 0, width, height);
  c.strokeStyle = '#ffffff80';
  c.lineWidth = 3;
  c.lineCap = 'round';
  for (let y = 24, row = 0; y < height; y += 46, row++) {
    for (let x = ((row * 53 + time * 14) % 90) - 90; x < width; x += 90) {
      c.beginPath();
      c.arc(x, y, 11, Math.PI * 0.2, Math.PI * 0.8);
      c.stroke();
    }
  }
  // 岛：沙滩一圈、草地一层，沿着小路铺圆
  const blob = (radius, color, dy) => {
    c.strokeStyle = color;
    c.lineWidth = radius * 2;
    c.lineJoin = 'round';
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy)));
    c.stroke();
  };
  const r = Math.min(box.width, box.height) * 0.2;
  blob(r + 16, '#2f86c4', 14);
  blob(r + 9, '#f6d79a', 6);
  blob(r, '#2ecc71', 0);
  blob(r * 0.45, '#46dd85', -4);
  if (ready) {
    const decor = ['bush', 'mushroom_red', 'cactus', 'grass', 'rock', 'fence'];
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[i + 1];
      const length = Math.hypot(bx - ax, by - ay) || 1;
      for (const [t, side] of [[0.32, 1], [0.7, -1]]) {
        const x = ax + (bx - ax) * t - ((by - ay) / length) * r * 0.6 * side;
        const y = ay + (by - ay) * t + ((bx - ax) / length) * r * 0.6 * side;
        c.drawImage(tile(decor[(i * 2 + (side > 0 ? 0 : 1)) % decor.length]), x - 18, y - 24, 36, 36);
      }
    }
  }
  c.setLineDash([2, 16]);
  c.lineCap = 'round';
  for (const [color, line, dy] of [['#35303f55', 10, 3], ['#fff', 10, 0]]) {
    c.strokeStyle = color;
    c.lineWidth = line;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy)));
    c.stroke();
  }
  c.setLineDash([]);
}
