import * as THREE from 'three';
import { HARVEST } from './config.js';
import { CROPS } from './crops.js';
import { createDroneModel } from './drone.js';
import { DISHES } from './gourmet.js';
import { add, glow, lambert } from './primitives.js';

const bubble = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
const M = {
  apple: glow('#f0201f', 0.45),
  stem: lambert('#7d4f26'),
  leaf: lambert('#3fae4a'),
  appleHalo: bubble('#ff7a5c', 0.22),
  cropHalo: bubble('#fff6c8', 0.2), // 土や草に埋もれないよう包む光の玉
  hotHalo: bubble('#ff9a3c', 0.24), // 雪の上で目立つ暖色
  steam: bubble('#ffffff', 0.6),
  droneRing: new THREE.MeshBasicMaterial({ color: '#4fc3ff' }),
  gold: new THREE.MeshBasicMaterial({ color: '#ffc61a' }),
};
const G = {
  apple: new THREE.SphereGeometry(0.34, 18, 14),
  stem: new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6),
  leaf: new THREE.SphereGeometry(0.12, 8, 6),
  appleHalo: new THREE.SphereGeometry(0.56, 16, 12),
  halo: new THREE.SphereGeometry(0.72, 20, 14),
  steam: new THREE.SphereGeometry(0.13, 10, 8),
  droneRing: new THREE.TorusGeometry(0.85, 0.06, 8, 32),
  goldRing: new THREE.TorusGeometry(0.86, 0.045, 8, 36),
  star: new THREE.OctahedronGeometry(0.1),
};

export function createApple() {
  const g = new THREE.Group();
  add(g, G.apple, M.apple).scale.y = 0.92;
  add(g, G.stem, M.stem, 0, 0.37, 0, false);
  add(g, G.leaf, M.leaf, 0.12, 0.41, 0, false).scale.set(1, 0.35, 0.6);
  add(g, G.appleHalo, M.appleHalo, 0, 0, 0, false);
  return g;
}

function createDroneItem() {
  const g = new THREE.Group();
  const drone = createDroneModel();
  g.add(drone);
  add(g, G.droneRing, M.droneRing, 0, 0, 0, false);
  g.userData.animate = drone.userData.animate;
  return g;
}

/** レアの目印: 金の輪と星 */
function addRareMark(g) {
  add(g, G.goldRing, M.gold, 0, 0, 0, false).rotation.x = Math.PI / 2 - 0.35;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    add(g, G.star, M.gold, Math.cos(a) * 0.86, 0.35 + (i % 2) * 0.25, Math.sin(a) * 0.86, false);
  }
}

/** ゆらゆら立ちのぼる湯気 */
function addSteam(g) {
  const puffs = [0, 1, 2, 3].map(() => add(g, G.steam, M.steam, 0, 0, 0, false));
  let time = Math.random() * 3;
  const animate = (dt) => {
    time += dt;
    puffs.forEach((puff, i) => {
      const t = (time * 0.7 + i / puffs.length) % 1;
      puff.position.set(Math.sin(t * 6 + i * 2) * 0.13, 0.4 + t * 0.95, Math.cos(i * 2) * 0.1);
      puff.scale.setScalar(Math.sin(t * Math.PI) * 1.25 + 0.01);
    });
  };
  animate(0);
  g.userData.animate = animate;
}

/** kind は 'drone' または config.js の HARVEST のキー */
export function createItem(kind) {
  if (kind === 'drone') return createDroneItem();
  if (kind === 'apple') return createApple();

  const { rare, hot } = HARVEST[kind];
  const group = new THREE.Group();
  const model = new THREE.Group();
  (CROPS[kind] ?? DISHES[kind])(model);
  group.add(model);
  if (rare) addRareMark(group);
  else add(group, G.halo, hot ? M.hotHalo : M.cropHalo, 0, 0, 0, false);
  if (hot) addSteam(group);
  return group;
}
