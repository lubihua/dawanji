// 搭场景用的小工具：材质、画布贴图、批量摆放。
import * as T from './three.js?v=fe827cd682';
import { PIXEL } from './art-mode.js?v=fe827cd682';

let seedState = 1;
export const seed = (n) => { seedState = n % 2147483647 || 1; };
export const rnd = (a = 0, b = 1) => { seedState = (seedState * 48271) % 2147483647; return a + (seedState / 2147483647) * (b - a); };
export const pick = (list) => list[Math.floor(rnd() * list.length)];

const mats = new Map();
export function mat(color, extra) {
  const key = color + JSON.stringify(extra || {});
  if (!mats.has(key)) mats.set(key, new T.MeshLambertMaterial({ color, flatShading: true, ...extra }));
  return mats.get(key);
}
export const clearMats = () => mats.clear();
export const glow = (color, extra) => new T.MeshBasicMaterial({ color, ...extra });
export const shade = (color, k) => `#${new T.Color(color).multiplyScalar(k).getHexString()}`;

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  if (PIXEL) t.magFilter = T.NearestFilter;
  return t;
}
export function speckle(c, w, h, base, dots, count, size = 2) {
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < count; i++) {
    c.fillStyle = pick(dots);
    c.fillRect(rnd(0, w), rnd(0, h), size, size);
  }
}
export function textSign(text, bg, fg, w = 512, h = 96) {
  return canvasTexture(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = fg;
    c.lineWidth = 6;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `bold ${h * 0.55}px ${PIXEL ? 'DWPixel, ' : ''}sans-serif`;
    c.fillText(text, w / 2, h / 2 + 2, w - 30);
  });
}

export function mesh(geo, material, x = 0, y = 0, z = 0, parent) {
  const m = new T.Mesh(geo, material);
  m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}
export const boxGeo = new T.BoxGeometry(1, 1, 1);
export const box = (parent, material, x, y, z, sx, sy, sz) => { const m = mesh(boxGeo, material, x, y, z, parent); m.scale.set(sx, sy, sz); return m; };

export const GEO = {
  trunk: new T.CylinderGeometry(0.5, 0.7, 1, 6),
  post: new T.CylinderGeometry(0.5, 0.5, 1, 6),
  bush: new T.IcosahedronGeometry(1, 0),
  crown: new T.IcosahedronGeometry(1, 1),
  cone: new T.ConeGeometry(1, 1, 7),
  tuft: new T.ConeGeometry(1, 1, 3),
  roof: new T.ConeGeometry(1, 1, 4),
  ball: new T.SphereGeometry(1, 8, 6),
  dome: new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
  ring: new T.TorusGeometry(1, 0.38, 5, 10).rotateX(Math.PI / 2),
  wheel: new T.CylinderGeometry(0.46, 0.46, 0.42, 12).rotateZ(Math.PI / 2),
  hub: new T.CylinderGeometry(0.22, 0.22, 0.46, 8).rotateZ(Math.PI / 2),
};

/** 一批相同的东西合成一次绘制。items: [x, y, z, sx, sy, sz, ry, color, rx] */
export function batch(parent, geo, items, material = mat('#ffffff'), shadows = true) {
  if (!items.length) return null;
  const m = new T.InstancedMesh(geo, material, items.length);
  const o = new T.Object3D();
  const color = new T.Color();
  items.forEach(([x, y, z, sx, sy, sz, ry = 0, tint, rx = 0], i) => {
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.rotation.set(rx, ry, 0, 'YXZ');
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (tint) m.setColorAt(i, color.set(tint));
  });
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  parent.add(m);
  return m;
}

/** 把不会动的零件按材质并成几大块，少画几百次。keep 里的组保持原样。 */
export function mergeStatic(scene, keep) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  const walk = (o) => {
    if (keep.includes(o)) return;
    if (o.isMesh && !o.isInstancedMesh) {
      const key = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${o.renderOrder}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    o.children.forEach(walk);
  };
  walk(scene);
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const data = { position: [], normal: [], uv: [] };
    for (const o of list) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      for (const name of Object.keys(data)) for (const v of g.attributes[name].array) data[name].push(v);
      g.dispose();
    }
    const merged = new T.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) merged.setAttribute(name, new T.Float32BufferAttribute(data[name], size));
    const m = new T.Mesh(merged, list[0].material);
    m.castShadow = list[0].castShadow;
    m.receiveShadow = list[0].receiveShadow;
    m.renderOrder = list[0].renderOrder;
    for (const o of list) o.removeFromParent();
    scene.add(m);
  }
}
