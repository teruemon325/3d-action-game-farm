import * as THREE from 'three';
import { add, glossy, glow, lathe, lambert } from './primitives.js';

/** 冬の「あったか冬グルメ」のモデル。原点中心・高さ1m前後 */

const M = {
  skin: glossy('#a8285a', 0.3, 20),
  flesh: glossy('#ffc62e', 0.45, 30),
  pot: glossy('#8c4a2c', 0.25, 50),
  potBand: glow('#f2dfb8', 0.25),
  soup: glossy('#f0c070', 0.35, 90),
  cabbage: glow('#8fd650', 0.3),
  carrot: glow('#ff7f1a', 0.35),
  leekWhite: glow('#f6fbe6', 0.3),
  leekGreen: glow('#4fb848', 0.3),
  tofu: glow('#fffdf2', 0.3),
  lacquer: glossy('#c01f1a', 0.3, 100),
  lacquerDark: glossy('#3a1512', 0.2, 100),
  taro: glossy('#f1dcc0', 0.3, 40),
  apple: glossy('#96260f', 0.3, 110),
  plate: glossy('#ffffff', 0.15, 80),
  butter: glow('#ffe14a', 0.4),
  cream: glow('#ffffff', 0.3),
  cinnamon: lambert('#7a4420'),
};

const G = {
  skin: lathe([[0, -0.64], [0.08, -0.53], [0.22, -0.28], [0.275, 0], [0.265, 0.12]]),
  flesh: lathe([[0.25, 0.02], [0.245, 0.16], [0.2, 0.34], [0.1, 0.52], [0, 0.58]]),
  flap: new THREE.ConeGeometry(0.12, 0.3, 4),
  pot: lathe([[0, -0.4], [0.3, -0.4], [0.52, -0.24], [0.6, -0.02], [0.58, 0.1]]),
  potRim: new THREE.TorusGeometry(0.58, 0.055, 8, 30),
  potBand: new THREE.TorusGeometry(0.585, 0.03, 6, 30),
  handle: new THREE.TorusGeometry(0.12, 0.05, 8, 14),
  potSoup: new THREE.CylinderGeometry(0.55, 0.55, 0.03, 26),
  leaf: new THREE.SphereGeometry(0.2, 10, 8),
  coin: new THREE.CylinderGeometry(0.12, 0.12, 0.07, 14),
  leek: new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10),
  tofu: new THREE.BoxGeometry(0.22, 0.17, 0.22),
  bowl: lathe([[0, -0.3], [0.2, -0.3], [0.42, -0.16], [0.54, 0.06], [0.57, 0.2]]),
  bowlFoot: new THREE.CylinderGeometry(0.22, 0.26, 0.14, 20),
  bowlRim: new THREE.TorusGeometry(0.57, 0.03, 8, 30),
  bowlSoup: new THREE.CylinderGeometry(0.54, 0.54, 0.03, 26),
  taro: new THREE.SphereGeometry(0.18, 12, 10),
  leekRing: new THREE.TorusGeometry(0.065, 0.028, 6, 12),
  apple: lathe([[0, -0.34], [0.2, -0.36], [0.4, -0.12], [0.42, 0.1], [0.26, 0.31], [0.1, 0.27], [0, 0.24]]),
  plate: new THREE.CylinderGeometry(0.56, 0.36, 0.08, 26),
  butter: new THREE.BoxGeometry(0.2, 0.12, 0.18),
  cream: new THREE.SphereGeometry(0.15, 12, 10),
  cinnamon: new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8),
};

/** 具を並べる。list: [geometry, material, x, y, z, rx, rz] */
const arrange = (g, list) => list.forEach(([geo, mat, x, y, z, rx = 0, rz = 0]) => {
  add(g, geo, mat, x, y, z).rotation.set(rx, 0, rz);
});

