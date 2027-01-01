import * as THREE from 'three';
import { CONFIG, HARVEST } from './config.js';

const PLAYER_HALF_X = 0.28;
const PLAYER_HALF_Z = 0.25;
const JUMP_MARGIN = 0.15; // 見た目より少しだけ甘い判定にする
const SNOW_PUFF = ['#ffffff', '#e4effa', '#c9dcf0'];
const CLEAR_RUN = 13; // ゴール後に走り抜ける距離

/** state: 'title' → 'playing' → 'clear' | 'over' */
export class Game {
  constructor({ player, course, drone, effects, ui, audio, stage }) {
    Object.assign(this, { player, course, drone, effects, ui, audio });
    this.state = 'title';
    this.chest = new THREE.Vector3();
    this.setStage(stage);
  }

  /** タイトル画面に戻し、ステージを差し替える */
  setStage(stage) {
    this.stage = stage;
    this.state = 'title';
    this.#resetStats();
    this.player.slide = stage.slide;
    this.player.reset('idle');
    this.drone.reset();
    this.effects.reset();
    this.course.setStage(stage);
    this.audio.playBgm(stage.bgm);
  }

  #resetStats() {
    this.score = 0;
    this.harvest = Object.fromEntries(Object.keys(HARVEST).map((kind) => [kind, 0]));
    this.charge = 0; // ドローン出動までに自力で集めた数
    this.puffTime = 0;
    this.droneTime = 0;
    this.stateTime = 0;
    this.speed = this.stage.speed[0];
    this.resultShown = false;
  }

  /** 集めたものの合計 */
  get total() {
    return Object.values(this.harvest).reduce((a, b) => a + b, 0);
  }

  get distance() {
    return -this.player.position.z;
  }

  get cameraMode() {
    const cheering = this.state === 'clear' && this.player.pose === 'cheer';
    return this.state === 'title' || cheering ? 'front' : 'chase';
  }

  start() {
    this.#resetStats();
    this.player.reset('run');
    this.drone.reset();
    this.effects.reset();
    this.course.regenerate();
    this.state = 'playing';
    this.audio.playBgm(this.stage.bgm);
    this.ui.show('playing');
    this.#updateHud();
  }

  moveLane(direction) {
    if (this.state !== 'playing') return;
    const before = this.player.lane;
    this.player.moveLane(direction);
    if (this.player.lane !== before) this.audio.playSe('lane');
  }

  jump() {
    if (this.state === 'playing') this.player.jump();
  }

  update(dt) {
    this.stateTime += dt;
    if (this.state === 'playing') {
      const t = Math.min(this.distance / this.stage.goalDistance, 1);
      this.speed = THREE.MathUtils.lerp(...this.stage.speed, t);
    }

    const wasGrounded = this.player.grounded;
    this.player.update(dt, this.speed);
    if (wasGrounded && !this.player.grounded) this.audio.playSe('jump');
    this.chest.copy(this.player.position).y += 0.9;

    if (this.state === 'playing') {
      this.droneTime = Math.max(0, this.droneTime - dt);
      this.#updatePickups(dt);
      if (this.stage.theme.snowy) this.#updateSnowPuff(dt);
      if (this.#hitObstacle()) this.#gameOver();
      else if (this.distance >= this.stage.goalDistance) this.#clear();
      this.#updateHud();
    } else if (this.state === 'clear') {
      this.#updateClear();
    } else if (this.state === 'over' && this.stateTime > 0.8) {
      this.#showResult();
    }

    this.course.update(dt, this.player.position.z);
    this.drone.update(dt, this.droneTime > 0, this.player.position);
    this.effects.update(dt);
  }

  /** 横に滑っている間、足元から小さな雪煙を出す */
  #updateSnowPuff(dt) {
    const { position, velocityX, grounded } = this.player;
    this.puffTime -= dt;
    if (!grounded || Math.abs(velocityX) < 1.5 || this.puffTime > 0) return;
    this.puffTime = 0.03;
    this.foot ??= new THREE.Vector3();
    this.foot.set(position.x - Math.sign(velocityX) * 0.25, 0.1, position.z + 0.1);
    this.effects.burst(this.foot, SNOW_PUFF, 3, 1.5, this.speed * 0.75);
  }

  #updatePickups(dt) {
    const { chest } = this;
    const droneActive = this.droneTime > 0;
    for (const item of this.course.pickups) {
      if (item.taken) continue;
      const p = item.object.position;
      const ahead = chest.z - p.z;
      if (droneActive && item.kind !== 'drone' && ahead < CONFIG.droneRange && ahead > -2) item.attracted = true;

      let hit;
      if (item.attracted) {
        // ドローンに引き寄せられてファムロボくんへ飛んでくる
        const step = (this.speed + 16) * dt;
        const d = p.distanceTo(chest);
        hit = d < step + 0.6;
        if (!hit) p.lerp(chest, step / d);
      } else {
        hit = Math.abs(ahead) < 0.9 && Math.abs(chest.x - p.x) < 0.95 && Math.abs(chest.y - p.y) < 1.15;
      }
      if (hit) this.#collect(item);
    }
  }

  #collect(item) {
    this.course.take(item);
    const { position } = item.object;
    if (item.kind === 'drone') {
      this.effects.burst(position, ['#4fc3ff', '#a8f4ff', '#ffffff'], 24, 4, this.speed);
      this.#startDrone();
      return;
    }

    const info = HARVEST[item.kind];
    this.harvest[item.kind]++;
    this.score += info.score;
    this.audio.playSe(info.rare ? 'rare' : 'pickup');
    if (info.rare) this.effects.jackpot(position, ['#ffd02e', '#fff2a8', '#ffffff', '#ff9a2e'], this.speed);
    else this.effects.burst(position, [info.color, '#ffd84d', '#ffffff'], 10, 4, this.speed);

    this.player.fillBasket(this.total, info.color);
    if (item.kind !== 'apple') this.ui.announce(info);
    // ドローンが集めた分は数えない(永久に続いてしまうため)
    if (CONFIG.enableAutoDrone && !item.attracted && ++this.charge >= CONFIG.droneCharge) this.#startDrone();
  }

  #startDrone() {
    this.charge = 0;
    this.droneTime = CONFIG.droneDuration;
    this.audio.playSe('drone');
  }

  #hitObstacle() {
    const { x, y, z } = this.player.position;
    return this.course.obstacles.some(
      (o) =>
        Math.abs(z - o.z) < o.halfZ + PLAYER_HALF_Z &&
        Math.abs(x - o.x) < o.halfX + PLAYER_HALF_X &&
        y < o.height - JUMP_MARGIN,
    );
  }

  #gameOver() {
    this.state = 'over';
    this.stateTime = 0;
    this.droneTime = 0;
    this.player.setPose('crash');
    this.audio.stopBgm(0.05);
    this.audio.playSe('fail');
    this.effects.burst(this.chest, ['#ffd84d', '#ffffff', '#c98a48'], 26, 5);
  }

  #clear() {
    this.state = 'clear';
    this.stateTime = 0;
    this.droneTime = 0;
    this.score += CONFIG.clearBonus;
    this.audio.stopBgm();
    this.audio.playSe('clear');
    this.nextConfetti = 0;
  }

  #updateClear() {
    const left = this.stage.goalDistance + CLEAR_RUN - this.distance;
    if (this.player.pose === 'run') {
      this.speed = Math.max(4, Math.min(this.speed, left * 2.2));
      if (left <= 0) this.player.setPose('cheer');
    } else if (this.player.time > 0.8) {
      this.#showResult();
    }
    // 紙吹雪
    if (this.stateTime > this.nextConfetti) {
      this.nextConfetti = this.stateTime + 0.4;
      const at = this.chest.clone();
      at.x += (Math.random() - 0.5) * 6;
      at.y += 2;
      at.z -= 2;
      this.effects.burst(at, ['#ff5a4d', '#ffd84d', '#4fc3ff', '#7ddb5a'], 22, 4);
    }
  }

  #showResult() {
    if (this.resultShown) return;
    this.resultShown = true;
    this.ui.showResult({ stage: this.stage, cleared: this.state === 'clear', score: this.score, harvest: this.harvest, total: this.total, distance: this.distance });
  }

  #updateHud() {
    this.ui.updateHud({
      score: this.score,
      featured: this.harvest[this.stage.featured],
      goal: this.stage.goalDistance,
      total: this.total,
      distance: this.distance,
      droneTime: this.droneTime,
      charge: this.charge,
    });
  }
}
