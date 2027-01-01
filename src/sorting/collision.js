/** 円(ファムロボくん)を箱の外へ押し出す。box: { x, z, halfX, halfZ } */
function pushOut(p, radius, box) {
  const dx = p.x - box.x;
  const dz = p.z - box.z;
  const nx = Math.max(-box.halfX, Math.min(box.halfX, dx));
  const nz = Math.max(-box.halfZ, Math.min(box.halfZ, dz));
  const ox = dx - nx;
  const oz = dz - nz;
  const distance = Math.hypot(ox, oz);
  if (distance >= radius) return;
  if (distance > 0) {
    // 角や辺に触れている: 触れた点から離れる向きへ。壁沿いには滑る
    p.x = box.x + nx + (ox / distance) * radius;
    p.z = box.z + nz + (oz / distance) * radius;
  } else if (box.halfX - Math.abs(dx) < box.halfZ - Math.abs(dz)) {
    p.x = box.x + Math.sign(dx || 1) * (box.halfX + radius);
  } else {
    p.z = box.z + Math.sign(dz || 1) * (box.halfZ + radius);
  }
}

/** 置物と外周の柵をすり抜けないよう、位置を直す */
export function resolveCollisions(p, radius, boxes, { halfX, halfZ }) {
  const clampToYard = () => {
    p.x = Math.max(radius - halfX, Math.min(halfX - radius, p.x));
    p.z = Math.max(radius - halfZ, Math.min(halfZ - radius, p.z));
  };
  clampToYard();
  for (const box of boxes) pushOut(p, radius, box);
  clampToYard();
}

/** 箱の端から点までの距離 */
export const distanceToBox = (p, box) => Math.hypot(
  Math.max(0, Math.abs(p.x - box.x) - box.halfX),
  Math.max(0, Math.abs(p.z - box.z) - box.halfZ),
);
