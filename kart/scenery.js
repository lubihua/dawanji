// 赛道和两旁的风景。全部是不动的东西（船、气球、摩天轮除外），阴影只烘一次。
import * as T from './three.js?v=9c270eaadd';
import { HALF, EDGE } from './tracks.js?v=9c270eaadd';
import { sample, place } from './track.js?v=9c270eaadd';
import { seed, rnd, pick, mat, glow, shade, canvasTexture, speckle, textSign, mesh, boxGeo, box, GEO, batch, mergeStatic } from './kit.js?v=9c270eaadd';

export const COLORS = ['#e8392f', '#2f8fe8', '#2fbf5c', '#ffb800', '#a05ad8', '#ff6fa8'];

/** 沿赛道铺一条带子：左右边 from/to（米，右为正），每 every 米贴图重复一次。 */
function ribbon(scene, shape, from, to, y, material, every) {
  const pos = [];
  const uv = [];
  const index = [];
  const count = shape.n;
  const tiles = Math.max(1, Math.round(shape.length / every));
  for (let i = 0; i <= count; i++) {
    const s = (i / count) * shape.length;
    const a = place(shape, s, from);
    const b = place(shape, s, to);
    pos.push(a.x, y, a.z, b.x, y, b.z);
    uv.push(0, (i / count) * tiles, 1, (i / count) * tiles);
    if (i < count) {
      const k = i * 2;
      // 三角形要朝上，不然光照会当成背面
      if (to > from) index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      else index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  // 路面永远朝上
  g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: pos.length }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(index);
  const m = mesh(g, material, 0, 0, 0, scene);
  m.receiveShadow = true;
  return m;
}

// ---------- 路面 ----------

function road(ctx) {
  const { scene, shape, info, night } = ctx;
  seed(7);
  const asphalt = canvasTexture(256, 512, (c, w, h) => {
    speckle(c, w, h, info.road, [shade(info.road, 0.84), shade(info.road, 1.2), shade(info.road, 0.93)], 5200, 2);
    // 车轮压出来的两道深色
    const worn = c.createLinearGradient(0, 0, w, 0);
    for (const [at, a] of [[0, 0], [0.22, 0], [0.34, 0.2], [0.46, 0], [0.54, 0], [0.66, 0.2], [0.78, 0], [1, 0]]) worn.addColorStop(at, `rgba(0,0,0,${a})`);
    c.fillStyle = worn;
    c.fillRect(0, 0, w, h);
    c.fillStyle = night ? '#6ae8ff' : '#f8f8f2';
    c.fillRect(13, 0, 6, h);
    c.fillRect(w - 19, 0, 6, h);
    c.fillStyle = night ? '#ffe24a' : '#ffffffd0';
    c.fillRect(w / 2 - 3, 0, 6, h * 0.42);
  }, true);
  ribbon(scene, shape, -HALF, HALF, 0.06, new T.MeshLambertMaterial({ map: asphalt }), 16);

  const stripes = canvasTexture(32, 64, (c, w, h) => {
    c.fillStyle = info.kerb;
    c.fillRect(0, 0, w, h / 2);
    c.fillStyle = '#ffffff';
    c.fillRect(0, h / 2, w, h / 2);
  }, true);
  const kerb = new T.MeshLambertMaterial({ map: stripes, emissive: night ? '#501444' : '#000000' });
  for (const side of [-1, 1]) ribbon(scene, shape, side * HALF - 0.8, side * HALF + 0.8, 0.1, kerb, 5);

  // 路肩：每个城市一种铺法
  const verge = canvasTexture(128, 128, (c, w, h) => {
    const t = info.theme;
    if (t === 'macau') { // 葡式碎石波浪
      speckle(c, w, h, '#efe8da', ['#ded4c2', '#fffaf0'], 500, 4);
      c.strokeStyle = '#4a4650';
      c.lineWidth = 14;
      for (const y of [20, 84]) {
        c.beginPath();
        for (let x = 0; x <= w; x += 4) c.lineTo(x, y + Math.sin((x / w) * Math.PI * 2) * 12);
        c.stroke();
      }
    } else if (t === 'town') { // 青石板
      speckle(c, w, h, '#9a968c', ['#8a867c', '#aaa69c'], 500, 3);
      c.strokeStyle = '#6a665e';
      c.lineWidth = 3;
      for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) c.strokeRect(x, y, 64, 32);
    } else if (t === 'night') {
      speckle(c, w, h, '#232a55', ['#1a2046', '#2e3668'], 500, 3);
      c.fillStyle = '#ff4fa070';
      c.fillRect(w / 2 - 3, 0, 6, h);
    } else if (t === 'beach') { // 木栈道
      speckle(c, w, h, '#d8a868', ['#c89658', '#e8ba7a'], 600, 3);
      c.fillStyle = '#9a6a38';
      for (let y = 0; y < h; y += 22) c.fillRect(0, y, w, 3);
    } else {
      const lawn = t === 'city' ? '#79c987' : '#86cf52';
      speckle(c, w, h, lawn, [shade(lawn, 0.86), shade(lawn, 1.14)], 900, 3);
      c.fillStyle = '#ffffff22';
      c.fillRect(0, 0, w, h / 2);
    }
  }, true);
  const paving = new T.MeshLambertMaterial({ map: verge });
  for (const side of [-1, 1]) ribbon(scene, shape, side * (HALF + 0.75), side * (EDGE + 0.6), 0.04, paving, 6);

  // 护栏：内弯处会挤进另一段路的地方跳过
  const blocks = [];
  const caps = [];
  const tyres = [];
  const count = Math.round(shape.length / 3.2);
  for (let i = 0; i < count; i++) {
    const s = (i * shape.length) / count;
    const bend = sample(shape, s).curv;
    for (const side of [-1, 1]) {
      const p = place(shape, s, side * (EDGE + 1.1));
      if (ctx.toRoad(p.x, p.z) < EDGE) continue;
      // 急弯外侧堆轮胎
      if (bend * side < -0.018) {
        for (const ds of [0, 1.6]) {
          const q = place(shape, s + ds, side * (EDGE + 1.2));
          for (let k = 0; k < 3; k++) tyres.push([q.x, 0.28 + k * 0.46, q.z, 0.62, 0.62, 0.62, 0, k === 1 ? info.kerb : '#26262e']);
        }
        continue;
      }
      blocks.push([p.x, 0.42, p.z, 0.6, 0.84, 3.3, p.yaw, i % 2 ? '#f4f2ee' : info.kerb]);
      caps.push([p.x, 0.92, p.z, 0.74, 0.16, 3.3, p.yaw, night ? (side > 0 ? '#4ae8ff' : '#ff5fa8') : '#c8ccd6']);
    }
  }
  batch(scene, boxGeo, blocks);
  batch(scene, boxGeo, caps, night ? new T.MeshBasicMaterial() : mat('#ffffff'), !night);
  batch(scene, GEO.ring, tyres);

  // 起跑线、发车格
  const checker = canvasTexture(112, 24, (c) => {
    for (let x = 0; x < 14; x++) for (let y = 0; y < 3; y++) { c.fillStyle = (x + y) % 2 ? '#111111' : '#ffffff'; c.fillRect(x * 8, y * 8, 8, 8); }
  });
  const start = sample(shape, 0);
  const line = mesh(new T.PlaneGeometry(HALF * 2, 3).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: checker }), start.x, 0.13, start.z, scene);
  line.rotation.y = start.yaw;
  line.receiveShadow = true;
  const grid = [];
  for (let slot = 0; slot < 6; slot++) {
    const p = place(shape, -4 - slot * 3, slot % 2 ? 3 : -3);
    grid.push([p.x, 0.12, p.z, 2.6, 0.01, 0.22, p.yaw, '#ffffff']);
  }
  batch(scene, boxGeo, grid, mat('#ffffff'), false);
}

