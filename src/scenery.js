import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from './config.js';
import { createApple } from './items.js';
import { add, addInstances, lambert, pick, rand } from './primitives.js';

const { lanes } = CONFIG;
const START_Z = 40; // スタート地点より手前にも景色を置く
const BLOCK = 26; // 畑・果樹園1区画の長さ
const WHITE = lambert('#ffffff');

/** ステージの固定の景色(道・畑・木・ゴール)を作る */
export function createScenery(stage) {
  const group = new THREE.Group();
  const endZ = -(stage.goalDistance + 190);
  buildRoad(group, stage.theme, endZ);
  buildFields(group, stage.theme, endZ);
  if (stage.theme.farTrees) buildFarTrees(group, stage.theme.farTrees, endZ);
  if (stage.theme.flowers) buildFlowers(group, stage.theme.flowers, endZ);
  buildGoal(group, stage);
  return group;
}

function buildRoad(group, { ground }, endZ) {
  const length = START_Z - endZ;
  const strip = (width, height, color, x) => {
    const m = add(group, new THREE.BoxGeometry(width, 0.4, length), lambert(color), x, height - 0.2, (START_Z + endZ) / 2);
    m.castShadow = false;
  };
  // 草地 → あぜ草 → 土のレーン(少しずつ高くして重なりのちらつきを防ぐ)
  strip(400, -0.14, ground.grass, 0);
  strip(8.4, -0.05, ground.verge, 0);
  lanes.forEach((x, i) => strip(1.62, 0, i === 1 ? ground.soilCenter : ground.soil, x));

  // レーン境目の草と、土の上の小石や雪(スピード感の目印)
  const tufts = [];
  const clods = [];
  for (let z = START_Z; z > endZ; z -= 1.3) {
    for (const x of [-3.15, -1, 1, 3.15]) {
      tufts.push({ x: x + rand(-0.08, 0.08), y: 0.08, z: z + rand(-0.4, 0.4), sx: rand(0.7, 1.2), ry: rand(0, 3), color: pick(ground.tufts) });
    }
    clods.push({ x: pick(lanes) + rand(-0.6, 0.6), y: 0.005, z, sx: rand(0.6, 1.6), sy: 0.3, sz: rand(0.8, 2.2), color: pick(ground.clods) });
  }
  addInstances(group, new THREE.ConeGeometry(0.13, 0.32, 5), WHITE, tufts, false);
  addInstances(group, new THREE.SphereGeometry(0.1, 7, 5), WHITE, clods, false);
}

/** 両脇に果樹園と畑を交互に並べる */
function buildFields(group, { field, trees }, endZ) {
  const spots = [];
  const plots = [];
  const plants = [];
  const levees = [];
  for (const side of [-1, 1]) {
    let i = side > 0 ? 1 : 0;
    for (let z = START_Z; z > endZ; z -= BLOCK, i++) {
      const cz = z - BLOCK / 2;
      if (i % 2 === 0) {
        for (let row = 0; row < trees.rows; row++) {
          for (const [col, x] of [6.9, 11.8, 16.8].entries()) {
            spots.push({
              x: side * (x + rand(-0.3, 0.3)),
              z: z - 4 - row * (BLOCK / trees.rows) - (col % 2) * 3 + rand(-0.5, 0.5),
              s: rand(0.85, 1.15),
            });
          }
        }
      } else {
        plots.push({ x: side * 12.2, y: 0.08, z: cz });
        for (const dz of [-1, 1]) levees.push({ x: side * 12.2, y: 0.05, z: cz + dz * 12.3 });
        const [stepX, stepZ] = field.step;
        for (let x = 5.7; x < 18.8; x += stepX) {
          for (let dz = -11; dz <= 11; dz += stepZ) {
            plants.push({
              x: side * x + rand(-0.13, 0.13), y: 0.25, z: cz + dz + rand(-0.13, 0.13),
              sx: rand(0.85, 1.15) * field.size, ry: rand(0, 3), color: pick(field.plants),
            });
          }
        }
      }
    }
  }
  addInstances(group, new THREE.BoxGeometry(14.2, 0.4, 23.4), lambert(field.base), plots, false);
  addInstances(group, new THREE.BoxGeometry(15, 0.5, 0.9), lambert(field.levee), levees, false);
  addInstances(group, createPlantGeometry(), WHITE, plants, false);
  (trees.type === 'bare' ? buildBareTrees : buildLeafyTrees)(group, trees, spots);
}

