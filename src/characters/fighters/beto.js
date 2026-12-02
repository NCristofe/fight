import { createFighter } from './common.js';

// BETO: boxer. The fastest hands in the game and a counter stance that
// punishes whoever attacks into it.
export const BETO = createFighter({
  id: 'beto',
  name: 'Beto',
  title: 'Boxeador de rua',
  blurb: 'Maos rapidas e pesadas de perto. O contragolpe pune quem ataca sem pensar.',
  difficulty: 'Dificil',
  ratings: { Forca: 4, Velocidade: 4, Alcance: 2, Resistencia: 3 },
  traits: ['Contragolpe', 'Combos de perto', 'Avanco rapido'],
  color: '#ff9c1a',
  stats: {
    maxHealth: 110, walkForward: 250, walkBack: 200, jumpVelocity: -730, jumpDrift: 240, gravity: 2200,
    dashSpeed: 690, dashFrames: 13, backdashFrames: 13, airJumps: 0, width: 58, height: 152, weight: 1.05
  },
  passive: null,
  // middleweight boxer: broad shoulders, tapered waist, big gloves, shorter legs
  look: {
    style: 'beto',
    body: {
      pelvis: 22, chest: 34, shoulderDrop: 6, shoulderW: 40, hipW: 12,
      upperArm: 29, foreArm: 27, hand: 6.4, thigh: 32, shin: 31, ankleH: 6, foot: 24, meta: 0,
      neck: 6, head: 11.5, neckW: 6.8, deltoid: 9.5, arm: 1.07, leg: 1.12,
      torsoF: [10.5, 9, 8.5, 14.5, 13, 6.5], torsoB: [10.5, 9, 8.5, 13, 11.5, 6.5]
    },
    palettes: [
      { skin: '#6f4530', trunks: '#15151c', trim: '#ff9c1a', boots: '#ff9c1a', gloves: '#e5322d', hair: '#0d0a0a' },
      { skin: '#6f4530', trunks: '#e9e9ef', trim: '#7b4bd1', boots: '#2b2b34', gloves: '#2f8bff', hair: '#0d0a0a' }
    ]
  },
  guard: { lean: 16, head: 4, af: [-62, -112], ab: [-40, -125], lf: [-28, 24], lb: [22, 30] },
  tune: { speed: 0.92, power: 1.05, reach: 0.95, height: 1 },
  normals: (p) => ({
    lp: { name: 'Jab', startup: 3 },
    hp: { name: 'Cruzado', damage: 12 },
    lk: {
      name: 'Gancho no Corpo', sfx: 'punch', hitbox: { x: 14, y: 102, w: 58, h: 34 },
      windup: p({ lean: 8, ab: [20, -100] }),
      strike: p({ lean: 26, ab: [-62, -50], af: [-50, -120], x: 8 })
    },
    hk: {
      name: 'Cruzado Longo', sfx: 'heavy', hitbox: { x: 16, y: 136, w: 76, h: 40 },
      windup: p({ lean: -10, ab: [60, -90] }),
      strike: p({ lean: 34, ab: [-100, -4], af: [10, -110], lf: [-58, 44], lb: [36, 10], x: 18 })
    },
    crouchHp: { name: 'Uppercut' }
  }),
  specials: (p) => ({
    spNeutral: {
      name: 'Direto Foguete', kind: 'special', startup: 13, active: 12, recovery: 20,
      damage: 15, hitstun: 26, blockstun: 18, push: 440, knockdown: true, sfx: 'dash',
      lunge: 640,
      hitbox: { x: 10, y: 134, w: 70, h: 40 },
      ai: { min: 120, max: 260 },
      windup: p({ lean: -14, af: [45, -110], ab: [-60, -110] }),
      strike: p({ lean: 40, af: [-102, 0], ab: [30, -100], lf: [-68, 50], lb: [48, 8], x: 14 })
    },
    spForward: {
      name: 'Metralhadora', kind: 'special', startup: 8, active: 30, recovery: 18,
      damage: 3.6, hitstun: 18, blockstun: 12, push: 200, sfx: 'punch',
      hits: 5, rehit: 6, lunge: 150,
      hitbox: { x: 12, y: 136, w: 66, h: 56 },
      ai: { min: 0, max: 110 },
      windup: p({ lean: 22, af: [-30, -130], ab: [-95, -8] }),
      strike: p({ lean: 26, af: [-96, -4], ab: [-30, -130], x: 8 })
    },
    spDown: {
      name: 'Contragolpe', kind: 'special', startup: 4, active: 22, recovery: 18,
      damage: 0, sfx: 'whiff', counter: [3, 26],
      ai: { min: 0, max: 150, counter: true },
      windup: p({ lean: -4, head: 12, af: [-80, -125], ab: [-70, -130] }),
      strike: p({ lean: -10, head: 14, af: [-84, -128], ab: [-74, -134], lf: [-40, 40], lb: [34, 40] })
    },
    counterStrike: {
      name: 'Resposta', kind: 'special', startup: 3, active: 6, recovery: 18,
      damage: 17, hitstun: 30, blockstun: 16, push: 420, knockdown: true, sfx: 'heavy',
      lunge: 380, invuln: [0, 12],
      hitbox: { x: 0, y: 150, w: 90, h: 80 },
      windup: p({ lean: 28, af: [20, -100] }),
      strike: p({ lean: 4, head: -8, af: [-140, -50], ab: [20, -100], x: 14 })
    },
    spBack: {
      name: 'Esquiva e Gancho', kind: 'special', startup: 6, active: 8, recovery: 20,
      damage: 12, hitstun: 26, blockstun: 16, push: 300, knockdown: true, sfx: 'heavy',
      lunge: -240, invuln: [0, 8],
      hitbox: { x: 8, y: 140, w: 74, h: 66 },
      windup: p({ lean: -24, head: 14, af: [-80, -125], ab: [-70, -130], lf: [-30, 50], lb: [30, 50] }),
      strike: p({ lean: 20, af: [-130, -60], ab: [20, -100], lf: [-50, 50], lb: [38, 12], x: 6 })
    },
    super: {
      name: 'Nocaute', kind: 'super', startup: 9, active: 36, recovery: 28,
      damage: 6.5, hitstun: 32, blockstun: 12, push: 260, chip: 0.25, sfx: 'super',
      hits: 6, rehit: 6, knockdown: true, lunge: 420, invuln: [0, 22],
      hitbox: { x: 6, y: 150, w: 78, h: 100 },
      ai: { min: 0, max: 240 },
      windup: p({ lean: -16, af: [55, -110], ab: [-70, -100] }),
      strike: p({ lean: 30, af: [-110, -10], ab: [-40, -120], lf: [-62, 46], lb: [42, 10], x: 14 })
    },
    duo: {
      name: 'Um-Dois', kind: 'duo', startup: 8, active: 24, recovery: 18,
      damage: 6.5, hitstun: 30, blockstun: 12, push: 260, sfx: 'punch',
      hits: 4, rehit: 6, knockdown: true, lunge: 460, invuln: [0, 10],
      hitbox: { x: 6, y: 140, w: 76, h: 80 },
      windup: p({ lean: 10, af: [30, -110] }),
      strike: p({ lean: 30, af: [-100, -4], ab: [-60, -100], lf: [-60, 45], lb: [40, 10] })
    }
  }),
  assist: 'spNeutral',
  intro: {
    line: 'Pode vir. Eu bato por ultimo.',
    effect: 'none',
    frames: (p) => [
      p({ lean: 18, af: [-98, -4], ab: [-40, -125] }),
      p({ lean: 18, af: [-50, -120], ab: [-98, -4] }),
      p({ lean: -4, af: [-80, -110], ab: [-72, -118], lf: [-14, 10], lb: [10, 10] })
    ]
  }
});
