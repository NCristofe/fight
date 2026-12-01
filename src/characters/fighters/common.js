import { makePose, basePoses } from '../poses.js';

// Every fighter has the same set of normal attacks (so the controls are learnt
// once) but with its own speed, power, reach, names and poses.
//
// Times are in frames (60 per second). hitbox: x = distance forward from the
// body center, y = top of the box above the feet, w, h.
// kind drives cancels: light > anything, heavy > special/super.

const CROUCH_LEGS = { lf: [-78, 112], lb: [34, 114] };
const AIR_LEGS = { lf: [-70, 100], lb: [-10, 100] };

function normalTable(p) {
  const c = (o) => p({ lean: 18, ...CROUCH_LEGS, ...o });
  const a = (o) => p({ ...AIR_LEGS, ...o });
  return {
    lp: {
      name: 'Jab', kind: 'light', startup: 4, active: 3, recovery: 9,
      damage: 4, hitstun: 17, blockstun: 11, push: 170, sfx: 'punch',
      box: [16, 128, 62, 28],
      windup: p({ af: [-20, -130], lean: 4 }),
      strike: p({ lean: 14, af: [-95, -2], ab: [-10, -125], x: 8 })
    },
    hp: {
      name: 'Direto', kind: 'heavy', startup: 8, active: 4, recovery: 17,
      damage: 10, hitstun: 23, blockstun: 15, push: 310, sfx: 'heavy',
      box: [16, 130, 76, 34],
      windup: p({ lean: -8, af: [30, -120], ab: [-70, -80] }),
      strike: p({ lean: 28, af: [-98, 0], ab: [35, -90], lf: [-55, 40], lb: [38, 10], x: 14 })
    },
    lk: {
      name: 'Chute Curto', kind: 'light', startup: 5, active: 4, recovery: 11,
      damage: 5, hitstun: 17, blockstun: 11, push: 180, sfx: 'kick',
      box: [16, 96, 70, 32],
      windup: p({ lf: [-50, 100] }),
      strike: p({ lean: -10, lf: [-82, 8], lb: [10, 12], x: 4 })
    },
    hk: {
      name: 'Chute Alto', kind: 'heavy', startup: 10, active: 4, recovery: 19,
      damage: 12, hitstun: 24, blockstun: 16, push: 350, sfx: 'kick',
      box: [18, 136, 82, 44],
      windup: p({ lean: -4, lf: [-70, 120], af: [-30, -100] }),
      strike: p({ lean: -28, lf: [-116, 6], lb: [8, 8], af: [30, -40], ab: [-40, -100], x: 6 })
    },
    crouchLp: {
      name: 'Soco Baixo', kind: 'light', crouching: true, startup: 4, active: 3, recovery: 8,
      damage: 3, hitstun: 15, blockstun: 10, push: 150, sfx: 'punch',
      box: [16, 86, 60, 28],
      windup: c({ af: [-10, -130] }),
      strike: c({ lean: 22, af: [-92, -4], x: 6 })
    },
    crouchHp: {
      name: 'Gancho Anti-aereo', kind: 'heavy', crouching: true, startup: 7, active: 6, recovery: 21,
      damage: 10, hitstun: 24, blockstun: 14, push: 200, sfx: 'heavy',
      launch: { vx: 110, vy: -560 },
      box: [6, 185, 56, 112],
      windup: c({ lean: 28, af: [20, -90] }),
      strike: p({ lean: -6, head: -10, af: [-168, -8], ab: [10, -90], lf: [-50, 60], lb: [20, 30] })
    },
    crouchLk: {
      name: 'Chute na Canela', kind: 'light', crouching: true, level: 'low', startup: 5, active: 3, recovery: 10,
      damage: 4, hitstun: 16, blockstun: 10, push: 160, sfx: 'kick',
      box: [16, 34, 72, 30],
      windup: c({ lf: [-60, 120] }),
      strike: c({ lean: 4, lf: [-76, 14], x: 4 })
    },
    crouchHk: {
      name: 'Rasteira', kind: 'heavy', crouching: true, level: 'low', knockdown: true, startup: 9, active: 4, recovery: 21,
      damage: 9, hitstun: 20, blockstun: 13, push: 210, sfx: 'kick',
      box: [16, 36, 86, 36],
      windup: p({ lean: 4, lf: [-60, 120], lb: [40, 118] }),
      strike: p({ lean: -16, lf: [-86, 4], lb: [10, 125], af: [20, -60], ab: [40, -40], x: 8 })
    },
    fHp: {
      name: 'Martelo', kind: 'heavy', level: 'overhead', startup: 17, active: 4, recovery: 17,
      damage: 11, hitstun: 24, blockstun: 15, push: 260, sfx: 'heavy',
      box: [14, 152, 64, 68],
      windup: p({ lean: -18, af: [-175, -20], ab: [-160, -30] }),
      strike: p({ lean: 40, head: 14, af: [-62, -8], ab: [-52, -12], lf: [-55, 55], lb: [32, 24], x: 12 })
    },
    jumpPunch: {
      name: 'Soco Aereo', kind: 'heavy', air: true, level: 'overhead', startup: 6, active: 12, recovery: 6,
      damage: 8, hitstun: 21, blockstun: 13, push: 200, sfx: 'punch',
      box: [12, 116, 60, 56],
      windup: a({ af: [-30, -130] }),
      strike: a({ lean: 22, af: [-62, -4] })
    },
    jumpKick: {
      name: 'Voadora', kind: 'heavy', air: true, level: 'overhead', startup: 7, active: 14, recovery: 6,
      damage: 10, hitstun: 23, blockstun: 14, push: 270, sfx: 'kick',
      box: [10, 86, 80, 62],
      windup: a({ lf: [-90, 120], lb: [10, 90] }),
      strike: p({ lean: -22, lf: [-74, 4], lb: [20, 105], af: [30, -40], ab: [-60, -80] })
    },
    throw: {
      name: 'Agarrao', kind: 'throw', startup: 5, active: 3, recovery: 22,
      damage: 13, sfx: 'whiff',
      grab: { range: 32, duration: 36, impact: 25, offset: 42, lift: 50, spin: -170, toss: { vx: -360, vy: -400 } },
      windup: p({ af: [-70, -60], ab: [-60, -70] }),
      strike: p({ lean: 22, af: [-88, -14], ab: [-80, -20], x: 8 }),
      hold: p({ lean: -30, af: [-150, -30], ab: [-140, -30] })
    }
  };
}

