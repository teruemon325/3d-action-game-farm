import * as THREE from 'three';
import { add, damp, glow, lambert } from './primitives.js';

const BODY = glow('#1e8bff', 0.35);
const ARM = lambert('#dfeaf5');
const LIGHT = new THREE.MeshBasicMaterial({ color: '#8ff6ff' });
const ROTOR = new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.55, depthWrite: false });
const bodyGeo = new THREE.SphereGeometry(0.24, 16, 12);
const armGeo = new THREE.BoxGeometry(1, 0.05, 0.07);
const rotorGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.015, 16);
const bladeGeo = new THREE.BoxGeometry(0.42, 0.025, 0.05);
const eyeGeo = new THREE.SphereGeometry(0.07, 10, 8);

/** ドローン本体。コース上のアイテムにも同じモデルを使う */
export function createDroneModel() {
  const group = new THREE.Group();
  add(group, bodyGeo, BODY).scale.set(1.15, 0.7, 1.15);
  add(group, eyeGeo, LIGHT, 0, -0.03, 0.25, false);
  add(group, eyeGeo, LIGHT, 0, -0.03, -0.25, false);
  const blades = [];
  for (const angle of [Math.PI / 4, -Math.PI / 4]) {
    add(group, armGeo, ARM, 0, 0.05, 0).rotation.y = angle;
    for (const side of [1, -1]) {
      const x = Math.cos(angle) * 0.5 * side;
      const z = -Math.sin(angle) * 0.5 * side;
      add(group, rotorGeo, ROTOR, x, 0.13, z, false);
      blades.push(add(group, bladeGeo, ARM, x, 0.14, z, false));
    }
  }
  group.userData.animate = (dt) => blades.forEach((b) => { b.rotation.y += dt * 30; });
  return group;
}

/** ファムロボくんの斜め上を飛ぶお供ドローン */
export class DroneBuddy {
  constructor() {
    this.object = createDroneModel();
    this.beam = add(
      this.object,
      new THREE.ConeGeometry(0.9, 1.7, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: '#6fe9ff', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
      0, -1, 0, false,
    );
    this.reset();
  }

  reset() {
    this.time = 0;
    this.scale = 0;
    this.object.visible = false;
  }

  update(dt, active, player) {
    this.time += dt;
    if (active && !this.object.visible) {
      this.object.visible = true;
      this.object.position.set(player.x + 4, 6, player.z); // 右上から飛来
    }
    if (!this.object.visible) return;
    this.scale = damp(this.scale, active ? 1 : 0, 8, dt);
    if (!active && this.scale < 0.02) return this.reset();

    const p = this.object.position;
    p.x = damp(p.x, player.x + 1.35, 6, dt);
    p.y = damp(p.y, player.y * 0.4 + 2.75 + Math.sin(this.time * 4) * 0.12, 6, dt);
    p.z = player.z - 0.6;
    this.object.scale.setScalar(this.scale);
    this.object.rotation.z = (player.x + 1.35 - p.x) * -0.25;
    this.beam.material.opacity = 0.18 + Math.sin(this.time * 9) * 0.07;
    this.object.userData.animate(dt);
  }
}