// ---------- 赛道上方的建筑 ----------

/** 横跨赛道的门架。build(group, 半跨) 里 x 是横向、z 是沿路方向。 */
function overRoad(ctx, s, build) {
  const p = sample(ctx.shape, s);
  const g = new T.Group();
  g.position.set(p.x, 0, p.z);
  g.rotation.y = p.yaw;
  build(g, EDGE + 2);
  ctx.scene.add(g);
  return g;
}
const signBoard = (g, text, bg, fg, y, w, h) => {
  const face = glow('#ffffff', { map: textSign(text, bg, fg, 1024, Math.round((1024 * h) / w)) });
  for (const [z, turn] of [[-0.45, Math.PI], [0.45, 0]]) mesh(new T.PlaneGeometry(w, h), face, 0, y, z, g).rotation.y = turn;
};

function gates(ctx) {
  const { info, shape } = ctx;
  const L = shape.length;
  overRoad(ctx, 0, (g) => {
    for (const x of [-HALF - 2, HALF + 2]) {
      box(g, mat('#f4f2ee'), x, 4.6, 0, 1.3, 9.2, 1.3);
      for (let y = 1; y < 9; y += 2.2) box(g, mat(info.kerb), x, y, 0, 1.4, 1, 1.4);
      mesh(GEO.ball, mat('#ffd23a', { emissive: '#664400' }), x, 10.4, 0, g).scale.setScalar(1);
    }
    box(g, mat('#1d2a5a'), 0, 8.5, 0, HALF * 2 + 5.4, 2.9, 0.8);
    signBoard(g, `大湾鸡卡丁车 · ${info.name}`, '#1d2a5a', '#ffe27a', 8.5, HALF * 2 + 4.8, 2.5);
    for (let i = 0; i < 9; i++) mesh(GEO.ball, glow(i % 2 ? '#ff4a3a' : '#ffe24a'), (i - 4) * 2, 10.25, 0, g).scale.setScalar(0.28);
  });

  const words = { river: '花城广州 欢迎你', beach: '浪漫珠海 情侣路', town: '岭南古镇 醒狮贺岁', city: '深圳湾 冲呀', night: '维港夜色', macau: '濠江风情 东望洋' }[info.theme];
  overRoad(ctx, L * 0.405, (g, half) => {
    if (info.theme === 'town') { // 牌坊
      for (const x of [-half, half]) { box(g, mat('#b8352a'), x, 4.5, 0, 1.2, 9, 1.2); box(g, mat('#8a8478'), x, 0.6, 0, 2, 1.2, 2); }
      for (const [y, w] of [[9.4, half * 2 + 3], [11.6, half * 1.2]]) {
        box(g, mat('#e8c25a'), 0, y - 0.7, 0, w - 2, 1, 1);
        box(g, mat('#2f6a5a'), 0, y, 0, w, 0.6, 3);
        box(g, mat('#2f6a5a'), 0, y + 0.55, 0, w - 2, 0.5, 1.8);
        for (const e of [-1, 1]) box(g, mat('#e8c25a'), (e * w) / 2, y + 0.7, 0, 0.5, 1.1, 3.1);
      }
      signBoard(g, words, '#7a1f1a', '#ffd86a', 7.9, 13, 1.8);
    } else if (info.theme === 'night') {
      for (const x of [-half, half]) box(g, mat('#2a2c50'), x, 5, 0, 1, 10, 1);
      box(g, mat('#2a2c50'), 0, 10, 0, half * 2 + 1, 1, 1);
      signBoard(g, words, '#160a30', '#4af0ff', 8.4, 15, 2.2);
      for (const y of [7, 10.8]) box(g, glow('#ff4fa0'), 0, y, 0, half * 2, 0.18, 1.2);
    } else { // 彩色拱门
      const tints = info.theme === 'river' ? ['#ff5fa8', '#ffb02f', '#ff3b5f'] : info.theme === 'macau' ? ['#c455ad', '#ffd23a', '#4ac8a8'] : ['#2f9be8', '#ffffff', '#ffb02f'];
      const balls = [];
      for (let i = 0; i <= 44; i++) {
        const a = (i / 44) * Math.PI;
        for (const [r, z] of [[0, 0], [0.9, 0.5]]) {
          const x = -Math.cos(a) * (half + r);
          const y = Math.sin(a) * (10.5 + r);
          balls.push([x, y, z + rnd(-0.3, 0.3), 0.85, 0.85, 0.85, rnd(0, 6), tints[(i + r * 2) % 3 | 0]]);
        }
      }
      batch(g, GEO.crown, balls);
      signBoard(g, words, '#ffffff', '#c8261d', 8.6, 12, 1.9);
    }
  });

  // 天桥
  overRoad(ctx, L * 0.69, (g, half) => {
    const deck = { night: '#3a3e6a', town: '#a8603a', macau: '#d8a0a0', beach: '#e8e4da' }[info.theme] || '#d8dce6';
    for (const x of [-half - 0.5, half + 0.5]) { box(g, mat(deck), x, 3.9, 0, 1.6, 7.8, 2.6); box(g, mat(shade(deck, 0.8)), x, 0.5, 0, 2.4, 1, 3.4); }
    box(g, mat(deck), 0, 8, 0, half * 2 + 5, 0.9, 3.2);
    for (const z of [-1.5, 1.5]) {
      box(g, mat(info.kerb), 0, 9.5, z, half * 2 + 5, 0.22, 0.22);
      for (let x = -half - 2; x <= half + 2; x += 2) box(g, mat('#f4f2ee'), x, 8.95, z, 0.18, 1.1, 0.18);
    }
    signBoard(g, pick(['虾饺皇 · 一笼四只', '靓记蛋挞 热辣辣', '凉茶铺 清热下火']), '#ffc22e', '#5a2a10', 8.0, 11, 1.5);
  });

  // 香港的霓虹隧道、佛山和澳门的灯笼长廊
  if (info.theme === 'night') {
    for (let i = 0; i < 9; i++) {
      overRoad(ctx, L * 0.14 + i * 7, (g, half) => {
        mesh(new T.TorusGeometry(half - 0.6, 0.22, 6, 28, Math.PI), glow(['#ff4fa0', '#b060ff', '#4ae8ff'][i % 3]), 0, 0, 0, g);
      });
    }
  }
  if (info.theme === 'town' || info.theme === 'macau') {
    const lamps = [];
    const strings = [];
    const hang = (x) => 7.2 + (x / EDGE) ** 2 * 2;
    for (let i = 0; i < 12; i++) {
      const s = L * 0.12 + i * 6.5;
      const p = sample(shape, s);
      for (let x = -EDGE; x <= EDGE; x += 2.4) {
        const q = place(shape, s, x);
        lamps.push([q.x, hang(x), q.z, 0.34, 0.42, 0.34, p.yaw, i % 2 ? '#ff3b2f' : '#ffb02f']);
        if (x + 2.4 <= EDGE + 0.1) {
          const m = place(shape, s, x + 1.2);
          const drop = hang(x + 2.4) - hang(x);
          strings.push([m.x, (hang(x) + hang(x + 2.4)) / 2 + 0.45, m.z, 0.06, 0.06, Math.hypot(2.4, drop), p.yaw - Math.PI / 2, '#3a2a2a', -Math.atan2(drop, 2.4)]);
        }
      }
      for (const side of [-1, 1]) { const q = place(shape, s, side * (EDGE + 1.6)); box(ctx.scene, mat('#8a3a2a'), q.x, 4.85, q.z, 0.35, 9.7, 0.35).castShadow = true; }
    }
    batch(ctx.scene, GEO.ball, lamps, new T.MeshBasicMaterial(), false);
    batch(ctx.scene, boxGeo, strings, mat('#ffffff'), false);
  }
}

