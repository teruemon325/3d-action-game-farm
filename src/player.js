import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from './config.js';
import { add, damp, glow, lambert } from './primitives.js';

const WHITE = lambert('#fbfdff');
const BLACK = lambert('#10171f');
const BLUE = lambert('#2f6fd0');
const GREEN = lambert('#2f9e4f');
const LEAF = lambert('#4fc45a', { side: THREE.DoubleSide });
const STRAW = lambert('#ffd23f');
const WICKER = lambert('#a86b32', { side: THREE.DoubleSide });
const CYAN = new THREE.MeshBasicMaterial({ color: '#5cf0ff' });

const FACE_CAMERA = 0; // モデルの正面は +Z(カメラ側)
const FACE_FORWARD = Math.PI;

export class Player {
  constructor() {
    this.slide = null; // レーン移動の滑り(config.js の STAGES 参照)
    this.object = new THREE.Group(); // 位置
    this.tilt = new THREE.Group(); // 傾き
    this.model = new THREE.Group(); // 向き
    this.object.add(this.tilt);
    this.tilt.add(this.model);
    this.#build();
    this.reset('idle');
  }

  get position() {
    return this.object.position;
  }

  /** pose: 'idle' | 'run' | 'crash' | 'cheer' */
  reset(pose) {
    this.pose = pose;
    this.lane = 1;
    this.velocityX = 0;
    this.velocityY = 0;
    this.grounded = true;
    this.jumpBuffer = 0;
    this.time = 0;
    this.squash = 0;
    this.position.set(0, 0, 0);
    this.tilt.rotation.set(0, 0, 0);
    if (pose === 'idle') this.model.rotation.y = FACE_CAMERA;
    this.basket.forEach((m) => { m.visible = false; });
  }

  setPose(pose) {
    this.pose = pose;
    this.time = 0;
  }

  moveLane(direction) {
    this.lane = THREE.MathUtils.clamp(this.lane + direction, 0, CONFIG.lanes.length - 1);
  }

  jump() {
    this.jumpBuffer = CONFIG.jumpBuffer;
  }

  /** 5個集めるごとに、カゴの中身を1つ増やす(最後に取ったものの色) */
  fillBasket(total, color) {
    const ball = this.basket[Math.floor((total - 1) / 5)];
    if (!ball || ball.visible) return;
    ball.visible = true;
    ball.material.color.set(color);
    ball.material.emissive.set(color);
  }

