import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createItem } from './items.js';
import { OBSTACLES } from './obstacles.js';
import { pick, pickWeighted, rand, randInt } from './primitives.js';
import { createScenery } from './scenery.js';

const { lanes } = CONFIG;
const VIEW_AHEAD = 140;
const SPIN = { apple: 2, drone: 1.5, other: 1.2 }; // アイテムの回転の速さ (rad/s)

/** ステージ設定に従って、景色・アイテム・障害物を並べる */
export class Course {
  constructor() {
    this.object = new THREE.Group();
    this.dynamic = new THREE.Group(); // リトライごとに作り直すもの
    this.object.add(this.dynamic);
    this.sceneries = new Map(); // 一度作った景色は使い回す
    this.time = 0;
  }

  setStage(stage) {
    this.stage = stage;
    if (!this.sceneries.has(stage.id)) {
      const scenery = createScenery(stage);
      this.sceneries.set(stage.id, scenery);
      this.object.add(scenery);
    }
    this.sceneries.forEach((scenery, id) => { scenery.visible = id === stage.id; });
    this.regenerate();
  }

  /** アイテムと障害物をランダムに再配置する */
  regenerate() {
    const { goalDistance, items, rare, course } = this.stage;
    this.dynamic.clear();
    this.pickups = [];
    this.obstacles = [];

    const last = goalDistance - 28;
    const droneAt = CONFIG.enableDroneItem ? course.drones.map((t) => t * goalDistance) : [];
    // レア枠はコースを等分した区間に1個ずつ散らす
    const rareCount = rare ? randInt(...rare.count) : 0;
    const rareAt = Array.from({ length: rareCount }, (_, i) => (0.1 + ((i + rand(0.1, 0.8)) / rareCount) * 0.8) * goalDistance);

    let d = 34;
    while (d < last) {
      const t = d / goalDistance;
      const gap = THREE.MathUtils.lerp(...course.gap, t);

      // 必ず1レーンは空ける
      const safe = randInt(0, 2);
      let blocked = [0, 1, 2].filter((l) => l !== safe);
      if (t < 0.12 || Math.random() >= course.doubleChance) blocked = [pick(blocked)];
      const row = blocked.map((lane) => {
        const kind = pick(Object.keys(OBSTACLES));
        this.#addObstacle(kind, lane, d);
        return { lane, kind };
      });

      // 跳び越えられる障害物の上にアイテムのアーチ
      const jumpable = row.filter((o) => OBSTACLES[o.kind].jumpable);
      if (jumpable.length && Math.random() < course.arcChance) {
        const { lane } = pick(jumpable);
        const kind = pickWeighted(items);
        for (let i = -2; i <= 2; i++) this.#addPickup(kind, lane, d + i * 2, 2.5 - i * i * 0.35);
      }

      // 列と列の間
      const mid = d + gap / 2;
      if (droneAt.length && mid > droneAt[0]) {
        droneAt.shift();
        this.#addPickup('drone', safe, mid, 1.2);
      } else if (rareAt.length && mid > rareAt[0]) {
        rareAt.shift();
        this.#addPickup(rare.kind, safe, mid, 1.1);
      } else {
        const lane = Math.random() < 0.6 ? safe : randInt(0, 2);
        const kind = pickWeighted(items);
        const center = Math.random() < course.mixChance ? pickWeighted(items) : kind;
        const half = (course.lineCount - 1) / 2;
        const step = half > 1 ? 1.6 : 2; // 長い並びは詰めて、障害物との距離を保つ
        for (let i = -half; i <= half; i++) this.#addPickup(i === 0 ? center : kind, lane, mid + i * step, 1);
      }
      d += gap;
    }
    this.update(0, 0);
  }

  #addObstacle(kind, lane, distance) {
    const def = OBSTACLES[kind];
    const object = def.create(this.stage.theme.snowy);
    object.position.set(lanes[lane], 0, -distance);
    this.dynamic.add(object);
    this.obstacles.push({ ...def, kind, object, x: lanes[lane], z: -distance });
  }

  #addPickup(kind, lane, distance, y) {
    const object = createItem(kind);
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
      object.rotation.y += dt * (SPIN[p.kind] ?? SPIN.other);
      if (!p.attracted) object.position.y = p.baseY + Math.sin(this.time * 3 + object.position.z) * 0.12;
      object.userData.animate?.(dt);
    }
  }
}
