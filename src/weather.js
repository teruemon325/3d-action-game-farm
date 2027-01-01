import * as THREE from 'three';
import { addInstances, pick, rand } from './primitives.js';

const BOX = { x: 44, y: 15, z: 46 }; // この範囲で粒を循環させる

/** 雪や落ち葉。ファムロボくんの周りだけに降らせて、はみ出した粒は反対側へ戻す */
export class Weather {
  constructor() {
    this.object = new THREE.Group();
    this.time = 0;
  }

  setTheme(weather) {
    this.object.children.forEach((mesh) => {
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    });
    this.object.clear();
    this.weather = weather;
    if (!weather) return;
    this.points = Array.from({ length: weather.count }, () => ({
      x: rand(0, BOX.x), y: rand(0, BOX.y), z: rand(0, BOX.z), phase: rand(0, 6), sx: rand(0.6, 1.3), ry: rand(0, 6), color: pick(weather.colors),
    }));
    this.mesh = addInstances(this.object, new THREE.IcosahedronGeometry(weather.size, 0), new THREE.MeshBasicMaterial(), this.points, false);
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
  }

  update(dt, playerZ) {
    if (!this.weather) return;
    this.time += dt;
    const { fall, drift } = this.weather;
    const { array } = this.mesh.instanceMatrix;
    const wrap = THREE.MathUtils.euclideanModulo;
    const back = playerZ + 2; // カメラの目の前で大きく見えないよう、ファムロボくんの辺りから奥へ
    this.points.forEach((p, i) => {
      // 位置だけ行列へ直接書き込む(大きさと向きは生成時のまま)
      array[i * 16 + 12] = wrap(p.x + Math.sin(this.time + p.phase) * drift, BOX.x) - BOX.x / 2;
      array[i * 16 + 13] = wrap(p.y - this.time * fall * p.sx, BOX.y);
      array[i * 16 + 14] = back - wrap(back - p.z, BOX.z);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