// ---------- 看台、广告牌 ----------

/** 起跑直道两边和半程的看台，观众是一排排大湾鸡。 */
function stands(ctx) {
  const { scene, shape, info } = ctx;
  const boxes = [];
  const crowd = ctx.crowdFaces.map(() => []);
  const build = (from, side, modules) => {
    for (let m = 0; m < modules; m++) {
      const s = from + m * 5;
      const probe = place(shape, s, side * (EDGE + 7));
      if (ctx.toRoad(probe.x, probe.z) < EDGE + 5.5 || ctx.wet(probe.x, 4)) continue;
      ctx.claim(probe.x, probe.z, 6);
      for (let row = 0; row < 4; row++) {
        const p = place(shape, s, side * (EDGE + 3.4 + row * 1.7));
        boxes.push([p.x, 0.5 + row * 0.55, p.z, 1.7, 1 + row * 1.1, 5.1, p.yaw, row % 2 ? '#d8dce6' : '#c4c8d4']);
        for (let k = -1; k <= 1; k++) {
          const q = place(shape, s + k * 1.6 + rnd(-0.3, 0.3), side * (EDGE + 3.2 + row * 1.7));
          crowd[Math.floor(rnd(0, crowd.length))].push([q.x, 1 + row * 1.1 + 0.95, q.z, 2.1, 2.1, 1, q.yaw + (side * Math.PI) / 2]);
        }
      }
      const back = place(shape, s, side * (EDGE + 10.6));
      boxes.push([back.x, 3.6, back.z, 0.4, 7.2, 5.1, back.yaw, info.kerb]);
      const roof = place(shape, s, side * (EDGE + 7));
      boxes.push([roof.x, 7.6, roof.z, 8, 0.3, 5.1, roof.yaw, m % 2 ? '#ffffff' : info.kerb]);
      for (const d of [3, 10.4]) { const p = place(shape, s + 2.4, side * (EDGE + d)); boxes.push([p.x, 3.8, p.z, 0.22, 7.6, 0.22, p.yaw, '#e8e8ee']); }
    }
  };
  build(-12, 1, 8);
  build(-12, -1, 8);
  build(shape.length * 0.52, 1, 5);
  batch(scene, boxGeo, boxes);
  ctx.crowdFaces.forEach((map, i) => {
    batch(scene, new T.PlaneGeometry(1, 1), crowd[i], new T.MeshBasicMaterial({ map, alphaTest: 0.4, side: T.DoubleSide }), false);
  });
}

function billboards(ctx) {
  const { scene, shape } = ctx;
  const ads = [['大湾鸡嘉年华', '#e8392f', '#fff3a8'], ['靓记蛋挞', '#ffc22e', '#6a2a10'], ['姜丝退散！', '#2f8a4a', '#ffffff'], ['虾饺皇', '#2f6ae8', '#ffffff'], ['凉茶 清热下火', '#1a6a5a', '#fff0c0'], ['期待无双', '#7a3ac0', '#ffe27a']]
    .map(([text, bg, fg]) => glow('#ffffff', { map: textSign(text, bg, fg, 512, 176), side: T.DoubleSide }));
  const posts = [];
  let used = 0;
  for (let s = 45; s < shape.length - 30 && used < 12; s += 52) {
    const bend = sample(shape, s).curv;
    const side = bend > 0 ? -1 : 1;
    const p = place(shape, s, side * (EDGE + 4));
    if (ctx.toRoad(p.x, p.z) < EDGE + 3 || ctx.wet(p.x, 3) || ctx.taken(p.x, p.z, 4)) continue;
    ctx.claim(p.x, p.z, 4);
    const g = new T.Group();
    g.position.set(p.x, 0, p.z);
    // 斜对着开过来的车
    g.rotation.y = p.yaw + Math.PI + side * 0.6;
    mesh(new T.PlaneGeometry(9, 3.1), ads[used % ads.length], 0, 4.4, 0, g);
    box(g, mat('#3a3a48'), 0, 4.4, -0.14, 9.4, 3.5, 0.2).castShadow = true;
    scene.add(g);
    for (const x of [-3.4, 3.4]) posts.push([p.x + Math.cos(g.rotation.y) * x, 1.5, p.z - Math.sin(g.rotation.y) * x, 0.35, 3, 0.35, 0, '#5a5a6a']);
    used++;
  }
  batch(scene, GEO.post, posts);
}

// ---------- 城市地标 ----------

