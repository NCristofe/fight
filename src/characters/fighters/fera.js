import { createFighter } from './common.js';

// ONCA: a beast, not a human. Pounces, claws and heals from the damage it deals.
export const FERA = createFighter({
  id: 'onca',
  name: 'Onça',
  title: 'A fera da mata',
  blurb: 'Metade fera. Salta sobre a presa, rasga com as garras e recupera vida a cada golpe.',
  difficulty: 'Medio',
  ratings: { Forca: 4, Velocidade: 4, Alcance: 3, Resistencia: 3 },
  traits: ['Rouba vida', 'Bote aereo', 'Pulo duplo'],
  color: '#f2a516',
  stats: {
    maxHealth: 105, walkForward: 255, walkBack: 190, jumpVelocity: -820, jumpDrift: 310, gravity: 2200,
    dashSpeed: 680, dashFrames: 14, backdashFrames: 15, airJumps: 1, width: 62, height: 146, weight: 1.05
  },
  passive: { lifesteal: 0.22 },
  // jaguar: digitigrade legs (walks on its toes), long arms, tail, feline head
  look: {
    style: 'onca',
    body: {
      pelvis: 22, chest: 34, shoulderDrop: 6, shoulderW: 46, hipW: 12,
      upperArm: 31, foreArm: 31, hand: 5.2, thigh: 31, shin: 29, ankleH: 5, foot: 22, meta: 16,
      neck: 5, head: 14, neckW: 7.5, deltoid: 8.5, arm: 1.02, leg: 1.0,
      torsoF: [10.5, 9, 8.5, 14, 12.5, 7], torsoB: [10, 8.5, 8.5, 12.5, 11, 7]
    },
    palettes: [
      { fur: '#e8a02c', spots: '#3a2210', belly: '#f6e2b4', shorts: '#4a3424', rope: '#c9a35a', claws: '#fff4dc', eye: '#e8ff7a' },
      { fur: '#34303c', spots: '#14121a', belly: '#6b6478', shorts: '#5a1f24', rope: '#c9a35a', claws: '#e8e4f0', eye: '#ffd23f' }
    ]
  },
  guard: { lean: 30, head: -22, af: [-40, -55], ab: [-5, -65], lf: [-52, 68], lb: [22, 62] },
  tune: { speed: 1, power: 1.05, reach: 1.02, height: 0.97 },
  normals: {
    lp: { name: 'Patada' },
    hp: { name: 'Rasgo' },
    lk: { name: 'Coice' },
    hk: { name: 'Pata Traseira' },
    fHp: { name: 'Mordida' },
    crouchHk: { name: 'Rabada' },
    throw: { name: 'Estraçalhar', damage: 14 }
  },
  specials: (p) => ({
    spNeutral: {
      name: 'Rugido', kind: 'special', startup: 15, active: 3, recovery: 24,
      damage: 7, hitstun: 38, blockstun: 18, push: 160, sfx: 'roar',
      projectile: { style: 'roar', speed: 380, radius: 34, height: 100, color: '#ffe9a8', life: 34 },
      ai: { min: 80, max: 230 },
      windup: p({ lean: -4, head: -30, af: [20, -60], ab: [40, -50] }),
      strike: p({ lean: 40, head: -34, af: [30, -30], ab: [50, -30], lf: [-60, 70], lb: [32, 50], x: 10 })
    },
    spForward: {
      name: 'Bote', kind: 'special', startup: 10, active: 24, recovery: 12,
      damage: 13, hitstun: 26, blockstun: 16, push: 300, knockdown: true, sfx: 'special',
      rise: { vx: 440, vy: -520 },
      hitbox: { x: 0, y: 110, w: 74, h: 90 },
      ai: { min: 150, max: 330 },
      windup: p({ lean: 46, head: -34, lf: [-80, 120], lb: [20, 115] }),
      strike: p({ lean: 62, head: -40, af: [-150, -10], ab: [-130, -10], lf: [30, 40], lb: [55, 30] })
    },
    spDown: {
      name: 'Garras ao Alto', kind: 'special', startup: 5, active: 15, recovery: 24,
      damage: 5, hitstun: 26, blockstun: 14, push: 140, sfx: 'special',
      hits: 3, rehit: 4, launch: { vx: 130, vy: -620 }, rise: { vx: 90, vy: -600 }, invuln: [0, 7],
      hitbox: { x: -4, y: 180, w: 70, h: 135 },
      ai: { min: 0, max: 105, antiAir: true },
      windup: p({ lean: 40, af: [30, -50], ab: [50, -40], lf: [-76, 115], lb: [26, 110] }),
      strike: p({ lean: -4, head: -20, af: [-168, -14], ab: [-140, -20], lf: [-50, 70], lb: [10, 30] })
    },
    spBack: {
      name: 'Salto Atras', kind: 'special', startup: 8, active: 18, recovery: 10,
      damage: 8, hitstun: 24, blockstun: 14, push: 240, sfx: 'special',
      rise: { vx: -380, vy: -560 },
      hitbox: { x: 0, y: 110, w: 70, h: 90 },
      windup: p({ lean: 40, head: -30, lf: [-76, 115], lb: [26, 110] }),
      strike: p({ lean: 20, head: -20, af: [-130, -20], ab: [-110, -20], lf: [-70, 70], lb: [10, 60] })
    },
    super: {
      name: 'Frenesi', kind: 'super', startup: 8, active: 42, recovery: 26,
      damage: 5.2, hitstun: 32, blockstun: 12, push: 220, chip: 0.25, sfx: 'super',
      hits: 8, rehit: 5, knockdown: true, lunge: 400, invuln: [0, 20],
      hitbox: { x: 0, y: 150, w: 84, h: 130 },
      ai: { min: 0, max: 240 },
      windup: p({ lean: -8, head: -30, af: [-120, -30], ab: [60, -30] }),
      strike: p({ lean: 50, head: -30, af: [-100, -20], ab: [-30, -40], lf: [-64, 66], lb: [40, 30], x: 12 })
    },
    duo: {
      name: 'Matilha', kind: 'duo', startup: 8, active: 28, recovery: 18,
      damage: 6, hitstun: 30, blockstun: 12, push: 240, sfx: 'special',
      hits: 4, rehit: 6, knockdown: true, lunge: 500, invuln: [0, 10],
      hitbox: { x: 0, y: 140, w: 80, h: 120 },
      windup: p({ lean: 30, head: -30, af: [40, -30] }),
      strike: p({ lean: 56, head: -38, af: [-110, -10], ab: [-90, -20], lf: [-60, 60], lb: [44, 20] })
    }
  }),
  assist: 'spForward',
  intro: {
    line: 'GRRRAAAAAH!',
    effect: 'roar',
    frames: (p) => [
      p({ lean: 55, head: -40, af: [-60, -10], ab: [-40, -10], lf: [-80, 115], lb: [26, 110] }),
      p({ lean: -14, head: -34, af: [-130, -30], ab: [-110, -30], lf: [-20, 20], lb: [20, 20] }),
      p({ lean: 34, head: -26, af: [-20, -40], ab: [10, -40] })
    ]
  }
});
