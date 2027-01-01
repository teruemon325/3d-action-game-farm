import * as THREE from 'three';
import { HARVEST, STAGES } from '../config.js';
import { createItem } from '../items.js';
import { add, addInstances, glow, lambert, rand } from '../primitives.js';
import { createBackdrop } from '../scene.js';
import { buildLeafyTrees } from '../scenery.js';
import { SORTING } from './config.js';

const { yard, bins, binSize, tables, crates } = SORTING;
const WOOD = lambert('#b57a3f');
const WOOD_DARK = lambert('#7d4f26');
const METAL = lambert('#dfe7ea');
const DARK = lambert('#26343a');
const SCREEN = new THREE.MeshBasicMaterial({ color: '#5cf0ff' });

/** 箱庭(選果場)の景色と、置物の当たり判定 */
export class SortingWorld {
  constructor() {
    this.scene = new THREE.Scene();
    this.time = 0;
    const { theme } = STAGES.find((s) => s.id === SORTING.theme);
    this.#buildSky(theme);
    this.#buildGround(theme);
    this.#buildSurroundings(theme);
    tables.forEach((t) => this.#buildTable(t));
    crates.forEach((c) => this.#buildCrates(c));
    this.bins = bins.map((b) => this.#buildBin(b));
    this.colliders = [...this.bins.map((b) => b.box), ...tables, ...crates];
  }

  reset() {
    for (const bin of this.bins) {
      bin.count = 0;
      bin.guide = 0;
      bin.bounce = 0;
      bin.contents.forEach((m) => { m.visible = false; });
    }
  }

  /** 正解した作物をコンテナの中に1つ見せる */
  fill(bin, kind) {
    const ball = bin.contents[bin.count++ % bin.contents.length];
    ball.visible = true;
    ball.material.color.set(HARVEST[kind].color);
    ball.material.emissive.set(HARVEST[kind].color);
    bin.bounce = 1;
  }

  /** guides: コンテナごとの光の強さ (0〜1) */
  update(dt, camera, guides) {
    this.time += dt;
    this.backdrop.position.set(camera.position.x, 0, camera.position.z);
    this.bins.forEach((bin, i) => {
      bin.guide = THREE.MathUtils.damp(bin.guide, guides[i], 10, dt);
      const pulse = 0.75 + Math.sin(this.time * 9) * 0.25;
      bin.frame.color.copy(bin.frameColor).lerp(bin.glowColor, bin.guide * pulse);
      bin.frame.emissiveIntensity = bin.guide * pulse;
      bin.halo.visible = bin.arrow.visible = bin.guide > 0.03;
      bin.halo.material.opacity = bin.guide * 0.55 * pulse;
      bin.arrow.position.y = 3.35 + Math.sin(this.time * 6) * 0.18;
      bin.arrow.scale.setScalar(Math.max(0.01, bin.guide));
      bin.icon.rotation.y += dt * 1.2;
      bin.bounce = Math.max(0, bin.bounce - dt * 4);
      const squash = Math.sin(bin.bounce * Math.PI) * 0.12;
      bin.object.scale.set(1 + squash * 0.4, 1 - squash, 1 + squash * 0.4);
    });
  }

  #buildSky(theme) {
    const { sky, fog, light } = theme;
    this.scene.background = new THREE.Color(sky.horizon);
    this.scene.fog = new THREE.Fog(sky.horizon, ...fog);
    this.backdrop = createBackdrop(theme);
    this.scene.add(this.backdrop);
    this.scene.add(new THREE.HemisphereLight(light.sky, light.ground, light.ambient));

    const sun = new THREE.DirectionalLight(light.sun, light.sunPower);
    sun.position.set(-14, 26, 13);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
    sun.shadow.normalBias = 0.04;
    this.scene.add(sun);
  }

  #buildGround({ ground }) {
    const { scene } = this;
    const slab = (w, d, top, color, x = 0, z = 0) => {
      const m = add(scene, new THREE.BoxGeometry(w, 0.4, d), lambert(color), x, top - 0.2, z);
      m.castShadow = false;
    };
    slab(500, 500, -0.14, ground.grass);
    slab(yard.halfX * 2 + 1.4, yard.halfZ * 2 + 1.4, -0.06, ground.verge);
    slab(yard.halfX * 2, yard.halfZ * 2, 0, '#e6dcc4');
    // 床のタイル模様(距離感の目印)
    const tiles = [];
    for (let x = -yard.halfX + 1; x < yard.halfX; x += 2) {
      for (let z = -yard.halfZ + 1; z < yard.halfZ; z += 2) {
        if ((Math.round(x + z) / 2) % 2 === 0) tiles.push({ x, y: 0.005, z });
      }
    }
    addInstances(scene, new THREE.BoxGeometry(2, 0.02, 2), lambert('#dacdaf'), tiles, false);
  }

  #buildSurroundings({ trees, ground }) {
    const { scene } = this;
    // 柵
    const posts = [];
    const railsX = [];
    const railsZ = [];
    const fx = yard.halfX + 0.25;
    const fz = yard.halfZ + 0.25;
    for (let x = -fx; x <= fx + 0.01; x += fx / 7) for (const z of [-fz, fz]) posts.push({ x, y: 0.5, z });
    for (let z = -fz; z <= fz + 0.01; z += fz / 6) for (const x of [-fx, fx]) posts.push({ x, y: 0.5, z });
    for (const y of [0.45, 0.82]) {
      for (const z of [-fz, fz]) railsX.push({ x: 0, y, z });
      for (const x of [-fx, fx]) railsZ.push({ x, y, z: 0 });
    }
    const white = lambert('#fbf6e9');
    addInstances(scene, new THREE.BoxGeometry(0.2, 1.1, 0.2), white, posts);
    addInstances(scene, new THREE.BoxGeometry(fx * 2, 0.13, 0.09), white, railsX);
    addInstances(scene, new THREE.BoxGeometry(0.09, 0.13, fz * 2), white, railsZ);

    // りんごの木: 手前(カメラ側)は視界をふさぐので空けておく
    const spots = [];
    for (let x = -22; x <= 22; x += 4.4) spots.push({ x: x + rand(-0.5, 0.5), z: -14 + rand(-0.8, 0.8), s: rand(0.8, 1) });
    for (const side of [-1, 1]) {
      for (let z = -9; z <= 7; z += 4.2) spots.push({ x: side * (14.5 + rand(0, 1)), z, s: rand(0.85, 1.1) });
      for (let z = -22; z <= 4; z += 5) spots.push({ x: side * (21 + rand(0, 2)), z, s: rand(0.9, 1.2) });
    }
    buildLeafyTrees(scene, trees, spots);

    const tufts = [];
    for (let i = 0; i < 260; i++) {
      const x = rand(-30, 30);
      const z = rand(-28, 14);
      if (Math.abs(x) > yard.halfX + 1 || Math.abs(z) > yard.halfZ + 1) tufts.push({ x, y: -0.02, z, sx: rand(0.8, 1.6), ry: rand(0, 3), color: ground.tufts[i % ground.tufts.length] });
    }
    addInstances(scene, new THREE.ConeGeometry(0.13, 0.36, 5), lambert('#ffffff'), tufts, false);
  }