/** 每个城市一个认得出的地标，尽量放在开车时正前方能看到的地方。 */
function landmarks(ctx) {
  const { scene, info, area } = ctx;
  const spin = [];
  const group = (x, z, scale = 1) => { const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(scale); scene.add(g); return g; };
  // 从某段直路往前看过去的空地
  const ahead = (ratio, radius) => {
    const p = sample(ctx.shape, ctx.shape.length * ratio);
    for (let far = 38; far < 320; far += 7) {
      for (const turn of [0, 0.25, -0.25, 0.5, -0.5]) {
        const x = p.x + Math.sin(p.yaw + turn) * far;
        const z = p.z + Math.cos(p.yaw + turn) * far;
        if (ctx.toRoad(x, z) > EDGE + radius && !ctx.wet(x, radius) && !ctx.taken(x, z, radius)) { ctx.claim(x, z, radius); return [x, z]; }
      }
    }
    return [area.minX - 40, area.cz];
  };
  const one = ahead(0, 15);
  const two = ahead(0.45, 14);
  const glass = (color) => new T.MeshLambertMaterial({ map: windows(color, ['#e8f8ff', '#bfe4ff', '#fff6d8']) });

  if (info.theme === 'river') { // 广州塔
    const g = group(...one, 1.9);
    const pts = Array.from({ length: 18 }, (_, i) => { const t = i / 17; return new T.Vector2(2.2 + 14 * (t - 0.62) ** 2, t * 50); });
    mesh(new T.LatheGeometry(pts, 20), glow('#ff5fae', { wireframe: true }), 0, 0, 0, g);
    mesh(new T.LatheGeometry(pts.map((p) => new T.Vector2(p.x * 0.6, p.y)), 12), mat('#d8e0fa', { side: T.DoubleSide }), 0, 0, 0, g);
    pts.forEach((p, i) => { if (i % 2) mesh(new T.TorusGeometry(p.x, 0.16, 5, 24), glow(['#ffd23a', '#4ac8ff', '#7ae870', '#ff7ac0'][(i >> 1) % 4]), 0, p.y, 0, g).rotation.x = Math.PI / 2; });
    mesh(new T.CylinderGeometry(0.15, 0.5, 16, 6), mat('#f0f0f8'), 0, 58, 0, g);
    const b = group(...two, 1.4); // 西塔
    mesh(new T.CylinderGeometry(3.5, 7, 50, 8), glass('#3a74b0'), 0, 25, 0, b).castShadow = true;
  } else if (info.theme === 'beach') { // 日月贝
    const g = group(area.shore + 30, area.cz - 20, 2.5);
    for (const [z, r, turn] of [[-9, 17, 0.25], [13, 12, -0.3]]) {
      const holder = new T.Group();
      holder.position.z = z;
      holder.rotation.y = Math.PI / 2 + turn;
      g.add(holder);
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI;
        const rib = mesh(new T.ConeGeometry(r * 0.2, r, 5), mat(i % 2 ? '#f4fbff' : '#dcecff', { emissive: '#506070' }), Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, 0, holder);
        rib.rotation.z = a + Math.PI / 2;
        rib.scale.z = 0.35;
      }
    }
    mesh(new T.CylinderGeometry(30, 32, 1.4, 24), mat('#f2d694'), 0, 0.4, 0, g);
    const f = group(...one, 2.3); // 渔女
    mesh(GEO.bush, mat('#8a8a90'), 0, 2, 0, f).scale.set(5, 3, 4);
    mesh(new T.ConeGeometry(2, 7, 8), mat('#d8d4cc'), 0, 7.5, 0, f);
    mesh(GEO.ball, mat('#d8d4cc'), 0, 11.6, 0, f).scale.setScalar(1.1);
    for (const x of [-1, 1]) box(f, mat('#d8d4cc'), x * 1.1, 10.6, 0, 0.45, 3.4, 0.45).rotation.z = x * -0.7;
    mesh(GEO.ball, glow('#fff3c0'), 0, 13.6, 0, f).scale.setScalar(0.9);
  } else if (info.theme === 'town') { // 宝塔和大醒狮
    const p = group(...one, 1.7);
    for (let i = 0; i < 7; i++) {
      mesh(new T.CylinderGeometry(5 - i * 0.5, 5.2 - i * 0.5, 3.6, 8), mat('#e0caa0'), 0, i * 4.9 + 1.8, 0, p).castShadow = true;
      mesh(new T.ConeGeometry(7 - i * 0.65, 1.8, 8), mat('#8a2f28'), 0, i * 4.9 + 4.4, 0, p).castShadow = true;
    }
    mesh(GEO.ball, mat('#ffd23a', { emissive: '#664400' }), 0, 36, 0, p).scale.setScalar(1.4);
    const l = group(...two, 1.5);
    const face = Math.atan2(area.cx - two[0], area.cz - two[1]);
    l.rotation.y = face;
    mesh(GEO.ball, mat('#e8392f'), 0, 7, 0, l).scale.set(5, 4.6, 4.4);
    box(l, mat('#ffd23a'), 0, 4, 3.4, 6.4, 1.6, 2.4);
    box(l, mat('#fff4e0'), 0, 2.6, 3.2, 5.6, 0.9, 2);
    for (const x of [-1.9, 1.9]) {
      mesh(GEO.ball, mat('#ffffff'), x, 8.4, 3.8, l).scale.setScalar(1.35);
      mesh(GEO.ball, mat('#1a1a22'), x, 8.4, 5, l).scale.setScalar(0.6);
      mesh(new T.ConeGeometry(1.4, 3, 6), mat('#ffd23a'), x * 1.6, 12, 0, l).rotation.z = -x * 0.25;
    }
    mesh(GEO.ball, mat('#2fbf5c'), 0, 6.4, 4.4, l).scale.setScalar(0.9);
  } else if (info.theme === 'city') { // 平安金融中心、春笋
    const a = group(...one, 1.9);
    mesh(new T.CylinderGeometry(4, 8, 66, 4), glass('#3a6a9a'), 0, 33, 0, a).rotation.y = Math.PI / 4;
    mesh(new T.ConeGeometry(4, 14, 4), mat('#dce8f4'), 0, 73, 0, a).rotation.y = Math.PI / 4;
    const b = group(...two, 1.6);
    mesh(new T.LatheGeometry(Array.from({ length: 12 }, (_, i) => { const t = i / 11; return new T.Vector2(7 * Math.cos(t * 1.5) + 0.2, t * 50); }), 20), glass('#4a86a8'), 0, 0, 0, b);
  } else if (info.theme === 'night') { // 摩天轮和中银大厦
    const g = group(...two, 1.4);
    const wheel = new T.Group();
    wheel.position.y = 23;
    wheel.rotation.y = Math.atan2(area.cx - two[0], area.cz - two[1]);
    const turning = new T.Group();
    wheel.add(turning);
    for (const r of [18, 15]) mesh(new T.TorusGeometry(r, 0.3, 6, 48), glow(r === 18 ? '#4ae8ff' : '#ff7ac0'), 0, 0, 0, turning);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      box(turning, glow('#a8b8ff'), 0, 0, 0, 36, 0.1, 0.1).rotation.z = a;
      mesh(GEO.ball, glow(COLORS[i % COLORS.length]), Math.cos(a) * 18, Math.sin(a) * 18, 0, turning).scale.setScalar(1.4);
    }
    for (const x of [-1, 1]) box(wheel, mat('#c8d0f0'), x * 5, -11.5, 0, 0.8, 25, 0.8).rotation.z = x * 0.4;
    g.add(wheel);
    spin.push(turning);
    const t = group(...one, 1.8);
    mesh(new T.CylinderGeometry(6, 8, 56, 4), glow('#ffffff', { map: windows('#182a60', ['#7ae8ff', '#ffffff']) }), 0, 28, 0, t);
    mesh(new T.ConeGeometry(6, 16, 4), glow('#4ae8ff', { wireframe: true }), 0, 64, 0, t);
    for (const y of [2, 20, 38, 56]) mesh(new T.TorusGeometry(8.2 - y / 28, 0.3, 4, 4), glow('#ffffff'), 0, y, 0, t).rotation.x = Math.PI / 2;
  } else { // 大三巴和莲花
    const g = group(...one, 2.3);
    g.rotation.y = Math.atan2(area.cx - one[0], area.cz - one[1]);
    const stone = mat('#e0c098');
    for (const [y, w, h] of [[4, 20, 8], [11, 17, 6], [16.5, 11, 5], [20.5, 7, 3]]) {
      box(g, stone, 0, y, 0, w, h, 2).castShadow = true;
      box(g, mat('#b8946c'), 0, y + h / 2, 0, w + 1, 0.6, 2.6);
      for (let x = -w / 2 + 2; x <= w / 2 - 2; x += 3.6) {
        box(g, mat('#4a3428'), x, y - 0.6, 0, 1.6, h * 0.48, 2.2);
        mesh(new T.CylinderGeometry(0.8, 0.8, 2.2, 10).rotateX(Math.PI / 2), mat('#4a3428'), x, y - 0.6 + h * 0.24, 0, g);
        box(g, mat('#f0dcc0'), x + 1.5, y, 0, 0.45, h * 0.86, 2.5);
      }
    }
    mesh(GEO.roof, stone, 0, 23.5, 0, g).scale.set(4.5, 3.5, 1.4);
    box(g, mat('#6a4a38'), 0, 26.5, 0, 0.4, 3, 0.4);
    box(g, mat('#6a4a38'), 0, 27, 0, 1.8, 0.4, 0.4);
    for (let i = 0; i < 5; i++) box(g, mat('#c8c0b4'), 0, 0.3 - i * 0.02, 2 + i * 1.3, 22 + i * 1.5, 0.6 - i * 0.1, 1.3);
    const l = group(...two, 1.6);
    const gold = mat('#ffc94a', { emissive: '#6a4400' });
    mesh(new T.CylinderGeometry(6, 7, 8, 16), mat('#a8784a'), 0, 4, 0, l);
    for (let i = 0; i < 8; i++) {
      const petal = mesh(new T.ConeGeometry(3.4, 26 + (i % 2) * 9, 5), gold, Math.sin(i * 0.8) * 3.6, 20 + (i % 2) * 4, Math.cos(i * 0.8) * 3.6, l);
      petal.rotation.set(Math.cos(i * 0.8) * 0.18, 0, -Math.sin(i * 0.8) * 0.18);
    }
  }
  return spin;
}

