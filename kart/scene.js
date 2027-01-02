// 3D 画面：赛道、风景、卡丁车和特效。只读比赛状态，不改规则。
import * as T from './three.js?v=d1891a83db';
import { HALF, EDGE, trackOf } from './tracks.js?v=d1891a83db';
import { sample, place } from './track.js?v=d1891a83db';
import { PIXEL, ART } from './art-mode.js?v=d1891a83db';
import { rnd, mat, glow, canvasTexture, mesh, box, boxGeo, GEO, clearMats } from './kit.js?v=d1891a83db';
import { createBackdrop } from './backdrop.js?v=d1891a83db';
import { buildScenery, COLORS } from './scenery.js?v=d1891a83db';

// 0 号是姜丝大王
export const face = (n) => (n ? `${ART}chars/${String(n).padStart(2, '0')}.webp?v=d1891a83db` : `${ART}art/king.webp?v=d1891a83db`);

// ---------- 车和道具 ----------

let shadowMap = null;
const shadow = () => {
  shadowMap ||= canvasTexture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 4, 32, 32, 31);
    g.addColorStop(0, '#000000a0');
    g.addColorStop(1, '#00000000');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  return new T.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
};

/** 解锁的车身：在普通卡丁车上加装饰，只改外观。 */
function dressKart(body, skin, trim) {
  const add = (material, x, y, z, sx, sy, sz) => box(body, material, x, y, z, sx, sy, sz);
  const part = (geo, material, x, y, z, sx, sy = sx, sz = sx) => { const m = mesh(geo, material, x, y, z, body); m.scale.set(sx, sy, sz); return m; };
  // 镜头在车尾后面，认车靠的是车尾、两侧和头顶
  if (skin === 'gold') {
    const gold = mat('#ffd54a', { emissive: '#7a5200' });
    for (const x of [-1.16, 1.16]) add(gold, x, 0.92, -0.1, 0.18, 0.16, 2.5);
    for (const x of [-1.15, 1.15]) add(gold, x, 1.75, -1.6, 0.16, 0.9, 0.8);
    part(new T.TorusGeometry(0.5, 0.1, 6, 20), gold, 0, 3.35, -0.25, 1).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) part(GEO.cone, gold, Math.cos((i / 6) * Math.PI * 2) * 0.5, 3.62, -0.25 + Math.sin((i / 6) * Math.PI * 2) * 0.5, 0.14, 0.45);
  } else if (skin === 'lion') {
    const red = mat('#e8262f', { emissive: '#500808' });
    const gold = mat('#ffc22e', { emissive: '#5a3a00' });
    const white = mat('#ffffff', { emissive: '#505050' });
    const black = mat('#1a1a22');
    // 车尾挂一个醒狮头，冲着后面的人眨眼
    part(GEO.ball, red, 0, 1.15, -1.85, 0.72, 0.6, 0.35);
    for (const x of [-0.3, 0.3]) { part(GEO.ball, white, x, 1.32, -2.14, 0.23); part(GEO.ball, black, x, 1.3, -2.34, 0.11); part(GEO.cone, gold, x * 2.3, 1.82, -1.85, 0.2, 0.55).rotation.z = -x; }
    part(GEO.cone, gold, 0, 1.86, -1.95, 0.13, 0.5);
    add(white, 0, 0.8, -2.15, 0.8, 0.16, 0.14);
    add(gold, 0, 0.98, -2.2, 0.34, 0.16, 0.16);
    for (let i = 0; i <= 10; i++) part(GEO.bush, i % 2 ? white : gold, Math.cos((i / 10) * Math.PI) * 0.92, 1.08 + Math.sin((i / 10) * Math.PI) * 0.72, -1.72, 0.22);
    for (const x of [-1.18, 1.18]) for (let i = 0; i < 6; i++) part(GEO.bush, i % 2 ? white : red, x, 0.85, 0.7 - i * 0.36, 0.22);
  } else if (skin === 'neon') {
    const cyan = glow('#4af0ff');
    const pink = glow('#ff4fc0');
    for (const x of [-1.17, 1.17]) { add(cyan, x, 0.86, -0.1, 0.14, 0.14, 2.4); add(pink, x, 1.75, -1.6, 0.12, 1.4, 0.12); part(GEO.ball, cyan, x, 2.5, -1.6, 0.18); }
    add(pink, 0, 0.95, -1.86, 2.2, 0.12, 0.08);
    add(pink, 0, 1.64, -1.55, 2.2, 0.1, 0.7);
    add(cyan, 0, 0.66, -1.86, 1.6, 0.1, 0.08);
    add(cyan, 0, 0.3, -0.1, 2.3, 0.05, 3.2);
  } else if (skin === 'dragon') {
    const green = mat('#1fae6a', { emissive: '#06351f' });
    const gold = mat('#ffc22e', { emissive: '#5a3a00' });
    const red = mat('#e8262f', { emissive: '#500808' });
    part(GEO.ball, green, 0, 1.15, 2, 0.48, 0.42, 0.62);
    for (const x of [-0.24, 0.24]) part(GEO.ball, mat('#ffffff'), x, 1.42, 2.3, 0.14);
    // 车尾翘起龙尾，两舷是鳞片，尾旗迎风
    [[0, 1, -1.8, 0.38], [0.28, 1.2, -2.15, 0.33], [0.5, 1.52, -2.38, 0.28], [0.5, 1.92, -2.46, 0.23], [0.3, 2.28, -2.44, 0.18]].forEach(([x, y, z, r]) => { part(GEO.ball, green, x, y, z, r); part(GEO.cone, gold, x, y + r + 0.08, z, r * 0.45, r * 1.2); });
    part(GEO.cone, red, 0.05, 2.62, -2.44, 0.3, 0.55).rotation.z = 0.7;
    for (let i = 0; i < 6; i++) for (const x of [-1.2, 1.2]) part(GEO.cone, i % 2 ? gold : green, x, 1.05, 0.7 - i * 0.38, 0.2, 0.55);
    for (const x of [-1.2, 1.2]) { add(gold, x, 1.9, -1.55, 0.08, 1.8, 0.08); add(red, x * 1.22, 2.55, -1.55, 0.5, 0.42, 0.05); add(gold, x * 1.22, 2.55, -1.59, 0.16, 0.16, 0.05); }
  } else if (skin === 'peerless') {
    const wing = ['#ff5a7a', '#ffb020', '#ffe34d', '#4ae08a', '#4ac8ff', '#a87aff'];
    for (const side of [-1, 1]) {
      wing.forEach((color, i) => {
        const feather = add(glow(color), side * (1.35 + i * 0.1), 1.05 + i * 0.16, -0.85 - i * 0.14, 0.95 - i * 0.06, 0.1, 0.34);
        feather.rotation.z = side * (0.25 + i * 0.07);
      });
    }
    part(new T.TorusGeometry(0.75, 0.08, 6, 24), glow('#ffe34d'), 0, 3.55, -0.25, 1).rotation.x = Math.PI / 2.4;
    add(trim, 0, 0.9, 1.2, 0.5, 0.06, 0.9);
  }
}

