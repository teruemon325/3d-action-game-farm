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

export const rand = (min, max) => min + Math.random() * (max - min);
/** weight の比率に従って { キー: { weight } } からキーを1つ選ぶ */
export function pickWeighted(table) {
  const entries = Object.entries(table).filter(([, v]) => v.weight > 0);
  let r = Math.random() * entries.reduce((sum, [, v]) => sum + v.weight, 0);
  return (entries.find(([, v]) => (r -= v.weight) < 0) ?? entries[0])[0];
}
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
/** フレームレートに依存しない補間 */
export const damp = THREE.MathUtils.damp;
