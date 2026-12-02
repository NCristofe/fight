import { createFighter } from './common.js';

// JADE: capoeirista. Kicks with long reach and acrobatic moves that pass under
// attacks and projectiles.
export const JADE = createFighter({
  id: 'jade',
  name: 'Jade',
  title: 'Capoeirista',
  blurb: 'Pernas longas e movimento constante. As acrobacias passam por baixo de golpes e projeteis.',
  difficulty: 'Medio',
  ratings: { Forca: 2, Velocidade: 5, Alcance: 5, Resistencia: 2 },
  traits: ['Esquiva acrobatica', 'Chutes longos', 'Multi-golpes'],
  color: '#1fbf75',
  stats: {
    maxHealth: 95, walkForward: 285, walkBack: 235, jumpVelocity: -800, jumpDrift: 300, gravity: 2200,
    dashSpeed: 660, dashFrames: 13, backdashFrames: 13, airJumps: 0, width: 48, height: 146, weight: 0.9
  },
  passive: null,
  // dancer's build: slim, very long legs, narrow waist, barefoot
  look: {
    style: 'jade',
    body: {
      pelvis: 20, chest: 31, shoulderDrop: 5, shoulderW: 24, hipW: 10,
      upperArm: 26, foreArm: 25, hand: 4.0, thigh: 37, shin: 36, ankleH: 5, foot: 21, meta: 0,
      neck: 9, head: 11, neckW: 3.8, deltoid: 5.5, arm: 0.76, leg: 0.84,
      torsoF: [7.5, 6, 5.5, 8.2, 7.4, 4], torsoB: [7.5, 6.2, 5.5, 7.5, 6.6, 4]
    },
    palettes: [
      { skin: '#8d5a3b', top: '#14a866', pants: '#f1f1ea', hair: '#171012', accent: '#ffd23f', cord: '#ffd23f', lips: '#a8323b' },
      { skin: '#8d5a3b', top: '#d4367e', pants: '#2a2440', hair: '#5a1d18', accent: '#5fe0ff', cord: '#5fe0ff', lips: '#c0405a' }
    ]
  },
  guard: { lean: 12, af: [-70, -80], ab: [20, -70], lf: [-38, 34], lb: [30, 34] },
  tune: { speed: 0.95, power: 0.9, reach: 1.12, height: 0.98 },
  normals: {
    lk: { name: 'Bencao', damage: 5 },
    hk: { name: 'Martelo de Perna', damage: 12 },
    crouchHk: { name: 'Rasteira de Mao' },
    jumpKick: { name: 'Voo do Morcego' }
  },
  specials: (p) => ({
    spNeutral: {
      name: 'Meia Lua de Compasso', kind: 'special', startup: 11, active: 18, recovery: 17,
      damage: 7, hitstun: 24, blockstun: 15, push: 260, sfx: 'kick',
      hits: 2, rehit: 9, knockdown: true, lowProfile: [6, 30],
      hitbox: { x: -4, y: 130, w: 104, h: 60 },
      ai: { min: 0, max: 140 },
      windup: p({ lean: 60, head: 20, af: [10, -20], ab: [20, -20], lf: [-40, 80], lb: [20, 60] }),
      strike: p({ lean: 84, head: 20, af: [-30, -10], ab: [10, -10], lf: [-125, 4], lb: [16, 20] })
    },
    spForward: {
      name: 'Au Batido', kind: 'special', startup: 10, active: 20, recovery: 16,
      damage: 12, hitstun: 26, blockstun: 16, push: 360, knockdown: true, sfx: 'dash',
      lunge: 470, lowProfile: [4, 30], invuln: [4, 10],
      hitbox: { x: -6, y: 120, w: 86, h: 80 },
      ai: { min: 130, max: 290 },
      windup: p({ lean: 70, af: [-30, 0], ab: [10, 0], lf: [-60, 80], lb: [40, 40], spin: 40 }),
      strike: p({ lean: 10, af: [-175, 0], ab: [-160, 0], lf: [-140, 20], lb: [-70, 20], spin: 175 })
    },
    spDown: {
      name: 'Rabo de Arraia', kind: 'special', level: 'overhead', startup: 18, active: 9, recovery: 20,
      damage: 14, hitstun: 28, blockstun: 16, push: 280, knockdown: true, sfx: 'special',
      lunge: 200, invuln: [8, 16],
      hitbox: { x: 8, y: 150, w: 80, h: 100 },
      ai: { min: 40, max: 150 },
      windup: p({ lean: 70, head: 24, lf: [-40, 60], lb: [20, 40], y: -4 }),
      strike: p({ lean: 40, af: [-20, 0], ab: [10, 0], lf: [-150, 4], lb: [-30, 40], spin: 70, y: -16 })
    },
    spBack: {
      name: 'Negativa', kind: 'special', level: 'low', startup: 8, active: 14, recovery: 16,
      damage: 8, hitstun: 24, blockstun: 14, push: 260, knockdown: true, sfx: 'kick',
      lunge: -260, lowProfile: [3, 22],
      hitbox: { x: 10, y: 44, w: 100, h: 40 },
      windup: p({ lean: 30, af: [-40, -60], ab: [20, -60], lf: [-70, 110], lb: [34, 114] }),
      strike: p({ lean: -30, af: [20, -40], ab: [40, -40], lf: [-100, 8], lb: [30, 118], x: -4 })
    },
    super: {
      name: 'Roda de Fogo', kind: 'super', startup: 8, active: 48, recovery: 24,
      damage: 5.5, hitstun: 30, blockstun: 12, push: 220, chip: 0.25, sfx: 'super',
      hits: 7, rehit: 6, knockdown: true, lunge: 330, invuln: [0, 20],
      hitbox: { x: -10, y: 140, w: 100, h: 120 },
      ai: { min: 0, max: 220 },
      windup: p({ lean: 50, af: [-90, 0], ab: [90, 0] }),
      strike: p({ lean: 20, af: [-110, 0], ab: [70, 0], lf: [-120, 10], lb: [40, 20], spin: 40 })
    },
    duo: {
      name: 'Vendaval', kind: 'duo', startup: 8, active: 30, recovery: 18,
      damage: 6, hitstun: 30, blockstun: 12, push: 240, sfx: 'kick',
      hits: 4, rehit: 7, knockdown: true, lunge: 420, invuln: [0, 12],
      hitbox: { x: -10, y: 136, w: 98, h: 110 },
      windup: p({ lean: 50, af: [-90, 0], ab: [90, 0] }),
      strike: p({ lean: 80, af: [-20, 0], ab: [20, 0], lf: [-130, 4], lb: [20, 20] })
    }
  }),
  assist: 'spForward',
  intro: {
    line: 'Entra na roda... se tiver coragem.',
    effect: 'sparks',
    frames: (p) => [
      p({ lean: 40, af: [-40, -60], ab: [40, -60], lf: [-60, 70], lb: [30, 40] }),
      p({ lean: 10, af: [-175, 0], ab: [-165, 0], lf: [-130, 20], lb: [-80, 20], spin: 180 }),
      p({ lean: -6, af: [-150, -40], ab: [30, -50] })
    ]
  }
});
