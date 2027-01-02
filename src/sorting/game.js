import * as THREE from 'three';
import { HARVEST } from '../config.js';
import { createItem } from '../items.js';
import { pick, rand } from '../primitives.js';
import { SORTING } from './config.js';
import { distanceToBox } from './collision.js';
import { SortingRobot } from './robot.js';

const ITEM_Y = 0.62;

/** 選果モードのルール。state: 'idle' → 'playing' → 'over' */
export class SortingGame {
  constructor({ world, walker, effects, audio, ui, onFinish }) {
    Object.assign(this, { world, walker, effects, audio, ui, onFinish });
    this.items = new THREE.Group();
    world.scene.add(this.items);
    // 「持つ」の対象を示す輪
    this.marker = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.07, 8, 32).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#12b5c9' }),
    );
    world.scene.add(this.marker);
    this.robot = new SortingRobot({
      world,
      audio,
      take: (item) => this.#take(item),
      deliver: (item, bin) => this.#robotDeliver(item, bin),
    });
    this.reset();
  }

  reset() {
    this.state = 'idle';
    this.time = SORTING.duration;
    this.stateTime = 0;
    Object.assign(this, { score: 0, combo: 0, maxCombo: 0, correct: 0, wrong: 0, spawnTime: 0, clock: 0 });
    this.held = null;
    this.flying = [];
    this.list = []; // 床にある作物
    this.bag = []; // これから出す1組の残り
    this.rareAt = SORTING.rare.at.map(([from, to]) => rand(from, to));
    this.items.clear();
    this.walker.hands.clear();
    this.walker.reset();
    this.robot.reset();
    this.world.reset();
    this.effects.reset();
    this.marker.visible = false;
    while (this.list.length < SORTING.maxItems) this.#spawn(this.#nextKind(), true);
    // タイトル画面では、カメラの目の前にある作物を隠す
    this.list.forEach(({ object }) => { object.visible = object.position.z < 1; });
  }

  start() {
    this.reset();
    this.state = 'playing';
    this.list.forEach(({ object }) => { object.visible = true; });
    this.#updateHud();
  }

  /** 「持つ / 入れる / 置く」 */
  action() {
    if (this.state !== 'playing') return;
    if (!this.held) {
      const item = this.#nearestItem();
      if (item) this.#hold(item);
      return;
    }
    const bin = this.#nearestBin();
    if (!bin) this.#putDown();
    else if (bin.kind === this.held.kind) this.#succeed(bin);
    else this.#fail(bin);
  }

  update(dt, input) {
    this.stateTime += dt;
    this.clock += dt;
    const playing = this.state === 'playing';
    this.walker.update(dt, playing ? input : { x: 0, z: 0 }, {
      colliders: this.world.colliders,
      holding: Boolean(this.held),
      mood: playing ? 'walk' : this.state === 'idle' ? 'wave' : 'cheer',
    });

    if (playing) {
      const before = Math.ceil(this.time);
      this.time = Math.max(0, this.time - dt);
      const now = Math.ceil(this.time);
      if (now !== before && now > 0 && now <= 5) this.audio.playSe('sortTick');
      this.spawnTime -= dt;
      if (this.spawnTime <= 0 && this.list.filter(({ kind }) => kind !== SORTING.rare.kind).length < SORTING.maxItems) {
        this.#spawn(this.#nextKind());
        this.spawnTime = SORTING.spawnInterval;
      }
      if (SORTING.duration - this.time >= this.rareAt[0]) {
        this.rareAt.shift();
        this.#spawn(SORTING.rare.kind);
      }
      if (this.time <= 0) this.#finish();
    } else if (this.state === 'over' && !this.finished && this.stateTime > 1.4) {
      this.finished = true;
      this.onFinish({ score: this.score, correct: this.correct, wrong: this.wrong, maxCombo: this.maxCombo, robotCount: this.robot.count });
    }

    this.#animateItems(dt);
    this.effects.update(dt);
    const target = this.state === 'playing' && !this.held ? this.#nearestItem() : null;
    this.robot.update(dt, { state: this.state, list: this.list, walker: this.walker, held: this.held, wanted: target });
    this.marker.visible = Boolean(target);
    if (target) {
      this.marker.position.set(target.object.position.x, 0.08, target.object.position.z);
      this.marker.scale.setScalar(1 + Math.sin(this.clock * 8) * 0.07);
    }
    if (this.state === 'playing') this.#updateHud();
  }

  /** 正しいコンテナほど近づくと強く光る */
  get guides() {
    return this.world.bins.map((bin) => {
      if (!this.held || this.state !== 'playing' || bin.kind !== this.held.kind) return 0;
      const d = distanceToBox(this.walker.position, bin.box);
      return d > SORTING.guideRange ? 0 : 0.45 + 0.55 * (1 - d / SORTING.guideRange);
    });
  }

  /** 床から取り上げる */
  #take(item) {
    this.list.splice(this.list.indexOf(item), 1);
    this.spawnTime = SORTING.spawnInterval;
  }

  #hold(item) {
    this.#take(item);
    this.held = item;
    item.object.position.set(0, 0, 0);
    item.object.scale.setScalar(1);
    this.walker.hands.add(item.object);
    this.audio.playSe('sortHold');
  }

  /** 手から離し、to まで放り投げる */
  #throw(to, height, onLand) {
    const item = this.held;
    this.held = null;
    this.#toss(item, to, height, onLand);
  }

  #toss(item, to, height, onLand) {
    const from = item.object.getWorldPosition(new THREE.Vector3());
    this.items.add(item.object);
    item.object.position.copy(from);
    this.flying.push({ item, from, to, height, t: 0, onLand });
  }

  #putDown() {
    const { position, heading } = this.walker;
    const spot = this.#freeSpot(position.x + Math.sin(heading) * 1.1, position.z + Math.cos(heading) * 1.1);
    this.#throw(spot, 0.3, (item) => this.list.push(item));
    this.audio.playSe('sortPut');
  }

  #succeed(bin) {
    const { kind } = this.held;
    const info = HARVEST[kind];
    this.combo++;
    this.correct++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const bonus = (Math.min(this.combo, SORTING.comboMax) - 1) * SORTING.comboBonus;
    this.score += info.score + bonus;

    this.#throw(new THREE.Vector3(bin.box.x, 0.9, bin.box.z), 1.2, (item) => {
      const at = this.#store(item, bin);
      if (info.rare) this.effects.jackpot(at, ['#ffd02e', '#fff2a8', '#ffffff', '#ff9a2e'], 0);
      else this.effects.burst(at, [info.color, '#ffd84d', '#ffffff'], 18, 4.5);
    });
    this.audio.playSe('sortCorrect', { combo: this.combo - 1 });
    if (info.rare) this.audio.playSe('rare');
    this.ui.toast(`+${info.score + bonus}${this.combo > 1 ? ` ${this.combo}コンボ!` : ''}`, bin.color);
    this.robot.charge();
  }

  /** 自動選果ロボの分は基本点だけ。コンボは増えも切れもしない */
  #robotDeliver(item, bin) {
    const { color, score } = HARVEST[item.kind];
    this.score += score;
    this.#toss(item, new THREE.Vector3(bin.box.x, 0.9, bin.box.z), 0.9, () => {
      this.effects.burst(this.#store(item, bin), [color, '#5cf0ff', '#ffffff'], 10, 3.5);
    });
    this.audio.playSe('sortRobotDone');
  }

  /** コンテナの中身にする。戻り値は粒を出す位置 */
  #store(item, bin) {
    this.items.remove(item.object);
    this.world.fill(bin, item.kind);
    return new THREE.Vector3(bin.box.x, 1.5, bin.box.z);
  }

  #fail(bin) {
    this.combo = 0;
    this.wrong++;
    // コンテナにはね返されて、手前の床へ落ちる
    const out = SORTING.binSize.halfZ + 2.6;
    const spot = this.#freeSpot(
      bin.box.x + (bin.front.x ? bin.front.x * out : rand(-1, 1)),
      bin.box.z + (bin.front.z ? bin.front.z * out : rand(-1, 1)),
    );
    this.#throw(spot, 2.2, (item) => this.list.push(item));
    this.audio.playSe('sortWrong');
    this.ui.toast('ちがうコンテナだよ!', '#5b6b73');
  }

  #finish() {
    this.state = 'over';
    this.stateTime = 0;
    this.finished = false;
    if (this.held) this.#putDown();
    this.audio.stopBgm(0.1);
    this.audio.playSe('sortWhistle');
    this.#updateHud();
  }

  #nearestItem() {
    const { position, heading } = this.walker;
    let best = null;
    let bestScore = Infinity;
    for (const item of this.list) {
      const dx = item.object.position.x - position.x;
      const dz = item.object.position.z - position.z;
      const d = Math.hypot(dx, dz);
      if (d > SORTING.pickRange) continue;
      // 同じくらいの距離なら、向いている方を優先する
      const score = d - 0.5 * ((dx * Math.sin(heading) + dz * Math.cos(heading)) / (d || 1));
      if (score < bestScore) { best = item; bestScore = score; }
    }
    return best;
  }

  #nearestBin() {
    const near = this.world.bins
      .map((bin) => ({ bin, d: distanceToBox(this.walker.position, bin.box) }))
      .sort((a, b) => a.d - b.d)[0];
    return near.d <= SORTING.dropRange ? near.bin : null;
  }

  /** (x, z) の近くで、置物にも他の作物にも重ならない床の位置 */
  #freeSpot(x, z) {
    const limitX = SORTING.yard.halfX - 1;
    const limitZ = SORTING.yard.halfZ - 1;
    const spot = new THREE.Vector3();
    for (let i = 0; i < 40; i++) {
      const spread = i * 0.12;
      spot.set(
        THREE.MathUtils.clamp(x + rand(-spread, spread), -limitX, limitX), ITEM_Y,
        THREE.MathUtils.clamp(z + rand(-spread, spread), -limitZ, limitZ),
      );
      if (this.#isFree(spot, i < 25 ? 1.1 : 0)) break;
    }
    return spot;
  }

  #isFree(spot, gap) {
    const { dock } = SORTING.robot;
    return this.world.colliders.every((box) => distanceToBox(spot, box) > 0.85)
      && Math.hypot(dock.x - spot.x, dock.z - spot.z) > 1.7
      && this.list.every(({ object }) => Math.hypot(object.position.x - spot.x, object.position.z - spot.z) > gap);
  }

  /** 1種類ずつの組から、残っているものを1つ選ぶ */
  #nextKind() {
    if (!this.bag.length) this.bag = [...SORTING.items];
    const kind = pick(this.bag);
    this.bag.splice(this.bag.indexOf(kind), 1);
    return kind;
  }

  #spawn(kind, instant = false) {
    const { halfX, halfZ } = SORTING.yard;
    const p = this.walker.position;
    let spot;
    for (let i = 0; i < 30; i++) {
      // コンテナの前は通路として空けておく
      spot = this.#freeSpot(rand(1.2 - halfX, halfX - 1.2), rand(-3.6, halfZ - 1.2));
      if (Math.hypot(spot.x - p.x, spot.z - p.z) > 2.2) break;
    }
    const object = createItem(kind);
    object.position.copy(spot);
    this.items.add(object);
    this.list.push({ kind, object, age: instant ? 1 : 0 });
  }

  #animateItems(dt) {
    for (const item of this.list) {
      // 出現: 上からポトンと落ちてくる
      item.age = Math.min(1, item.age + dt * 2.2);
      const { object } = item;
      object.position.y = ITEM_Y + (1 - item.age) ** 2 * 5 + Math.sin(this.clock * 3 + object.position.x) * 0.08;
      object.scale.setScalar(0.4 + item.age * 0.6);
      object.rotation.y += dt * 1.2;
    }
    for (const f of this.flying) {
      f.t = Math.min(1, f.t + dt / 0.38);
      const { position } = f.item.object;
      position.lerpVectors(f.from, f.to, f.t);
      position.y += Math.sin(f.t * Math.PI) * f.height;
      f.item.object.rotation.y += dt * 9;
      if (f.t >= 1) f.onLand(f.item);
    }
    this.flying = this.flying.filter((f) => f.t < 1);
  }

  #updateHud() {
    this.ui.updateHud({
      time: this.time,
      score: this.score,
      combo: this.combo,
      held: this.held?.kind ?? null,
      position: this.walker.position,
      robot: this.robot,
      action: !this.held ? '持つ' : this.#nearestBin() ? '入れる' : '置く',
    });
  }
}
