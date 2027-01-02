import * as THREE from 'three';
import { HARVEST } from '../config.js';
import { rand } from '../primitives.js';
import { distanceToBox, resolveCollisions } from './collision.js';
import { SORTING } from './config.js';
import { PathFinder } from './path.js';
import { RobotDock, RobotModel } from './robotModel.js';

const { robot: R } = SORTING;
const { damp } = THREE.MathUtils;
const SCAN_COLOR = '#5cf0ff';
const REACH = 1.25; // アームを伸ばして届く距離
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * 自動選果ロボ。プレイヤーの正解でゲージがたまると出動し、時間が来るまで働いて充電台へ帰る。
 *   charge()                 正解1個分を充電する
 *   update(dt, situation)    situation: { state, list, walker, held, wanted }
 * phase: 'rest' 待機 → 'seek' 作物へ → 'scan' 識別 → 'grab' つかむ → 'carry' 運ぶ → 'drop' 入れる
 * 作物を受け取るときと入れるときは take(item) / deliver(item, bin) を呼ぶ。得点の計算は game.js がする。
 */
export class SortingRobot {
  constructor({ world, audio, take, deliver }) {
    Object.assign(this, { world, audio, take, deliver });
    this.model = new RobotModel();
    this.object = this.model.object;
    this.dock = new RobotDock(R.dock, R.chargeCount);
    world.scene.add(this.object, this.dock.object);
    this.path = new PathFinder(world.colliders, R.radius, SORTING.yard);
    this.velocity = new THREE.Vector3();
    this.reset();
  }

  get position() {
    return this.object.position;
  }

  get working() {
    return this.phase !== 'rest';
  }

  reset() {
    if (this.cargo) this.object.remove(this.cargo.object);
    Object.assign(this, { charged: 0, timeLeft: 0, count: 0, time: 0, heading: 0, target: null, skipped: null, cargo: null, bin: null, note: 0 });
    this.velocity.set(0, 0, 0);
    this.#companionSpot(SORTING.start, this.position);
    this.#enter('rest');
    this.model.label.set('');
    this.model.setColor(SCAN_COLOR);
    this.dock.show(0);
  }

  charge() {
    if (++this.charged >= R.chargeCount) {
      this.charged = 0;
      this.timeLeft += R.workTime;
      this.audio.playSe('sortRobotGo');
      if (!this.working) {
        this.#say('出動!', '#0f7f86', '#ffffff');
        this.#enter('seek');
      }
    }
    this.dock.show(this.charged);
  }

