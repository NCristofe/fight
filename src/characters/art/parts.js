// Body parts shared by the humanoid fighters. Every builder returns closed
// Path2D shapes in hip-local space (see rig.js); the body plans in bodies.js
// pick which ones to use, how thick and in which colors.

import { limb, limbPoints, smooth, ellipse, placed, corner, scaled, curve, stroke } from './paint.js';
import { add, mix, sub, unit, pt, lerp, limbDir, upDir, fwdDir, angleOf, clamp01 } from './rig.js';

// Half-widths along each segment (start -> end). Front = shin/biceps side.
export const PROFILE = {
  thighF: [8, 8.8, 8, 6.8, 5.6],
  thighB: [8.4, 9.4, 8.4, 6.6, 5.4],
  shinF: [5.6, 5.2, 4.7, 4.1, 3.5],
  shinB: [5.6, 7.6, 6.4, 4.6, 3.5],
  upperF: [5.6, 6.6, 6.2, 5, 4.3],
  upperB: [6, 7, 6.4, 5, 4.3],
  foreF: [4.6, 5.7, 5, 4, 3.4],
  foreB: [4.6, 5.3, 4.7, 3.8, 3.4]
};

/** Position and forward direction along the spine: u 0 = hips, 1 = waist, 2 = neck. */
export function spine(sk, u) {
  if (u <= 1) {
    const c = mix(sk.hip, sk.waist, u);
    return { c, f: sk.fwdP };
  }
  const c = mix(sk.waist, sk.neck, u - 1);
  const k = clamp01((u - 1) * 3);
  return { c, f: unit(mix(sk.fwdP, sk.fwdC, k)) };
}

const STATIONS = [0, 0.5, 1, 1.5, 1.82, 2];
function sampleAt(arr, u) {
  for (let i = 0; i < STATIONS.length - 1; i++) {
    if (u <= STATIONS[i + 1]) {
      const t = (u - STATIONS[i]) / (STATIONS[i + 1] - STATIONS[i]);
      return lerp(arr[i], arr[i + 1], t);
    }
  }
  return arr[arr.length - 1];
}

/** Front and back half-widths of the torso at u, with the turn of the shoulders. */
export function torsoWidth(sk, B, u) {
  const upper = clamp01((u - 1.2) / 0.6);
  return {
    f: sampleAt(B.torsoF, u) + sk.twist * 3 * upper,
    b: sampleAt(B.torsoB, u) - sk.twist * 2 * upper
  };
}

/**
 * Outline of the torso between u0 and u1, optionally thickened (clothes).
 * frontK(u) scales the front width (for necklines and open vests).
 */
export function torsoBand(sk, B, u0, u1, { grow = 0, frontK = () => 1, backK = () => 1, steps = 8, roundBottom = 0 } = {}) {
  const front = [];
  const back = [];
  for (let i = 0; i <= steps; i++) {
    const u = lerp(u0, u1, i / steps);
    const { c, f } = spine(sk, u);
    const w = torsoWidth(sk, B, u);
    front.push(add(c, f, (w.f + grow) * frontK(u)));
    back.push(add(c, f, -(w.b + grow) * backK(u)));
  }
  const pts = [...front, ...back.reverse()];
  if (roundBottom) {
    const { c, f } = spine(sk, u0);
    pts.push(add(c, { x: -f.y, y: f.x }, roundBottom));
  }
  return smooth(pts);
}

export function torso(sk, B) {
  return torsoBand(sk, B, 0, 2, { roundBottom: B.hipW * 0.35 });
}

export function neck(sk, B) {
  const top = mix(sk.neck, sk.head, 0.8);
  return limb(add(sk.neck, sk.fwdC, -1), top, B.neckW, B.neckW);
}

/** A strap or belt across the torso at u (thickness in px). */
export function belt(sk, B, u, thick, grow = 1.5) {
  const du = thick / (B.pelvis + B.chest);
  return torsoBand(sk, B, u - du, u + du, { grow, steps: 3 });
}

// ----- arms -----

export function deltoid(arm, B, k = 1) {
  const d = limbDir(arm.a1);
  return ellipse(add(arm.shoulder, d, B.upperArm * 0.16), B.upperArm * 0.34 * k, B.deltoid * k, angleOf(d));
}

export function upperArm(arm, B, grow = 0) {
  const k = B.arm;
  return limb(arm.shoulder, arm.elbow, scaled(PROFILE.upperF, k).map((v) => v + grow), scaled(PROFILE.upperB, k).map((v) => v + grow));
}

export function foreArm(arm, B, grow = 0, from = 0, to = 1) {
  const k = B.arm;
  const a = mix(arm.elbow, arm.wrist, from);
  const b = mix(arm.elbow, arm.wrist, to);
  const cut = (arr) => {
    const s = scaled(arr, k);
    const at = (t) => {
      const f = t * (s.length - 1);
      const i = Math.min(s.length - 2, Math.floor(f));
      return s[i] + (s[i + 1] - s[i]) * (f - i);
    };
    return [0, 0.25, 0.5, 0.75, 1].map((t) => at(lerp(from, to, t)) + grow);
  };
  return limb(a, b, cut(PROFILE.foreF), cut(PROFILE.foreB));
}

