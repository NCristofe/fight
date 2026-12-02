// One body plan per fighter. Each returns the layers to paint, back to front.
// They share the skeleton (rig.js) and the part shapes (parts.js) but choose
// their own build, clothes, hands, feet, head and loose parts, so the five
// fighters read as five different people (and one jaguar) at a glance.

import {
  PROFILE,
  torso,
  torsoBand,
  neck,
  belt,
  deltoid,
  upperArm,
  foreArm,
  handFrame,
  fistPath,
  fistDetail,
  openHandPath,
  boxingGlovePath,
  thigh,
  shin,
  footFrame,
  barefootPath,
  shoePath,
  soleDetail,
  spine,
  torsoWidth
} from './parts.js';
import { limb, smooth, ellipse, placed, corner, scaled, ribbon, stroke, curve, OUTLINE, poly } from './paint.js';
import { add, mix, sub, unit, pt, lerp, limbDir, upDir, angleOf, clamp01 } from './rig.js';
import { arc } from './secondary.js';

const INK = OUTLINE;

// ----- helpers -----

const headMatrix = (sk) => new DOMMatrix().translateSelf(sk.head.x, sk.head.y).rotateSelf(sk.headAngle);
const toLocal = (m, p) => {
  const w = m.transformPoint(new DOMPoint(p.x, p.y));
  return { x: w.x, y: w.y };
};
const inFrame = (m, fn) => (ctx) => {
  ctx.save();
  ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
  fn(ctx);
  ctx.restore();
};
const clipped = (path, fn) => (ctx) => {
  ctx.save();
  ctx.clip(path);
  fn(ctx);
  ctx.restore();
};
const fade = (ctx, alpha, fn) => {
  ctx.globalAlpha *= alpha;
  fn();
  ctx.globalAlpha /= alpha;
};

function eye(ctx, r, { x = 0.5, y = -0.1, iris = INK, lash = false, brow = 1, cat = false, glow = null } = {}) {
  const cx = x * r;
  const cy = y * r;
  ctx.fillStyle = cat ? glow || '#e8ff7a' : '#fbf7f0';
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.19, r * (cat ? 0.12 : 0.1), 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = iris;
  ctx.beginPath();
  if (cat) ctx.ellipse(cx + r * 0.05, cy, r * 0.035, r * 0.1, 0, 0, Math.PI * 2);
  else ctx.arc(cx + r * 0.07, cy + r * 0.01, r * 0.075, 0, Math.PI * 2);
  ctx.fill();
  // upper lid
  stroke(ctx, [pt(cx - r * 0.2, cy - r * 0.02), pt(cx, cy - r * 0.11), pt(cx + r * 0.2, cy - r * 0.04)], INK, r * (lash ? 0.09 : 0.065));
  if (lash) stroke(ctx, [pt(cx + r * 0.18, cy - r * 0.04), pt(cx + r * 0.28, cy - r * 0.12)], INK, r * 0.06);
  if (brow) stroke(ctx, [pt(cx - r * 0.22, cy - r * 0.3), pt(cx + r * 0.05, cy - r * 0.27), pt(cx + r * 0.32, cy - r * 0.16 * brow)], INK, r * 0.11 * brow);
}

function maleSkull(r, { jaw = 1, nose = 1, chin = 1 } = {}) {
  return smooth([
    pt(-0.98 * r, -0.1 * r),
    pt(-0.84 * r, -0.72 * r),
    pt(-0.15 * r, -1.05 * r),
    pt(0.6 * r, -0.88 * r),
    pt(0.94 * r, -0.44 * r),
    pt(0.99 * r, -0.2 * r),
    pt(0.93 * r, -0.05 * r),
    corner(pt((0.95 + 0.24 * nose) * r, 0.24 * r)),
    pt(0.99 * r, 0.36 * r),
    pt(1.03 * r, 0.5 * r),
    pt(0.96 * r, 0.62 * r),
    pt(0.99 * r * chin, 0.8 * r),
    pt(0.72 * r * chin, 1.0 * r * jaw),
    pt(0.12 * r, 0.9 * r * jaw),
    pt(-0.32 * r, 0.62 * r * jaw),
    pt(-0.7 * r, 0.42 * r)
  ]);
}

function femaleSkull(r) {
  return smooth([
    pt(-0.95 * r, -0.1 * r),
    pt(-0.8 * r, -0.72 * r),
    pt(-0.12 * r, -1.02 * r),
    pt(0.58 * r, -0.86 * r),
    pt(0.9 * r, -0.42 * r),
    pt(0.95 * r, -0.17 * r),
    pt(0.9 * r, -0.03 * r),
    corner(pt(1.1 * r, 0.22 * r)),
    pt(0.93 * r, 0.32 * r),
    pt(1.0 * r, 0.46 * r),
    pt(0.92 * r, 0.58 * r),
    pt(0.86 * r, 0.74 * r),
    pt(0.52 * r, 0.9 * r),
    pt(0.08 * r, 0.78 * r),
    pt(-0.3 * r, 0.52 * r),
    pt(-0.65 * r, 0.38 * r)
  ]);
}

const ear = (r, k = 1) => ellipse(pt(-0.2 * r, 0.08 * r), 0.16 * r * k, 0.26 * r * k, -8);
const earDetail = (ctx, r) => curve(ctx, pt(-0.26 * r, -0.08 * r), pt(-0.1 * r, 0.05 * r), pt(-0.22 * r, 0.22 * r), INK, r * 0.07);

function mouth(ctx, r, open = 0) {
  if (open > 0.05) {
    ctx.fillStyle = '#3a0d12';
    ctx.beginPath();
    ctx.ellipse(0.9 * r, 0.52 * r, 0.12 * r, 0.1 * r * open, 0, 0, Math.PI * 2);
    ctx.fill();
  } else stroke(ctx, [pt(0.7 * r, 0.52 * r), pt(0.98 * r, 0.49 * r)], INK, r * 0.07);
}

