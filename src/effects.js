import * as THREE from 'three';
import { rand } from './primitives.js';

const MAX = 240;

/** 取得・激突・ゴール時に飛び散る粒 */
export class Effects {
  constructor() {
    this.object = new THREE.Group();
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial(), MAX);
    this.mesh.frustumCulled = false;
    this.object.add(this.mesh);
    // レア収穫用: 広がりながら消える金色の輪
    this.rings = [0, 1].map((i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.06, 8, 48),
        new THREE.MeshBasicMaterial({ color: i ? '#ffffff' : '#ffd02e', transparent: true, depthWrite: false }),
      );
      ring.visible = false;
      this.object.add(ring);
      return ring;
    });
    this.dummy = new THREE.Object3D();
    this.color = new THREE.Color();
    this.next = 0;
    this.particles = Array.from({ length: MAX }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, this.color.set('#ffffff'));
    this.reset();
  }

  reset() {
    this.particles.forEach((q) => { q.life = 0; });
    this.ringTime = Infinity;
    this.update(0);
  }

  /** carry: プレイヤーと一緒に前へ流す速度(取得直後に画面外へ消えないように) */
  burst(position, colors, count = 10, power = 4, carry = 0) {
    for (let i = 0; i < count; i++) {
      const index = this.next;
      this.next = (this.next + 1) % MAX;
      const q = this.particles[index];
      q.max = q.life = rand(0.35, 0.7);
      q.p.copy(position);
      q.v.set(rand(-1, 1), rand(0.1, 1.3), rand(-1, 1)).multiplyScalar(power);
      q.v.z -= carry;
      this.mesh.setColorAt(index, this.color.set(colors[i % colors.length]));
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  /** 二子さといも用の豪華な演出: 大量の金の粒 + 二重の輪 */
  jackpot(position, colors, carry) {
    this.burst(position, colors, 70, 6.5, carry);
    this.ringTime = 0;
    this.ringCarry = carry;
    this.rings.forEach((ring) => ring.position.copy(position));
  }

  update(dt) {
    this.particles.forEach((q, i) => {
      q.life = Math.max(0, q.life - dt);
      q.v.y -= 9 * dt;
      q.p.addScaledVector(q.v, dt);
      this.dummy.position.copy(q.p);
      this.dummy.rotation.set(q.life * 9, q.life * 7, 0);
      this.dummy.scale.setScalar(q.life / q.max);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;

    this.ringTime += dt;
    this.rings.forEach((ring, i) => {
      const t = (this.ringTime - i * 0.15) / 0.7;
      ring.visible = t > 0 && t < 1;
      if (t < 1) ring.position.z -= this.ringCarry * dt;
      if (!ring.visible) return;
      ring.scale.setScalar(0.5 + t * 3);
      ring.material.opacity = 1 - t;
    });
  }
}
