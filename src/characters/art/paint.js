// Shape building and painting for the fighters.
//
// A body is a list of layers (back arm, back leg, torso, head, front leg, front
// arm...). Each layer is a few closed Path2D parts. A layer is painted as:
// thick outline of every part, then every fill, so parts of one limb merge
// without seams; then a cel shadow band on the side away from the light and a
// thin highlight on the side facing it; then line details.

import { add, mix, sub, unit, D2R } from './rig.js';

export const OUTLINE = '#140c18';
const OUT = 1.7;
const SHADOW = 'rgba(46, 14, 62, 0.34)';
const LIGHT = 'rgba(255, 244, 222, 0.26)';
const FAR = 'rgba(24, 10, 40, 0.24)';

/**
 * Closed curve through the midpoints of `pts`, so corners come out round.
 * A point with `c: true` stays a sharp corner.
 */
export function smooth(pts, path = new Path2D()) {
  const n = pts.length;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const entry = (i) => (pts[i].c ? pts[i] : mid(pts[(i - 1 + n) % n], pts[i]));
  const exit = (i) => (pts[i].c ? pts[i] : mid(pts[i], pts[(i + 1) % n]));
  const start = entry(0);
  path.moveTo(start.x, start.y);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (p.c) path.lineTo(p.x, p.y);
    else {
      const e = exit(i);
      path.quadraticCurveTo(p.x, p.y, e.x, e.y);
    }
    const next = entry((i + 1) % n);
    path.lineTo(next.x, next.y);
  }
  path.closePath();
  return path;
}

export const corner = (p) => ({ x: p.x, y: p.y, c: true });

function sample(arr, t) {
  const f = t * (arr.length - 1);
  const i = Math.min(arr.length - 2, Math.floor(f));
  return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
}

/**
 * Outline of a segment a -> b with a muscle profile. `front` and `back` are
 * half-widths sampled evenly along the segment; "back" is the side a hanging
 * limb shows behind it (calf, triceps, hamstring).
 */
export function limbPoints(a, b, front, back, steps = 6) {
  const d = unit(sub(b, a));
  const n = { x: -d.y, y: d.x };
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const f = [];
  const k = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = add(a, d, length * t);
    f.push(add(c, n, -sample(front, t)));
    k.push(add(c, n, sample(back, t)));
  }
  const capEnd = (wf, wb, p, dir) => add(add(p, n, (wb - wf) / 2), dir, (wf + wb) / 2);
  const end = capEnd(front[front.length - 1], back[back.length - 1], b, d);
  const start = capEnd(front[0], back[0], a, { x: -d.x, y: -d.y });
  return [...f, end, ...k.reverse(), start];
}

export const limb = (a, b, front, back) => smooth(limbPoints(a, b, front, back));

export const scaled = (arr, k) => arr.map((v) => v * k);

export function ellipse(c, rx, ry, rotDeg = 0, path = new Path2D()) {
  path.ellipse(c.x, c.y, rx, ry, rotDeg * D2R, 0, Math.PI * 2);
  return path;
}

export function poly(pts, path = new Path2D()) {
  pts.forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
  path.closePath();
  return path;
}

/** A path built in another frame (for example the head's), moved into this one. */
export function placed(path, m) {
  const out = new Path2D();
  out.addPath(path, m);
  return out;
}

/** Tapered ribbon along a polyline (tails, braids, cloth). */
export function ribbon(points, widths) {
  const left = [];
  const right = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const d = unit(sub(b, a));
    const n = { x: -d.y, y: d.x };
    const w = sample(widths, i / (points.length - 1));
    left.push(add(points[i], n, w));
    right.push(add(points[i], n, -w));
  }
  const last = points.length - 1;
  const tip = add(points[last], unit(sub(points[last], points[last - 1])), widths[widths.length - 1]);
  return smooth([...left, tip, ...right.reverse()]);
}

/** Line helper for details. */
export function stroke(ctx, pts, color, width, close = false) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  if (close) ctx.closePath();
  ctx.stroke();
}

export function curve(ctx, a, c, b, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(c.x, c.y, b.x, b.y);
  ctx.stroke();
}

function volumeGradient(ctx) {
  // one soft top-to-bottom light ramp for the whole figure: gives the flat
  // colors some roundness (lit from above, darker toward the floor)
  const g = ctx.createLinearGradient(0, -135, 0, 70);
  g.addColorStop(0, 'rgba(255,248,230,0.20)');
  g.addColorStop(0.45, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(20,6,34,0.30)');
  return g;
}

function shade(ctx, path, band, light) {
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = volumeGradient(ctx);
  ctx.fillRect(-120, -160, 240, 260);
  const dark = new Path2D();
  dark.addPath(path);
  dark.addPath(path, new DOMMatrix([1, 0, 0, 1, light.x * band, light.y * band]));
  ctx.fillStyle = SHADOW;
  ctx.fill(dark, 'evenodd');
  const lit = new Path2D();
  lit.addPath(path);
  lit.addPath(path, new DOMMatrix([1, 0, 0, 1, -light.x * band * 0.4, -light.y * band * 0.4]));
  ctx.fillStyle = LIGHT;
  ctx.fill(lit, 'evenodd');
  ctx.restore();
}

/**
 * layers: [{ parts: [{ path, fill, shade = true, band = 4, outline = true }],
 *            detail(ctx), far }]
 * mode: { flat (one color for everything), glow, light (unit vector toward
 * the light, in local space) }
 */
export function paintLayers(ctx, layers, { flat = null, flatOutline = null, glow = null, light = { x: -0.42, y: -0.9 }, skins = [] } = {}) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (glow) {
    ctx.save();
    ctx.strokeStyle = glow;
    ctx.globalAlpha *= 0.55;
    ctx.lineWidth = OUT * 2 + 9;
    for (const layer of layers) for (const p of layer.parts) if (p.outline !== false) ctx.stroke(p.path);
    ctx.restore();
  }
  for (const layer of layers) {
    ctx.strokeStyle = flatOutline || OUTLINE;
    ctx.lineWidth = OUT * 2;
    for (const p of layer.parts) if (p.outline !== false) ctx.stroke(p.path);
    for (const p of layer.parts) {
      // clothes and gear get their own edge; skin over skin stays seamless
      const seam = p.seam ?? (skins.includes(p.fill) ? 0 : 1.2);
      if (seam && p.outline !== false) {
        ctx.strokeStyle = flatOutline || OUTLINE;
        ctx.lineWidth = seam * 2;
        ctx.stroke(p.path);
      }
      ctx.fillStyle = flat || p.fill;
      ctx.fill(p.path);
      if (!flat && p.shade !== false) shade(ctx, p.path, p.band ?? 4, light);
      if (!flat && p.detail) p.detail(ctx);
    }
    if (flat) continue;
    if (layer.detail) layer.detail(ctx);
    if (layer.far) {
      const all = new Path2D();
      for (const p of layer.parts) all.addPath(p.path);
      ctx.fillStyle = FAR;
      ctx.fill(all);
    }
  }
}

export { add, mix, sub, unit };
