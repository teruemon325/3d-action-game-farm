import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG, HARVEST } from './config.js';
import { createCrop } from './crops.js';
import { createDroneModel } from './drone.js';
import { add, addInstances, glow, lambert, pick, pickWeighted, rand } from './primitives.js';

const { lanes, goalDistance } = CONFIG;
const START_Z = 40; // スタート地点より手前にも景色を置く
const END_Z = -(goalDistance + 190);
const VIEW_AHEAD = 140;

// ---- 使い回すジオメトリとマテリアル(リトライで増えない) ----
const M = {
  apple: glow('#f0201f', 0.45),
  halo: new THREE.MeshBasicMaterial({ color: '#ff7a5c', transparent: true, opacity: 0.22, depthWrite: false }),
  ring: new THREE.MeshBasicMaterial({ color: '#4fc3ff' }),
  leaf: lambert('#3fae4a'),
  wood: lambert('#b57a3f'),
  woodDark: lambert('#7d4f26'),
  straw: lambert('#e3bb55'),
  strawDark: lambert('#b98f34'),
  cloth: lambert('#c8453b'),
  sack: lambert('#f0dcb4'),
  black: lambert('#2a2a2a'),
  white: lambert('#ffffff'),
  red: lambert('#e23b35'),
};
const G = {
  apple: new THREE.SphereGeometry(0.34, 18, 14),
  halo: new THREE.SphereGeometry(0.56, 16, 12),
  stem: new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6),
  leaf: new THREE.SphereGeometry(0.12, 8, 6),
  ring: new THREE.TorusGeometry(0.85, 0.06, 8, 32),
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
};

// ---- アイテムと障害物のモデル ----
function createApple() {
  const g = new THREE.Group();
  add(g, G.apple, M.apple).scale.y = 0.92;
  add(g, G.stem, M.woodDark, 0, 0.37, 0, false);
  add(g, G.leaf, M.leaf, 0.12, 0.41, 0, false).scale.set(1, 0.35, 0.6);
  add(g, G.halo, M.halo, 0, 0, 0, false);
  return g;
}

function createDroneItem() {
  const g = new THREE.Group();
  const drone = createDroneModel();
  g.add(drone);
  add(g, G.ring, M.ring, 0, 0, 0, false);
  g.userData.spin = drone.userData.spin;
  return g;
}

function createCrate() {
  const g = new THREE.Group();
  add(g, G.crate, M.wood, 0, 0.55, 0);
  for (const y of [0.1, 1.02]) add(g, G.slatH, M.woodDark, 0, y, 0);
  for (const x of [0.6, -0.6]) add(g, G.slatV, M.woodDark, x, 0.56, 0);
  add(g, G.slatD, M.woodDark, 0, 0.56, 0).rotation.z = 0.82;
  return g;
}

function createHayRoll() {
  const g = new THREE.Group();
  const roll = new THREE.Group();
  roll.position.y = 0.6;
  roll.rotation.z = Math.PI / 2;
  g.add(roll);
  add(roll, G.roll, M.straw);
  for (const y of [-0.4, 0, 0.4]) add(roll, G.rollBand, M.strawDark, 0, y, 0).rotation.x = Math.PI / 2;
  for (const y of [-0.7, 0.7]) add(roll, G.rollSwirl, M.strawDark, 0, y, 0).rotation.x = Math.PI / 2;
  return g;
}

function createScarecrow() {
  const g = new THREE.Group();
  add(g, G.pole, M.woodDark, 0, 0.95, 0);
  add(g, G.crossbar, M.woodDark, 0, 1.45, 0).rotation.z = Math.PI / 2;
  add(g, G.shirt, M.cloth, 0, 1.2, 0);
  for (const x of [0.45, -0.45]) add(g, G.sleeve, M.cloth, x, 1.45, 0).rotation.z = x > 0 ? Math.PI / 2 : -Math.PI / 2;
  add(g, G.face, M.sack, 0, 1.92, 0);
  for (const x of [0.11, -0.11]) add(g, G.eye, M.black, x, 1.95, 0.28, false);
  add(g, G.hatBrim, M.straw, 0, 2.1, 0);
  add(g, G.hatTop, M.straw, 0, 2.3, 0);
  return g;
}