  #moveX(dt, targetX) {
    const p = this.position;
    if (!this.slide) {
      const before = p.x;
      p.x = damp(p.x, targetX, CONFIG.laneChangeRate, dt);
      this.velocityX = dt > 0 ? (p.x - before) / dt : 0;
      return;
    }
    // 雪道: ばねのように加速し、わずかに行き過ぎてから収まる(細かく刻んでfpsによる差をなくす)
    const { response, friction } = this.slide;
    const steps = Math.ceil(dt * 120);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.velocityX += ((targetX - p.x) * response * response - 2 * friction * response * this.velocityX) * h;
      p.x += this.velocityX * h;
    }
    if (Math.abs(targetX - p.x) < 0.004 && Math.abs(this.velocityX) < 0.04) {
      p.x = targetX;
      this.velocityX = 0;
    }
  }

  update(dt, speed) {
    this.time += dt;
    const p = this.position;
    const targetX = CONFIG.lanes[this.lane];
    if (this.pose !== 'crash') this.#moveX(dt, targetX);
    if (this.pose === 'run') p.z -= speed * dt;

    // ジャンプと重力
    this.jumpBuffer -= dt;
    if (this.pose === 'run' && this.grounded && this.jumpBuffer > 0) {
      this.velocityY = CONFIG.jumpVelocity;
      this.grounded = false;
      this.jumpBuffer = 0;
    }
    if (!this.grounded) {
      p.y += this.velocityY * dt - 0.5 * CONFIG.gravity * dt * dt;
      this.velocityY -= CONFIG.gravity * dt;
      if (p.y <= 0) {
        p.y = 0;
        this.grounded = true;
        this.velocityY = 0;
        this.squash = 1; // 着地で少しつぶれる
      }
    }
    this.#animate(dt, speed, targetX - p.x);
  }

  #animate(dt, speed, dx) {
    const { model, tilt, legs, arms, head, time } = this;
    const ease = (obj, key, value, rate = 14) => { obj[key] = damp(obj[key], value, rate, dt); };
    let yaw = FACE_FORWARD;
    let pitch = 0;
    let bob = 0;

    if (this.pose === 'run') {
      pitch = -0.1;
      if (this.grounded) {
        const phase = time * (7 + speed * 0.45);
        const swing = Math.sin(phase);
        legs[0].rotation.x = swing * 0.95;
        legs[1].rotation.x = -swing * 0.95;
        arms[0].rotation.x = -swing * 0.9;
        arms[1].rotation.x = swing * 0.9;
        ease(arms[0].rotation, 'z', 0.25);
        ease(arms[1].rotation, 'z', -0.25);
        bob = Math.abs(Math.cos(phase)) * 0.09;
        model.rotation.z = Math.cos(phase) * 0.05;
      } else {
        // 空中: 足をたたみ、両手を広げる
        pitch = this.velocityY * -0.025;
        ease(legs[0].rotation, 'x', -0.9);
        ease(legs[1].rotation, 'x', 0.7);
        ease(arms[0].rotation, 'x', 0);
        ease(arms[1].rotation, 'x', 0);
        ease(arms[0].rotation, 'z', 2.1);
        ease(arms[1].rotation, 'z', -2.1);
      }
    } else if (this.pose === 'crash') {
      // はね返されて、くるっと尻もち
      yaw = FACE_CAMERA + 0.45;
      pitch = -0.2;
      bob = -0.36 + Math.max(0, Math.sin(time * 8)) * Math.max(0, 0.45 - time) * 1.5;
      if (time < 0.35) this.position.z += 3 * dt;
      ease(arms[0].rotation, 'x', 0);
      ease(arms[1].rotation, 'x', 0);
      ease(arms[0].rotation, 'z', 0.9);
      ease(arms[1].rotation, 'z', -0.9);
      ease(legs[0].rotation, 'x', -1.4);
      ease(legs[1].rotation, 'x', -1.4);
      ease(model.rotation, 'z', 0);
    } else {
      // 待機・ゴール: カメラに向かって手を振る
      yaw = FACE_CAMERA;
      const cheer = this.pose === 'cheer';
      bob = cheer ? Math.abs(Math.sin(time * 6)) * 0.3 : Math.sin(time * 2.5) * 0.02 + 0.02;
      ease(legs[0].rotation, 'x', 0);
      ease(legs[1].rotation, 'x', 0);
      ease(arms[0].rotation, 'x', 0);
      ease(arms[1].rotation, 'x', 0);
      ease(arms[0].rotation, 'z', 2.5 + Math.sin(time * 8) * 0.3, 20);
      ease(arms[1].rotation, 'z', cheer ? -2.5 - Math.sin(time * 8) * 0.3 : -0.25, 20);
      model.rotation.z = Math.sin(time * 2.5) * 0.03;
    }

    this.mouth.rotation.z = this.pose === 'crash' ? 0 : Math.PI; // 激突時だけ困り顔
    ease(model.rotation, 'y', yaw, 9);
    model.position.y = damp(model.position.y, bob, 25, dt);
    ease(tilt.rotation, 'x', pitch, 10);
    ease(tilt.rotation, 'z', this.pose === 'run' ? dx * -0.2 : 0, 14);
    head.rotation.z = Math.sin(time * 5) * 0.04;
    this.sprout.rotation.z = Math.sin(time * 11) * 0.14;

    this.squash = Math.max(0, this.squash - dt * 6);
    const stretch = this.grounded ? 0 : Math.max(0, this.velocityY) * 0.012;
    const sy = 1 - Math.sin(this.squash * Math.PI) * 0.16 + stretch;
    tilt.scale.set(2 - sy, sy, 2 - sy);
  }

  #build() {
    const { model } = this;

    // 脚(股関節を軸に回転): ズボン + 緑の長靴
    this.legs = [0.2, -0.2].map((x) => {
      const leg = new THREE.Group();
      leg.position.set(x, 0.55, 0);
      add(leg, new THREE.CylinderGeometry(0.14, 0.14, 0.3, 12), BLUE, 0, -0.1, 0);
      add(leg, new THREE.CylinderGeometry(0.16, 0.15, 0.28, 12), GREEN, 0, -0.33, 0);
      add(leg, new RoundedBoxGeometry(0.29, 0.17, 0.42, 3, 0.07), GREEN, 0, -0.465, 0.07);
      model.add(leg);
      return leg;
    });

    // 胴体: 白いボディ + 青いオーバーオール
    add(model, new THREE.CapsuleGeometry(0.36, 0.3, 6, 18), WHITE, 0, 0.9, 0);
    add(model, new THREE.CylinderGeometry(0.385, 0.33, 0.38, 20), BLUE, 0, 0.68, 0);
    add(model, new RoundedBoxGeometry(0.44, 0.34, 0.1, 3, 0.04), BLUE, 0, 0.98, 0.33);
    add(model, new RoundedBoxGeometry(0.24, 0.15, 0.05, 2, 0.02), lambert('#2459ab'), 0, 0.94, 0.39);
    for (const x of [0.2, -0.2]) {
      const strap = add(model, new THREE.TorusGeometry(0.335, 0.04, 8, 20, Math.PI), BLUE, x, 1.02, 0);
      strap.rotation.y = Math.PI / 2;
      add(model, new THREE.SphereGeometry(0.042, 10, 8), STRAW, x * 0.85, 1.09, 0.385);
    }

    // 腕(肩を軸に回転)
    this.arms = [0.4, -0.4].map((x) => {
      const arm = new THREE.Group();
      arm.position.set(x, 1.08, 0);
      add(arm, new THREE.CapsuleGeometry(0.085, 0.28, 4, 10), WHITE, 0, -0.2, 0);
      add(arm, new THREE.SphereGeometry(0.125, 12, 10), GREEN, 0, -0.42, 0);
      model.add(arm);
      return arm;
    });

    // 頭: 黒い画面に水色の笑顔
    const head = new THREE.Group();
    head.position.y = 1.58;
    model.add(head);
    this.head = head;
    add(head, new RoundedBoxGeometry(0.96, 0.7, 0.72, 5, 0.2), WHITE);
    add(head, new RoundedBoxGeometry(0.78, 0.48, 0.12, 4, 0.055), BLACK, 0, -0.03, 0.33);
    const eye = new THREE.TorusGeometry(0.085, 0.026, 8, 16, Math.PI);
    add(head, eye, CYAN, 0.19, -0.01, 0.395, false);
    add(head, eye, CYAN, -0.19, -0.01, 0.395, false);
    this.mouth = add(head, new THREE.TorusGeometry(0.07, 0.02, 8, 16, Math.PI), CYAN, 0, -0.11, 0.395, false);
    for (const x of [0.5, -0.5]) {
      add(head, new THREE.CylinderGeometry(0.13, 0.13, 0.09, 16), BLUE, x, -0.02, 0).rotation.z = Math.PI / 2;
    }

    // 麦わら帽子 + 双葉
    const hat = new THREE.Group();
    hat.position.set(0, 0.33, -0.02);
    hat.rotation.x = -0.08;
    head.add(hat);
    add(hat, new THREE.CylinderGeometry(0.72, 0.76, 0.06, 28), STRAW);
    add(hat, new THREE.CylinderGeometry(0.33, 0.42, 0.28, 24), STRAW, 0, 0.15, 0);
    add(hat, new THREE.CylinderGeometry(0.405, 0.43, 0.09, 24), GREEN, 0, 0.07, 0);
    this.sprout = new THREE.Group();
    this.sprout.position.y = 0.28;
    hat.add(this.sprout);
    add(this.sprout, new THREE.CylinderGeometry(0.025, 0.03, 0.2, 8), LEAF, 0, 0.09, 0);
    for (const side of [1, -1]) {
      const leaf = add(this.sprout, new THREE.SphereGeometry(0.15, 12, 8), LEAF, side * 0.14, 0.23, 0);
      leaf.scale.set(1, 0.28, 0.6);
      leaf.rotation.z = side * 0.5;
    }

    // 背中の収穫カゴ
    const basket = new THREE.Group();
    basket.position.set(0, 0.92, -0.58);
    model.add(basket);
    add(basket, new THREE.CylinderGeometry(0.34, 0.25, 0.5, 14, 1, true), WICKER);
    add(basket, new THREE.CircleGeometry(0.25, 14), WICKER, 0, -0.24, 0).rotation.x = -Math.PI / 2;
    for (const [y, r] of [[0.25, 0.34], [0.03, 0.305], [-0.22, 0.26]]) {
      add(basket, new THREE.TorusGeometry(r, 0.032, 6, 20), lambert('#c98a48'), 0, y, 0).rotation.x = Math.PI / 2;
    }
    const ballGeo = new THREE.SphereGeometry(0.125, 12, 10);
    this.basket = [
      [0, 0.1, 0], [0.16, 0.12, 0.08], [-0.16, 0.12, 0.06], [0.05, 0.14, -0.17],
      [-0.12, 0.2, -0.12], [0.13, 0.26, -0.04], [-0.03, 0.3, 0.05], [0, 0.4, -0.06],
    ].map(([x, y, z]) => add(basket, ballGeo, glow('#e8262a', 0.25), x, y, z));
  }
}
