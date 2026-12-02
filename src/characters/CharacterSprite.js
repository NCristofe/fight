// Draws a fighter from a skeleton pose plus its "look" (body plan, proportions
// and palette). Comic-book style: dark outline, flat color with one cel-shadow
// band and one highlight. All art is code, no images.
//
//   art/rig.js        pose -> joint positions (two-piece spine, torso twist,
//                     feet that stay flat on the floor)
//   art/parts.js      shared body-part shapes (limbs with muscle profiles,
//                     hands, feet, torso)
//   art/bodies.js     one body plan per fighter
//   art/secondary.js  braids, tails and cords that trail behind the body
import { solveRig, rigMatrix } from './art/rig.js';
import { paintLayers } from './art/paint.js';
import { BODIES } from './art/bodies.js';
import { restChain } from './art/secondary.js';
import { sprites } from './sprites/SpriteLibrary.js';

const NO_LOOK_COLOR = '#fff';

/**
 * opts: palette (index), flash, alpha, tint (single flat color for
 * afterimages), glow (aura color), time (ms, for idle details), mouth (0..1),
 * secondary (a Secondary instance that simulates hair/tail) and dt (seconds).
 * Returns where the hands and feet ended up in world space (for swipe trails).
 */
export function drawCharacter(ctx, x, feetY, facing, pose, look, opts = {}) {
  const { palette = 0, flash = false, alpha = 1, tint = null, glow = null, time = 0, mouth = 0, secondary = null, dt = 0 } = opts;
  const colors = look.palettes[palette % look.palettes.length];
  const flat = tint || (flash ? NO_LOOK_COLOR : null);
  const B = look.body;

  const sk = solveRig(pose, B);
  const m = rigMatrix(x, feetY, facing, pose, sk, B);

  const env = {
    time,
    mouth,
    chain: (name, spec) => (secondary ? secondary.chain(name, m, dt, spec) : restChain(spec))
  };
  const layers = BODIES[look.style](sk, B, colors, env);

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
  paintLayers(ctx, layers, { flat, glow, light: { x: -0.42 * facing, y: -0.9 }, skins: [colors.skin, colors.fur] });
  ctx.restore();

  const world = (p) => {
    const w = m.transformPoint(new DOMPoint(p.x, p.y));
    return { x: w.x, y: w.y };
  };
  return {
    handFront: world(sk.armFront.hand),
    handBack: world(sk.armBack.hand),
    footFront: world(sk.legFront.toe || sk.legFront.ankle),
    footBack: world(sk.legBack.toe || sk.legBack.ankle),
    head: world(sk.head)
  };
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
  if (sprites.has(fighter.id)) {
    ctx.save();
    sprites.drawPortrait(ctx, fighter, size, facing);
    ctx.restore();
    return;
  }
  const guard = poses.guard;
  const sk = solveRig(guard, look.body);
  const scale = size / (look.body.head * 4.6);
  const headX = (sk.head.x + guard.offsetX) * facing;
  const headY = sk.head.y + sk.groundShift;
  // the figure is drawn at full size, scaled about the head so it fills the frame
  ctx.save();
  ctx.translate(size / 2 - headX * scale, size * 0.5 - headY * scale);
  ctx.scale(scale, scale);
  drawCharacter(ctx, 0, 0, facing, guard, look, { palette, mouth: 0 });
  ctx.restore();
}
