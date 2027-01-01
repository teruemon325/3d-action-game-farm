import * as THREE from 'three';
import { Player } from '../player.js';
import { SORTING } from './config.js';
import { resolveCollisions } from './collision.js';

const { damp } = THREE.MathUtils;

/**
 * 自由に歩くファムロボくん。3Dモデルはランモードの Player をそのまま借り、
 * 動き(向き・手足・持ち上げ)だけをここで付ける。
 */
export class Walker {
  constructor() {
    this.body = new Player();
    this.object = this.body.object;
    this.hands = new THREE.Group(); // 持ち上げた作物の置き場所
    this.hands.position.y = 2.85;
    this.body.tilt.add(this.hands);
    this.velocity = new THREE.Vector3();
    this.reset();
  }

  get position() {
    return this.object.position;
  }

  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  reset() {
    this.body.reset('idle');
    this.body.mouth.rotation.z = Math.PI; // 笑顔
    this.position.set(SORTING.start.x, 0, SORTING.start.z);
    this.velocity.set(0, 0, 0);
    this.heading = 0; // 0 = 手前 (+Z) 向き
    this.phase = 0;
    this.time = 0;
    this.lift = 0;
  }

  /** input: { x, z } (長さ1以下)、mood: 'walk' | 'wave' | 'cheer' */
  update(dt, input, { colliders, holding, mood }) {
    const { position, velocity } = this;
    velocity.x = damp(velocity.x, input.x * SORTING.walkSpeed, SORTING.acceleration, dt);
    velocity.z = damp(velocity.z, input.z * SORTING.walkSpeed, SORTING.acceleration, dt);
    position.x += velocity.x * dt;
    position.z += velocity.z * dt;
    resolveCollisions(position, SORTING.playerRadius, colliders, SORTING.yard);

    if (mood !== 'walk') this.#turn(0, dt);
    else if (Math.hypot(input.x, input.z) > 0.1) this.#turn(Math.atan2(input.x, input.z), dt);
    this.#animate(dt, holding, mood);
  }

  /** 近いほうの回り方で、滑らかに向きを変える */
  #turn(target, dt) {
    const diff = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
    this.heading += diff * (1 - Math.exp(-SORTING.turnRate * dt));
  }

  #animate(dt, holding, mood) {
    const { model, tilt, legs, arms, head, sprout } = this.body;
    this.time += dt;
    const { time } = this;
    const run = Math.min(this.speed / SORTING.walkSpeed, 1);
    this.phase += dt * (4 + run * 9);
    const swing = Math.sin(this.phase) * run;
    this.lift = damp(this.lift, holding ? 1 : 0, 16, dt);

    legs[0].rotation.x = swing * 0.95;
    legs[1].rotation.x = -swing * 0.95;
    let armX = [-swing * 0.9, swing * 0.9];
    let armZ = [0.25, -0.25];
    let bob = Math.abs(Math.cos(this.phase)) * 0.09 * run + Math.sin(time * 2.5) * 0.015 * (1 - run);
    if (mood === 'wave') armZ = [2.5 + Math.sin(time * 8) * 0.3, -0.25];
    if (mood === 'cheer') {
      armZ = [2.5 + Math.sin(time * 8) * 0.3, -2.5 - Math.sin(time * 8) * 0.3];
      bob = Math.abs(Math.sin(time * 6)) * 0.3;
    }
    if (holding) {
      armX = [0, 0];
      armZ = [2.75, -2.75]; // 両手で頭の上に持ち上げる
    }
    arms.forEach((arm, i) => {
      arm.rotation.x = damp(arm.rotation.x, armX[i], 22, dt);
      arm.rotation.z = damp(arm.rotation.z, armZ[i], 18, dt);
    });

    model.rotation.y = this.heading;
    model.rotation.z = Math.cos(this.phase) * 0.05 * run;
    model.position.y = damp(model.position.y, bob, 25, dt);
    // 進む向きへ前傾
    tilt.rotation.x = damp(tilt.rotation.x, Math.cos(this.heading) * 0.1 * run, 10, dt);
    tilt.rotation.z = damp(tilt.rotation.z, -Math.sin(this.heading) * 0.1 * run, 10, dt);
    head.rotation.z = Math.sin(time * 5) * 0.04;
    sprout.rotation.z = Math.sin(time * 11) * 0.14;
    this.hands.position.y = 2.2 + this.lift * 0.7 + model.position.y;
    this.hands.rotation.y = this.heading;
  }
}
