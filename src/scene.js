import * as THREE from 'three';
import { add, damp, lambert } from './primitives.js';

const HORIZON = '#d3edf8';
const SHADOW_SIZE = 64;
const SHADOW_MAP = 2048;

/** レンダラ・空・遠景・ライト・カメラをまとめて管理する */
export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, 45, 150);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 900);

  const backdrop = createBackdrop();
  scene.add(backdrop);

  // 環境光 + 影付きの平行光
  scene.add(new THREE.HemisphereLight('#eaf7ff', '#9dbb72', 1.9));
  const sun = new THREE.DirectionalLight('#fff3d6', 2.3);
  const sunOffset = new THREE.Vector3(-20, 34, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  const half = SHADOW_SIZE / 2;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 100 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // 影のちらつき防止: 光源から見た座標をシャドウマップの1画素単位に揃える
  const lightRight = new THREE.Vector3(0, 1, 0).cross(sunOffset).normalize();
  const lightUp = sunOffset.clone().cross(lightRight).normalize();
  const texel = SHADOW_SIZE / SHADOW_MAP;
  const snap = (v, axis) => {
    const d = v.dot(axis);
    v.addScaledVector(axis, Math.round(d / texel) * texel - d);
  };

  function resize() {
    const { innerWidth: w, innerHeight: h } = window;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w < h ? 76 : 60; // 縦長画面でも3レーンが収まるように
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  let snapCamera = true;

  /** mode: 'front' = 正面アップ / 'chase' = 後方から追従 */
  function update(dt, mode, target) {
    const { x, z } = target;
    if (mode === 'front') {
      // 横長画面では文字と重ならないようテルボを右側に寄せる
      const shift = camera.aspect > 1.1 ? -1.5 : 0;
      wantPos.set(x + shift * 0.55, 1.9, z + 5.2);
      wantLook.set(x + shift, camera.aspect > 1.1 ? 1.45 : 0.9, z);
    } else {
      wantPos.set(x * 0.65, 4.3, z + 7);
      wantLook.set(x * 0.75, 1.3, z - 6);
    }

    if (snapCamera) {
      camPos.copy(wantPos);
      camLook.copy(wantLook);
      snapCamera = false;
    } else if (mode === 'chase') {
      // 前後方向は速度に遅れないよう強めに追従
      camPos.set(damp(camPos.x, wantPos.x, 8, dt), damp(camPos.y, wantPos.y, 5, dt), damp(camPos.z, wantPos.z, 18, dt));
      camLook.set(damp(camLook.x, wantLook.x, 8, dt), damp(camLook.y, wantLook.y, 5, dt), damp(camLook.z, wantLook.z, 18, dt));
    } else {
      const t = 1 - Math.exp(-3.5 * dt);
      camPos.lerp(wantPos, t);
      camLook.lerp(wantLook, t);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    backdrop.position.z = camPos.z;
    sun.target.position.set(0, 0, z - 16);
    snap(sun.target.position, lightRight);
    snap(sun.target.position, lightUp);
    sun.position.copy(sun.target.position).add(sunOffset);
  }

  return {
    scene,
    update,
    resetCamera: () => { snapCamera = true; },
    render: () => renderer.render(scene, camera),
  };
}

/** カメラと一緒に動く遠景(空・雲・岩手山) */
function createBackdrop() {
  const group = new THREE.Group();

  // 空: 頂点カラーのグラデーション
  const skyGeo = new THREE.SphereGeometry(800, 24, 32);
  const pos = skyGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const low = new THREE.Color(HORIZON);
  const high = new THREE.Color('#3fa4ea');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp(pos.getY(i) / 800 / 0.55, 0, 1);
    c.lerpColors(low, high, t ** 0.7).toArray(colors, i * 3);
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -1;
  group.add(sky);

  const far = (color) => lambert(color, { fog: false, flatShading: true });
  const cone = (mat, x, z, radius, height, rot, segments = 7) => {
    const m = add(group, new THREE.ConeGeometry(radius, height, segments), mat, x, height / 2 - 2, z, false);
    m.rotation.y = rot;
    return m;
  };

  // 岩手山: 右はなだらか、左はごつごつした「片富士」
  const SUMMIT = 98;
  const iwate = far('#7fa3c4');
  cone(iwate, 30, -480, 250, SUMMIT, 0.35, 9);
  cone(iwate, -95, -470, 130, 72, 0.9, 6);
  cone(iwate, -175, -465, 120, 50, 0.2, 5);
  // 山頂の雪(本体と同じ傾斜で少しだけ大きい)
  const snow = add(group, new THREE.ConeGeometry(250 * 0.28, SUMMIT * 0.28, 9, 1, true), far('#ffffff'), 30, SUMMIT - 2 - SUMMIT * 0.14 + 1, -480, false);
  snow.rotation.y = 0.35;

  // 手前の里山
  const hills = [far('#8fbf9a'), far('#a3cca3')];
  [[-330, 190, 42], [-210, 130, 26], [-70, 120, 20], [120, 150, 25], [260, 170, 40], [390, 190, 50]].forEach(
    ([x, r, h], i) => cone(hills[i % 2], x, -400 + (i % 2) * 30, r, h, i, 6),
  );

  // 雲
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false });
  const puff = new THREE.SphereGeometry(1, 12, 8);
  [[-230, 165, 20], [-90, 205, 15], [110, 180, 19], [270, 150, 23]].forEach(([x, y, s]) => {
    [[-1.3, -0.1, 0.75], [0, 0.15, 1.1], [1.25, -0.05, 0.85], [2.2, -0.2, 0.5]].forEach(([dx, dy, r]) => {
      add(group, puff, cloudMat, x + dx * s, y + dy * s, -520, false).scale.set(r * s, r * s * 0.6, r * s * 0.6);
    });
  });
  return group;
}