/** 株: 外に開いた細い円錐3本を1つの形にまとめる */
function createPlantGeometry() {
  return mergeGeometries([0, 1, 2].map((i) => new THREE.ConeGeometry(0.13, 0.95, 4, 1, true)
    .translate(0, 0.47, 0)
    .rotateZ(0.3)
    .rotateY((i * Math.PI * 2) / 3)));
}

/** 葉の茂った木。dots は実(秋)や花(春) */
export function buildLeafyTrees(group, trees, spots) {
  const trunks = [];
  const crowns = [];
  const dots = [];
  for (const { x, z, s } of spots) {
    trunks.push({ x, y: 0.9 * s, z, sx: s });
    const color = pick(trees.crowns);
    for (const [dx, dy, dz, r] of [[0, 2.7, 0, 1.45], [-0.85, 2.3, 0.3, 1.0], [0.85, 2.35, -0.2, 1.05]]) {
      crowns.push({ x: x + dx * s, y: dy * s, z: z + dz * s, sx: r * s, ry: rand(0, 3), color });
      for (let i = 0; i < trees.dotCount; i++) {
        // カメラ側(+Z)に見えるようにつける
        const a = rand(0, Math.PI);
        const h = rand(-0.45, 0.6);
        const w = Math.sqrt(1 - h * h) * r * s;
        dots.push({ x: x + dx * s + Math.cos(a) * w, y: (dy + h * r) * s, z: z + dz * s + Math.sin(a) * w, sx: s * trees.dotSize });
      }
    }
  }
  addInstances(group, new THREE.CylinderGeometry(0.2, 0.32, 1.9, 8), lambert('#7a4a26'), trunks);
  addInstances(group, new THREE.IcosahedronGeometry(1, 2), WHITE, crowns);
  addInstances(group, new THREE.SphereGeometry(0.17, 8, 6), lambert(trees.dots, { emissive: trees.dots, emissiveIntensity: 0.35 }), dots, false);
}

/** 畑の向こうに続く並木 */
function buildFarTrees(group, trees, endZ) {
  const spots = [];
  for (const side of [-1, 1]) {
    for (let z = START_Z; z > endZ; z -= 6.5) {
      spots.push({ x: side * rand(24, 28), z: z + rand(-1, 1), s: rand(1.15, 1.5) });
    }
  }
  (trees.type === 'bare' ? buildBareTrees : buildLeafyTrees)(group, trees, spots);
}

/** 花のモデル。茎葉・花びら・花芯を色ごとに1つの形へまとめる */
const FLOWERS = {
  nanohana() {
    const stems = [];
    const petals = [];
    [[0, 0, 0.62], [0.17, 0.1, 0.5], [-0.16, 0.08, 0.54], [0.04, -0.17, 0.46]].forEach(([x, z, h]) => {
      stems.push(new THREE.CylinderGeometry(0.02, 0.035, h, 4).translate(x, h / 2, z));
      petals.push(new THREE.IcosahedronGeometry(0.105, 0).scale(1, 1.15, 1).translate(x, h + 0.04, z));
    });
    return [[stems, '#5aa83a'], [petals, '#ffdc1f']];
  },
  sunflower() {
    const tilt = (geo) => geo.rotateX(-0.25).translate(0, 1.42, 0.06); // 少し上を向いてカメラ側へ咲く
    const stems = [new THREE.CylinderGeometry(0.035, 0.05, 1.4, 6).translate(0, 0.7, 0)];
    for (const side of [1, -1]) {
      stems.push(new THREE.SphereGeometry(0.2, 8, 5).scale(1, 0.18, 0.55).rotateZ(side * 0.45).translate(side * 0.2, 0.62 + side * 0.1, 0));
    }
    const petals = Array.from({ length: 12 }, (_, i) => tilt(
      new THREE.ConeGeometry(0.085, 0.26, 4).scale(1, 1, 0.35).translate(0, 0.3, 0).rotateZ((i / 12) * Math.PI * 2),
    ));
    const center = [tilt(new THREE.SphereGeometry(0.2, 12, 8).scale(1, 1, 0.4))];
    return [[stems, '#3f9a34'], [petals, '#ffc814'], [center, '#6b3f1c']];
  },
};