/** 稲の株: 外に開いた細い円錐3本を1つの形にまとめる */
function createRiceGeometry() {
  const blades = [0, 1, 2].map((i) => new THREE.ConeGeometry(0.13, 0.95, 4, 1, true)
    .translate(0, 0.47, 0)
    .rotateZ(0.3)
    .rotateY((i * Math.PI * 2) / 3));
  return mergeGeometries(blades);
}

// half = 当たり判定の半幅、height = これより高く跳べば避けられる
const OBSTACLES = {
  scarecrow: { create: createScarecrow, halfX: 0.5, halfZ: 0.3, height: 2.5 },
  crate: { create: createCrate, halfX: 0.62, halfZ: 0.55, height: 1.05 },
  hay: { create: createHayRoll, halfX: 0.68, halfZ: 0.5, height: 1.1 },
};
// ここにない種類は crops.js の野菜
const PICKUPS = { apple: createApple, drone: createDroneItem };
const SPIN = { apple: 2, drone: 1.5, crop: 1.2 }; // 回転の速さ (rad/s)

export class Course {
  constructor() {
    this.object = new THREE.Group();
    this.dynamic = new THREE.Group(); // リトライごとに作り直すもの
    this.object.add(this.dynamic);
    this.time = 0;
    this.#buildRoad();
    this.#buildScenery();
    this.#buildGoal();
    this.regenerate();
  }

  /** アイテムと障害物をランダムに再配置する */
  regenerate() {
    this.dynamic.clear();
    this.pickups = [];
    this.obstacles = [];

    const last = goalDistance - 28;
    const droneAt = [0.25, 0.6].map((t) => t * goalDistance);
    // 二子さといもは1コースに1〜2個だけ
    const satoimoAt = [rand(0.1, 0.5)];
    if (Math.random() < CONFIG.satoimoSecondChance) satoimoAt.push(rand(0.65, 0.9));
    let d = 34;
    while (d < last) {
      const t = d / goalDistance;
      const gap = THREE.MathUtils.lerp(16, 21, t);

      // 必ず1レーンは空ける
      const safe = Math.floor(rand(0, 3));
      let blocked = [0, 1, 2].filter((l) => l !== safe);
      if (t < 0.12 || Math.random() < 0.35) blocked = [pick(blocked)];
      const row = blocked.map((lane) => {
        const kind = pick(Object.keys(OBSTACLES));
        this.#addObstacle(kind, lane, d);
        return { lane, kind };
      });

      // 跳び越えられる障害物の上にりんごのアーチ
      const jumpable = row.filter((o) => o.kind !== 'scarecrow');
      if (jumpable.length && Math.random() < 0.45) {
        const { lane } = pick(jumpable);
        for (let i = -2; i <= 2; i++) this.#addPickup('apple', lane, d + i * 2, 2.5 - i * i * 0.35);
      }

      // 列と列の間
      const mid = d + gap / 2;
      if (droneAt.length && mid > droneAt[0]) {
        droneAt.shift();
        this.#addPickup('drone', safe, mid, 1.2);
      } else if (satoimoAt.length && mid > satoimoAt[0] * goalDistance) {
        satoimoAt.shift();
        this.#addPickup('satoimo', safe, mid, 1.1);
      } else {
        const lane = Math.random() < 0.6 ? safe : Math.floor(rand(0, 3));
        const crop = Math.random() < CONFIG.cropChance ? pickWeighted(HARVEST) : null;
        for (let i = -1; i <= 1; i++) {
          if (crop && i === 0) this.#addPickup(crop, lane, mid, 1.05);
          else this.#addPickup('apple', lane, mid + i * 2, 0.9);
        }
      }
      d += gap;
    }
    this.update(0, 0);
  }