// ----- generic limbs -----

function armParts(arm, B, C, { skin = C.skin, deltoidFill = skin, upperFill = skin, foreFill = skin, hand = 'fist', handFill = skin, wrap = null, bracelet = null }) {
  const parts = [
    { path: upperArm(arm, B), fill: upperFill },
    { path: foreArm(arm, B), fill: foreFill },
    { path: deltoid(arm, B), fill: deltoidFill, band: 5 }
  ];
  if (wrap) parts.push({ path: foreArm(arm, B, 0.9, wrap.from, 1), fill: wrap.color, band: 3 });
  if (bracelet) parts.push({ path: foreArm(arm, B, 1.4, 0.8, 0.93), fill: bracelet, band: 2 });
  const hf = handFrame(arm);
  const h = B.hand;
  if (hand === 'fist') {
    parts.push({ path: placed(fistPath(h), hf), fill: handFill, band: 3, detail: inFrame(hf, (ctx) => fistDetail(ctx, h)) });
  } else if (hand === 'mma') {
    parts.push({ path: placed(fistPath(h), hf), fill: skin, band: 3 });
    const pad = smooth([pt(0.7 * h, -1.12 * h), pt(2.0 * h, -1.02 * h), pt(2.45 * h, -0.3 * h), pt(2.4 * h, 0.55 * h), pt(1.8 * h, 1.08 * h), pt(0.7 * h, 1.02 * h)]);
    parts.push({ path: placed(pad, hf), fill: handFill, band: 3, detail: inFrame(hf, (ctx) => fistDetail(ctx, h)) });
  } else if (hand === 'glove') {
    const g = h;
    parts.push({
      path: placed(boxingGlovePath(g), hf),
      fill: handFill,
      band: 6,
      detail: inFrame(hf, (ctx) => {
        stroke(ctx, [pt(0.25 * g, -0.7 * g), pt(0.25 * g, 0.85 * g)], INK, 1.6);
        stroke(ctx, [pt(-0.5 * g, -0.6 * g), pt(-0.5 * g, 0.6 * g)], '#f4f1ea', g * 0.32);
        fade(ctx, 0.5, () => curve(ctx, pt(0.7 * g, -0.95 * g), pt(1.0 * g, -0.35 * g), pt(1.45 * g, -0.4 * g), INK, 1.4));
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(1.2 * g, -0.55 * g, 0.35 * g, 0.16 * g, 0.3, 0, Math.PI * 2);
        ctx.fill();
      })
    });
  } else if (hand === 'claw') {
    parts.push(...clawHand(hf, h, handFill, C.claws || '#fff4dc'));
  } else if (hand === 'open') {
    parts.push({ path: placed(openHandPath(h), hf), fill: handFill, band: 3 });
  }
  return parts;
}

function clawHand(hf, h, fill, clawColor) {
  const palm = smooth([pt(-0.2 * h, -0.9 * h), pt(1.3 * h, -1.15 * h), pt(2.2 * h, -0.7 * h), pt(2.4 * h, 0.2 * h), pt(2.0 * h, 1.0 * h), pt(0.8 * h, 1.1 * h), pt(-0.2 * h, 0.8 * h)]);
  const claws = new Path2D();
  for (const [y, k] of [[-0.75, 1], [-0.2, 1.15], [0.35, 1.1], [0.85, 0.9]]) {
    const base = pt(2.05 * h, y * h);
    smooth(
      [
        corner(add(base, pt(0, -0.22 * h))),
        pt(base.x + 0.9 * h * k, base.y - 0.15 * h),
        corner(pt(base.x + 1.3 * h * k, base.y + 0.45 * h)),
        pt(base.x + 0.5 * h * k, base.y + 0.18 * h),
        corner(add(base, pt(0, 0.22 * h)))
      ],
      claws
    );
  }
  return [
    { path: placed(claws, hf), fill: clawColor, band: 1.5 },
    { path: placed(palm, hf), fill, band: 3 }
  ];
}

function footParts(leg, B, { fill, kind = 'bare', high = 0, sole = null }) {
  const ff = footFrame(leg);
  const f = B.foot;
  const h = B.ankleH;
  if (kind === 'bare') return [{ path: placed(barefootPath(f, h), ff), fill, band: 3 }];
  return [
    {
      path: placed(shoePath(f, h, { high }), ff),
      fill,
      band: 3,
      detail: inFrame(ff, (ctx) => {
        if (sole) soleDetail(ctx, f, h, sole);
      })
    }
  ];
}

