import * as THREE from 'three';
import { add, glossy, glow, lambert } from './primitives.js';

/**
 * 野菜のモデル。すべて原点中心・高さ1m前後で、正面は +Z。
 * 名前・得点・出やすさは config.js の HARVEST にある。
 */

/** 球をなめらかに歪ませて、いもらしいゴツゴツを付ける */
function lumpySphere(radius, amount, seed) {
  const geo = new THREE.SphereGeometry(radius, 22, 16);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().divideScalar(radius);
    const bump = Math.sin(n.x * 4 + seed) * Math.cos(n.y * 5 + seed * 2) + Math.sin(n.z * 5 + n.y * 3 + seed) * 0.7;
    v.multiplyScalar(1 + bump * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** [半径, 高さ] の並びを回転させた形 */
const lathe = (points) => new THREE.LatheGeometry(
  new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(24).map((p) => p.setX(Math.max(0, p.x))),
  20,
);

/** 球の表面に沿って小さな部品を置く */
function onSurface(mesh, radius, theta, phi) {
  mesh.position.setFromSphericalCoords(radius, phi, theta);
  mesh.lookAt(mesh.position.clone().multiplyScalar(2));
  return mesh;
}

const M = {
  // 土や草に埋もれないよう、野菜は明るい光の玉で包む
  halo: new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, opacity: 0.2, depthWrite: false }),
  gold: new THREE.MeshBasicMaterial({ color: '#ffd02e' }),
  carrot: glow('#ff8a1f', 0.3),
  leaf: lambert('#3fae4a'),
  calyx: glow('#3fb548', 0.25),
  satoimo: glossy('#b87a48', 0.22, 45),
  satoimoRing: lambert('#8a5733'),
  satoimoBud: glow('#ffc2b0', 0.3),
  potato: glossy('#ecc888', 0.25, 12),
  potatoEye: lambert('#b58a4c'),
  sweetPotato: glossy('#c42a6e', 0.3, 25),
  sweetPotatoLine: lambert('#8a1848'),
  asparagus: glow('#8ed957', 0.3),
  asparagusTip: glow('#2a8a3c', 0.25),
  band: glow('#ff6fa8', 0.3),
  cucumber: glossy('#25963c', 0.3, 40),
  cucumberBump: glow('#8fe07a', 0.25),
  flower: glow('#ffe04a', 0.4),
  eggplant: glossy('#4f1c96', 0.35, 90),
  cabbageCore: glow('#d6f08c', 0.25),
  cabbageInner: glow('#a9dd62', 0.2, { side: THREE.DoubleSide }),
  cabbageOuter: glow('#5dbb45', 0.2, { side: THREE.DoubleSide }),
  tomato: glossy('#ff2a14', 0.4, 90),
};

const cucumberCurve = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(-0.14, -0.52, 0), new THREE.Vector3(0.34, 0, 0), new THREE.Vector3(-0.14, 0.52, 0),
);
// 球の一部を切り出した葉。width が小さいと葉脈になる(phi=π/2 が +Z 向き)
const leafShell = (radius, width, top) => new THREE.SphereGeometry(radius, 10, 12, (Math.PI - width) / 2, width, top, 2.2 - top);

const G = {
  halo: new THREE.SphereGeometry(0.72, 20, 14),
  carrot: new THREE.ConeGeometry(0.24, 0.85, 12),
  carrotLeaf: new THREE.ConeGeometry(0.09, 0.45, 6),
  dot: new THREE.SphereGeometry(0.05, 8, 6),
  star: new THREE.OctahedronGeometry(0.1),
  goldRing: new THREE.TorusGeometry(0.82, 0.045, 8, 36),
  satoimo: lumpySphere(0.42, 0.035, 1.3),
  ring: new THREE.TorusGeometry(1, 0.035, 6, 26),
  potato: lumpySphere(0.4, 0.085, 4.1),
  sweetPotato: lathe([[0, -0.62], [0.06, -0.52], [0.2, -0.26], [0.26, 0.04], [0.18, 0.3], [0.05, 0.54], [0, 0.62]]),
  asparagusStem: new THREE.CylinderGeometry(0.085, 0.095, 0.8, 10),
  asparagusTip: lathe([[0.085, -0.17], [0.125, -0.05], [0.09, 0.12], [0, 0.26]]),
  asparagusScale: new THREE.ConeGeometry(0.05, 0.14, 4),
  band: new THREE.CylinderGeometry(0.215, 0.215, 0.13, 18),
  cucumber: new THREE.TubeGeometry(cucumberCurve, 20, 0.15, 12),
  cucumberEnd: new THREE.SphereGeometry(0.15, 12, 10),
  flower: new THREE.SphereGeometry(0.09, 8, 6),
  eggplant: lathe([[0, -0.52], [0.2, -0.47], [0.31, -0.26], [0.27, 0.02], [0.17, 0.28], [0.13, 0.42], [0, 0.46]]),
  sepal: new THREE.ConeGeometry(0.09, 0.32, 4),
  stem: new THREE.CylinderGeometry(0.045, 0.06, 0.2, 8),
  cabbageCore: new THREE.SphereGeometry(0.4, 18, 14),
  cabbageInner: leafShell(0.44, 1.5, 0.3),
  cabbageOuter: leafShell(0.5, 1.35, 0.6),
  cabbageInnerVein: leafShell(0.446, 0.07, 0.4),
  cabbageOuterVein: leafShell(0.508, 0.1, 0.7),
  tomato: new THREE.SphereGeometry(0.42, 22, 16),
};