const PAINT = { gold: '#e8a81a', lion: '#d81f2a', neon: '#242048', dragon: '#14804c', peerless: '#7a3ae0' };

function buildKart(color, texture, skin = 'classic', scale = 1) {
  const root = new T.Group();
  const ground = mesh(new T.PlaneGeometry(3.6, 4.4).rotateX(-Math.PI / 2), shadow(), 0, 0.15, 0, root);
  ground.renderOrder = 1;
  const body = new T.Group();
  root.add(body);
  color = PAINT[skin] || color;
  const paint = mat(color, { emissive: new T.Color(color).multiplyScalar(0.18).getStyle() });
  const dark = mat('#2a2a34');
  const trim = mat('#ffffff');
  box(body, paint, 0, 0.62, -0.1, 1.5, 0.45, 2.7);
  box(body, paint, 0, 0.6, 1.5, 1, 0.34, 0.7);
  box(body, trim, 0, 0.5, 1.95, 2, 0.24, 0.3);
  box(body, trim, 0, 0.87, 0.75, 0.32, 0.05, 1.3);
  for (const x of [-0.92, 0.92]) box(body, paint, x, 0.6, -0.1, 0.4, 0.4, 1.3);
  box(body, dark, 0, 0.95, -0.9, 1.1, 0.9, 0.28);
  box(body, dark, 0, 0.62, -1.55, 1.7, 0.35, 0.3);
  for (const x of [-0.45, 0.45]) {
    mesh(new T.CylinderGeometry(0.16, 0.2, 0.55, 8).rotateX(Math.PI / 2), mat('#c8ccd8'), x, 0.72, -1.8, body);
    box(body, dark, x * 1.5, 1.15, -1.45, 0.12, 0.6, 0.12);
  }
  box(body, paint, 0, 1.5, -1.52, 2.1, 0.14, 0.62);
  mesh(new T.TorusGeometry(0.28, 0.06, 6, 14), dark, 0, 1.05, 0.5, body).rotation.x = -0.5;
  const wheels = [];
  const front = [];
  for (const [x, z, s] of [[-1.05, 1.15, 0.92], [1.05, 1.15, 0.92], [-1.15, -1.05, 1.12], [1.15, -1.05, 1.12]]) {
    const pivot = new T.Group();
    pivot.position.set(x, 0.46 * s, z);
    pivot.scale.setScalar(s);
    const wheel = new T.Group();
    mesh(GEO.wheel, mat('#1c1c22'), 0, 0, 0, wheel);
    mesh(GEO.hub, mat('#ffd23a'), 0, 0, 0, wheel);
    box(wheel, trim, 0, 0, 0, 0.48, 0.34, 0.07);
    pivot.add(wheel);
    body.add(pivot);
    wheels.push(wheel);
    if (z > 0) front.push(pivot);
  }
  const driver = new T.Sprite(new T.SpriteMaterial({ map: texture, alphaTest: 0.35 }));
  driver.center.set(0.5, 0);
  driver.scale.set(2.8, 2.8, 1);
  driver.position.set(0, 0.45, -0.25);
  body.add(driver);
  dressKart(body, skin, trim);
  const bubble = mesh(new T.SphereGeometry(2.1, 16, 12), glow('#7ae8ff', { transparent: true, opacity: 0.28, depthWrite: false }), 0, 1.3, 0, root);
  bubble.visible = false;
  return { root, body, wheels, front, driver, bubble, ground, scale };
}

