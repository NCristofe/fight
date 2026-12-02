// Turns a pose (joint angles, see poses.js) into joint positions for one body.
//
// Local space: origin at the hips, x forward (the fighter faces right), y down.
// The spine bends in two pieces (pelvis and chest), the torso turns toward the
// arm that punches ("twist"), feet stay flat while on the floor and point when
// in the air. Bodies with `meta` > 0 stand on their toes like a cat.

export const D2R = Math.PI / 180;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const pt = (x, y) => ({ x, y });
export const add = (p, d, k = 1) => ({ x: p.x + d.x * k, y: p.y + d.y * k });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const len = (v) => Math.hypot(v.x, v.y);
export const unit = (v) => {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
};
/** Direction a limb hangs at angle `a` (degrees): 0 = down, negative = forward. */
export const limbDir = (a) => ({ x: -Math.sin(a * D2R), y: Math.cos(a * D2R) });
/** Direction of a spine leaning `a` degrees forward: 0 = straight up. */
export const upDir = (a) => ({ x: Math.sin(a * D2R), y: -Math.cos(a * D2R) });
/** Forward perpendicular of upDir(a). */
export const fwdDir = (a) => ({ x: Math.cos(a * D2R), y: Math.sin(a * D2R) });
/** Screen angle (degrees) of a direction vector. */
export const angleOf = (v) => Math.atan2(v.y, v.x) / D2R;

function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/**
 * pose: see poses.js. b: the body (proportions in px).
 * Returns every joint plus `groundShift`, the vertical offset that puts the
 * lowest foot on the floor.
 */
export function solveRig(pose, b) {
  const lean = pose.bodyLean;
  const hip = pt(0, 0);
  const pelvisA = lean * 0.45;
  const chestA = lean * 1.12;
  const waist = add(hip, upDir(pelvisA), b.pelvis);
  const neck = add(waist, upDir(chestA), b.chest);
  const fwdP = fwdDir(pelvisA);
  const fwdC = fwdDir(chestA);

  // the torso turns toward whichever hand reaches further forward
  const reach = (arm) => {
    const a1 = (arm.shoulder + lean) * D2R;
    const a2 = a1 + arm.elbow * D2R;
    return -b.upperArm * Math.sin(a1) - b.foreArm * Math.sin(a2);
  };
  const twist = clamp((reach(pose.armFront) - reach(pose.armBack)) / ((b.upperArm + b.foreArm) * 1.3) + (pose.twist || 0), -1, 1);

  const sBase = add(neck, upDir(chestA), -b.shoulderDrop);
  const arm = (angles, shoulder) => {
    const a1 = angles.shoulder + lean;
    const elbow = add(shoulder, limbDir(a1), b.upperArm);
    const a2 = a1 + angles.elbow;
    const wrist = add(elbow, limbDir(a2), b.foreArm);
    return { shoulder, elbow, wrist, a1, a2, hand: add(wrist, limbDir(a2), b.hand * 1.1) };
  };
  const armFront = arm(pose.armFront, add(sBase, fwdC, b.shoulderW * (0.06 + 0.16 * twist)));
  const armBack = arm(pose.armBack, add(sBase, fwdC, -b.shoulderW * (0.14 + 0.16 * twist)));

  const hipOff = b.hipW * (0.12 - 0.12 * twist);
  const digi = b.meta > 0;
  const leg = (angles, root) => {
    // cat legs: thigh further forward, shin swept back, then the long foot
    const a1 = digi ? angles.hip - 18 : angles.hip;
    const knee = add(root, limbDir(a1), b.thigh);
    const a2 = digi ? angles.hip + angles.knee + 34 : angles.hip + angles.knee;
    const ankle = add(knee, limbDir(a2), b.shin);
    return { root, knee, ankle, a1, a2 };
  };
  const legFront = leg(pose.legFront, add(hip, fwdP, hipOff));
  const legBack = leg(pose.legBack, add(hip, fwdP, -hipOff));

  // feet: flat on the floor, pointed in the air
  const legs = [legFront, legBack];
  const reachDown = digi ? b.meta : b.ankleH;
  const lowest = Math.max(...legs.map((l) => l.ankle.y)) + reachDown;
  let ground = -Infinity;
  for (const l of legs) {
    const above = lowest - (l.ankle.y + reachDown);
    const g = pose.air ? 0 : clamp01(1 - above / 16);
    l.grounded = g;
    if (digi) {
      const m = lerp(l.a2 - 30, -14, g);
      l.hock = l.ankle;
      l.ankle = add(l.hock, limbDir(m), b.meta);
      l.a3 = m;
    }
    const shin = limbDir(l.a2);
    const air = Math.atan2(shin.y, shin.x) - Math.PI / 2 + 0.5;
    // a back leg stretched far behind stands on the ball of the foot
    const heelUp = l.a2 > 24 ? Math.min(0.75, (l.a2 - 24) * 0.022) : 0;
    const fa = lerpAngle(air, heelUp, g);
    const fd = pt(Math.cos(fa), Math.sin(fa));
    const down = pt(-fd.y, fd.x);
    l.footDir = fd;
    l.footAngle = fa / D2R;
    l.heel = add(l.ankle, fd, -b.foot * 0.24);
    l.toe = add(l.ankle, fd, b.foot * 0.76);
    l.sole = [add(l.heel, down, b.ankleH), add(l.toe, down, b.ankleH * 0.55)];
    ground = Math.max(ground, l.sole[0].y, l.sole[1].y);
  }

  const headA = lean * 0.9 + pose.headTilt;
  const head = add(neck, upDir(headA), b.neck + b.head * 0.82);

  return {
    hip,
    waist,
    neck,
    head,
    headAngle: headA,
    pelvisA,
    chestA,
    fwdP,
    fwdC,
    twist,
    armFront,
    armBack,
    legFront,
    legBack,
    groundShift: -ground
  };
}

/** Local (hip) space -> world, as a DOMMatrix. */
export function rigMatrix(x, feetY, facing, pose, sk, b) {
  const m = new DOMMatrix();
  m.translateSelf(x, feetY);
  m.scaleSelf(facing, 1);
  m.translateSelf(pose.offsetX, pose.offsetY);
  const sq = pose.squash ?? 1;
  if (Math.abs(sq - 1) > 0.002) m.scaleSelf(1 + (1 - sq) * 0.8, sq);
  if (pose.tilt) m.rotateSelf(pose.tilt);
  m.translateSelf(0, sk.groundShift);
  if (pose.spin) {
    const mid = -(b.pelvis + b.chest) * 0.45;
    m.translateSelf(0, mid);
    m.rotateSelf(pose.spin);
    m.translateSelf(0, -mid);
  }
  return m;
}
