import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { add, lambert } from './primitives.js';

const M = {
  wood: lambert('#b57a3f'),
  woodDark: lambert('#7d4f26'),
  straw: lambert('#e3bb55'),
  strawDark: lambert('#b98f34'),
  cloth: lambert('#c8453b'),
  sack: lambert('#f0dcb4'),
  black: lambert('#2a2a2a'),
  snow: lambert('#ffffff'),
};
const G = {
  crate: new THREE.BoxGeometry(1.25, 1.05, 1.1),
  slatH: new THREE.BoxGeometry(1.37, 0.14, 1.22),
  slatV: new THREE.BoxGeometry(0.14, 1.05, 1.22),
  slatD: new THREE.BoxGeometry(0.13, 1.25, 1.16),
  roll: new THREE.CylinderGeometry(0.6, 0.6, 1.4, 22),
  rollBand: new THREE.TorusGeometry(0.605, 0.03, 6, 24),
  rollSwirl: new THREE.TorusGeometry(0.3, 0.03, 6, 20),
  pole: new THREE.CylinderGeometry(0.07, 0.08, 1.9, 8),
  crossbar: new THREE.CylinderGeometry(0.055, 0.055, 1.7, 8),
  shirt: new THREE.CylinderGeometry(0.24, 0.42, 0.85, 10),
  sleeve: new THREE.CylinderGeometry(0.13, 0.17, 0.55, 8),
  face: new THREE.SphereGeometry(0.3, 16, 12),
  eye: new THREE.SphereGeometry(0.045, 8, 6),
  hatBrim: new THREE.CylinderGeometry(0.52, 0.56, 0.05, 18),
  hatTop: new THREE.ConeGeometry(0.34, 0.42, 16),
  crateSnow: new RoundedBoxGeometry(1.42, 0.2, 1.28, 3, 0.09),
  snowDrip: new THREE.SphereGeometry(0.17, 10, 8),
  rollSnow: new THREE.CylinderGeometry(0.66, 0.66, 1.42, 16, 1, false, -0.95, 1.9),
  hatSnow: new THREE.ConeGeometry(0.3, 0.34, 16),
  brimSnow: new THREE.CylinderGeometry(0.44, 0.52, 0.07, 18),
  sleeveSnow: new THREE.SphereGeometry(0.16, 10, 8),
};

function createCrate(snowy) {
  const g = new THREE.Group();
  add(g, G.crate, M.wood, 0, 0.55, 0);
  for (const y of [0.1, 1.02]) add(g, G.slatH, M.woodDark, 0, y, 0);
  for (const x of [0.6, -0.6]) add(g, G.slatV, M.woodDark, x, 0.56, 0);
  add(g, G.slatD, M.woodDark, 0, 0.56, 0).rotation.z = 0.82;
  if (snowy) {
    add(g, G.crateSnow, M.snow, 0, 1.13, 0);
    for (const [x, s] of [[-0.45, 1], [-0.1, 0.7], [0.4, 1.15]]) add(g, G.snowDrip, M.snow, x, 1.03, 0.58).scale.set(s, s, 0.5);
  }
  return g;
}

function createHayRoll(snowy) {
  const g = new THREE.Group();
  const roll = new THREE.Group();
  roll.position.y = 0.6;
  roll.rotation.z = Math.PI / 2;
  g.add(roll);
  add(roll, G.roll, M.straw);
  for (const y of [-0.4, 0, 0.4]) add(roll, G.rollBand, M.strawDark, 0, y, 0).rotation.x = Math.PI / 2;
  for (const y of [-0.7, 0.7]) add(roll, G.rollSwirl, M.strawDark, 0, y, 0).rotation.x = Math.PI / 2;
  // 横倒しの円柱なので、親から見た +X 側が上になる
  if (snowy) add(roll, G.rollSnow, M.snow).rotation.y = Math.PI / 2;
  return g;
}

function createScarecrow(snowy) {
  const g = new THREE.Group();
  add(g, G.pole, M.woodDark, 0, 0.95, 0);
  add(g, G.crossbar, M.woodDark, 0, 1.45, 0).rotation.z = Math.PI / 2;
  add(g, G.shirt, M.cloth, 0, 1.2, 0);
  for (const x of [0.45, -0.45]) add(g, G.sleeve, M.cloth, x, 1.45, 0).rotation.z = x > 0 ? Math.PI / 2 : -Math.PI / 2;
  add(g, G.face, M.sack, 0, 1.92, 0);
  for (const x of [0.11, -0.11]) add(g, G.eye, M.black, x, 1.95, 0.28, false);
  add(g, G.hatBrim, M.straw, 0, 2.1, 0);
  add(g, G.hatTop, M.straw, 0, 2.3, 0);
  if (snowy) {
    add(g, G.brimSnow, M.snow, 0, 2.15, 0);
    add(g, G.hatSnow, M.snow, 0, 2.39, 0);
    for (const x of [0.5, -0.5]) add(g, G.sleeveSnow, M.snow, x, 1.6, 0).scale.set(1.5, 0.45, 0.9);
  }
  return g;
}

// half = 当たり判定の半幅、height = これより高く跳べば避けられる
export const OBSTACLES = {
  scarecrow: { create: createScarecrow, halfX: 0.5, halfZ: 0.3, height: 2.5, jumpable: false },
  crate: { create: createCrate, halfX: 0.62, halfZ: 0.55, height: 1.05, jumpable: true },
  hay: { create: createHayRoll, halfX: 0.68, halfZ: 0.5, height: 1.1, jumpable: true },
};
