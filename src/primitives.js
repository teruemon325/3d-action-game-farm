import * as THREE from 'three';

export const lambert = (color, options = {}) =>
  new THREE.MeshLambertMaterial({ color, ...options });

export const glow = (color, intensity = 0.6, options = {}) =>
  new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: intensity, ...options });

/** 艶のある材質。shininess が大きいほど鋭く光る */
export const glossy = (color, intensity = 0.2, shininess = 60) =>
  new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: intensity, specular: '#8a8a8a', shininess });

/** 影付きメッシュを作って親に追加する */
export function add(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

/** 同じ図形を大量に並べる。items: {x,y,z, sx,sy,sz, ry, color} */
export function addInstances(parent, geometry, material, items, castShadow = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(0, it.ry ?? 0, 0);
    dummy.scale.set(it.sx ?? 1, it.sy ?? it.sx ?? 1, it.sz ?? it.sx ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (it.color !== undefined) mesh.setColorAt(i, color.set(it.color));
  });
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** [半径, 高さ] の並びを回転させた形 */
export const lathe = (points) => new THREE.LatheGeometry(
  new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(24).map((p) => p.setX(Math.max(0, p.x))),
  20,
);

export const rand = (min, max) => min + Math.random() * (max - min);
/** min 以上 max 以下の整数 */
export const randInt = (min, max) => Math.floor(rand(min, max + 1));
/** { キー: 出やすさ } の比率に従ってキーを1つ選ぶ */
export function pickWeighted(weights) {
  const entries = Object.entries(weights);
  let r = Math.random() * entries.reduce((sum, [, w]) => sum + w, 0);
  return (entries.find(([, w]) => (r -= w) < 0) ?? entries[0])[0];
}
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
/** フレームレートに依存しない補間 */
export const damp = THREE.MathUtils.damp;