function buildFlowers(group, { type, lines, step }, endZ) {
  const spots = [];
  for (const side of [-1, 1]) for (const x of lines) {
    for (let z = START_Z; z > endZ; z -= step) {
      spots.push({ x: side * (x + rand(-0.15, 0.15)), y: -0.1, z: z + rand(-0.3, 0.3) * step, sx: rand(0.85, 1.15), ry: rand(-0.35, 0.35) });
    }
  }
  for (const [parts, color] of FLOWERS[type]()) {
    addInstances(group, mergeGeometries(parts), lambert(color, { emissive: color, emissiveIntensity: 0.15 }), spots, false);
  }
}

/** 葉の落ちた木 + 枝に積もった雪 */
function buildBareTrees(group, trees, spots) {
  const wood = [new THREE.CylinderGeometry(0.13, 0.28, 2.2, 7).translate(0, 1.1, 0)];
  const snow = [new THREE.SphereGeometry(0.75, 10, 6).scale(1, 0.25, 1)];
  for (let i = 0; i < 7; i++) {
    const place = (geo) => geo.rotateZ(0.55 + (i % 3) * 0.22).rotateY(i * 2.4).translate(0, 1.35 + i * 0.13, 0);
    wood.push(place(new THREE.CylinderGeometry(0.035, 0.1, 1.7, 5).translate(0, 0.85, 0)));
    wood.push(place(new THREE.CylinderGeometry(0.02, 0.05, 0.8, 4).translate(0, 0.4, 0).rotateZ(-0.8).translate(0, 0.85, 0)));
    snow.push(place(new THREE.SphereGeometry(1, 7, 5).scale(0.11, 0.6, 0.13).translate(0.08, 1.0, 0)));
  }
  const at = spots.map(({ x, z, s }) => ({ x, y: 0, z, sx: s * 1.1, ry: rand(0, 6) }));
  addInstances(group, mergeGeometries(wood), lambert('#6b4c3a'), at);
  addInstances(group, mergeGeometries(snow), WHITE, at, false);
}

function buildGoal(group, { goalDistance, theme, accent }) {
  const goal = new THREE.Group();
  goal.position.z = -goalDistance;
  group.add(goal);

  const red = lambert('#e23b35');
  for (const x of [-4, 4]) {
    // 紅白の柱 + てっぺんのりんご
    for (let i = 0; i < 5; i++) {
      add(goal, new THREE.CylinderGeometry(0.34, 0.34, 1, 16), i % 2 ? WHITE : red, x, 0.5 + i, 0);
    }
    const apple = createApple();
    apple.position.set(x, 6.9, 0);
    apple.scale.setScalar(1.9);
    goal.add(apple);
  }
  add(goal, new THREE.BoxGeometry(9.2, 1.5, 0.5), lambert(accent), 0, 5.6, 0);
  if (theme.snowy) add(goal, new THREE.CapsuleGeometry(0.26, 8.9, 4, 10).rotateZ(Math.PI / 2), WHITE, 0, 6.36, 0);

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
  addInstances(goal, new THREE.BoxGeometry(0.21, 0.21, 0.12), WHITE, dots, false);

  // 市松模様のゴールライン
  const tiles = [];
  for (let x = 0; x < 12; x++) for (let z = 0; z < 3; z++) {
    tiles.push({ x: (x - 5.5) * 0.55, y: 0.01, z: (z - 1) * 0.55, color: (x + z) % 2 ? '#ffffff' : '#2a2a2a' });
  }
  addInstances(goal, new THREE.BoxGeometry(0.55, 0.06, 0.55), WHITE, tiles, false);
}