  #addObstacle(kind, lane, distance) {
    const def = OBSTACLES[kind];
    const object = def.create();
    object.position.set(lanes[lane], 0, -distance);
    this.dynamic.add(object);
    this.obstacles.push({ ...def, kind, object, x: lanes[lane], z: -distance });
  }

  #addPickup(kind, lane, distance, y) {
    const object = PICKUPS[kind]?.() ?? createCrop(kind);
    object.position.set(lanes[lane], y, -distance);
    this.dynamic.add(object);
    this.pickups.push({ kind, object, baseY: y, attracted: false, taken: false });
  }

  take(pickup) {
    pickup.taken = true;
    this.dynamic.remove(pickup.object);
  }

  update(dt, playerZ) {
    this.time += dt;
    // 視界外は描画しない
    const inView = (z) => z < playerZ + 9 && z > playerZ - VIEW_AHEAD;
    for (const o of this.obstacles) o.object.visible = inView(o.z);
    for (const p of this.pickups) {
      if (p.taken) continue;
      const { object } = p;
      object.visible = inView(object.position.z);
      if (!object.visible) continue;
      object.rotation.y += dt * (SPIN[p.kind] ?? SPIN.crop);
      if (!p.attracted) object.position.y = p.baseY + Math.sin(this.time * 3 + object.position.z) * 0.12;
      object.userData.spin?.(dt);
    }
  }

  // ---- ここから固定の景色 ----
  #buildRoad() {
    const length = START_Z - END_Z;
    const centerZ = (START_Z + END_Z) / 2;
    const strip = (width, height, color, x) => {
      const m = add(this.object, new THREE.BoxGeometry(width, 0.4, length), lambert(color), x, height - 0.2, centerZ);
      m.castShadow = false;
    };
    // 草地 → あぜ草 → 土のレーン(少しずつ高くして重なりのちらつきを防ぐ)
    strip(400, -0.14, '#86bf58', 0);
    strip(8.4, -0.05, '#58a83c', 0);
    lanes.forEach((x, i) => strip(1.62, 0, i === 1 ? '#a87443' : '#9a6838', x));

    // レーン境目の草と、土の上の小石・わだち(スピード感の目印)
    const tufts = [];
    const clods = [];
    for (let z = START_Z; z > END_Z; z -= 1.3) {
      for (const x of [-3.15, -1, 1, 3.15]) {
        tufts.push({ x: x + rand(-0.08, 0.08), y: 0.08, z: z + rand(-0.4, 0.4), sx: rand(0.7, 1.2), ry: rand(0, 3), color: pick(['#4f9e35', '#63b544', '#7cc653']) });
      }
      clods.push({ x: pick(lanes) + rand(-0.6, 0.6), y: 0.005, z, sx: rand(0.6, 1.6), sy: 0.3, sz: rand(0.8, 2.2), color: pick(['#8a5a2f', '#b98553', '#7d5129']) });
    }
    addInstances(this.object, new THREE.ConeGeometry(0.13, 0.32, 5), lambert('#ffffff'), tufts, false);
    addInstances(this.object, new THREE.SphereGeometry(0.1, 7, 5), lambert('#ffffff'), clods, false);
  }

  #buildScenery() {
    const trunks = [];
    const crowns = [];
    const fruits = [];
    const paddies = [];
    const rice = [];
    const levees = [];
    const block = 26;

    const tree = (x, z) => {
      const s = rand(0.85, 1.15);
      trunks.push({ x, y: 0.9 * s, z, sx: s });
      const blobs = [[0, 2.7, 0, 1.45], [-0.85, 2.3, 0.3, 1.0], [0.85, 2.35, -0.2, 1.05]];
      const color = pick(['#3f9a3c', '#4aa844', '#358a38']);
      for (const [dx, dy, dz, r] of blobs) {
        crowns.push({ x: x + dx * s, y: dy * s, z: z + dz * s, sx: r * s, ry: rand(0, 3), color });
        for (let i = 0; i < 4; i++) {
          // カメラ側(+Z)に見えるように実をつける
          const a = rand(0, Math.PI);
          const h = rand(-0.45, 0.6);
          const w = Math.sqrt(1 - h * h) * r * s;
          fruits.push({ x: x + dx * s + Math.cos(a) * w, y: (dy + h * r) * s, z: z + dz * s + Math.sin(a) * w, sx: s });
        }
      }
    };

    for (const side of [-1, 1]) {
      let i = side > 0 ? 1 : 0;
      for (let z = START_Z; z > END_Z; z -= block, i++) {
        const cz = z - block / 2;
        if (i % 2 === 0) {
          // りんご畑
          for (let row = 0; row < 3; row++) {
            for (const [col, x] of [6.9, 11.8, 16.8].entries()) {
              tree(side * (x + rand(-0.3, 0.3)), z - 4 - row * 8.6 - (col % 2) * 3 + rand(-0.5, 0.5));
            }
          }
        } else {
          // 黄金色の田んぼ
          paddies.push({ x: side * 12.2, y: 0.08, z: cz });
          for (const dz of [-1, 1]) levees.push({ x: side * 12.2, y: 0.05, z: cz + dz * 12.3 });
          for (let x = 5.7; x < 18.8; x += 0.8) {
            for (let dz = -11; dz <= 11; dz += 0.9) {
              rice.push({ x: side * x + rand(-0.15, 0.15), y: 0.25, z: cz + dz + rand(-0.15, 0.15), sx: rand(0.85, 1.15), ry: rand(0, 3), color: pick(['#f2c53d', '#e8b52e', '#ffd75a']) });
            }
          }
        }
      }
    }

    addInstances(this.object, new THREE.CylinderGeometry(0.2, 0.32, 1.9, 8), lambert('#7a4a26'), trunks);
    addInstances(this.object, new THREE.IcosahedronGeometry(1, 2), lambert('#ffffff'), crowns);
    addInstances(this.object, new THREE.SphereGeometry(0.17, 8, 6), M.apple, fruits, false);
    addInstances(this.object, new THREE.BoxGeometry(14.2, 0.4, 23.4), lambert('#d9a62c'), paddies, false);
    addInstances(this.object, new THREE.BoxGeometry(15, 0.5, 0.9), lambert('#6aae45'), levees, false);
    addInstances(this.object, createRiceGeometry(), lambert('#ffffff'), rice, false);
  }

  #buildGoal() {
    const goal = new THREE.Group();
    goal.position.z = -goalDistance;
    this.object.add(goal);

    for (const x of [-4, 4]) {
      // 紅白の柱 + てっぺんのりんご
      for (let i = 0; i < 5; i++) {
        add(goal, new THREE.CylinderGeometry(0.34, 0.34, 1, 16), i % 2 ? M.white : M.red, x, 0.5 + i, 0);
      }
      const apple = createApple();
      apple.position.set(x, 6.9, 0);
      apple.scale.setScalar(1.9);
      goal.add(apple);
    }
    add(goal, new THREE.BoxGeometry(9.2, 1.5, 0.5), lambert('#2f9e4f'), 0, 5.6, 0);

    // 「GOAL」を小さな箱のドット文字で表現
    const font = {
      G: ['0111', '1000', '1011', '1001', '0111'],
      O: ['0110', '1001', '1001', '1001', '0110'],
      A: ['0110', '1001', '1111', '1001', '1001'],
      L: ['1000', '1000', '1000', '1000', '1111'],
    };
    const dots = [];
    [...'GOAL'].forEach((ch, n) => font[ch].forEach((line, y) => [...line].forEach((on, x) => {
      if (on === '1') dots.push({ x: (n * 5.5 + x - 9.75) * 0.22, y: 5.6 + (2 - y) * 0.22, z: 0.28 });
    })));
    addInstances(goal, new THREE.BoxGeometry(0.21, 0.21, 0.12), M.white, dots, false);

    // 市松模様のゴールライン
    const tiles = [];
    for (let x = 0; x < 12; x++) for (let z = 0; z < 3; z++) {
      tiles.push({ x: (x - 5.5) * 0.55, y: 0.01, z: (z - 1) * 0.55, color: (x + z) % 2 ? '#ffffff' : '#2a2a2a' });
    }
    addInstances(goal, new THREE.BoxGeometry(0.55, 0.06, 0.55), lambert('#ffffff'), tiles, false);
  }
}