  /** 選果テーブル: ベルトと読み取り画面 */
  #buildTable({ x, z, halfX, halfZ }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this.scene.add(g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(0.14, 0.72, 0.14), METAL, sx * (halfX - 0.15), 0.36, sz * (halfZ - 0.15));
    add(g, new THREE.BoxGeometry(halfX * 2, 0.16, halfZ * 2), METAL, 0, 0.78, 0);
    add(g, new THREE.BoxGeometry(halfX * 2 - 0.2, 0.05, halfZ * 2 - 0.45), DARK, 0, 0.87, 0);
    for (let i = -3; i <= 3; i++) add(g, new THREE.BoxGeometry(0.05, 0.02, halfZ * 2 - 0.5), METAL, i * 0.5, 0.9, 0, false);
    add(g, new THREE.BoxGeometry(0.1, 0.5, 0.1), METAL, 0, 1.1, -halfZ + 0.12);
    add(g, new THREE.BoxGeometry(1.1, 0.6, 0.08), DARK, 0, 1.55, -halfZ + 0.12);
    // 画面の棒グラフ
    [0.14, 0.26, 0.2, 0.36].forEach((h, i) => add(g, new THREE.BoxGeometry(0.13, h, 0.02), SCREEN, -0.33 + i * 0.22, 1.33 + h / 2, -halfZ + 0.18, false));
  }

  #buildCrates({ x, z, halfX }) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this.scene.add(g);
    const size = halfX * 2;
    const box = new THREE.BoxGeometry(size - 0.1, 0.6, size - 0.1);
    const edge = new THREE.BoxGeometry(size, 0.1, size);
    for (const level of [0, 1]) {
      add(g, box, WOOD, 0, 0.32 + level * 0.64, 0);
      add(g, edge, WOOD_DARK, 0, 0.6 + level * 0.64, 0);
    }
  }

  #buildBin(def) {
    const { halfX, halfZ, height } = binSize;
    const object = new THREE.Group();
    object.position.set(def.x, 0, def.z);
    this.scene.add(object);

    // 上の開いた箱
    const wall = lambert(def.color);
    add(object, new THREE.BoxGeometry(halfX * 2, 0.15, halfZ * 2), wall, 0, 0.1, 0);
    for (const s of [-1, 1]) {
      add(object, new THREE.BoxGeometry(halfX * 2, height, 0.14), wall, 0, height / 2, s * (halfZ - 0.07));
      add(object, new THREE.BoxGeometry(0.14, height, halfZ * 2), wall, s * (halfX - 0.07), height / 2, 0);
    }
    // ガイドで光る枠
    const frameColor = new THREE.Color(def.color).lerp(new THREE.Color('#ffffff'), 0.35);
    const glowColor = new THREE.Color('#fff27a');
    const frame = new THREE.MeshLambertMaterial({ color: frameColor, emissive: glowColor, emissiveIntensity: 0 });
    for (const s of [-1, 1]) {
      add(object, new THREE.BoxGeometry(halfX * 2 + 0.12, 0.16, 0.24), frame, 0, height, s * (halfZ - 0.07));
      add(object, new THREE.BoxGeometry(0.24, 0.16, halfZ * 2 + 0.12), frame, s * (halfX - 0.07), height, 0);
      for (const t of [-1, 1]) add(object, new THREE.BoxGeometry(0.2, height, 0.2), frame, s * halfX, height / 2, t * halfZ);
    }

    // 入れる作物の看板
    for (const s of [-1, 1]) add(object, new THREE.BoxGeometry(0.1, 1.5, 0.1), WOOD_DARK, s * 1.0, height + 0.6, -halfZ + 0.05);
    add(object, new THREE.BoxGeometry(2.3, 1.25, 0.1), lambert('#fffdf3'), 0, 2.25, -halfZ + 0.05);
    add(object, new THREE.BoxGeometry(2.5, 0.14, 0.14), wall, 0, 2.92, -halfZ + 0.05);
    const icon = createItem(def.icon);
    icon.position.set(0, 2.25, -halfZ + 0.5);
    icon.scale.setScalar(0.95);
    object.add(icon);

    // 足元の光と矢印
    const halo = add(object, new THREE.BoxGeometry(halfX * 2 + 1.3, 0.02, halfZ * 2 + 1.3), new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, depthWrite: false }), 0, 0.03, 0, false);
    const arrow = add(object, new THREE.ConeGeometry(0.34, 0.6, 4), glow('#ffd92e', 0.7), 0, 3.35, 0, false);
    arrow.rotation.x = Math.PI;

    const ball = new THREE.SphereGeometry(0.33, 14, 10);
    const contents = Array.from({ length: 15 }, (_, i) => add(
      object, ball, glow('#ffffff', 0.2), ((i % 5) - 2) * 0.6 + rand(-0.06, 0.06), 0.6 + Math.floor(i / 15) * 0.3 + rand(0, 0.25), (Math.floor(i / 5) - 1) * 0.62,
    ));

    return { ...def, object, frame, frameColor, glowColor, halo, arrow, icon, contents, box: { x: def.x, z: def.z, halfX, halfZ }, count: 0, guide: 0, bounce: 0 };
  }
}