/**
 * Builds a complete fighter.
 *  tune: { speed (frame multiplier), power, reach, height }
 *  normals: per-move overrides
 *  specials: (p) => ({ spNeutral, spForward, spDown, super, duo, ... })
 */
export function createFighter({ guard: guardSpec, tune, normals = {}, specials, intro, ...rest }) {
  const guard = makePose(undefined, guardSpec);
  const p = (o) => makePose(guard, o);
  const { speed = 1, power = 1, reach = 1, height = 1 } = tune;
  const frames = (n) => Math.max(2, Math.round(n * speed));

  const moves = {};
  for (const [key, base] of Object.entries(normalTable(p))) {
    const { box, ...move } = base;
    move.level = move.level || 'mid';
    move.startup = frames(move.startup);
    move.recovery = frames(move.recovery);
    move.damage = Math.round(move.damage * power * 10) / 10;
    if (box) {
      const [x, y, w, h] = box;
      move.hitbox = { x, y: Math.round(y * height), w: Math.round(w * reach), h: Math.round(h * height) };
    }
    const extra = typeof normals === 'function' ? normals(p)[key] : normals[key];
    moves[key] = { ...move, ...extra };
  }
  for (const [key, move] of Object.entries(specials(p))) {
    moves[key] = { level: 'mid', chip: 0.2, ...move };
  }

  return {
    ...rest,
    poses: basePoses(guard),
    moves,
    intro: { line: intro.line, effect: intro.effect, frames: intro.frames(p) }
  };
}
