import { createFighter } from './common.js';

// TOURO: heavy grappler. Armors through attacks and punishes blocking.
export const TOURO = createFighter({
  id: 'touro',
  name: 'Touro',
  title: 'Lutador de vale tudo',
  blurb: 'Gigante lento e brutal. Aguenta golpes enquanto avanca e esmaga quem so se defende.',
  difficulty: 'Medio',
  ratings: { Forca: 5, Velocidade: 2, Alcance: 3, Resistencia: 5 },
  traits: ['Agarroes', 'Super armadura', 'Furia (vida < 30%)'],
  color: '#e0372c',
  stats: {
    maxHealth: 130, walkForward: 170, walkBack: 135, jumpVelocity: -700, jumpDrift: 200, gravity: 2200,
    dashSpeed: 430, dashFrames: 17, backdashFrames: 18, airJumps: 0, width: 74, height: 162, weight: 1.3
  },
  passive: { furyBelow: 0.3, furyDamage: 1.3 },
  // heavyweight: huge chest and arms, thick legs, small head
  look: {
    style: 'touro',
    body: {
      pelvis: 24, chest: 36, shoulderDrop: 7, shoulderW: 56, hipW: 15,
      upperArm: 33, foreArm: 30, hand: 6.2, thigh: 34, shin: 32, ankleH: 7, foot: 27, meta: 0,
      neck: 6, head: 12.5, neckW: 8.5, deltoid: 12, arm: 1.38, leg: 1.4,
      torsoF: [14, 13, 13, 20, 18, 8.5], torsoB: [13, 13, 13, 18.5, 16.5, 8.5]
    },
    palettes: [
      { skin: '#b97a50', shorts: '#b3261e', belt: '#1b1416', boots: '#1b1416', wraps: '#e8d9b5', hair: '#201512', tattoo: '#2a1a1c', trim: '#e8c35c' },
      { skin: '#b97a50', shorts: '#2f7d4a', belt: '#e9e2d0', boots: '#e9e2d0', wraps: '#1b1416', hair: '#c9c4bc', tattoo: '#2a1a1c', trim: '#f3e6c8' }
    ]
  },
  guard: { lean: 18, head: -6, af: [-52, -62], ab: [-30, -78], lf: [-34, 36], lb: [28, 36] },
  tune: { speed: 1.35, power: 1.3, reach: 1.1, height: 1.06 },
  normals: {
    lp: { name: 'Patada' },
    hp: { name: 'Machadada' },
    hk: { name: 'Botinada', armor: [5, 16] },
    fHp: { name: 'Cabecada' },
    throw: {
      name: 'Suplex', damage: 17,
      grab: { range: 36, duration: 46, impact: 34, offset: 36, lift: 105, spin: -180, toss: { vx: -260, vy: -300 } }
    }
  },
  specials: (p) => ({
    spNeutral: {
      name: 'Pilao', kind: 'special', startup: 6, active: 3, recovery: 34, damage: 24, sfx: 'whiff',
      grab: { range: 46, duration: 62, impact: 48, offset: 30, lift: 190, spin: 180, leap: 120, toss: { vx: 240, vy: -380 } },
      ai: { min: 0, max: 100, grab: true },
      windup: p({ af: [-120, -10], ab: [-100, -10], lean: 6 }),
      strike: p({ lean: 28, af: [-84, -38], ab: [-76, -44], x: 12 }),
      hold: p({ lean: -4, head: 4, af: [-115, -60], ab: [-105, -65], lf: [-70, 100], lb: [10, 100] })
    },
    spForward: {
      name: 'Investida do Touro', kind: 'special', startup: 12, active: 22, recovery: 22,
      damage: 15, hitstun: 26, blockstun: 20, push: 460, knockdown: true, sfx: 'dash',
      lunge: 540, armor: [3, 34],
      hitbox: { x: 4, y: 128, w: 56, h: 100 },
      ai: { min: 140, max: 340 },
      windup: p({ lean: -4, head: 10, lf: [-40, 60], lb: [36, 60], af: [20, -90] }),
      strike: p({ lean: 52, head: 8, af: [-10, -120], ab: [40, -60], lf: [-55, 50], lb: [48, 14], x: 8 })
    },
    spDown: {
      name: 'Terremoto', kind: 'special', level: 'low', startup: 20, active: 3, recovery: 24,
      damage: 10, hitstun: 20, blockstun: 16, push: 200, knockdown: true, sfx: 'slam',
      projectile: { style: 'wave', speed: 430, radius: 22, height: 20, color: '#c9c9d4', life: 52 },
      ai: { min: 130, max: 380 },
      windup: p({ lean: -16, af: [-175, -10], ab: [-170, -10], lf: [-20, 14], lb: [14, 14], y: -10 }),
      strike: p({ lean: 52, head: 12, af: [-42, -6], ab: [-36, -8], lf: [-82, 112], lb: [30, 112], x: 6 })
    },
    spBack: {
      name: 'Ombrada', kind: 'special', startup: 9, active: 6, recovery: 22,
      damage: 12, hitstun: 24, blockstun: 18, push: 520, sfx: 'heavy',
      lunge: 120, armor: [2, 14],
      hitbox: { x: 2, y: 130, w: 60, h: 90 },
      windup: p({ lean: -8, head: 6, af: [-60, -100], ab: [-40, -110], lf: [-34, 40], lb: [30, 40] }),
      strike: p({ lean: 42, head: 8, af: [-30, -110], ab: [-20, -110], lf: [-52, 44], lb: [44, 14], x: 12 })
    },
    super: {
      name: 'Fim da Linha', kind: 'super', startup: 7, active: 12, recovery: 40,
      damage: 40, sfx: 'super', lunge: 520, invuln: [0, 18],
      grab: { range: 42, duration: 100, impact: 82, offset: 28, lift: 250, spin: 900, leap: 200, toss: { vx: 300, vy: -520 } },
      ai: { min: 0, max: 150, grab: true },
      windup: p({ lean: -10, head: -14, af: [-130, -40], ab: [-110, -40] }),
      strike: p({ lean: 34, af: [-88, -20], ab: [-80, -26], lf: [-60, 40], lb: [46, 14], x: 12 }),
      hold: p({ lean: -8, head: -10, af: [-160, -30], ab: [-150, -30], lf: [-70, 100], lb: [10, 100] })
    },
    duo: {
      name: 'Atropelo', kind: 'duo', startup: 10, active: 30, recovery: 20,
      damage: 9, hitstun: 30, blockstun: 14, push: 300, sfx: 'heavy',
      hits: 3, rehit: 9, knockdown: true, lunge: 460, armor: [0, 40],
      hitbox: { x: 0, y: 130, w: 66, h: 110 },
      windup: p({ lean: -6, head: 10, lf: [-40, 60], lb: [36, 60] }),
      strike: p({ lean: 50, af: [-80, -30], ab: [-60, -40], lf: [-55, 50], lb: [48, 14], x: 8 })
    }
  }),
  assist: 'spForward',
  intro: {
    line: 'Aqui nao tem regra, nem desculpa.',
    effect: 'quake',
    frames: (p) => [
      p({ lean: -10, head: -14, af: [-120, -110], ab: [-100, -110] }),
      p({ lean: 6, af: [-20, -120], ab: [-10, -120] }),
      p({ lean: 30, af: [-70, -100], ab: [-50, -110], lf: [-60, 70], lb: [40, 60] })
    ]
  }
});
