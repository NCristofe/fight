// Fighting-game motion inputs (quarter circles etc).
//
// Steps are relative to where the fighter faces: 'f' forward, 'b' back,
// 'd' down. Diagonals count for both of their directions, except for the last
// step, which has to be a clean horizontal (otherwise a crouching attack
// pressed while holding a diagonal would come out as a special).

export const MOTIONS = {
  qcf: { steps: ['d', 'f'], gap: 10 }, // meia-lua para frente
  qcb: { steps: ['d', 'b'], gap: 10 }, // meia-lua para tras
  dp: { steps: ['f', 'd', 'f'], gap: 10 }, // frente, baixo, frente
  qcf2: { steps: ['d', 'f', 'd', 'f'], gap: 12 } // duas meias-luas
};

// Same commands for every fighter, so they are learnt once. Priority order.
export const MOTION_COMMANDS = [
  { motion: 'qcf2', button: 'punch', key: 'super', text: '↓↘→↓↘→' },
  { motion: 'dp', button: 'punch', key: 'spDown', text: '→↓↘' },
  { motion: 'qcf', button: 'punch', key: 'spNeutral', text: '↓↘→' },
  { motion: 'qcb', button: 'kick', key: 'spForward', text: '↓↙←' }
];

const LINGER = 8; // the button may come this many frames after the last direction
const HISTORY = 16;

/**
 * Remembers direction changes. `history` is a list of
 * { h: -1|0|1, d: boolean, from: frame, to: frame|null } (null = still held).
 */
export function recordDirection(history, input, frame) {
  const h = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const d = Boolean(input.down);
  const last = history[history.length - 1];
  if (last && last.h === h && last.d === d) return;
  if (last) last.to = frame;
  history.push({ h, d, from: frame, to: null });
  if (history.length > HISTORY) history.shift();
}

function satisfies(entry, step, facing, isFinal) {
  if (step === 'd') return entry.d;
  const side = step === 'f' ? facing : -facing;
  return entry.h === side && !(isFinal && entry.d);
}

export function matchMotion(history, name, facing, frame) {
  const { steps, gap } = MOTIONS[name];
  let step = steps.length - 1;
  let later = null;
  for (let i = history.length - 1; i >= 0 && step >= 0; i--) {
    const entry = history[i];
    const isFinal = step === steps.length - 1;
    const ended = entry.to ?? frame;
    if (isFinal) {
      if (frame - ended > LINGER) return false;
    } else if (later.from - ended > gap) {
      return false;
    }
    if (!satisfies(entry, steps[step], facing, isFinal)) continue;
    later = entry;
    step -= 1;
  }
  return step < 0;
}

/** Names of every motion the history currently completes. */
export function completedMotions(history, facing, frame) {
  return Object.keys(MOTIONS).filter((name) => matchMotion(history, name, facing, frame));
}