function tartMesh() {
  const g = new T.Group();
  mesh(new T.CylinderGeometry(0.75, 0.5, 0.45, 12), mat('#e0a04a', { emissive: '#4a2a00' }), 0, 0, 0, g);
  mesh(new T.CylinderGeometry(0.6, 0.6, 0.06, 12), mat('#ffd83a', { emissive: '#8a6a00' }), 0, 0.25, 0, g);
  mesh(new T.CylinderGeometry(0.18, 0.18, 0.07, 8), mat('#c86a18'), 0.12, 0.26, 0.1, g);
  g.rotation.x = 0.5;
  const out = new T.Group();
  out.add(g);
  return out;
}

// ---------- 总装 ----------

export function createScene(canvas, race, skin = 'classic') {
  const info = trackOf(race.track);
  const shape = race.shape;
  const renderer = new T.WebGLRenderer({ canvas, antialias: !PIXEL, powerPreference: 'high-performance' });
  const scene = new T.Scene();
  const night = info.theme === 'night';
  const sky = canvasTexture(8, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, info.sky[0]);
    g.addColorStop(0.62, info.sky[1]);
    g.addColorStop(1, info.sky[1]);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  scene.background = sky;
  scene.fog = new T.Fog(info.sky[1], 150, 520);
  scene.add(new T.HemisphereLight(night ? '#9ab0ff' : '#ffffff', night ? '#3a2458' : '#8a7a60', night ? 1.8 : 1.7));
  const sun = new T.DirectionalLight(night ? '#ff9ad8' : '#fff1d0', night ? 0.9 : 2);
  const camera = new T.PerspectiveCamera(66, 1, 0.5, 900);

  const textures = new Map();
  // 对手的头像开赛时才下载，网络抖一下就可能失败；不重试的话那辆车整局都是空的
  const load = (t, url, tries = 0) => {
    const img = new Image();
    img.onload = () => { t.image = img; t.needsUpdate = true; };
    img.onerror = () => { if (textures.size && tries < 6) setTimeout(() => load(t, url, tries + 1), 600 * 2 ** tries); };
    img.src = url;
  };
  const faceTexture = (n) => {
    if (!textures.has(n)) {
      const t = new T.Texture();
      load(t, face(n));
      t.colorSpace = T.SRGBColorSpace;
      if (PIXEL) { t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false; }
      textures.set(n, t);
    }
    return textures.get(n);
  };
  // 看台观众固定用几只大湾鸡，限时赛没有对手也照样坐满
  const crowd = [race.karts[0].face, 5, 10, 14, 19, 22].map(faceTexture);
  const world = buildScenery(scene, shape, info, crowd);
  const backdrop = createBackdrop(scene, info);

  // 影子只烘一次：太阳和风景都不动
  const { area } = world;
  const reach = Math.max(area.maxX - area.minX, area.maxZ - area.minZ) / 2 + 45;
  sun.position.set(area.cx - reach * 0.9, reach * 1.3, area.cz + reach * 0.55);
  sun.target.position.set(area.cx, 0, area.cz);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -reach * 1.3, right: reach * 1.3, top: reach * 1.3, bottom: -reach * 1.3, near: 1, far: reach * 4 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  // 漂移留下的胎印
  const skids = new T.InstancedMesh(new T.PlaneGeometry(0.42, 1.3).rotateX(-Math.PI / 2), glow('#101018', { transparent: true, opacity: 0.38, depthWrite: false }), 260);
  const hidden = new T.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < 260; i++) skids.setMatrixAt(i, hidden);
  skids.frustumCulled = false;
  scene.add(skids);
  const stamp = new T.Object3D();
  let skid = 0;

  const karts = race.karts.map((k, i) => {
    // 车身外观只换玩家自己的；姜丝大王个头大一圈
    const kingly = race.boss && i === 1;
    const kart = buildKart(kingly ? '#c9a21a' : COLORS[i], faceTexture(k.face), i ? 'classic' : skin, kingly ? 1.3 : 1);
    scene.add(kart.root);
    return kart;
  });

  const questionMap = canvasTexture(64, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 64, 64);
    g.addColorStop(0, '#ff6fd0');
    g.addColorStop(0.5, '#ffd23a');
    g.addColorStop(1, '#3ad8ff');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 5;
    c.strokeRect(3, 3, 58, 58);
    c.fillStyle = '#ffffff';
    c.font = 'bold 44px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('?', 32, 35);
  });
  const boxMat = glow('#ffffff', { map: questionMap, transparent: true, opacity: 0.9 });
  const boxes = race.boxes.map((b) => {
    const m = mesh(new T.BoxGeometry(1.5, 1.5, 1.5), boxMat, 0, 0, 0, scene);
    const p = place(shape, b.s, b.d);
    m.position.set(p.x, 1.25, p.z);
    return m;
  });
  const tarts = race.tarts.map((t) => {
    const m = tartMesh();
    const p = place(shape, t.s, t.d);
    m.position.set(p.x, 0.9, p.z);
    scene.add(m);
    return m;
  });
  const arrows = canvasTexture(64, 64, (c) => {
    c.fillStyle = '#ff7a1a';
    c.fillRect(0, 0, 64, 64);
    c.strokeStyle = '#fff36a';
    c.lineWidth = 11;
    for (const y of [22, 54]) { c.beginPath(); c.moveTo(6, y); c.lineTo(32, y - 18); c.lineTo(58, y); c.stroke(); }
  }, true);
  arrows.repeat.set(1, 2);
  for (const pad of race.pads) {
    const p = place(shape, pad.s, pad.d);
    const m = mesh(new T.PlaneGeometry(4, 6).rotateX(-Math.PI / 2), glow('#ffffff', { map: arrows }), p.x, 0.14, p.z, scene);
    m.rotation.y = p.yaw + Math.PI;
  }

  const trapMeshes = new Map();
  const shotMeshes = new Map();
  const ginger = () => {
    const g = new T.Group();
    for (let i = 0; i < 11; i++) {
      const strip = box(g, mat(i % 3 ? '#f2d25a' : '#e0b03a', { emissive: '#4a3a00' }), rnd(-0.7, 0.7), rnd(0.2, 0.7), rnd(-0.7, 0.7), 0.18, 0.18, 1.3);
      strip.rotation.set(rnd(-0.5, 0.5), rnd(0, 3.1), rnd(-0.3, 0.3));
    }
    return g;
  };
  const dumpling = () => {
    const g = new T.Group();
    mesh(GEO.ball, mat('#fff2ea', { emissive: '#664a44' }), 0, 0, 0, g).scale.set(0.9, 0.62, 0.7);
    for (let i = -2; i <= 2; i++) mesh(GEO.ball, mat('#ffb8a0'), i * 0.26, 0.45 - Math.abs(i) * 0.05, 0, g).scale.set(0.14, 0.24, 0.5);
    return g;
  };
  const sync = (list, map, make, y) => {
    for (const item of list) {
      if (!map.has(item)) { const m = make(); scene.add(m); map.set(item, m); }
      const p = place(shape, item.s, item.d);
      map.get(item).position.set(p.x, y, p.z);
    }
    for (const [item, m] of map) if (!list.includes(item)) { scene.remove(m); map.delete(item); }
  };

  // 粒子：火花、尾焰、尘土、彩带
  const dot = canvasTexture(32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 2, 16, 16, 15);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#ffffffd0');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 32, 32);
  });
  const pool = Array.from({ length: 220 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: dot, transparent: true, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    return { s, life: 0, max: 1, v: new T.Vector3(), size: 1, fall: 0 };
  });
  let next = 0;
  function spark(x, y, z, color, { size = 0.5, life = 0.35, spread = 3, up = 2, fall = 9, add = true } = {}) {
    const p = pool[next = (next + 1) % pool.length];
    p.s.position.set(x, y, z);
    p.s.material.color.set(color);
    p.s.material.blending = add && !PIXEL ? T.AdditiveBlending : T.NormalBlending;
    p.life = p.max = life * (0.7 + Math.random() * 0.6);
    p.v.set((Math.random() - 0.5) * spread, Math.random() * up, (Math.random() - 0.5) * spread);
    p.size = size;
    p.fall = fall;
    p.s.visible = true;
  }
  const burst = (x, y, z, colors, count, opt) => { for (let i = 0; i < count; i++) spark(x, y, z, colors[i % colors.length], opt); };

  let clock = 0;
  let camYaw = null;
  let shake = 0;
  let wide = 0;

  // 手机跑不动时自动降清晰度（最多两档）
  let sharp = Math.min(window.devicePixelRatio || 1, 1.6);
  let slowTime = 0;
  let frames = 0;
  let drops = 0;
  function watch(dt) {
    if (PIXEL || drops >= 2 || dt <= 0) return;
    slowTime += dt;
    if (++frames < 90) return;
    if (slowTime / frames > 1 / 40 && race.countdown <= 0) {
      drops++;
      sharp *= 0.75;
      resize();
    }
    frames = 0;
    slowTime = 0;
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setPixelRatio(PIXEL ? Math.min(0.5, 420 / Math.min(w, h)) : sharp);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const behind = (k, model, back, side, y) => {
    const yaw = model.root.rotation.y;
    return [model.root.position.x - Math.sin(yaw) * back - Math.cos(yaw) * side, y, model.root.position.z - Math.cos(yaw) * back + Math.sin(yaw) * side];
  };

  function render(dt) {
    clock += dt;
    watch(dt);
    race.karts.forEach((k, i) => {
      const m = karts[i];
      const p = place(shape, k.s, k.d);
      const lean = k.steer * 0.16 + k.drift * 0.34;
      const spin = k.spin > 0 ? k.spin * 11.5 : 0;
      m.root.position.set(p.x, 0, p.z);
      m.root.rotation.y = p.yaw - lean + spin;
      m.body.rotation.z = k.steer * 0.05 + k.drift * 0.04;
      m.body.position.y = Math.abs(Math.sin(clock * 30 + i)) * 0.025 * Math.min(1, k.v / 10) + (k.drift && k.charge < 0.15 ? 0.25 : 0);
      for (const w of m.wheels) w.rotation.x += (k.v * dt) / 0.46;
      for (const w of m.front) w.rotation.y = -k.steer * 0.4;
      m.driver.material.rotation = k.steer * 0.12;
      const squash = k.slow > 0 ? 0.6 : 1;
      m.root.scale.setScalar(squash * m.scale);
      m.bubble.visible = k.shield > 0;
      if (k.drift && k.charge > 0.15) {
        const color = k.charge >= 1.7 ? '#ff5ad8' : k.charge >= 0.7 ? '#ffb020' : '#7ad8ff';
        for (const side of [-1.15, 1.15]) {
          const [x, , z] = behind(k, m, 1.1, side, 0);
          stamp.position.set(x, 0.14, z);
          stamp.rotation.y = m.root.rotation.y + k.drift * 0.3;
          stamp.updateMatrix();
          skids.setMatrixAt(skid = (skid + 1) % 260, stamp.matrix);
          skids.instanceMatrix.needsUpdate = true;
        }
        for (const side of [-1.15, 1.15]) spark(...behind(k, m, 1.5, side, 0.35), color, { size: 0.36, life: 0.22, spread: 5, up: 3 });
      }
      if (k.boost > 0) {
        for (const side of [-0.45, 0.45]) {
          spark(...behind(k, m, 2.2, side, 0.75), '#ffef6a', { size: 0.9, life: 0.14, spread: 0.8, up: 0.5, fall: 0 });
          spark(...behind(k, m, 2.8, side, 0.75), '#ff5a1a', { size: 0.75, life: 0.2, spread: 1.4, up: 0.8, fall: 0 });
        }
      }
      if (Math.abs(k.d) > HALF + 0.4 && k.v > 8) spark(...behind(k, m, 1.6, Math.random() * 2 - 1, 0.3), info.ground, { size: 1.1, life: 0.5, spread: 3, up: 1.5, fall: 1, add: false });
    });

    race.boxes.forEach((b, i) => {
      boxes[i].visible = b.wait <= 0;
      boxes[i].rotation.set(clock * 0.9, clock * 1.3 + i, 0);
      boxes[i].position.y = 1.3 + Math.sin(clock * 3 + i) * 0.18;
    });
    race.tarts.forEach((t, i) => { tarts[i].visible = t.wait <= 0; tarts[i].rotation.y = clock * 3 + i * 0.7; });
    sync(race.traps, trapMeshes, ginger, 0.1);
    sync(race.shots, shotMeshes, dumpling, 1.1);
    for (const m of shotMeshes.values()) { m.rotation.y = clock * 14; spark(m.position.x, 1.1, m.position.z, '#ffb0d0', { size: 0.6, life: 0.25, spread: 1, up: 0.5, fall: 0 }); }

    world.water.forEach((map, i) => map.offset.set(Math.sin(clock * 0.3) * 0.05 * (i ? -1 : 1), clock * (i ? 0.09 : 0.035)));
    for (const boat of world.boats) {
      boat.position.z += boat.userData.speed * dt;
      if (Math.abs(boat.position.z - area.cz) > 280) boat.userData.speed *= -1;
      boat.rotation.y = boat.userData.speed > 0 ? 0 : Math.PI;
      boat.position.y = Math.sin(clock * 1.6 + boat.position.x) * 0.2;
    }
    world.balloons.forEach((b, i) => { b.position.y += Math.sin(clock * 0.7 + i * 2) * dt * 1.2; });
    for (const w of world.spin) w.rotation.z += dt * 0.25;
    arrows.offset.y = -clock * 2.2;

    for (const p of pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      p.v.y -= p.fall * dt;
      p.s.position.addScaledVector(p.v, dt);
      p.s.material.opacity = Math.min(1, (p.life / p.max) * 1.6);
      p.s.scale.setScalar(p.size * (0.4 + 0.6 * (p.life / p.max)));
    }

    // 镜头跟在车后，转弯时慢半拍
    const me = race.karts[0];
    const now = sample(shape, me.s);
    if (camYaw === null) camYaw = now.yaw;
    camYaw += Math.atan2(Math.sin(now.yaw - camYaw), Math.cos(now.yaw - camYaw)) * Math.min(1, dt * 5);
    wide += ((me.boost > 0 ? 1 : 0) - wide) * Math.min(1, dt * 5);
    shake = Math.max(0, shake - dt * 2.5);
    const portrait = camera.aspect < 1;
    const intro = Math.max(0, Math.min(1, (race.countdown - 1) / 2.4)); // 起跑前绕车一圈
    const turn = camYaw + intro * intro * 2.6;
    const back = (portrait ? 10.5 : 8.6) + intro * 3;
    const at = karts[0].root.position;
    camera.position.set(at.x - Math.sin(turn) * back + (Math.random() - 0.5) * shake, (portrait ? 5.4 : 4.3) + intro * 2 + (Math.random() - 0.5) * shake, at.z - Math.cos(turn) * back + (Math.random() - 0.5) * shake);
    const ahead = 7 * (1 - intro);
    camera.lookAt(at.x + Math.sin(turn) * ahead, 1.9, at.z + Math.cos(turn) * ahead);
    camera.fov = (portrait ? 80 : 62) + wide * 12;
    camera.updateProjectionMatrix();
    backdrop.position.x = camera.position.x;
    backdrop.position.z = camera.position.z;
    renderer.render(scene, camera);
  }

  /** 比赛事件 → 画面效果。 */
  function effect(e) {
    const m = karts[e.kart ?? 0];
    if (!m) return;
    const { x, z } = m.root.position;
    if (e.type === 'hit') { burst(x, 1.5, z, ['#ffe24a', '#ffffff', '#ff7a1a'], 26, { size: 0.9, life: 0.6, spread: 9, up: 7 }); if (!e.kart) shake = 1; }
    else if (e.type === 'block') burst(x, 1.5, z, ['#7ae8ff', '#ffffff'], 20, { size: 0.8, life: 0.5, spread: 8, up: 5 });
    else if (e.type === 'box') { const p = place(shape, e.s, e.d); burst(p.x, 1.3, p.z, ['#ff6fd0', '#ffd23a', '#3ad8ff'], 16, { size: 0.6, life: 0.5, spread: 8, up: 6 }); }
    else if (e.type === 'coin') { const p = place(shape, e.s, e.d); burst(p.x, 1, p.z, ['#ffd83a', '#fff7b0'], 6, { size: 0.45, life: 0.35, spread: 3, up: 4 }); }
    else if (e.type === 'wall') { burst(x, 0.8, z, ['#ffd27a', '#ffffff'], 10, { size: 0.5, life: 0.3, spread: 8, up: 4 }); if (!e.kart) shake = 0.5; }
    else if (e.type === 'use' && e.item === 'zap') {
      for (const other of karts) if (other !== m) { const q = other.root.position; for (let h = 1; h < 14; h++) spark(q.x + (Math.random() - 0.5) * 1.5, h * 0.7, q.z + (Math.random() - 0.5) * 1.5, h % 2 ? '#fff36a' : '#a87aff', { size: 1.2, life: 0.35, spread: 0.5, up: 0, fall: 0 }); }
    } else if (e.type === 'finish' && !e.kart) burst(x, 4, z, COLORS, 120, { size: 0.8, life: 2.2, spread: 16, up: 10, add: false });
    else if (e.type === 'turbo' || e.type === 'pad') burst(x, 0.8, z, ['#fff36a', '#ff7a1a'], 14, { size: 0.8, life: 0.35, spread: 7, up: 4 });
  }

  function dispose() {
    scene.traverse((o) => {
      o.geometry?.dispose?.();
      for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
    });
    for (const t of textures.values()) t.dispose();
    textures.clear(); // 退出比赛后不再重试
    sky.dispose();
    clearMats();
    shadowMap = null;
    renderer.dispose();
    renderer.forceContextLoss();
  }

  resize();
  return { render, effect, resize, dispose, renderer };
}