  update(dt, situation) {
    const { state, walker } = situation;
    this.time += dt;
    this.phaseTime += dt;
    const before = this.position.clone();
    let goal = null;
    let face = null; // 止まっているときに向く相手
    if (state === 'playing') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      [goal, face] = this.#work(dt, situation);
    } else {
      // タイトルと終了時は、ファムロボくんの隣に並ぶ
      goal = this.#companionSpot(walker.position, new THREE.Vector3());
      this.model.scan(null);
      this.model.label.set('');
    }
    this.#drive(dt, goal, face, walker.position);
    this.#animate(dt, flat(before, this.position));
  }

  #enter(phase) {
    this.phase = phase;
    this.phaseTime = 0;
    if (phase !== 'scan') this.model.scan(null);
  }

  /** 頭の上に少しの間だけ出す言葉 */
  #say(text, background, color) {
    this.model.label.set(text, background, color);
    this.note = 0.9;
  }

  #companionSpot({ x, z }, out) {
    const limit = SORTING.yard.halfX - 1;
    const [side, back] = window.innerWidth > window.innerHeight ? [2.1, 0.6] : [1.5, 1.15]; // 縦長の画面では近くに
    out.set(x + side > limit ? x - side : x + side, 0, z - back);
    resolveCollisions(out, R.radius, this.world.colliders, SORTING.yard);
    return out;
  }

  /** 今の段階の仕事を進め、[行き先, 向く相手] を返す */
  #work(dt, situation) {
    this.note = Math.max(0, this.note - dt);
    if (this.note === 0 && !['scan', 'grab', 'carry'].includes(this.phase)) this.model.label.set('');
    switch (this.phase) {
      case 'seek': return this.#seek(situation);
      case 'scan': return this.#scan(situation);
      case 'grab': return this.#grab();
      case 'carry': return this.#carry();
      case 'drop': return this.#drop();
      default: return [R.dock, null];
    }
  }

  /** レアはプレイヤーのお楽しみ。プレイヤーが取ろうとしている作物もゆずる */
  #mayTake(item, { list, walker, held, wanted }) {
    if (!list.includes(item) || HARVEST[item.kind].rare) return false;
    return Boolean(held) || (item !== wanted && flat(item.object.position, walker.position) > R.yieldRange);
  }

  #seek(situation) {
    if (this.timeLeft <= 0) {
      this.target = null;
      this.model.setColor(SCAN_COLOR);
      this.#enter('rest');
      return [R.dock, null];
    }
    if (this.target && this.phaseTime > 5) {
      // 道をふさがれてたどり着けないときは、別の作物にする
      this.skipped = this.target;
      this.target = null;
    }
    if (!this.target || !this.#mayTake(this.target, situation)) {
      this.target = situation.list
        .filter((item) => item !== this.skipped && this.#mayTake(item, situation))
        .sort((a, b) => flat(a.object.position, this.position) - flat(b.object.position, this.position))[0] ?? null;
      this.skipped = null;
      this.phaseTime = 0;
    }
    if (!this.target) return [null, null];
    const at = this.target.object.position;
    if (flat(at, this.position) > REACH || this.target.age < 1) return [at, at];
    this.accuracy = rand(95, 99.9);
    this.identified = false;
    this.note = 0;
    this.audio.playSe('sortRobotScan');
    this.#enter('scan');
    return [null, at];
  }

  #scan(situation) {
    const { target, model } = this;
    if (!this.#mayTake(target, situation)) {
      this.target = null;
      model.label.set('');
      model.setColor(SCAN_COLOR);
      this.#enter('seek');
      return [null, null];
    }
    const at = target.object.position;
    this.object.updateMatrixWorld();
    model.scan(this.object.worldToLocal(at.clone()), this.phaseTime * 11);
    if (this.phaseTime < R.scanTime) model.label.set('スキャン中…');
    else if (!this.identified) {
      this.identified = true;
      this.bin = this.world.bins.find((b) => b.kind === target.kind);
      model.setColor(this.bin.color);
      model.label.set(`${HARVEST[target.kind].name} ${Math.floor(this.accuracy)}%`, this.bin.color, '#ffffff');
      this.audio.playSe('sortRobotFound');
    }
    if (this.phaseTime > R.scanTime + R.showTime) {
      this.take(target);
      this.cargo = target;
      this.target = null;
      this.object.worldToLocal(at);
      target.object.scale.setScalar(1);
      this.object.add(target.object);
      this.from = at.clone();
      this.#enter('grab');
    }
    return [null, this.cargo ? null : at];
  }

  #grab() {
    // 前半で手を下ろしてつかみ、後半で荷台へ載せる
    const t = THREE.MathUtils.clamp((this.phaseTime / R.grabTime - 0.35) / 0.65, 0, 1);
    const { position } = this.cargo.object;
    position.lerpVectors(this.from, RobotModel.TRAY, t);
    position.y += Math.sin(t * Math.PI) * 0.45;
    if (t >= 1) this.#enter('carry');
    return [null, null];
  }

  #carry() {
    const { box, front } = this.bin;
    const gap = SORTING.binSize.halfZ + 1.25;
    const goal = { x: box.x + front.x * gap, z: box.z + front.z * gap };
    const near = distanceToBox(this.position, box);
    // ふさがれて進めないときは、少し遠くから入れる
    if (near < 1.35 || (this.phaseTime > 4 && near < 3)) {
      this.#enter('drop');
      return [null, box];
    }
    return [goal, null];
  }

  #drop() {
    if (this.cargo && this.phaseTime > R.dropTime * 0.6) {
      const { kind } = this.cargo;
      this.deliver(this.cargo, this.bin); // 作物はここでロボットから離れる
      this.cargo = null;
      this.count++;
      this.#say(`+${HARVEST[kind].score}`, this.bin.color, '#ffffff');
      this.model.setColor(SCAN_COLOR);
    } else if (this.cargo) {
      this.cargo.object.position.lerpVectors(RobotModel.TRAY, new THREE.Vector3(0, 1.65, 0.95), Math.min(1, this.phaseTime / (R.dropTime * 0.6)));
    }
    if (this.phaseTime > R.dropTime) this.#enter('seek');
    return [null, this.bin.box];
  }

  #drive(dt, goal, face, player) {
    const { position, velocity } = this;
    const want = new THREE.Vector3();
    if (goal) {
      const next = this.path.next(position, goal);
      want.set(next.x - position.x, 0, next.z - position.z);
      const d = want.length();
      const speed = next === goal ? Math.min(R.speed, d * 5) : R.speed;
      if (d > 0.05) want.multiplyScalar(speed / d);
      else want.set(0, 0, 0);
    }
    velocity.x = damp(velocity.x, want.x, 9, dt);
    velocity.z = damp(velocity.z, want.z, 9, dt);
    position.addScaledVector(velocity, dt);

    // いつもロボットのほうがよける。真正面で押し合わないよう、横へも逃げる
    const dx = position.x - player.x;
    const dz = position.z - player.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d < R.keepAway) {
      const push = (R.keepAway - d) * (1 - Math.exp(-14 * dt));
      position.x += ((dx - dz * 0.6) / d) * push;
      position.z += ((dz + dx * 0.6) / d) * push;
    }
    resolveCollisions(position, R.radius, this.world.colliders, SORTING.yard);

    let angle = null;
    if (Math.hypot(want.x, want.z) > 0.7) angle = Math.atan2(want.x, want.z);
    else if (face) angle = Math.atan2(face.x - position.x, face.z - position.z);
    else if (!this.working) angle = 0; // 待機中は手前を向く
    if (angle === null) return;
    const diff = Math.atan2(Math.sin(angle - this.heading), Math.cos(angle - this.heading));
    this.heading += diff * (1 - Math.exp(-R.turnRate * dt));
  }

  #animate(dt, moved) {
    this.object.rotation.y = this.heading;
    let hand = RobotModel.STOWED;
    let grip = 0;
    if (this.cargo) {
      hand = this.cargo.object.position.clone();
      hand.y += 0.42;
      grip = this.phase === 'grab' && this.phaseTime < R.grabTime * 0.3 ? 0 : 1;
    }
    this.model.update(dt, { hand, grip, roll: moved, time: this.time });
  }
}