function windows(base, lit) {
  return canvasTexture(64, 128, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let y = 4; y < h; y += 9) for (let x = 4; x < w; x += 9) { c.fillStyle = rnd() < 0.55 ? pick(lit) : '#00000040'; c.fillRect(x, y, 6, 6); }
    c.fillStyle = '#ffffff30';
    for (let y = 0; y < h; y += 27) c.fillRect(0, y, w, 2);
  }, true);
}

// ---------- 地面、水面、花草树木和房子 ----------

function ground(ctx) {
  const { scene, info, area } = ctx;
  const detail = canvasTexture(128, 128, (c, w, h) => speckle(c, w, h, '#f0f0f0', ['#d4d4d4', '#ffffff', '#e2e2e2'], 800, 3), true);
  detail.repeat.set(110, 110);
  // 大块深浅不一的色斑，让地面不是一张纯色纸
  const size = 1200;
  const g = new T.PlaneGeometry(size, size, 150, 150).rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const colors = [];
  const base = new T.Color(info.ground);
  const other = new T.Color({ river: '#9ccf3c', beach: '#ffe6ac', town: '#8a9a52', city: '#3f9a70', night: '#1c1a4a', macau: '#8f9a52' }[info.theme]);
  const c = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const k = Math.sin(x * 0.045 + Math.sin(z * 0.031) * 2) * Math.cos(z * 0.052 + Math.sin(x * 0.027) * 2);
    c.copy(base).lerp(other, Math.max(0, Math.min(1, 0.5 + k)));
    c.multiplyScalar(0.96 + rnd(0, 0.09));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  mesh(g, new T.MeshLambertMaterial({ map: detail, vertexColors: true }), area.cx, -0.05, area.cz, scene).receiveShadow = true;
}

function water(ctx) {
  const { scene, info, area, night } = ctx;
  if (!area.sea) return { maps: [], boats: [] };
  const maps = [0, 1].map((layer) => {
    const map = canvasTexture(256, 256, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      if (!layer) { c.fillStyle = area.sea; c.fillRect(0, 0, w, h); }
      c.strokeStyle = night ? (layer ? '#ff8ad890' : '#4ae8ff60') : layer ? '#ffffffa0' : '#ffffff45';
      c.lineWidth = 2.5;
      for (let i = 0; i < (layer ? 34 : 60); i++) {
        const x = rnd(14, w - 30);
        const y = rnd(6, h - 6);
        const len = rnd(8, 20);
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + len / 2, y - 4, x + len, y);
        c.stroke();
      }
    }, true);
    map.repeat.set(16, 40);
    mesh(new T.PlaneGeometry(700, 1600).rotateX(-Math.PI / 2), glow('#ffffff', { map, transparent: layer > 0, depthWrite: !layer }), area.shore + 350, 0.02 + layer * 0.03, area.cz, scene);
    return map;
  });
  // 堤岸和浪花
  box(scene, mat(info.theme === 'beach' ? '#fff3c8' : '#c9c4bb'), area.shore - 1.2, 0.25, area.cz, 2.4, 0.5, 900).receiveShadow = true;
  box(scene, glow(night ? '#ff4fa0' : '#ffffff'), area.shore + 0.4, 0.08, area.cz, 0.7, 0.05, 900);
  const railing = [];
  if (info.theme !== 'beach') for (let z = area.cz - 320; z < area.cz + 320; z += 5) { railing.push([area.shore - 1.6, 1, z, 0.22, 1.1, 0.22, 0, '#e8e8ee']); }
  batch(scene, boxGeo, railing);
  if (railing.length) box(scene, mat('#e8e8ee'), area.shore - 1.6, 1.55, area.cz, 0.18, 0.18, 640);

  // 船
  const boats = [];
  for (let i = 0; i < 7; i++) {
    const g = new T.Group();
    const junk = night && i % 2 === 0;
    const sail = info.theme === 'beach' || junk;
    mesh(GEO.bush, mat(junk ? '#7a3a28' : pick(['#f4f2ee', '#2f6ae8', '#e8392f'])), 0, 0.6, 0, g).scale.set(2.4, 1.2, 7);
    if (sail) {
      box(g, mat('#6a4a38'), 0, 5, 0, 0.3, 9, 0.3);
      const cloth = mesh(GEO.tuft, mat(junk ? '#e8392f' : pick(['#ffffff', '#ffd23a', '#ff7ac0']), { emissive: junk ? '#500808' : '#222222' }), 0, 5.4, 1.4, g);
      cloth.scale.set(0.2, 7, 2.8);
    } else {
      box(g, mat('#fff8ea'), 0, 2, -0.5, 3, 1.8, 7);
      box(g, mat('#2f8a5a'), 0, 3.1, -0.5, 3.4, 0.4, 7.4);
      for (let z = -3; z <= 2; z += 1.4) box(g, glow(night ? '#ffe27a' : '#4a6a8a'), 0, 2.1, z, 3.1, 0.8, 0.7);
    }
    g.position.set(area.shore + rnd(14, 110), 0, area.cz + (i - 3) * 70 + rnd(-20, 20));
    g.userData.speed = rnd(1.5, 4) * (i % 2 ? 1 : -1);
    scene.add(g);
    boats.push(g);
  }

  // 大桥
  const bridge = [];
  const bx = area.shore + 150;
  for (let z = area.cz - 420; z < area.cz + 420; z += 30) bridge.push([bx, 3, z, 3, 7, 3, 0, '#d8d4cc']);
  bridge.push([bx, 7, area.cz, 10, 1.2, 880, 0, night ? '#3a3e6a' : '#e8e4da']);
  const cables = [];
  for (const dz of [-70, 70]) {
    bridge.push([bx, 26, area.cz + dz, 3.4, 40, 3.4, 0, info.theme === 'river' ? '#e8392f' : '#f4f2ee']);
    for (let k = 1; k <= 6; k++) {
      for (const dir of [-1, 1]) {
        const reach = k * 10;
        const top = 45 - k * 1.5;
        const len = Math.hypot(reach, top - 7.6);
        cables.push([bx, (top + 7.6) / 2, area.cz + dz + (dir * reach) / 2, 0.25, 0.25, len, 0, night ? '#ffe27a' : '#ffffff', dir * Math.atan2(top - 7.6, reach)]);
      }
    }
  }
  batch(scene, boxGeo, bridge, mat('#ffffff'), false);
  batch(scene, boxGeo, cables, new T.MeshBasicMaterial(), false);
  return { maps, boats };
}