export const DISHES = {
  // 焼き芋: 皮がむけて黄色い中身がのぞく
  bakedSweetPotato(g) {
    g.rotation.z = -0.55;
    add(g, G.flesh, M.flesh);
    add(g, G.skin, M.skin);
    for (let i = 0; i < 5; i++) {
      const spin = new THREE.Group();
      spin.rotation.y = (i / 5) * Math.PI * 2;
      g.add(spin);
      const flap = add(spin, G.flap, M.skin, 0, 0.16, 0.27);
      flap.rotation.x = 0.35; // 外へめくれた皮
      flap.scale.z = 0.3;
    }
  },

  // 野菜鍋: 茶色い土鍋に山盛りの具(横からでも見えるよう高く盛る)
  hotpot(g) {
    add(g, G.pot, M.pot);
    add(g, G.potRim, M.pot, 0, 0.1, 0).rotation.x = Math.PI / 2;
    add(g, G.potBand, M.potBand, 0, -0.06, 0, false).rotation.x = Math.PI / 2;
    for (const x of [-0.66, 0.66]) add(g, G.handle, M.pot, x, 0.04, 0).rotation.x = Math.PI / 2;
    add(g, G.potSoup, M.soup, 0, 0.09, 0, false);
    arrange(g, [
      [G.leaf, M.cabbage, -0.3, 0.17, 0.16], [G.leaf, M.cabbage, 0.3, 0.17, -0.18], [G.leaf, M.cabbage, 0.02, 0.24, 0.02],
      [G.tofu, M.tofu, 0.28, 0.2, 0.22, 0.1, 0.15], [G.tofu, M.tofu, -0.25, 0.2, -0.24, -0.1, 0.1],
      [G.coin, M.carrot, 0, 0.24, 0.36, 1.1], [G.coin, M.carrot, 0.02, 0.24, -0.36, -1.1], [G.coin, M.carrot, 0.12, 0.43, 0.02, 0.3, 0.3],
      [G.leek, M.leekWhite, -0.42, 0.2, -0.04, 0.2, 0.4], [G.leek, M.leekGreen, 0.43, 0.2, 0.02, 0, -0.4], [G.leek, M.leekGreen, -0.12, 0.42, -0.06, 0.6, 0.6],
    ]);
  },

  // 芋の子汁: 朱塗りのお椀に、二子さといも・ねぎ・にんじん
  imonoko(g) {
    add(g, G.bowl, M.lacquer);
    add(g, G.bowlFoot, M.lacquerDark, 0, -0.34, 0);
    add(g, G.bowlRim, M.lacquerDark, 0, 0.2, 0).rotation.x = Math.PI / 2;
    add(g, G.bowlSoup, M.soup, 0, 0.17, 0, false);
    arrange(g, [
      [G.taro, M.taro, -0.24, 0.27, 0.16], [G.taro, M.taro, 0.25, 0.27, 0.12], [G.taro, M.taro, 0, 0.27, -0.26], [G.taro, M.taro, 0, 0.42, 0.02],
      [G.coin, M.carrot, 0.02, 0.27, 0.38, 1.0], [G.coin, M.carrot, -0.33, 0.27, -0.18, -0.5, 0.7], [G.coin, M.carrot, 0.33, 0.27, -0.18, -0.5, -0.7],
      [G.leekRing, M.leekGreen, 0.07, 0.61, 0.04, 1.4], [G.leekRing, M.leekGreen, -0.1, 0.57, 0.08, 1.1, 0.4], [G.leekRing, M.leekGreen, 0.27, 0.45, 0.17, 1.2, -0.3], [G.leekRing, M.leekGreen, -0.02, 0.45, -0.3, 1.9],
    ]);
  },

  // 焼きりんご: 照りのある赤茶色 + バターとクリーム、お皿のせ
  bakedApple(g) {
    add(g, G.plate, M.plate, 0, -0.38, 0);
    add(g, G.apple, M.apple);
    add(g, G.cream, M.cream, -0.04, 0.32, 0).scale.y = 0.65;
    add(g, G.butter, M.butter, 0.07, 0.43, 0.04).rotation.set(0.15, 0.5, -0.2);
    add(g, G.cinnamon, M.cinnamon, -0.14, 0.46, -0.06).rotation.z = 0.5;
  },
};