/** 星型のヘタ: 放射状に並べた細い葉 + 茎 */
function addCalyx(parent, y, count, droop, scale = 1) {
  const calyx = new THREE.Group();
  calyx.position.y = y;
  calyx.scale.setScalar(scale);
  parent.add(calyx);
  for (let i = 0; i < count; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i / count) * Math.PI * 2;
    calyx.add(arm);
    const sepal = add(arm, G.sepal, M.calyx, 0, 0, 0.16);
    sepal.rotation.x = Math.PI / 2 + droop;
    sepal.position.y = -Math.sin(droop) * 0.16;
    sepal.scale.z = 0.45;
  }
  add(calyx, G.stem, M.calyx, 0, 0.08, 0);
}

const MODELS = {
  carrot(g) {
    add(g, G.carrot, M.carrot).rotation.x = Math.PI;
    for (const a of [-0.45, 0, 0.45]) add(g, G.carrotLeaf, M.leaf, a * -0.35, 0.58, 0).rotation.z = -a;
  },

  // 二子さといも: 横じまのある丸いいも + 金の輪と星(レアの目印)
  satoimo(g) {
    add(g, G.satoimo, M.satoimo).scale.set(0.94, 1.12, 0.94);
    for (const y of [-0.24, -0.06, 0.13, 0.29]) {
      const r = Math.sqrt(1 - (y / 0.47) ** 2) * 0.388;
      const ring = add(g, G.ring, M.satoimoRing, 0, y, 0, false);
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(r, r, 0.5);
    }
    add(g, G.dot, M.satoimoBud, 0, 0.47, 0, false).scale.set(2.2, 2, 2.2);
    add(g, G.goldRing, M.gold, 0, 0, 0, false).rotation.x = Math.PI / 2 - 0.35;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      add(g, G.star, M.gold, Math.cos(a) * 0.82, 0.35 + (i % 2) * 0.25, Math.sin(a) * 0.82, false);
    }
  },

  potato(g) {
    add(g, G.potato, M.potato).scale.set(1.18, 0.95, 1);
    for (const [theta, phi] of [[0.2, 1.1], [1.5, 1.7], [2.7, 1.0], [3.9, 1.6], [5.2, 1.2], [0.7, 2.0]]) {
      const eye = onSurface(add(g, G.dot, M.potatoEye, 0, 0, 0, false), 0.4, theta, phi);
      eye.position.x *= 1.18;
      eye.scale.set(1.3, 0.6, 0.5);
    }
  },

  sweetPotato(g) {
    g.rotation.z = -0.75;
    add(g, G.sweetPotato, M.sweetPotato);
    for (const [a, y, r] of [[0.3, 0.1, 0.25], [1.8, -0.15, 0.235], [3.2, 0.2, 0.215], [4.6, -0.05, 0.255], [5.5, -0.28, 0.19]]) {
      const line = add(g, G.dot, M.sweetPotatoLine, Math.sin(a) * r, y, Math.cos(a) * r, false);
      line.rotation.y = a;
      line.scale.set(1.5, 0.35, 0.4);
    }
  },

  // 細くて見落としやすいので3本束にする
  asparagus(g) {
    g.rotation.z = -0.25;
    [[0, 0.11, 0.06], [-0.11, -0.06, 0], [0.11, -0.06, -0.05]].forEach(([x, z, y]) => {
      add(g, G.asparagusStem, M.asparagus, x, y - 0.15, z);
      add(g, G.asparagusTip, M.asparagusTip, x, y + 0.41, z);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + x * 9;
        add(g, G.asparagusScale, M.asparagusTip, x + Math.sin(a) * 0.08, y + 0.02 + i * 0.08, z + Math.cos(a) * 0.08, false);
      }
    });
    add(g, G.band, M.band, 0, -0.3, 0);
  },

  cucumber(g) {
    g.rotation.z = -0.5;
    add(g, G.cucumber, M.cucumber);
    for (const t of [0, 1]) add(g, G.cucumberEnd, M.cucumber).position.copy(cucumberCurve.getPoint(t));
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const p = cucumberCurve.getPoint(0.06 + i * 0.066);
      add(g, G.dot, M.cucumberBump, p.x + Math.sin(a) * 0.145, p.y, Math.cos(a) * 0.145, false).scale.setScalar(0.5);
    }
    add(g, G.flower, M.flower, -0.2, 0.66, 0);
  },

  eggplant(g) {
    g.rotation.z = -0.35;
    add(g, G.eggplant, M.eggplant);
    addCalyx(g, 0.44, 5, 1.0);
  },

  cabbage(g) {
    add(g, G.cabbageCore, M.cabbageCore);
    for (const [count, geo, veinGeo, mat, tilt, offset] of [
      [4, G.cabbageInner, G.cabbageInnerVein, M.cabbageInner, 0.1, 0.5],
      [5, G.cabbageOuter, G.cabbageOuterVein, M.cabbageOuter, 0.3, 0],
    ]) {
      for (let i = 0; i < count; i++) {
        const spin = new THREE.Group();
        spin.rotation.y = offset + (i / count) * Math.PI * 2;
        g.add(spin);
        const leaf = new THREE.Group();
        leaf.rotation.x = tilt; // 外側の葉ほど開く
        spin.add(leaf);
        add(leaf, geo, mat);
        add(leaf, veinGeo, M.cabbageCore, 0, 0, 0, false);
      }
    }
  },

  // りんご(茶色い軸 + 葉1枚)と違い、平たい実に緑の大きな星型のヘタ
  tomato(g) {
    add(g, G.tomato, M.tomato).scale.set(1.08, 0.84, 1.08);
    addCalyx(g, 0.35, 5, 0.25, 1.15);
  },
};

export function createCrop(kind) {
  const group = new THREE.Group();
  const model = new THREE.Group();
  MODELS[kind](model);
  group.add(model);
  if (kind !== 'satoimo') add(group, G.halo, M.halo, 0, 0, 0, false);
  return group;
}
