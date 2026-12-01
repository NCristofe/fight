// Draws a fighter from a skeleton pose plus its "look" (proportions, palette
// and style). Comic-book shapes: thick outline, flat color, one highlight and
// one shadow band. All art is code, no images.
const D2R = Math.PI / 180;
const OUTLINE = '#0b0709';

// direction of a limb hanging at angle `a` (see poses.js)
const limbDir = (a) => ({ x: -Math.sin(a * D2R), y: Math.cos(a * D2R) });
const add = (p, d, len) => ({ x: p.x + d.x * len, y: p.y + d.y * len });
const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function solveSkeleton(pose, look) {
  const hip = { x: 0, y: 0 };
  const leg = (angles) => {
    const knee = add(hip, limbDir(angles.hip), look.thigh);
    const foot = add(knee, limbDir(angles.hip + angles.knee), look.shin);
    return { knee, foot };
  };
  const legFront = leg(pose.legFront);
  const legBack = leg(pose.legBack);

  const lean = pose.bodyLean * D2R;
  const up = { x: Math.sin(lean), y: -Math.cos(lean) };
  const chest = add(hip, up, look.torso);
  const arm = (angles, side) => {
    const shoulder = { x: chest.x - up.x * 7 + side, y: chest.y - up.y * 7 };
    const a = angles.shoulder + pose.bodyLean;
    const elbow = add(shoulder, limbDir(a), look.upperArm);
    const hand = add(elbow, limbDir(a + angles.elbow), look.foreArm);
    return { shoulder, elbow, hand };
  };
  const headAngle = (pose.bodyLean + pose.headTilt) * D2R;
  const head = add(chest, { x: Math.sin(headAngle), y: -Math.cos(headAngle) }, look.head + 3);

  return {
    hip,
    chest,
    head,
    headAngle,
    legFront,
    legBack,
    armFront: arm(pose.armFront, look.shoulderW * 0.22),
    armBack: arm(pose.armBack, -look.shoulderW * 0.24)
  };
}

/** Tapered round-ended segment. `bulge` swells the middle like a muscle. */
function capsule(ctx, a, b, wa, wb, fill, { bulge = 0, shade = true } = {}) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const mid = mix(a, b, 0.45);
  const wm = (wa + wb) / 2 / 2 + bulge;
  const path = (g) => {
    ctx.beginPath();
    ctx.arc(a.x, a.y, wa / 2 + g, angle + Math.PI / 2, angle - Math.PI / 2);
    ctx.quadraticCurveTo(mid.x - nx * (wm + g), mid.y - ny * (wm + g), b.x - nx * (wb / 2 + g), b.y - ny * (wb / 2 + g));
    ctx.arc(b.x, b.y, wb / 2 + g, angle - Math.PI / 2, angle + Math.PI / 2);
    ctx.quadraticCurveTo(mid.x + nx * (wm + g), mid.y + ny * (wm + g), a.x + nx * (wa / 2 + g), a.y + ny * (wa / 2 + g));
    ctx.closePath();
  };
  ctx.fillStyle = OUTLINE;
  path(2.2);
  ctx.fill();
  ctx.fillStyle = fill;
  path(0);
  ctx.fill();
  if (!shade) return;
  // light from above-front, shadow underneath
  const side = ny < 0 ? 1 : -1;
  ctx.lineCap = 'round';
  for (const [dir, color, width] of [[side, 'rgba(255,255,255,0.22)', 0.2], [-side, 'rgba(0,0,0,0.25)', 0.32]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, Math.min(wa, wb) * width);
    ctx.beginPath();
    ctx.moveTo(a.x + nx * dir * wa * 0.24, a.y + ny * dir * wa * 0.24);
    ctx.quadraticCurveTo(mid.x + nx * dir * wm * 0.55, mid.y + ny * dir * wm * 0.55, b.x + nx * dir * wb * 0.24, b.y + ny * dir * wb * 0.24);
    ctx.stroke();
  }
}

