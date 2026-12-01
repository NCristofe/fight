// Skeleton poses. All poses are authored for a fighter facing right.
//
// ANGLE CONVENTION: 0 = limb hangs straight down, NEGATIVE = swings to the
// front/up, POSITIVE = swings backward. bodyLean/headTilt: positive leans
// forward. Elbows fold with negative values, knees with positive values.
// offsetX/offsetY move the whole body, tilt rotates it about the feet
// (negative = falls backward), spin rotates it about its middle.
// The renderer keeps the lowest foot on the ground, so crouches only need leg
// angles.

const DEFAULT = {
  bodyLean: 6,
  headTilt: 0,
  armFront: { shoulder: -45, elbow: -95 },
  armBack: { shoulder: -15, elbow: -120 },
  legFront: { hip: -24, knee: 18 },
  legBack: { hip: 20, knee: 22 },
  tilt: 0,
  spin: 0,
  offsetX: 0,
  offsetY: 0
};

/** Short form for limbs: [shoulder, elbow] / [hip, knee]. */
export function makePose(base = DEFAULT, o = {}) {
  const arm = (v, d) => (v ? { shoulder: v[0], elbow: v[1] } : d);
  const leg = (v, d) => (v ? { hip: v[0], knee: v[1] } : d);
  return {
    bodyLean: o.lean ?? base.bodyLean,
    headTilt: o.head ?? base.headTilt,
    armFront: arm(o.af, base.armFront),
    armBack: arm(o.ab, base.armBack),
    legFront: leg(o.lf, base.legFront),
    legBack: leg(o.lb, base.legBack),
    tilt: o.tilt ?? 0,
    spin: o.spin ?? 0,
    offsetX: o.x ?? 0,
    offsetY: o.y ?? 0
  };
}

const lerp = (a, b, t) => a + (b - a) * t;

export function lerpPose(a, b, t) {
  const arm = (p, q) => ({ shoulder: lerp(p.shoulder, q.shoulder, t), elbow: lerp(p.elbow, q.elbow, t) });
  const leg = (p, q) => ({ hip: lerp(p.hip, q.hip, t), knee: lerp(p.knee, q.knee, t) });
  return {
    bodyLean: lerp(a.bodyLean, b.bodyLean, t),
    headTilt: lerp(a.headTilt, b.headTilt, t),
    armFront: arm(a.armFront, b.armFront),
    armBack: arm(a.armBack, b.armBack),
    legFront: leg(a.legFront, b.legFront),
    legBack: leg(a.legBack, b.legBack),
    tilt: lerp(a.tilt, b.tilt, t),
    spin: lerp(a.spin, b.spin, t),
    offsetX: lerp(a.offsetX, b.offsetX, t),
    offsetY: lerp(a.offsetY, b.offsetY, t)
  };
}

export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeIn = (t) => t * t;
export const clamp01 = (t) => Math.max(0, Math.min(1, t));

/** Builds the state poses every fighter needs from its own fighting stance. */
export function basePoses(guard) {
  const p = (o) => makePose(guard, o);
  return {
    guard,
    breathe: p({ lean: guard.bodyLean + 3, lf: [-28, 28], lb: [22, 32] }),
    walk: [
      p({ lf: [-38, 10], lb: [24, 30] }),
      p({ lf: [-6, 14], lb: [-20, 72] }),
      p({ lf: [24, 30], lb: [-38, 10] }),
      p({ lf: [-20, 72], lb: [-6, 14] })
    ],
    dash: p({ lean: 30, lf: [-60, 40], lb: [45, 20], af: [20, -70], ab: [45, -60] }),
    backdash: p({ lean: -18, lf: [-45, 30], lb: [10, 70], y: -8 }),
    crouch: p({ lean: 18, lf: [-78, 112], lb: [34, 114] }),
    jumpRise: p({ lean: 8, lf: [-80, 100], lb: [-15, 110], af: [-80, -80], ab: [-50, -90] }),
    jumpFall: p({ lean: 2, lf: [-25, 20], lb: [25, 20], af: [-100, -40], ab: [-70, -50] }),
    block: p({ lean: -6, head: 6, af: [-72, -118], ab: [-62, -126], x: -4 }),
    crouchBlock: p({ lean: 6, head: 6, af: [-78, -112], ab: [-68, -120], lf: [-78, 112], lb: [34, 114] }),
    hit: p({ lean: -28, head: -18, af: [35, -30], ab: [60, -25], lf: [-8, 22], lb: [32, 40], x: -12 }),
    hitHeavy: p({ lean: -40, head: -26, af: [70, -20], ab: [95, -20], lf: [-20, 40], lb: [30, 55], x: -18 }),
    airhit: p({ lean: -30, head: -20, af: [-150, -20], ab: [-120, -20], lf: [-60, 60], lb: [-20, 50], spin: -45 }),
    down: p({ lean: -4, head: -4, af: [110, -10], ab: [125, -10], lf: [-8, 8], lb: [8, 8], tilt: -90, x: -30, y: -10 }),
    getup: p({ lean: 28, lf: [-85, 120], lb: [30, 120] }),
    win: p({ lean: -6, af: [-170, -10], ab: [25, -35], lf: [-18, 12], lb: [14, 14] }),
    grabbed: p({ lean: -10, head: -10, af: [-120, -30], ab: [-90, -30], lf: [-30, 50], lb: [20, 60] })
  };
}