function plants(ctx) {
  const { scene, info, area, shape, night } = ctx;
  const theme = info.theme;
  const trunks = [];
  const crowns = [];
  const fronds = [];
  const cones = [];
  const balls = [];
  const greens = night ? ['#1f6a64', '#2a5a86', '#4a3a8a'] : theme === 'town' ? ['#5a9a3a', '#e8862f', '#7cb043'] : ['#2f9a46', '#57b83c', '#1f8a52', '#79c43a'];
  const tree = (x, z, s = rnd(0.8, 1.35)) => {
    const tint = pick(greens);
    trunks.push([x, 1.3 * s, z, 0.7 * s, 2.6 * s, 0.7 * s, 0, '#8a5a34']);
    crowns.push([x, 3.5 * s, z, 2 * s, 1.8 * s, 2 * s, rnd(0, 6), tint]);
    crowns.push([x + 0.9 * s, 4.5 * s, z + 0.3 * s, 1.3 * s, 1.2 * s, 1.3 * s, rnd(0, 6), shade(tint, 1.18)]);
    crowns.push([x - 0.8 * s, 4.2 * s, z - 0.4 * s, 1.2 * s, 1.1 * s, 1.2 * s, rnd(0, 6), shade(tint, 0.9)]);
  };
  const bloom = (x, z, s = rnd(0.9, 1.3)) => { // 开花的树：木棉、紫荆
    const tint = pick(theme === 'river' ? ['#ff5a4a', '#ff8ab8', '#ffb02f'] : ['#ff8ab8', '#d88aff', '#ffb8d0']);
    trunks.push([x, 1.6 * s, z, 0.65 * s, 3.2 * s, 0.65 * s, 0, '#7a5038']);
    for (let k = 0; k < 5; k++) crowns.push([x + rnd(-1.5, 1.5) * s, (3.8 + rnd(0, 1.4)) * s, z + rnd(-1.5, 1.5) * s, 1.15 * s, s, 1.15 * s, rnd(0, 6), shade(tint, rnd(0.9, 1.15))]);
  };
  const pine = (x, z, s = rnd(0.8, 1.4)) => {
    const tint = pick(greens);
    trunks.push([x, 0.8 * s, z, 0.6 * s, 1.6 * s, 0.6 * s, 0, '#7a5038']);
    for (let k = 0; k < 3; k++) cones.push([x, (2.4 + k * 1.3) * s, z, (2.1 - k * 0.45) * s, 2.4 * s, (2.1 - k * 0.45) * s, rnd(0, 6), shade(tint, 1 + k * 0.1)]);
  };
  const palm = (x, z, s = rnd(0.9, 1.3)) => {
    const lean = rnd(-0.5, 0.5);
    for (let k = 0; k < 4; k++) trunks.push([x + lean * k * k * 0.12 * s, (0.8 + k * 1.45) * s, z, (0.62 - k * 0.07) * s, 1.6 * s, (0.62 - k * 0.07) * s, 0, k % 2 ? '#a87844' : '#96683a']);
    const tx = x + lean * 1.3 * s;
    const turn = rnd(0, 6);
    for (let k = 0; k < 7; k++) {
      const a = turn + (k * Math.PI * 2) / 7;
      fronds.push([tx + Math.sin(a) * 1.2 * s, 6.1 * s, z + Math.cos(a) * 1.2 * s, 0.55 * s, 0.2 * s, 1.5 * s, a, night ? '#2c8a7a' : '#2fae4c', 0.18]);
      fronds.push([tx + Math.sin(a) * 2.7 * s, 5.4 * s, z + Math.cos(a) * 2.7 * s, 0.4 * s, 0.15 * s, 1.2 * s, a, night ? '#2c7a6a' : '#27963f', 0.7]);
    }
    balls.push([tx, 5.85 * s, z, 0.45 * s, 0.45 * s, 0.45 * s, 0, '#c8862f']);
  };
  const plant = { beach: [palm, palm, palm, bloom], macau: [palm, palm, bloom, tree], night: [palm, palm, tree], river: [tree, tree, bloom, palm], town: [tree, tree, pine, bloom], city: [tree, pine, palm, tree] }[theme];
  const spot = (r, reach) => {
    for (let k = 0; k < 30; k++) {
      const x = rnd(area.minX - reach, area.maxX + reach);
      const z = rnd(area.minZ - reach, area.maxZ + reach);
      if (ctx.free(x, z, r)) return [x, z];
    }
    return null;
  };
  const many = (n, r, reach, fn) => { for (let i = 0; i < n; i++) { const p = spot(r, reach); if (p) fn(p[0], p[1]); } };
  // 赛道两边密密地种一排
  for (let s = 0; s < shape.length; s += 9) {
    for (const side of [-1, 1]) {
      const p = place(shape, s + rnd(-2, 2), side * (EDGE + rnd(4, 9)));
      if (ctx.free(p.x, p.z, 2.5) && rnd() < 0.72) pick(plant)(p.x, p.z, rnd(0.75, 1.15));
    }
  }
  many(260, 5, 90, (x, z) => pick(plant)(x, z));

  // 草丛、花、石头
  const tufts = [];
  const flowers = [];
  const rocks = [];
  const grass = night ? ['#2a4a7a', '#3a3a8a'] : theme === 'beach' ? ['#8ab84a', '#a8c85a'] : theme === 'town' || theme === 'macau' ? ['#7a9a3a', '#98a84a'] : ['#3f9a34', '#5ab82c', '#2f8a3a'];
  const blooms = night ? ['#4ae8ff', '#ff5fa8', '#ffe24a'] : ['#ff5a7a', '#ffd23a', '#ffffff', '#c878ff', '#ff8a2a'];
  for (let i = 0; i < 2600; i++) {
    const p = place(shape, rnd(0, shape.length), pick([-1, 1]) * (EDGE + rnd(2, 20)));
    if (!ctx.free(p.x, p.z, 1)) continue;
    const s = rnd(0.5, 1.1);
    tufts.push([p.x, 0.35 * s, p.z, 0.35 * s, 0.9 * s, 0.35 * s, rnd(0, 6), pick(grass)]);
    if (i % 4 === 0) {
      const tint = pick(blooms);
      for (let k = 0; k < 4; k++) flowers.push([p.x + rnd(-1.4, 1.4), rnd(0.25, 0.5), p.z + rnd(-1.4, 1.4), 0.26, 0.22, 0.26, rnd(0, 6), tint]);
    }
    if (i % 37 === 0) rocks.push([p.x + 1, 0.25 * s, p.z, s, s * 0.6, s * 0.8, rnd(0, 6), theme === 'town' ? '#a89a88' : '#b8bcc4']);
  }
  batch(scene, GEO.trunk, trunks);
  batch(scene, GEO.bush, crowns);
  batch(scene, GEO.bush, fronds);
  batch(scene, GEO.cone, cones);
  batch(scene, GEO.ball, balls);
  batch(scene, GEO.tuft, tufts, mat('#ffffff'), false);
  batch(scene, GEO.bush, flowers, night ? new T.MeshBasicMaterial() : mat('#ffffff'), false);
  batch(scene, GEO.bush, rocks);
}