function rosettes(ctx, pts, size, color) {
  ctx.fillStyle = color;
  for (const p of pts) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3 + p.x * 0.1;
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(a) * size, p.y + Math.sin(a) * size, size * 0.42, size * 0.28, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const along = (a, b, list) => list.map(([t, off]) => {
  const d = unit(sub(b, a));
  return add(mix(a, b, t), { x: -d.y, y: d.x }, off);
});

// ----- RAIO: athletic street striker -----

function raio(sk, B, C, env) {
  const r = B.head;
  const hm = headMatrix(sk);
  const layers = [];
  const legLayer = (leg, far) => ({
    far,
    parts: [
      ...footParts(leg, B, { fill: C.shoes, kind: 'shoe', high: 0.3, sole: '#e9e9ee' }),
      { path: shin(leg, B, 1.6), fill: C.pants },
      { path: thigh(leg, B, 1.4), fill: C.pants, band: 5 }
    ],
    detail: (ctx) => {
      stroke(ctx, [mix(leg.root, leg.knee, 0.1), leg.knee, mix(leg.knee, leg.ankle, 0.92)], C.accent, 2.4);
      fade(ctx, 0.35, () => curve(ctx, add(leg.knee, unit(sub(leg.root, leg.knee)), 8), leg.knee, add(leg.knee, unit(sub(leg.ankle, leg.knee)), 7), INK, 1.4));
    }
  });
  const armLayer = (arm, far) => ({ far, parts: armParts(arm, B, C, { hand: 'mma', handFill: C.gloves, wrap: { from: 0.72, color: C.gloves } }) });

  layers.push(armLayer(sk.armBack, true));
  layers.push(legLayer(sk.legBack, true));

  // headband tails trail behind the head
  const knot = toLocal(hm, pt(-1.0 * r, -0.4 * r));
  const flutter = Math.sin(env.time / 120) * 6;
  const tails = [0, 1].map((i) =>
    env.chain(`band${i}`, { anchor: knot, dirs: arc(5, 172 + i * 16 + flutter, 158 + i * 22 - flutter), seg: 6.5, gravity: 220, stiff: 0.09, damping: 0.9 })
  );
  layers.push({ parts: tails.map((pts, i) => ({ path: ribbon(pts, [2.6, 2.4, 2.1, 1.6 + i * 0.3]), fill: C.accent, band: 1.5 })) });

  const body = torso(sk, B);
  const vest = torsoBand(sk, B, 0.86, 2.02, {
    grow: 1.4,
    frontK: (u) => (u < 1.3 ? 1.03 : lerp(1.03, 0.0, clamp01((u - 1.3) / 0.7)))
  });
  layers.push({
    parts: [
      { path: neck(sk, B), fill: C.skin },
      { path: body, fill: C.skin, band: 5 },
      { path: vest, fill: C.top, band: 5 },
      { path: torsoBand(sk, B, -0.02, 0.92, { grow: 1.8, roundBottom: B.hipW * 0.4 }), fill: C.pants, band: 5 },
      { path: belt(sk, B, 0.9, 3.2, 2.2), fill: C.accent, band: 1.5 }
    ],
    detail: (ctx) => {
      // vest zip edge and a hint of chest
      const pts = [];
      for (let u = 1.3; u <= 2.0; u += 0.1) {
        const { c, f } = spine(sk, u);
        const w = torsoWidth(sk, B, u);
        pts.push(add(c, f, (w.f + 1.4) * lerp(1.03, 0, clamp01((u - 1.3) / 0.7))));
      }
      stroke(ctx, pts, C.accent, 2);
      fade(ctx, 0.3, () => {
        const a = spine(sk, 1.72);
        curve(ctx, add(a.c, a.f, 4), add(add(a.c, a.f, 10), upDir(sk.chestA), -3), add(a.c, a.f, torsoWidth(sk, B, 1.72).f), INK, 1.5);
      });
    }
  });

  const hair = smooth([
    pt(-0.95 * r, 0.15 * r),
    corner(pt(-1.6 * r, -0.12 * r)),
    pt(-1.02 * r, -0.45 * r),
    corner(pt(-1.65 * r, -0.85 * r)),
    pt(-0.85 * r, -0.88 * r),
    corner(pt(-1.15 * r, -1.5 * r)),
    pt(-0.35 * r, -1.12 * r),
    corner(pt(-0.12 * r, -1.7 * r)),
    pt(0.22 * r, -1.12 * r),
    corner(pt(0.8 * r, -1.5 * r)),
    pt(0.72 * r, -0.88 * r),
    corner(pt(1.25 * r, -0.72 * r)),
    pt(0.86 * r, -0.52 * r),
    pt(0.4 * r, -0.62 * r),
    pt(-0.1 * r, -0.46 * r),
    pt(-0.42 * r, -0.2 * r),
    corner(pt(-0.5 * r, 0.2 * r))
  ]);
  const band = smooth([pt(-1.04 * r, -0.52 * r), pt(0.0, -0.66 * r), pt(0.97 * r, -0.62 * r), pt(1.0 * r, -0.38 * r), pt(0.0, -0.42 * r), pt(-1.0 * r, -0.28 * r)]);
  layers.push({
    parts: [
      { path: placed(maleSkull(r), hm), fill: C.skin, band: 4 },
      { path: placed(ear(r), hm), fill: C.skin, band: 2 },
      { path: placed(hair, hm), fill: C.hair, band: 4 },
      { path: placed(band, hm), fill: C.accent, band: 2 },
      { path: placed(ellipse(pt(-1.0 * r, -0.4 * r), 0.2 * r, 0.24 * r), hm), fill: C.accent, band: 1 }
    ],
    detail: inFrame(hm, (ctx) => {
      eye(ctx, r, { iris: '#2a1d14' });
      earDetail(ctx, r);
      mouth(ctx, r, env.mouth);
    })
  });

  layers.push(legLayer(sk.legFront, false));
  layers.push(armLayer(sk.armFront, false));
  return layers;
}

// ----- TOURO: huge brawler -----

function touro(sk, B, C, env) {
  const r = B.head;
  const hm = headMatrix(sk);
  const layers = [];
  const legLayer = (leg, far) => ({
    far,
    parts: [
      ...footParts(leg, B, { fill: C.boots, kind: 'shoe', high: 1.6, sole: '#2a2228' }),
      { path: shin(leg, B, 0, B.leg, 1.15), fill: C.skin },
      { path: limb(mix(leg.knee, leg.ankle, 0.42), leg.ankle, scaled(PROFILE.shinF, B.leg * 1.06).slice(2).concat([3.6 * B.leg, 3.6 * B.leg]), scaled(PROFILE.shinB, B.leg * 1.06).slice(2).concat([3.6 * B.leg, 3.6 * B.leg])), fill: C.boots, band: 3 },
      { path: thigh(leg, B), fill: C.skin, band: 6 },
      { path: limb(leg.root, mix(leg.root, leg.knee, 0.62), scaled(PROFILE.thighF, B.leg).map((v) => v + 3), scaled(PROFILE.thighB, B.leg).map((v) => v + 3)), fill: C.shorts, band: 6 }
    ],
    detail: (ctx) => {
      // boot laces
      const a = mix(leg.knee, leg.ankle, 0.5);
      const b = mix(leg.knee, leg.ankle, 0.95);
      const d = unit(sub(b, a));
      const n = { x: -d.y, y: d.x };
      for (let i = 0; i < 4; i++) {
        const c = mix(a, b, i / 3.5);
        stroke(ctx, [add(c, n, -4), add(add(c, n, -8), d, 2)], C.trim, 1.6);
      }
      // shorts side stripe
      stroke(ctx, [leg.root, mix(leg.root, leg.knee, 0.6)], C.trim, 3);
    }
  });
  const armLayer = (arm, far) => ({
    far,
    parts: armParts(arm, B, C, { hand: 'fist', handFill: C.wraps, wrap: { from: 0.66, color: C.wraps } }).map((p, i) =>
      i === 2
        ? {
            ...p,
            detail: (ctx) => {
              // tribal tattoo on the shoulder
              const c = add(arm.shoulder, limbDir(arm.a1), B.upperArm * 0.28);
              const d = limbDir(arm.a1);
              const n = { x: -d.y, y: d.x };
              fade(ctx, 0.75, () => {
                curve(ctx, add(c, n, -9), add(add(c, d, -6), n, 0), add(c, n, 9), C.tattoo, 2.6);
                curve(ctx, add(add(c, n, -6), d, 6), add(c, d, 3), add(add(c, n, 6), d, 6), C.tattoo, 2);
              });
            }
          }
        : p
    )
  });

  layers.push(armLayer(sk.armBack, true));
  layers.push(legLayer(sk.legBack, true));

  const body = torso(sk, B);
  layers.push({
    parts: [
      { path: neck(sk, B), fill: C.skin },
      { path: body, fill: C.skin, band: 7 },
      { path: torsoBand(sk, B, -0.02, 0.85, { grow: 3, roundBottom: B.hipW * 0.45 }), fill: C.shorts, band: 6 },
      { path: belt(sk, B, 0.84, 5.5, 3.6), fill: C.belt, band: 2 }
    ],
    detail: (ctx) => {
      const at = (u, k) => {
        const { c, f } = spine(sk, u);
        return add(c, f, torsoWidth(sk, B, u).f * k);
      };
      fade(ctx, 0.4, () => {
        curve(ctx, at(1.62, 0.15), at(1.48, 0.7), at(1.6, 1.0), INK, 2.2); // pec
        curve(ctx, at(1.15, 0.55), at(1.05, 0.8), at(1.12, 0.98), INK, 1.8); // belly fold
        ctx.fillStyle = INK;
        const navel = at(0.95, 0.72);
        ctx.beginPath();
        ctx.ellipse(navel.x, navel.y, 1.4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      fade(ctx, 0.28, () => {
        ctx.fillStyle = C.hair;
        const chest = at(1.6, 0.6);
        ctx.beginPath();
        ctx.ellipse(chest.x, chest.y, 9, 6, sk.chestA * 0.0174, 0, Math.PI * 2);
        ctx.fill();
      });
      // belt buckle
      const buckle = at(0.84, 0.9);
      ctx.fillStyle = C.trim;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(buckle.x, buckle.y, 4.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  });

  const mohawk = smooth([pt(-0.78 * r, -0.72 * r), pt(-0.25 * r, -1.25 * r), pt(0.45 * r, -1.12 * r), pt(0.66 * r, -0.88 * r), pt(0.1 * r, -0.98 * r), pt(-0.62 * r, -0.6 * r)]);
  const beard = smooth([
    pt(-0.5 * r, 0.05 * r),
    pt(-0.36 * r, 0.6 * r),
    pt(0.1 * r, 1.12 * r),
    corner(pt(0.78 * r, 1.36 * r)),
    pt(1.08 * r, 0.9 * r),
    pt(1.0 * r, 0.64 * r),
    pt(0.8 * r, 0.6 * r),
    pt(0.98 * r, 0.42 * r),
    pt(0.6 * r, 0.38 * r),
    pt(0.25 * r, 0.42 * r),
    pt(-0.12 * r, 0.1 * r)
  ]);
  const cauliflower = smooth([pt(-0.38 * r, -0.12 * r), pt(-0.05 * r, -0.2 * r), pt(0.0, 0.12 * r), pt(-0.08 * r, 0.34 * r), pt(-0.38 * r, 0.3 * r), pt(-0.42 * r, 0.08 * r)]);
  layers.push({
    parts: [
      { path: placed(maleSkull(r, { jaw: 1.12, nose: 1.15, chin: 1.06 }), hm), fill: C.skin, band: 4 },
      { path: placed(beard, hm), fill: C.hair, band: 3 },
      { path: placed(mohawk, hm), fill: C.hair, band: 2 },
      { path: placed(cauliflower, hm), fill: C.skin, band: 2 }
    ],
    detail: inFrame(hm, (ctx) => {
      eye(ctx, r, { x: 0.52, y: -0.06, brow: 1.4, iris: '#1e120c' });
      stroke(ctx, [pt(0.34 * r, -0.4 * r), pt(0.96 * r, -0.3 * r)], INK, r * 0.12); // heavy brow
      fade(ctx, 0.6, () => stroke(ctx, [pt(-0.45 * r, -0.85 * r), pt(-0.15 * r, -0.55 * r)], '#e8c9a8', 1.6)); // scar
      mouth(ctx, r, env.mouth);
    })
  });

  layers.push(legLayer(sk.legFront, false));
  layers.push(armLayer(sk.armFront, false));
  return layers;
}

// ----- JADE: capoeirista -----

function jade(sk, B, C, env) {
  const r = B.head;
  const hm = headMatrix(sk);
  const layers = [];
  const legLayer = (leg, far) => {
    const k = B.leg;
    const flareF = [5.8, 6.4, 7.6, 9, 10.5].map((v) => v * k * 1.2);
    const flareB = [6, 8, 8.8, 9.8, 11].map((v) => v * k * 1.2);
    return {
      far,
      parts: [
        ...footParts(leg, B, { fill: C.skin, kind: 'bare' }),
        { path: limb(leg.knee, mix(leg.knee, leg.ankle, 0.9), flareF, flareB), fill: C.pants, band: 5 },
        { path: thigh(leg, B, 3.2), fill: C.pants, band: 6 }
      ],
      detail: (ctx) => {
        // cloth folds and the anklet
        fade(ctx, 0.3, () => {
          const d = unit(sub(leg.ankle, leg.knee));
          const n = { x: -d.y, y: d.x };
          for (const t of [0.35, 0.6]) {
            const c = mix(leg.knee, leg.ankle, t);
            curve(ctx, add(c, n, -6), add(add(c, d, 4), n, 0), add(c, n, 6), INK, 1.4);
          }
          const c = mix(leg.root, leg.knee, 0.55);
          const d2 = unit(sub(leg.knee, leg.root));
          curve(ctx, add(c, { x: -d2.y, y: d2.x }, 7), add(c, d2, 5), add(c, { x: d2.y, y: -d2.x }, 6), INK, 1.3);
        });
        const ank = mix(leg.knee, leg.ankle, 1.02);
        ctx.fillStyle = C.accent;
        ctx.beginPath();
        ctx.ellipse(ank.x, ank.y, 3.4, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };
  };
  const armLayer = (arm, far) => ({ far, parts: armParts(arm, B, C, { hand: 'fist', bracelet: C.accent }) });

  layers.push(armLayer(sk.armBack, true));

  // braid hangs from the back of the head
  const root = toLocal(hm, pt(-0.98 * r, -0.05 * r));
  const braid = env.chain('braid', { anchor: root, dirs: arc(8, 105, 98), seg: 7, gravity: 900, stiff: 0.035, damping: 0.95 });
  layers.push({
    parts: [
      {
        path: ribbon(braid, [4.2, 4.4, 4, 3.6, 3.2]),
        fill: C.hair,
        band: 2,
        detail: (ctx) => {
          fade(ctx, 0.45, () => {
            for (let i = 1; i < braid.length - 1; i++) {
              const d = unit(sub(braid[i + 1], braid[i - 1]));
              const n = { x: -d.y, y: d.x };
              stroke(ctx, [add(braid[i], n, -3.5), add(add(braid[i], d, 3), n, 3.5)], INK, 1.2);
            }
          });
          const tip = braid[braid.length - 2];
          ctx.fillStyle = C.accent;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    ]
  });

  layers.push(legLayer(sk.legBack, true));

  const body = torso(sk, B);
  const top = torsoBand(sk, B, 1.38, 1.96, { grow: 1.2, frontK: (u) => (u > 1.82 ? lerp(1, 0.45, (u - 1.82) / 0.14) : 1) });
  layers.push({
    parts: [
      { path: neck(sk, B), fill: C.skin },
      { path: body, fill: C.skin, band: 4 },
      { path: top, fill: C.top, band: 4 },
      { path: torsoBand(sk, B, -0.02, 0.9, { grow: 2.6, roundBottom: B.hipW * 0.45 }), fill: C.pants, band: 5 },
      { path: belt(sk, B, 0.86, 2.4, 3.2), fill: C.cord, band: 1.5 }
    ],
    detail: (ctx) => {
      const s = spine(sk, 1.9);
      const w = torsoWidth(sk, B, 1.9);
      stroke(ctx, [add(s.c, s.f, -w.b * 0.3), add(add(s.c, s.f, -w.b * 0.1), upDir(sk.chestA), 6)], C.top, 2.2); // strap
      fade(ctx, 0.3, () => {
        const a = spine(sk, 1.15);
        curve(ctx, add(a.c, a.f, 3), add(a.c, a.f, 5), add(spine(sk, 1.3).c, spine(sk, 1.3).f, 4), INK, 1.2);
      });
    }
  });

  // the loose ends of the capoeira cord
  const knotLocal = (() => {
    const s = spine(sk, 0.86);
    return add(s.c, s.f, torsoWidth(sk, B, 0.86).f + 2);
  })();
  const cords = [0, 1].map((i) => env.chain(`cord${i}`, { anchor: knotLocal, dirs: arc(4, 92 + i * 14, 96 + i * 10), seg: 5.5, gravity: 900, stiff: 0.06, damping: 0.93 }));
  layers.push({
    parts: [
      ...cords.map((pts) => ({ path: ribbon(pts, [1.8, 1.7, 1.6, 2.4]), fill: C.cord, band: 1 })),
      { path: ellipse(knotLocal, 3.2, 3), fill: C.cord, band: 1 }
    ]
  });

  const hair = smooth([
    pt(-0.6 * r, 0.42 * r),
    pt(-1.12 * r, 0.12 * r),
    pt(-1.18 * r, -0.62 * r),
    pt(-0.52 * r, -1.2 * r),
    pt(0.32 * r, -1.16 * r),
    pt(0.86 * r, -0.76 * r),
    corner(pt(0.98 * r, -0.4 * r)),
    pt(0.55 * r, -0.62 * r),
    pt(0.05 * r, -0.5 * r),
    pt(-0.32 * r, -0.12 * r),
    pt(-0.42 * r, 0.3 * r)
  ]);
  const band = smooth([pt(-1.12 * r, -0.66 * r), pt(-0.2 * r, -1.02 * r), pt(0.62 * r, -0.94 * r), pt(0.7 * r, -0.76 * r), pt(-0.15 * r, -0.84 * r), pt(-1.06 * r, -0.46 * r)]);
  layers.push({
    parts: [
      { path: placed(femaleSkull(r), hm), fill: C.skin, band: 3.5 },
      { path: placed(hair, hm), fill: C.hair, band: 3 },
      { path: placed(band, hm), fill: C.accent, band: 1.5 },
      { path: placed(ear(r, 0.9), hm), fill: C.skin, band: 2 }
    ],
    detail: inFrame(hm, (ctx) => {
      eye(ctx, r, { lash: true, brow: 0.7, iris: '#2b1810' });
      earDetail(ctx, r * 0.9);
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-0.18 * r, 0.42 * r, 0.14 * r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = C.lips;
      ctx.beginPath();
      ctx.ellipse(0.9 * r, 0.47 * r, 0.12 * r, 0.06 * r, -0.1, 0, Math.PI * 2);
      ctx.fill();
      if (env.mouth > 0.05) mouth(ctx, r, env.mouth);
    })
  });

  layers.push(legLayer(sk.legFront, false));
  layers.push(armLayer(sk.armFront, false));
  return layers;
}

// ----- BETO: boxer -----

function beto(sk, B, C, env) {
  const r = B.head;
  const hm = headMatrix(sk);
  const layers = [];
  const legLayer = (leg, far) => ({
    far,
    parts: [
      ...footParts(leg, B, { fill: C.boots, kind: 'shoe', high: 0.2, sole: '#f2f2f2' }),
      { path: shin(leg, B, 0, B.leg, 1.1), fill: C.skin },
      { path: limb(mix(leg.knee, leg.ankle, 0.38), leg.ankle, [5.2, 4.9, 4.5, 4.1, 3.9].map((v) => v * B.leg + 1.2), [6.6, 6.2, 5.2, 4.4, 3.9].map((v) => v * B.leg + 1.2)), fill: C.boots, band: 3 },
      { path: thigh(leg, B), fill: C.skin, band: 5 },
      {
        path: limb(leg.root, mix(leg.root, leg.knee, 0.78), scaled(PROFILE.thighF, B.leg).map((v, i) => v + 4.5 + i * 0.8), scaled(PROFILE.thighB, B.leg).map((v, i) => v + 4.5 + i * 0.8)),
        fill: C.trunks,
        band: 6
      }
    ],
    detail: (ctx) => {
      const a = mix(leg.root, leg.knee, 0.08);
      const b = mix(leg.root, leg.knee, 0.74);
      stroke(ctx, [a, b], C.trim, 3.5);
      // sock band on the boot
      const s0 = mix(leg.knee, leg.ankle, 0.4);
      const d = unit(sub(leg.ankle, leg.knee));
      const n = { x: -d.y, y: d.x };
      stroke(ctx, [add(s0, n, -5.5), add(s0, n, 6.8)], '#f2f2f2', 3);
      for (let i = 1; i < 4; i++) {
        const c = mix(leg.knee, leg.ankle, 0.42 + i * 0.13);
        stroke(ctx, [add(c, n, -5), add(add(c, n, -2), d, 2)], '#f2f2f2', 1.3);
      }
    }
  });
  const armLayer = (arm, far) => ({ far, parts: armParts(arm, B, C, { hand: 'glove', handFill: C.gloves }) });

  layers.push(armLayer(sk.armBack, true));
  layers.push(legLayer(sk.legBack, true));

  const body = torso(sk, B);
  layers.push({
    parts: [
      { path: neck(sk, B), fill: C.skin },
      { path: body, fill: C.skin, band: 5 },
      { path: torsoBand(sk, B, -0.02, 0.98, { grow: 4.5, roundBottom: B.hipW * 0.5 }), fill: C.trunks, band: 6 },
      { path: belt(sk, B, 0.92, 4.2, 5), fill: C.trim, band: 2 }
    ],
    detail: (ctx) => {
      const at = (u, k) => {
        const { c, f } = spine(sk, u);
        return add(c, f, torsoWidth(sk, B, u).f * k);
      };
      fade(ctx, 0.42, () => {
        curve(ctx, at(1.66, 0.2), at(1.52, 0.75), at(1.64, 1.0), INK, 2);
        for (const u of [1.12, 1.25, 1.38]) curve(ctx, at(u, 0.55), at(u - 0.03, 0.7), at(u, 0.88), INK, 1.4);
        stroke(ctx, [at(1.42, 0.62), at(1.05, 0.65)], INK, 1.2);
      });
      const s = spine(sk, 0.92);
      stroke(ctx, [add(s.c, s.f, -torsoWidth(sk, B, 0.92).b - 4), add(s.c, s.f, torsoWidth(sk, B, 0.92).f + 4)], C.trunks, 1.4);
    }
  });

  const hair = smooth([
    pt(-0.97 * r, -0.12 * r),
    pt(-0.88 * r, -0.76 * r),
    pt(-0.15 * r, -1.14 * r),
    pt(0.6 * r, -0.96 * r),
    corner(pt(0.9 * r, -0.56 * r)),
    pt(0.48 * r, -0.66 * r),
    pt(0.0, -0.6 * r),
    pt(-0.42 * r, -0.32 * r),
    corner(pt(-0.56 * r, 0.06 * r))
  ]);
  const goatee = smooth([pt(0.6 * r, 0.64 * r), pt(0.98 * r, 0.6 * r), pt(1.0 * r, 0.82 * r), pt(0.74 * r, 1.06 * r), pt(0.52 * r, 0.88 * r)]);
  layers.push({
    parts: [
      { path: placed(maleSkull(r, { jaw: 1.06, nose: 0.9, chin: 1.03 }), hm), fill: C.skin, band: 4 },
      { path: placed(hair, hm), fill: C.hair, band: 2 },
      { path: placed(goatee, hm), fill: C.hair, band: 1.5 },
      { path: placed(ear(r), hm), fill: C.skin, band: 2 }
    ],
    detail: inFrame(hm, (ctx) => {
      eye(ctx, r, { iris: '#1b100a', brow: 1.1 });
      earDetail(ctx, r);
      mouth(ctx, r, env.mouth);
      // tape over the eyebrow
      ctx.save();
      ctx.translate(0.66 * r, -0.42 * r);
      ctx.rotate(0.5);
      ctx.fillStyle = '#efe4cf';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.fillRect(-0.2 * r, -0.07 * r, 0.4 * r, 0.14 * r);
      ctx.strokeRect(-0.2 * r, -0.07 * r, 0.4 * r, 0.14 * r);
      ctx.restore();
    })
  });

  layers.push(legLayer(sk.legFront, false));
  layers.push(armLayer(sk.armFront, false));
  return layers;
}

// ----- ONCA: jaguar -----

function onca(sk, B, C, env) {
  const r = B.head;
  const hm = headMatrix(sk);
  const layers = [];
  const spotSize = 2.6;
  const legLayer = (leg, far) => {
    const k = B.leg;
    const pawM = new DOMMatrix().translateSelf(leg.ankle.x, leg.ankle.y).rotateSelf(leg.footAngle);
    const f = B.foot;
    const h = B.ankleH;
    const paw = smooth([pt(-0.35 * f, -0.7 * h), pt(-0.4 * f, 0.6 * h), pt(0.2 * f, 1.05 * h), pt(0.75 * f, 1.0 * h), pt(0.85 * f, 0.2 * h), pt(0.45 * f, -0.7 * h)]);
    const toeClaws = new Path2D();
    for (const x of [0.55, 0.78]) {
      smooth([corner(pt(x * f, 0.65 * h)), pt((x + 0.16) * f, 0.95 * h), corner(pt((x + 0.22) * f, 1.55 * h)), pt((x + 0.05) * f, 1.0 * h)], toeClaws);
    }
    const thighPath = thigh(leg, B, 1.5, k);
    const shinPath = limb(leg.knee, leg.hock, scaled(PROFILE.shinF, k), scaled(PROFILE.shinB, k).map((v, i) => (i < 3 ? v * 1.15 : v)));
    return {
      far,
      parts: [
        { path: placed(toeClaws, pawM), fill: C.claws, band: 1 },
        { path: limb(leg.hock, leg.ankle, [4.2 * k, 3.8 * k, 3.5 * k, 3.4 * k, 3.6 * k], [4.6 * k, 4.2 * k, 3.8 * k, 3.6 * k, 3.6 * k]), fill: C.fur },
        { path: placed(paw, pawM), fill: C.fur, band: 3 },
        {
          path: shinPath,
          fill: C.fur,
          detail: clipped(shinPath, (ctx) => rosettes(ctx, along(leg.knee, leg.hock, [[0.3, 2], [0.7, -2]]), spotSize, C.spots))
        },
        {
          path: thighPath,
          fill: C.fur,
          band: 6,
          detail: clipped(thighPath, (ctx) => rosettes(ctx, along(leg.root, leg.knee, [[0.55, -3], [0.85, 3]]), spotSize * 1.1, C.spots))
        },
        { path: ragged(leg.root, mix(leg.root, leg.knee, 0.5), B), fill: C.shorts, band: 5 }
      ]
    };
  };
  const armLayer = (arm, far) => {
    const parts = armParts(arm, B, C, { skin: C.fur, hand: 'claw', handFill: C.fur });
    // fur tuft behind the elbow
    const d = unit(sub(arm.wrist, arm.elbow));
    const n = { x: -d.y, y: d.x };
    const e = arm.elbow;
    const w = 6 * B.arm;
    const tuft = smooth([add(e, n, w * 0.6), corner(add(add(e, n, w * 1.5), d, -2)), add(add(e, n, w * 0.8), d, 5), corner(add(add(e, n, w * 1.35), d, 8)), add(add(e, n, w * 0.6), d, 12)]);
    parts.splice(1, 0, { path: tuft, fill: C.fur, band: 2 });
    const upper = parts.find((p, i) => i === 0);
    upper.detail = clipped(upper.path, (ctx) => rosettes(ctx, along(arm.shoulder, arm.elbow, [[0.45, 2], [0.8, -2]]), spotSize, C.spots));
    return { far, parts };
  };

  layers.push(armLayer(sk.armBack, true));

  // tail: low and back, curling up at the end; sways while idle
  const s0 = spine(sk, 0.15);
  const anchor = add(s0.c, s0.f, -torsoWidth(sk, B, 0.15).b + 2);
  const sway = Math.sin(env.time / 330) * 14;
  const tail = env.chain('tail', { anchor, dirs: arc(10, 150 + sway * 0.3, 262 + sway), seg: 7.5, gravity: 260, stiff: 0.16, damping: 0.9 });
  layers.push({
    parts: [
      {
        path: ribbon(tail, [5, 4.6, 4.2, 4, 4.2]),
        fill: C.fur,
        band: 2.5,
        detail: (ctx) => {
          ctx.fillStyle = C.spots;
          for (let i = 2; i < tail.length - 1; i += 2) {
            ctx.beginPath();
            ctx.arc(tail[i].x, tail[i].y, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
          const tip = tail[tail.length - 1];
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    ]
  });

  layers.push(legLayer(sk.legBack, true));

  const body = torso(sk, B);
  const belly = torsoBand(sk, B, 0.5, 1.92, { backK: () => -0.25, steps: 8 });
  layers.push({
    parts: [
      { path: neck(sk, B), fill: C.fur },
      {
        path: body,
        fill: C.fur,
        band: 7,
        detail: clipped(body, (ctx) => {
          const spots = [];
          for (const [u, k] of [[1.15, -0.55], [1.5, -0.2], [1.75, -0.65], [0.75, -0.3], [1.3, -0.9]]) {
            const { c, f } = spine(sk, u);
            spots.push(add(c, f, torsoWidth(sk, B, u).b * k));
          }
          rosettes(ctx, spots, spotSize * 1.3, C.spots);
        })
      },
      { path: belly, fill: C.belly, band: 3 },
      { path: ragged0(sk, B), fill: C.shorts, band: 5 },
      { path: belt(sk, B, 0.88, 2.2, 3), fill: C.rope, band: 1 }
    ]
  });

  const skull = smooth([
    pt(-0.95 * r, 0.05 * r),
    pt(-0.88 * r, -0.6 * r),
    pt(-0.2 * r, -0.96 * r),
    pt(0.45 * r, -0.8 * r),
    pt(0.8 * r, -0.44 * r),
    pt(1.08 * r, -0.22 * r),
    pt(1.34 * r, -0.06 * r),
    corner(pt(1.44 * r, 0.12 * r)),
    pt(1.36 * r, 0.33 * r),
    pt(1.15 * r, 0.5 * r),
    pt(1.04 * r, 0.7 * r),
    pt(0.6 * r, 0.8 * r),
    pt(0.22 * r, 0.76 * r),
    corner(pt(0.02 * r, 1.06 * r)),
    pt(-0.22 * r, 0.74 * r),
    corner(pt(-0.55 * r, 1.0 * r)),
    pt(-0.62 * r, 0.62 * r),
    corner(pt(-1.02 * r, 0.74 * r)),
    pt(-0.86 * r, 0.4 * r)
  ]);
  const earBack = smooth([pt(-0.88 * r, -0.5 * r), corner(pt(-0.74 * r, -1.36 * r)), pt(-0.2 * r, -0.86 * r)]);
  const earFront = smooth([pt(-0.05 * r, -0.92 * r), corner(pt(0.28 * r, -1.46 * r)), pt(0.58 * r, -0.74 * r)]);
  const muzzle = ellipse(pt(1.08 * r, 0.32 * r), 0.4 * r, 0.3 * r, -8);
  layers.push({
    parts: [
      { path: placed(earBack, hm), fill: C.fur, band: 2 },
      { path: placed(skull, hm), fill: C.fur, band: 4 },
      { path: placed(earFront, hm), fill: C.fur, band: 2 },
      { path: placed(muzzle, hm), fill: C.belly, band: 2, outline: false }
    ],
    detail: inFrame(hm, (ctx) => {
      // inner ear
      ctx.fillStyle = C.spots;
      ctx.beginPath();
      ctx.moveTo(0.06 * r, -0.92 * r);
      ctx.lineTo(0.27 * r, -1.28 * r);
      ctx.lineTo(0.44 * r, -0.82 * r);
      ctx.fill();
      // nose and mouth
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.moveTo(1.22 * r, 0.02 * r);
      ctx.lineTo(1.46 * r, 0.08 * r);
      ctx.lineTo(1.36 * r, 0.24 * r);
      ctx.closePath();
      ctx.fill();
      const open = env.mouth;
      stroke(ctx, [pt(1.36 * r, 0.26 * r), pt(1.25 * r, 0.44 * r + open * 0.15 * r), pt(0.92 * r, 0.5 * r + open * 0.1 * r)], INK, 1.8);
      for (const x of [1.18, 0.98]) {
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath();
        ctx.moveTo(x * r, 0.43 * r);
        ctx.lineTo((x + 0.07) * r, (0.68 + open * 0.1) * r);
        ctx.lineTo((x + 0.12) * r, 0.42 * r);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      fade(ctx, 0.75, () => {
        for (const [y, a] of [[0.24, -0.1], [0.34, 0.05], [0.44, 0.2]]) stroke(ctx, [pt(1.0 * r, y * r), pt(1.62 * r, (y + a) * r)], '#fff8e8', 0.9);
      });
      eye(ctx, r, { x: 0.62, y: -0.26, cat: true, glow: C.eye, brow: 0 });
      stroke(ctx, [pt(0.38 * r, -0.48 * r), pt(0.86 * r, -0.36 * r)], INK, r * 0.09);
      // dark tear line, as on a real jaguar
      stroke(ctx, [pt(0.76 * r, -0.16 * r), pt(0.86 * r, 0.12 * r)], INK, 1.4);
      rosettes(ctx, [pt(-0.35 * r, -0.4 * r), pt(-0.55 * r, 0.25 * r), pt(0.1 * r, -0.55 * r)], 0.13 * r, C.spots);
    })
  });

  layers.push(legLayer(sk.legFront, false));
  layers.push(armLayer(sk.armFront, false));
  return layers;
}

/** Torn shorts on a thigh: a limb segment with a jagged hem. */
function ragged(a, b, B) {
  const d = unit(sub(b, a));
  const n = { x: -d.y, y: d.x };
  const wF = 9.5 * B.leg + 2;
  const wB = 10 * B.leg + 2;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return smooth([
    add(a, n, -wF),
    add(add(a, d, length * 0.7), n, -wF),
    corner(add(add(a, d, length * 1.05), n, -wF * 0.6)),
    corner(add(add(a, d, length * 0.82), n, -wF * 0.1)),
    corner(add(add(a, d, length * 1.1), n, wB * 0.35)),
    corner(add(add(a, d, length * 0.85), n, wB * 0.75)),
    corner(add(add(a, d, length * 1.0), n, wB)),
    add(a, n, wB),
    add(a, d, -6)
  ]);
}

function ragged0(sk, B) {
  return torsoBand(sk, B, -0.02, 0.9, { grow: 2.2, roundBottom: B.hipW * 0.45 });
}

export const BODIES = { raio, touro, jade, beto, onca };
export { headMatrix };