function disc(ctx, p, r, fill) {
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r + 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.arc(p.x + r * 0.25, p.y - r * 0.3, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
}

function shape(ctx, points, fill) {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fill();
}

const pt = (x, y) => ({ x, y });

function line(ctx, points, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
}

// how each fighter dresses its legs
const LEGS = {
  raio: { thigh: 'pants', shin: 'pants', boot: [0.7, 'boots'] },
  touro: { thigh: 'skin', shin: 'skin', boot: [0.15, 'boots'], trunks: 0.38 },
  jade: { thigh: 'pants', shin: 'pants', boot: null, baggy: 1.18 },
  beto: { thigh: 'skin', shin: 'skin', boot: [0.4, 'boots'], trunks: 0.8 },
  onca: { thigh: 'skin', shin: 'skin', boot: null, trunks: 0.55, spots: true }
};

function drawSpots(ctx, a, b, w) {
  ctx.fillStyle = 'rgba(40,20,6,0.8)';
  for (const [t, off] of [[0.3, 0.18], [0.55, -0.2], [0.8, 0.1]]) {
    const p = mix(a, b, t);
    ctx.beginPath();
    ctx.ellipse(p.x + off * w, p.y, w * 0.14, w * 0.11, t * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLeg(ctx, sk, leg, look, c) {
  const style = LEGS[look.style];
  const w = look.legW;
  const baggy = style.baggy || 1;
  capsule(ctx, sk.hip, leg.knee, w * 1.2, w * 0.82 * baggy, c[style.thigh], { bulge: 1.5 });
  capsule(ctx, leg.knee, leg.foot, w * 0.84 * baggy, w * 0.56 * baggy, c[style.shin], { bulge: look.style === 'jade' ? 1 : 2 });
  if (style.spots) {
    drawSpots(ctx, sk.hip, leg.knee, w);
    drawSpots(ctx, leg.knee, leg.foot, w * 0.8);
  }
  if (style.trunks) {
    capsule(ctx, sk.hip, mix(sk.hip, leg.knee, style.trunks), w * 1.3, w * 1.1, c.pants);
    if (look.style === 'beto') line(ctx, [sk.hip, mix(sk.hip, leg.knee, style.trunks)], c.accent, 3);
  }
  const shinAngle = Math.atan2(leg.foot.y - leg.knee.y, leg.foot.x - leg.knee.x) - Math.PI / 2;
  const toe = pt(leg.foot.x + Math.cos(shinAngle) * w * 0.85, leg.foot.y + Math.sin(shinAngle) * w * 0.85);
  if (style.boot) {
    capsule(ctx, mix(leg.knee, leg.foot, style.boot[0]), leg.foot, w * 0.8, w * 0.68, c[style.boot[1]]);
    capsule(ctx, leg.foot, toe, w * 0.68, w * 0.52, c[style.boot[1]]);
  } else {
    capsule(ctx, leg.foot, toe, w * 0.55, w * 0.46, c.skin);
    if (look.style === 'jade') line(ctx, [mix(leg.knee, leg.foot, 0.86), mix(leg.knee, leg.foot, 0.92)], c.accent, w * 0.7);
    if (look.style === 'onca') drawClaws(ctx, toe, shinAngle, w * 0.35);
  }
}

function drawClaws(ctx, p, angle, size) {
  for (const o of [-0.6, 0, 0.6]) {
    const dir = pt(Math.cos(angle + o), Math.sin(angle + o));
    const side = pt(-dir.y, dir.x);
    shape(ctx, [add(p, side, 2), add(p, dir, size * 1.7), add(p, side, -2)], '#fff3d6');
  }
}

function drawArm(ctx, arm, look, c) {
  const w = look.armW;
  const angle = Math.atan2(arm.hand.y - arm.elbow.y, arm.hand.x - arm.elbow.x);
  capsule(ctx, arm.shoulder, arm.elbow, w * 1.18, w * 0.82, c.skin, { bulge: 2 });
  capsule(ctx, arm.elbow, arm.hand, w * 0.94, w * 0.66, c.skin, { bulge: 1.5 });
  switch (look.style) {
    case 'raio':
      capsule(ctx, arm.shoulder, mix(arm.shoulder, arm.elbow, 0.55), w * 1.3, w * 1.08, c.top);
      capsule(ctx, mix(arm.elbow, arm.hand, 0.5), arm.hand, w * 0.9, w * 0.86, c.gloves);
      disc(ctx, arm.hand, look.fist, c.gloves);
      break;
    case 'beto':
      capsule(ctx, mix(arm.elbow, arm.hand, 0.62), mix(arm.elbow, arm.hand, 0.9), w * 0.82, w * 0.8, '#f4f4f4');
      disc(ctx, add(arm.hand, pt(Math.cos(angle), Math.sin(angle)), 3), look.fist, c.gloves);
      disc(ctx, add(arm.hand, pt(Math.cos(angle - 1.6), Math.sin(angle - 1.6)), look.fist * 0.55), look.fist * 0.42, c.gloves);
      break;
    case 'onca':
      drawSpots(ctx, arm.shoulder, arm.elbow, w);
      drawClaws(ctx, arm.hand, angle, look.fist);
      disc(ctx, arm.hand, look.fist, c.skin);
      break;
    case 'jade':
      capsule(ctx, mix(arm.elbow, arm.hand, 0.6), mix(arm.elbow, arm.hand, 0.88), w * 0.86, w * 0.8, c.gloves);
      disc(ctx, arm.hand, look.fist, c.skin);
      break;
    default: // touro: elbow pads and taped fists
      disc(ctx, arm.elbow, w * 0.44, c.pants);
      capsule(ctx, mix(arm.elbow, arm.hand, 0.5), mix(arm.elbow, arm.hand, 0.92), w * 0.96, w * 0.84, c.gloves);
      disc(ctx, arm.hand, look.fist, c.skin);
  }
}

function drawTorso(ctx, sk, look, c) {
  const dx = sk.chest.x - sk.hip.x;
  const dy = sk.chest.y - sk.hip.y;
  const len = Math.hypot(dx, dy) || 1;
  const side = pt(-dy / len, dx / len); // perpendicular, points forward
  const at = (t, w) => {
    const m = mix(sk.hip, sk.chest, t);
    return [add(m, side, -w / 2), add(m, side, w / 2)];
  };
  const waist = look.style === 'jade' ? 0.82 : 0.95;
  const [wl, wr] = at(0, look.waistW * 1.05);
  const [ml, mr] = at(0.38, look.waistW * waist);
  const [cl, cr] = at(0.76, look.shoulderW);
  const [sl, sr] = at(1, look.shoulderW * 0.74);
  const outline = [wl, ml, cl, sl, sr, cr, mr, wr];
  const belt = (color, width) => line(ctx, [mix(wl, ml, 0.2), mix(wr, mr, 0.2)], color, width);
  // chest and abdomen lines on bare skin
  const abs = () => {
    ctx.globalAlpha *= 0.35;
    line(ctx, [mix(sl, sr, 0.62), mix(ml, mr, 0.62), mix(wl, wr, 0.6)], OUTLINE, 2);
    line(ctx, [mix(cl, cr, 0.32), mix(cl, cr, 0.9)], OUTLINE, 2);
    line(ctx, [mix(ml, mr, 0.45), mix(ml, mr, 0.85)], OUTLINE, 1.6);
    ctx.globalAlpha /= 0.35;
  };
  const shadow = () => {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    for (const [i, p] of [wl, ml, cl, sl, mix(sl, sr, 0.28), mix(cl, cr, 0.24), mix(ml, mr, 0.3), mix(wl, wr, 0.3)].entries()) {
      if (i) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
    }
    ctx.fill();
  };

  switch (look.style) {
    case 'raio':
      shape(ctx, outline, c.top);
      shape(ctx, [mix(sl, sr, 0.35), mix(sl, sr, 0.95), mix(mr, ml, 0.3)], c.skin);
      belt(c.accent, 8);
      line(ctx, [mix(wl, wr, 0.8), add(mix(wl, wr, 0.9), side, 5)], c.accent, 4);
      break;
    case 'touro':
      shape(ctx, outline, c.skin);
      abs();
      shape(ctx, [wl, ml, mix(ml, cl, 0.4), mix(mr, cr, 0.4), mr, wr], c.top);
      line(ctx, [mix(sl, sr, 0.2), mix(ml, mr, 0.35)], c.top, 9);
      line(ctx, [mix(sl, sr, 0.8), mix(ml, mr, 0.75)], c.top, 9);
      belt(c.accent, 9);
      break;
    case 'jade':
      shape(ctx, outline, c.skin);
      shape(ctx, [mix(ml, cl, 0.75), sl, sr, mix(mr, cr, 0.85), add(mix(cl, cr, 0.9), side, 3)], c.top);
      belt(c.accent, 7);
      // loose end of the capoeira cord
      line(ctx, [mix(wl, wr, 0.2), add(add(sk.hip, side, -look.waistW * 0.6), pt(0, 1), 22)], c.accent, 4);
      break;
    case 'beto':
      shape(ctx, outline, c.skin);
      abs();
      shape(ctx, [wl, mix(wl, ml, 0.55), mix(wr, mr, 0.55), wr], c.pants);
      belt(c.accent, 7);
      break;
    default: // onca: fur, pale belly, spots
      shape(ctx, outline, c.skin);
      shape(ctx, [mix(wl, wr, 0.62), mix(ml, mr, 0.55), mix(cl, cr, 0.66), mix(sl, sr, 0.9), cr, mr, wr], c.top);
      drawSpots(ctx, mix(wl, wr, 0.2), mix(sl, sr, 0.2), look.waistW);
      drawSpots(ctx, mix(sl, sr, 0.5), mix(wl, wr, 0.45), look.waistW);
      belt(c.pants, 9);
  }
  shadow();
}

function drawEye(ctx, r, color = OUTLINE) {
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(r * 0.5, -r * 0.04, r * 0.2, r * 0.13, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(r * 0.57, -r * 0.03, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  line(ctx, [pt(r * 0.2, -r * 0.34), pt(r * 0.86, -r * 0.16)], OUTLINE, 2.8);
}

function drawHead(ctx, sk, look, c, time) {
  const r = look.head;
  const wave = Math.sin(time / 90) * 3;
  ctx.save();
  ctx.translate(sk.head.x, sk.head.y);
  ctx.rotate(sk.headAngle);
  ctx.lineJoin = 'round';

  if (look.style === 'jade') {
    // braided ponytail behind the head
    for (let i = 0; i < 6; i++) {
      disc(ctx, pt(-r * (0.8 + i * 0.36), -r * 0.45 + i * r * 0.42 + wave * (i / 5)), r * (0.42 - i * 0.035), i === 4 ? c.accent : c.hair);
    }
  }
  if (look.style === 'onca') {
    shape(ctx, [pt(-r * 0.8, -r * 0.45), pt(-r * 0.75, -r * 1.55), pt(-r * 0.05, -r * 0.85)], c.skin);
    shape(ctx, [pt(r * 0.05, -r * 0.85), pt(r * 0.55, -r * 1.5), pt(r * 0.8, -r * 0.55)], c.skin);
  }

  // neck and face
  disc(ctx, pt(0, 0), r, c.skin);

  switch (look.style) {
    case 'raio':
      shape(ctx, [
        pt(-r, 2), pt(-r * 1.55, -r * 0.55), pt(-r * 0.8, -r * 0.7), pt(-r * 1.05, -r * 1.55), pt(-r * 0.1, -r * 1.05),
        pt(r * 0.4, -r * 1.7), pt(r * 0.55, -r * 0.9), pt(r * 1.25, -r * 0.95), pt(r * 0.9, -r * 0.35), pt(0, -r * 0.45)
      ], c.hair);
      line(ctx, [pt(-r * 0.95, -r * 0.25), pt(r * 0.95, -r * 0.34)], c.accent, 5);
      line(ctx, [pt(-r, -r * 0.2), pt(-r * 1.7, r * 0.15 + wave), pt(-r * 2.4, r * 0.1 - wave)], c.accent, 4);
      drawEye(ctx, r);
      break;
    case 'touro':
      shape(ctx, [pt(-r * 0.9, -r * 0.35), pt(-r * 0.75, -r * 1.35), pt(r * 0.1, -r * 1.55), pt(r * 0.75, -r * 1.15), pt(r * 0.5, -r * 0.8), pt(-r * 0.2, -r * 0.95)], c.hair);
      shape(ctx, [pt(-r * 0.15, r * 0.2), pt(r * 0.95, r * 0.25), pt(r * 0.85, r * 1.05), pt(r * 0.2, r * 1.35), pt(-r * 0.4, r * 0.8)], c.hair);
      drawEye(ctx, r);
      break;
    case 'jade':
      shape(ctx, [pt(-r * 1.05, r * 0.2), pt(-r * 0.95, -r * 0.75), pt(-r * 0.15, -r * 1.18), pt(r * 0.75, -r * 0.9), pt(r * 1.02, -r * 0.35), pt(r * 0.2, -r * 0.55), pt(-r * 0.45, -r * 0.2)], c.hair);
      line(ctx, [pt(-r * 0.9, -r * 0.55), pt(r * 0.85, -r * 0.62)], c.accent, 3.5);
      disc(ctx, pt(-r * 0.15, r * 0.4), r * 0.17, c.accent);
      drawEye(ctx, r);
      line(ctx, [pt(r * 0.55, r * 0.5), pt(r * 0.85, r * 0.44)], '#7a2b30', 3);
      break;
    case 'beto':
      shape(ctx, [pt(-r * 0.98, -r * 0.1), pt(-r * 0.8, -r * 0.8), pt(0, -r * 1.12), pt(r * 0.82, -r * 0.82), pt(r * 0.88, -r * 0.5), pt(0, -r * 0.7), pt(-r * 0.6, -r * 0.4)], c.hair);
      drawEye(ctx, r);
      line(ctx, [pt(r * 0.35, r * 0.62), pt(r * 0.8, r * 0.56)], c.hair, 3);
      line(ctx, [pt(r * 0.1, -r * 0.62), pt(r * 0.34, -r * 0.18)], c.accent, 2);
      break;
    default: {
      // onca: muzzle, nose, fangs and glowing eye
      disc(ctx, pt(r * 0.72, r * 0.36), r * 0.5, c.top);
      shape(ctx, [pt(r * 0.95, r * 0.02), pt(r * 1.3, r * 0.1), pt(r * 1.12, r * 0.34)], OUTLINE);
      line(ctx, [pt(r * 0.45, r * 0.6), pt(r * 1.05, r * 0.52)], OUTLINE, 2.5);
      shape(ctx, [pt(r * 0.6, r * 0.6), pt(r * 0.72, r * 0.98), pt(r * 0.8, r * 0.58)], '#fff');
      shape(ctx, [pt(r * 0.9, r * 0.55), pt(r * 0.96, r * 0.82), pt(r * 1.04, r * 0.52)], '#fff');
      ctx.fillStyle = 'rgba(40,20,6,0.8)';
      for (const [x, y] of [[-0.5, -0.4], [-0.2, 0.35], [-0.65, 0.2], [0.05, -0.65]]) {
        ctx.beginPath();
        ctx.arc(r * x, r * y, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
      drawEye(ctx, r, '#0b0709');
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.arc(r * 0.54, -r * 0.04, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawTail(ctx, sk, c, time) {
  const sway = Math.sin(time / 260) * 10;
  const points = [sk.hip, pt(-26, 6), pt(-46, -6 + sway * 0.4), pt(-56, -30 + sway), pt(-50, -48 + sway)];
  for (let i = 1; i < points.length; i++) capsule(ctx, points[i - 1], points[i], 11 - i, 10 - i, i === points.length - 1 ? c.hair : c.skin, { shade: false });
}

/**
 * opts: palette (index), flash, alpha, tint (single flat color for
 * afterimages), glow (aura color), time (ms, for idle details).
 */
export function drawCharacter(ctx, x, feetY, facing, pose, look, opts = {}) {
  const { palette = 0, flash = false, alpha = 1, tint = null, glow = null, time = 0 } = opts;
  let colors = look.palettes[palette % look.palettes.length];
  const flat = tint || (flash ? '#ffffff' : null);
  if (flat) colors = Object.fromEntries(Object.keys(colors).map((k) => [k, flat]));

  const sk = solveSkeleton(pose, look);
  // the lowest foot decides ground contact, so bent knees lower the body
  const groundShift = -Math.max(sk.legFront.foot.y, sk.legBack.foot.y) - look.legW * 0.4;
  const middle = -look.torso * 0.4;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, feetY);
  ctx.scale(facing, 1);
  ctx.translate(pose.offsetX, pose.offsetY);
  if (pose.tilt) ctx.rotate(pose.tilt * D2R);
  ctx.translate(0, groundShift);
  if (pose.spin) {
    ctx.translate(0, middle);
    ctx.rotate(pose.spin * D2R);
    ctx.translate(0, -middle);
  }
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 22;
  }

  drawArm(ctx, sk.armBack, look, colors);
  if (look.style === 'onca') drawTail(ctx, sk, colors, time);
  drawLeg(ctx, sk, sk.legBack, look, colors);
  drawTorso(ctx, sk, look, colors);
  drawHead(ctx, sk, look, colors, time);
  drawLeg(ctx, sk, sk.legFront, look, colors);
  drawArm(ctx, sk.armFront, look, colors);

  ctx.restore();
}

/** Head-and-shoulders portrait filling a square canvas (select screen, HUD). */
export function drawPortrait(canvas, fighter, { palette = 0, facing = 1 } = {}) {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const { look, poses, color } = fighter;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, color);
  bg.addColorStop(1, '#12101a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  // speed lines behind the head
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = size * 0.04;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(-10, size * (0.15 + i * 0.22));
    ctx.lineTo(size + 10, size * (i * 0.22 - 0.2));
    ctx.stroke();
  }
  const sk = solveSkeleton(poses.guard, look);
  const groundShift = -Math.max(sk.legFront.foot.y, sk.legBack.foot.y) - look.legW * 0.4;
  const scale = size / (look.head * 4.4);
  const headX = (sk.head.x + poses.guard.offsetX) * facing;
  const headY = sk.head.y + groundShift;
  drawCharacter(ctx, size / 2 - headX * scale, size * 0.46 - headY * scale, facing, poses.guard, scaledLook(look, scale), { palette });
}

// a look with every length multiplied, so portraits keep crisp outlines
function scaledLook(look, k) {
  const out = { ...look };
  for (const key of ['thigh', 'shin', 'torso', 'upperArm', 'foreArm', 'head', 'shoulderW', 'waistW', 'armW', 'legW', 'fist']) out[key] = look[key] * k;
  return out;
}