function houses(ctx) {
  const { scene, info, area, shape, night } = ctx;
  const theme = info.theme;
  const walls = [];
  const roofs = [];
  const panes = [];
  const ears = [];
  const awnings = [];
  const house = (x, z, ry) => {
    const w = rnd(5.5, 8);
    const h = rnd(4, 6.5);
    const [wall, roof] = theme === 'town' ? [pick(['#eee8da', '#ded2bc', '#cdb89c']), pick(['#3d4a54', '#4a3c38', '#5a5048'])]
      : theme === 'macau' ? [pick(['#ffd878', '#f8aea4', '#aee0cc', '#f8ecd8', '#c4d8f8']), pick(['#c05840', '#9a4e3a'])]
        : [pick(['#fff3dc', '#ffd9c2', '#d8ecff', '#e4ffd8']), pick(['#e0563a', '#3a7ac0', '#d89a2a'])];
    const f = [Math.sin(ry), Math.cos(ry)];
    const r = [Math.cos(ry), -Math.sin(ry)];
    const at = (side, front) => [x + r[0] * side + f[0] * front, z + r[1] * side + f[1] * front];
    walls.push([x, h / 2, z, w, h, w * 0.85, ry, wall]);
    walls.push([x, 0.3, z, w + 0.3, 0.6, w * 0.85 + 0.3, ry, '#8a8478']);
    roofs.push([x, h + 1.2, z, w * 0.78, 2.4, w * 0.68, ry + Math.PI / 4, roof]);
    const [dx, dz] = at(0, w * 0.43);
    walls.push([dx, 1.25, dz, 1.4, 2.5, 0.25, ry, '#6a3f2a']);
    for (const side of [-w * 0.3, w * 0.3]) {
      const [px, pz] = at(side, w * 0.43);
      panes.push([px, h * 0.62, pz, 1.25, 1.25, 0.2, ry, night ? '#ffe27a' : '#4a7a9a']);
      walls.push([px, h * 0.62 - 0.75, pz, 1.6, 0.2, 0.4, ry, '#ffffff']);
    }
    if (theme === 'town') { // 镬耳墙
      for (const side of [-w / 2, w / 2]) {
        const [px, pz] = at(side, 0);
        ears.push([px, h + 0.4, pz, 0.35, 2.4, w * 0.34, ry, '#3d4a54']);
      }
    } else {
      const [px, pz] = at(0, w * 0.43 + 0.7);
      awnings.push([px, 2.95, pz, w * 0.8, 0.22, 1.5, ry, pick(['#e8392f', '#2f8fe8', '#2fbf5c', '#ffb800'])]);
    }
  };
  const count = { town: 100, macau: 100, river: 20, beach: 18, city: 8, night: 0 }[theme];
  for (let i = 0, tries = 0; i < count && tries < 900; tries++) {
    const s = rnd(0, shape.length);
    const side = pick([-1, 1]);
    const p = place(shape, s, side * (EDGE + rnd(7, theme === 'town' || theme === 'macau' ? 22 : 55)));
    if (!ctx.free(p.x, p.z, 4.5)) continue;
    ctx.claim(p.x, p.z, 4.5);
    house(p.x, p.z, p.yaw + (side * Math.PI) / 2);
    i++;
  }
  batch(scene, boxGeo, walls);
  batch(scene, GEO.roof, roofs);
  batch(scene, boxGeo, panes, new T.MeshBasicMaterial(), false);
  batch(scene, GEO.dome, ears);
  batch(scene, boxGeo, awnings);

  // 高楼分几段退台，围在外圈
  if (theme !== 'town') {
    const lit = night ? ['#ffe27a', '#7ae8ff', '#ff8ad8'] : ['#e8f8ff', '#bfe4ff', '#fff6d8'];
    const skins = (night ? ['#1c2454', '#2a1c4a', '#14304a'] : ['#6f9ac8', '#8fb4d0', '#c8a8c0']).map((base) => {
      const map = windows(base, lit);
      return new (night ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ map });
    });
    const blocks = [[], [], []];
    const tops = [];
    const total = { night: 110, city: 80, river: 50, beach: 16, macau: 26 }[theme];
    const tall = { night: 36, city: 32, river: 26, beach: 14, macau: 22 }[theme];
    for (let i = 0; i < total; i++) {
      const a = rnd(0, Math.PI * 2);
      const far = rnd(1.05, 1.6);
      const x = area.cx + Math.sin(a) * ((area.maxX - area.minX) / 2 + 50) * far;
      const z = area.cz + Math.cos(a) * ((area.maxZ - area.minZ) / 2 + 50) * far;
      if (!ctx.free(x, z, 9)) continue;
      ctx.claim(x, z, 7);
      const w = rnd(8, 13);
      const h = rnd(tall * 0.5, tall * 1.4);
      const ry = rnd(0, 1.5);
      blocks[i % 3].push([x, h / 2, z, w, h, w, ry]);
      blocks[i % 3].push([x, h + h * 0.13, z, w * 0.65, h * 0.26, w * 0.65, ry]);
      tops.push([x, h * 1.26 + 2, z, 0.35, 4, 0.35, 0, night ? '#ff5fa8' : '#d8dce6']);
    }
    blocks.forEach((list, i) => batch(scene, boxGeo, list, skins[i]));
    batch(scene, boxGeo, tops, night ? new T.MeshBasicMaterial() : mat('#ffffff'), false);
  }

  // 香港街头的霓虹招牌
  if (night) {
    const words = ['冰室', '茶餐廳', '雲吞麵', '餅家', '糖水', '大排檔'];
    const signs = words.map((word, i) => glow('#ffffff', {
      side: T.DoubleSide,
      map: canvasTexture(64, 256, (c) => {
        const color = ['#ff4fa0', '#4ae8ff', '#ffe24a', '#7aff8a', '#ff8a3a', '#c878ff'][i];
        c.fillStyle = '#140a28';
        c.fillRect(0, 0, 64, 256);
        c.strokeStyle = color;
        c.lineWidth = 6;
        c.strokeRect(4, 4, 56, 248);
        c.fillStyle = color;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 44px sans-serif';
        [...word].forEach((ch, k) => c.fillText(ch, 32, 128 + (k - (word.length - 1) / 2) * 58));
      }),
    }));
    let n = 0;
    for (let s = 20; s < shape.length; s += 26) {
      const side = n % 2 ? 1 : -1;
      const p = place(shape, s, side * (EDGE + 5));
      if (!ctx.free(p.x, p.z, 2)) continue;
      const post = box(scene, mat('#2a2c50'), p.x, 4, p.z, 0.35, 8, 0.35);
      post.castShadow = true;
      mesh(new T.PlaneGeometry(1.8, 7), signs[n % signs.length], p.x, 6.4, p.z, scene).rotation.y = p.yaw + Math.PI;
      n++;
    }
  }
}

