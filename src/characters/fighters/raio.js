import { createFighter } from './common.js';

// RAIO: all-rounder striker. Fireball, anti-air uppercut and a flying knee.
export const RAIO = createFighter({
  id: 'raio',
  name: 'Raio',
  title: 'Striker eletrico',
  blurb: 'O mais facil de aprender. Esfera de longe, gancho contra pulos e joelhada para chegar perto.',
  difficulty: 'Facil',
  ratings: { Forca: 3, Velocidade: 4, Alcance: 4, Resistencia: 2 },
  traits: ['Projetil', 'Pulo duplo', 'Anti-aereo'],
  color: '#2f8bff',
  stats: {
    maxHealth: 100, walkForward: 260, walkBack: 205, jumpVelocity: -780, jumpDrift: 275, gravity: 2200,
    dashSpeed: 630, dashFrames: 13, backdashFrames: 14, airJumps: 1, width: 52, height: 150, weight: 1
  },
  passive: null,
  // lean athlete: narrow build, long limbs, small hands
  look: {
    style: 'raio',
    body: {
      pelvis: 22, chest: 34, shoulderDrop: 6, shoulderW: 32, hipW: 12,
      upperArm: 28, foreArm: 27, hand: 4.6, thigh: 34, shin: 33, ankleH: 6, foot: 23, meta: 0,
      neck: 6, head: 15, neckW: 5, deltoid: 7, arm: 0.88, leg: 1.0,
      torsoF: [9, 8, 7.5, 10.5, 9.5, 5.5], torsoB: [9.5, 8.5, 7.5, 9.5, 8.5, 5.5]
    },
    palettes: [
      { skin: '#d99a6c', top: '#1f6fd6', pants: '#16386e', shoes: '#10141f', gloves: '#f4f7fb', hair: '#1a1420', accent: '#ffd23f' },
      { skin: '#d99a6c', top: '#e9edf2', pants: '#8d96a5', shoes: '#2a2f3a', gloves: '#d4412f', hair: '#f2d15c', accent: '#d4412f' }
    ]
  },
  guard: { lean: 8, af: [-48, -100], ab: [-18, -122], lf: [-30, 22], lb: [24, 26] },
  tune: {},
  specials: (p) => ({
    spNeutral: {
      name: 'Esfera de Choque', kind: 'special', startup: 13, active: 2, recovery: 25,
      damage: 9, hitstun: 22, blockstun: 16, push: 260, sfx: 'projectile',
      projectile: { style: 'orb', speed: 520, radius: 17, height: 98, color: '#5fd4ff' },
      ai: { min: 200, max: 900 },
      windup: p({ lean: -8, af: [35, -90], ab: [45, -80], lf: [-40, 40], lb: [34, 34] }),
      strike: p({ lean: 18, af: [-92, -4], ab: [-84, -10], lf: [-52, 36], lb: [34, 12], x: 6 })
    },
    spForward: {
      name: 'Joelho Relampago', kind: 'special', startup: 8, active: 16, recovery: 14,
      damage: 12, hitstun: 24, blockstun: 16, push: 420, knockdown: true, sfx: 'dash',
      lunge: 560, lift: -14,
      hitbox: { x: 6, y: 118, w: 62, h: 60 },
      ai: { min: 110, max: 230 },
      windup: p({ lean: 24, lf: [-30, 70], lb: [34, 60] }),
      strike: p({ lean: -14, lf: [-110, 118], lb: [34, 20], af: [-150, -30], ab: [30, -50], y: -18 })
    },
    spDown: {
      name: 'Gancho Trovao', kind: 'special', startup: 4, active: 14, recovery: 26,
      damage: 13, hitstun: 26, blockstun: 16, push: 200, sfx: 'special',
      launch: { vx: 170, vy: -640 }, rise: { vx: 120, vy: -660 }, invuln: [0, 9],
      hitbox: { x: 4, y: 175, w: 56, h: 125 },
      ai: { min: 0, max: 100, antiAir: true },
      windup: p({ lean: 24, af: [10, -80], lf: [-70, 100], lb: [30, 100] }),
      strike: p({ lean: -8, head: -10, af: [-172, -6], ab: [20, -80], lf: [-60, 90], lb: [14, 14] })
    },
    spBack: {
      name: 'Recuo Eletrico', kind: 'special', startup: 5, active: 10, recovery: 18,
      damage: 8, hitstun: 22, blockstun: 14, push: 380, sfx: 'special',
      lunge: -420, invuln: [0, 6],
      hitbox: { x: 6, y: 130, w: 80, h: 70 },
      windup: p({ lean: -14, af: [40, -90], ab: [50, -80], lf: [-40, 40], lb: [34, 34] }),
      strike: p({ lean: -10, head: -6, af: [-96, -2], ab: [-80, -8], lf: [-60, 40], lb: [30, 20], x: -4 })
    },
    super: {
      name: 'Tempestade', kind: 'super', startup: 12, active: 4, recovery: 30,
      damage: 6, hitstun: 30, blockstun: 14, push: 90, chip: 0.25, sfx: 'super', invuln: [0, 14],
      projectile: { style: 'storm', speed: 620, radius: 40, height: 96, color: '#8ef0ff', hits: 6, knockdownLast: true },
      ai: { min: 60, max: 700 },
      windup: p({ lean: -14, head: -8, af: [50, -90], ab: [65, -80], lf: [-48, 50], lb: [40, 40] }),
      strike: p({ lean: 24, af: [-92, -2], ab: [-86, -6], lf: [-62, 44], lb: [40, 10], x: 8 })
    },
    duo: {
      name: 'Descarga Dupla', kind: 'duo', startup: 10, active: 4, recovery: 26,
      damage: 5, hitstun: 30, blockstun: 12, push: 80, sfx: 'projectile', invuln: [0, 12],
      projectile: { style: 'storm', speed: 600, radius: 30, height: 90, color: '#ffe66b', hits: 4, knockdownLast: true },
      windup: p({ lean: -10, af: [45, -90], ab: [60, -80] }),
      strike: p({ lean: 22, af: [-95, -2], ab: [-80, -10], lf: [-58, 40], lb: [38, 12] })
    }
  }),
  assist: 'spNeutral',
  intro: {
    line: 'Pisca e voce perde a luta!',
    effect: 'sparks',
    frames: (p) => [
      p({ lean: 0, af: [-165, -20], ab: [-10, -120] }),
      p({ lean: -6, af: [-95, -3], ab: [40, -100] }),
      p({ lean: 6, af: [-30, -140], ab: [-40, -130] })
    ]
  }
});
