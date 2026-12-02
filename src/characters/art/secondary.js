// Things that follow the body instead of being posed: braids, headband tails,
// belt cords, the jaguar's tail. Each is a chain of points simulated in world
// space (so it trails behind when the fighter moves) and pulled toward a rest
// shape given in the body's local space. Purely visual: it never touches the
// game state, so it is fine that it runs on real frame time.

const STEP = 1 / 120;

export class Secondary {
  constructor() {
    this.chains = new Map();
  }

  reset() {
    this.chains.clear();
  }

  /**
   * anchor: local point. dirs: local unit vector per segment (rest shape).
   * Returns the chain as local points (anchor first).
   */
  chain(name, m, dt, { anchor, dirs, seg, gravity = 700, stiff = 0.1, damping = 0.94 }) {
    const inv = m.inverse();
    const toWorld = (p) => {
      const w = m.transformPoint(new DOMPoint(p.x, p.y));
      return { x: w.x, y: w.y };
    };
    const dirWorld = (d) => {
      const x = m.a * d.x + m.c * d.y;
      const y = m.b * d.x + m.d * d.y;
      const l = Math.hypot(x, y) || 1;
      return { x: x / l, y: y / l };
    };
    const scale = Math.hypot(m.a, m.b) || 1;
    const a = toWorld(anchor);
    const rest = dirs.map(dirWorld);
    const length = seg * scale;

    let c = this.chains.get(name);
    const restShape = () => {
      const pts = [a];
      for (let i = 0; i < rest.length; i++) pts.push({ x: pts[i].x + rest[i].x * length, y: pts[i].y + rest[i].y * length });
      return pts;
    };
    if (!c || c.pts.length !== rest.length + 1 || Math.hypot(c.pts[0].x - a.x, c.pts[0].y - a.y) > 160 * scale) {
      const pts = restShape();
      c = { pts, prev: pts.map((p) => ({ ...p })), time: 0 };
      this.chains.set(name, c);
    }

    c.time += Math.min(dt, 1 / 20);
    const steps = Math.floor(c.time / STEP);
    c.time -= steps * STEP;
    const from = c.pts[0];
    for (let s = 1; s <= steps; s++) {
      const k = s / steps;
      const anchorNow = { x: from.x + (a.x - from.x) * k, y: from.y + (a.y - from.y) * k };
      c.prev[0] = c.pts[0];
      c.pts[0] = anchorNow;
      for (let i = 1; i < c.pts.length; i++) {
        const p = c.pts[i];
        const q = c.prev[i];
        const vx = (p.x - q.x) * damping;
        const vy = (p.y - q.y) * damping;
        c.prev[i] = { x: p.x, y: p.y };
        let nx = p.x + vx;
        let ny = p.y + vy + gravity * scale * STEP * STEP;
        // pull toward the rest shape, relative to the previous point
        const tx = c.pts[i - 1].x + rest[i - 1].x * length;
        const ty = c.pts[i - 1].y + rest[i - 1].y * length;
        nx += (tx - nx) * stiff;
        ny += (ty - ny) * stiff;
        // keep the segment length
        const dx = nx - c.pts[i - 1].x;
        const dy = ny - c.pts[i - 1].y;
        const l = Math.hypot(dx, dy) || 1;
        c.pts[i] = { x: c.pts[i - 1].x + (dx / l) * length, y: c.pts[i - 1].y + (dy / l) * length };
      }
    }
    if (!steps) c.pts[0] = a;

    return c.pts.map((p) => {
      const l = inv.transformPoint(new DOMPoint(p.x, p.y));
      return { x: l.x, y: l.y };
    });
  }
}

/** Rest shape only, for drawings without a simulation (portraits, ghosts). */
export function restChain({ anchor, dirs, seg }) {
  const pts = [anchor];
  for (let i = 0; i < dirs.length; i++) pts.push({ x: pts[i].x + dirs[i].x * seg, y: pts[i].y + dirs[i].y * seg });
  return pts;
}

/** Unit vectors that bend gradually from angle a0 to a1 (degrees, screen). */
export function arc(count, a0, a1) {
  return Array.from({ length: count }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / Math.max(1, count - 1)) * Math.PI) / 180;
    return { x: Math.cos(a), y: Math.sin(a) };
  });
}