function street(ctx) {
  const { scene, info, shape, night } = ctx;
  const posts = [];
  const tops = [];
  const halos = [];
  const lanterns = info.theme === 'town' || info.theme === 'macau';
  for (let s = 0, i = 0; s < shape.length; s += night || lanterns ? 20 : 16, i++) {
    for (const side of [-1, 1]) {
      const p = place(shape, s, side * (EDGE + 2.4));
      if (!ctx.free(p.x, p.z, 1)) continue;
      if (night || lanterns) {
        posts.push([p.x, 2.2, p.z, 0.22, 4.4, 0.22, 0, '#3a2a3a']);
        const tint = night ? ['#ff5fa8', '#4ae8ff', '#ffe24a'][i % 3] : i % 2 ? '#ff3b2f' : '#ffb02f';
        tops.push([p.x, 4.6, p.z, 0.4, 0.5, 0.4, 0, tint]);
        if (night) halos.push({ x: p.x, y: 4.6, z: p.z, tint });
      } else { // 彩旗
        posts.push([p.x, 2, p.z, 0.14, 4, 0.14, 0, '#e8e8ee']);
        tops.push([p.x, 3.4, p.z, 0.08, 1.4, 1, p.yaw, COLORS[i % COLORS.length]]);
      }
    }
  }
  batch(scene, GEO.post, posts);
  batch(scene, night || lanterns ? GEO.ball : boxGeo, tops, new T.MeshBasicMaterial(), false);
  if (halos.length) {
    const map = canvasTexture(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 3, 32, 32, 31);
      g.addColorStop(0, '#ffffffc0');
      g.addColorStop(1, '#ffffff00');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    });
    const g = new T.BufferGeometry();
    const color = new T.Color();
    g.setAttribute('position', new T.Float32BufferAttribute(halos.flatMap((h) => [h.x, h.y, h.z]), 3));
    g.setAttribute('color', new T.Float32BufferAttribute(halos.flatMap((h) => { color.set(h.tint); return [color.r, color.g, color.b]; }), 3));
    scene.add(new T.Points(g, new T.PointsMaterial({ map, size: 5, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
  }

  // 海滩伞和躺椅
  if (info.theme === 'beach') {
    const poles = [];
    const shades = [];
    const beds = [];
    for (let s = 14; s < shape.length; s += 23) {
      const p = place(shape, s, pick([-1, 1]) * (EDGE + rnd(5, 12)));
      if (!ctx.free(p.x, p.z, 3)) continue;
      const tint = pick(['#ff5a5a', '#2f9be8', '#ffd23a', '#ff8ac0']);
      poles.push([p.x, 1.6, p.z, 0.16, 3.2, 0.16, 0, '#f4f2ee']);
      shades.push([p.x, 3.4, p.z, 2.6, 1.1, 2.6, rnd(0, 6), tint]);
      beds.push([p.x + 1.8, 0.45, p.z, 1, 0.3, 2.4, rnd(0, 6), '#ffffff']);
    }
    batch(scene, GEO.post, poles);
    batch(scene, GEO.cone, shades);
    batch(scene, boxGeo, beds);
  }
}

// ---------- 天上 ----------

function sky(ctx) {
  const { scene, area, night } = ctx;
  if (night) {
    const dots = [];
    for (let i = 0; i < 320; i++) {
      const a = rnd(0, 6.28);
      const e = rnd(0.12, 1.3);
      dots.push(area.cx + Math.sin(a) * Math.cos(e) * 480, Math.sin(e) * 480, area.cz + Math.cos(a) * Math.cos(e) * 480);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(dots, 3));
    scene.add(new T.Points(g, new T.PointsMaterial({ color: '#ffffff', size: 2, sizeAttenuation: false, fog: false })));
    mesh(GEO.ball, glow('#fff3b0', { fog: false }), area.cx - 180, 140, area.cz + 340, scene).scale.setScalar(16);
  }
  const balloons = [];
  for (let i = 0; i < 6; i++) {
    const g = new T.Group();
    mesh(GEO.ball, mat(COLORS[i], { emissive: '#222222' }), 0, 0, 0, g).scale.set(5, 6, 5);
    mesh(GEO.ball, mat('#fff3dc', { emissive: '#333333' }), 0, 0, 0, g).scale.set(5.15, 1.3, 5.15);
    mesh(new T.ConeGeometry(3, 3.4, 10, 1, true), mat(COLORS[i], { side: T.DoubleSide }), 0, -6, 0, g).rotation.x = Math.PI;
    box(g, mat('#9a6a3a'), 0, -8.4, 0, 2, 1.5, 2);
    const a = (i / 6) * Math.PI * 2;
    g.position.set(area.cx + Math.sin(a) * rnd(90, 190), rnd(34, 62), area.cz + Math.cos(a) * rnd(90, 190));
    scene.add(g);
    balloons.push(g);
  }
  return balloons;
}

/** 搭好整条赛道的场景，返回需要每帧动一动的东西。 */
export function buildScenery(scene, shape, info, crowdFaces) {
  const minX = Math.min(...shape.x);
  const maxX = Math.max(...shape.x);
  const minZ = Math.min(...shape.z);
  const maxZ = Math.max(...shape.z);
  const area = {
    minX, maxX, minZ, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2,
    sea: { river: '#2f9fd8', beach: '#1fb0d4', city: '#3597d0', night: '#121a46', macau: '#4f7ea4' }[info.theme],
    shore: maxX + 30, // 这条线以东是水面
  };
  const taken = [];
  const ctx = {
    scene, shape, info, area, crowdFaces, night: info.theme === 'night',
    toRoad(x, z) {
      let near = Infinity;
      for (let i = 0; i < shape.n; i += 2) near = Math.min(near, (shape.x[i] - x) ** 2 + (shape.z[i] - z) ** 2);
      return Math.sqrt(near);
    },
    wet: (x, r) => !!area.sea && x > area.shore - r - 2,
    taken: (x, z, r) => taken.some(([tx, tz, tr]) => (tx - x) ** 2 + (tz - z) ** 2 < (tr + r) ** 2),
    claim: (x, z, r) => taken.push([x, z, r]),
    free: (x, z, r) => !ctx.wet(x, r) && !ctx.taken(x, z, r) && ctx.toRoad(x, z) > EDGE + r,
  };
  seed(20 + info.id.charCodeAt(0) * 97 + info.id.charCodeAt(1));
  ground(ctx);
  road(ctx);
  gates(ctx);
  stands(ctx);
  billboards(ctx);
  const spin = landmarks(ctx);
  const sea = water(ctx);
  houses(ctx);
  street(ctx);
  plants(ctx);
  const balloons = sky(ctx);
  mergeStatic(scene, [...spin, ...balloons, ...sea.boats]);
  return { spin, balloons, water: sea.maps, boats: sea.boats, area };
}
