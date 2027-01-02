const hits = (a, b, { x, z, halfX, halfZ }, margin) => {
  // 線分 a→b が、margin だけ広げた箱を横切るか
  let t0 = 0;
  let t1 = 1;
  for (const [from, to, center, half] of [[a.x, b.x, x, halfX + margin], [a.z, b.z, z, halfZ + margin]]) {
    const d = to - from;
    const lo = center - half - from;
    const hi = center + half - from;
    if (Math.abs(d) < 1e-6) {
      if (lo >= 0 || hi <= 0) return false;
    } else {
      t0 = Math.max(t0, Math.min(lo / d, hi / d));
      t1 = Math.min(t1, Math.max(lo / d, hi / d));
    }
  }
  return t0 < t1;
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** 置物の角を結んで、回り道を見つける */
export class PathFinder {
  constructor(boxes, radius, yard) {
    this.boxes = boxes;
    this.radius = radius;
    const out = radius + 0.1;
    this.corners = boxes.flatMap(({ x, z, halfX, halfZ }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => (
      { x: x + sx * (halfX + out), z: z + sz * (halfZ + out) })))
      .filter((p) => Math.abs(p.x) <= yard.halfX - radius && Math.abs(p.z) <= yard.halfZ - radius
        && boxes.every((box) => !hits(p, { x: p.x + 1e-3, z: p.z }, box, radius)));
    this.links = this.corners.map((a) => this.corners.map((b) => this.#clear(a, b)));
  }

  #clear(a, b) {
    return this.boxes.every((box) => !hits(a, b, box, this.radius - 0.03));
  }

  /** from から to へ行くとき、次に向かう地点 */
  next(from, to) {
    if (this.#clear(from, to)) return to;
    const { corners, links } = this;
    // to から逆向きに、各角までの最短距離を広げていく
    const cost = corners.map((c) => (this.#clear(c, to) ? distance(c, to) : Infinity));
    const open = new Set(corners.keys());
    while (open.size) {
      const i = [...open].reduce((a, b) => (cost[b] < cost[a] ? b : a));
      open.delete(i);
      if (cost[i] === Infinity) break;
      for (const j of open) if (links[i][j]) cost[j] = Math.min(cost[j], cost[i] + distance(corners[i], corners[j]));
    }
    let best = to;
    let bestCost = Infinity;
    corners.forEach((c, i) => {
      const d = distance(from, c);
      if (d < 0.15 || d + cost[i] >= bestCost || !this.#clear(from, c)) return;
      best = c;
      bestCost = d + cost[i];
    });
    return best;
  }
}