/** Matrix for the hand: origin at the wrist, x along the forearm. */
export function handFrame(arm) {
  return new DOMMatrix().translateSelf(arm.wrist.x, arm.wrist.y).rotateSelf(arm.a2 + 90);
}

// Hand shapes in hand space: x along the forearm, y toward the thumb side.
export function fistPath(h) {
  return smooth([
    pt(-0.2 * h, -0.8 * h),
    pt(0.9 * h, -1.05 * h),
    pt(1.9 * h, -0.95 * h),
    pt(2.35 * h, -0.35 * h),
    pt(2.3 * h, 0.5 * h),
    pt(1.7 * h, 1.0 * h),
    pt(0.6 * h, 0.95 * h),
    pt(-0.2 * h, 0.75 * h)
  ]);
}

export function fistDetail(ctx, h) {
  ctx.globalAlpha *= 0.55;
  curve(ctx, pt(1.65 * h, -0.85 * h), pt(1.95 * h, 0), pt(1.7 * h, 0.85 * h), '#140c18', 1.3);
  curve(ctx, pt(0.5 * h, 0.75 * h), pt(1.2 * h, 0.45 * h), pt(1.55 * h, 0.75 * h), '#140c18', 1.3);
  ctx.globalAlpha /= 0.55;
}

export function openHandPath(h) {
  return smooth([
    pt(-0.2 * h, -0.75 * h),
    pt(1.2 * h, -0.9 * h),
    pt(2.6 * h, -0.55 * h),
    corner(pt(3.0 * h, -0.1 * h)),
    pt(2.7 * h, 0.35 * h),
    pt(1.7 * h, 0.55 * h),
    corner(pt(1.9 * h, 1.15 * h)),
    pt(1.1 * h, 1.0 * h),
    pt(0.2 * h, 0.75 * h)
  ]);
}

export function gloveFrame(arm) {
  return handFrame(arm);
}

/** Boxing glove (x along the forearm). */
export function boxingGlovePath(g) {
  return smooth([
    pt(-0.55 * g, -0.62 * g),
    pt(0.25 * g, -0.72 * g),
    pt(0.65 * g, -1.0 * g),
    pt(1.45 * g, -0.95 * g),
    pt(1.95 * g, -0.3 * g),
    pt(1.9 * g, 0.5 * g),
    pt(1.35 * g, 0.98 * g),
    pt(0.45 * g, 0.88 * g),
    pt(-0.55 * g, 0.62 * g)
  ]);
}

// ----- legs -----

export function thigh(leg, B, grow = 0, k = B.leg) {
  return limb(leg.root, leg.knee, scaled(PROFILE.thighF, k).map((v) => v + grow), scaled(PROFILE.thighB, k).map((v) => v + grow));
}

export function shin(leg, B, grow = 0, k = B.leg, calf = 1) {
  const back = scaled(PROFILE.shinB, k).map((v, i) => (i === 1 || i === 2 ? v * calf : v) + grow);
  return limb(leg.knee, leg.ankle, scaled(PROFILE.shinF, k).map((v) => v + grow), back);
}

/** Matrix for the foot: origin at the ankle, x toward the toes, y down. */
export function footFrame(leg) {
  return new DOMMatrix().translateSelf(leg.ankle.x, leg.ankle.y).rotateSelf(leg.footAngle);
}

export function barefootPath(f, h) {
  return smooth([
    pt(-0.08 * f, -0.9 * h),
    pt(-0.3 * f, -0.1 * h),
    pt(-0.3 * f, 0.9 * h),
    pt(0.3 * f, 1.0 * h),
    pt(0.8 * f, 0.95 * h),
    pt(0.88 * f, 0.4 * h),
    pt(0.62 * f, -0.05 * h),
    pt(0.25 * f, -0.55 * h),
    pt(0.12 * f, -1.0 * h)
  ]);
}

export function shoePath(f, h, { high = 0 } = {}) {
  return smooth([
    pt(-0.18 * f, -(1.3 + high) * h),
    pt(-0.34 * f, -0.2 * h),
    corner(pt(-0.34 * f, 1.1 * h)),
    corner(pt(0.78 * f, 1.1 * h)),
    pt(0.95 * f, 0.55 * h),
    pt(0.82 * f, -0.1 * h),
    pt(0.4 * f, -0.55 * h),
    pt(0.22 * f, -(1.4 + high) * h)
  ]);
}

export function soleDetail(ctx, f, h, color) {
  stroke(ctx, [pt(-0.3 * f, 0.78 * h), pt(0.8 * f, 0.78 * h)], color, h * 0.5);
}

export { placed, limbPoints, ellipse, smooth, corner, add, mix, sub, unit, pt, lerp, limbDir, upDir, fwdDir, angleOf };
