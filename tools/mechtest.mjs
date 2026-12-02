import { Character } from '../src/characters/Character.js';
import { CombatSystem } from '../src/game/CombatSystem.js';
import { ROSTER } from '../src/characters/roster.js';
import { NO_INPUT } from '../src/utils/constants.js';

const [RAIO, TOURO] = ROSTER;
const out = [];
const check = (name, ok, extra = '') => out.push(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
const mk = (data, x, facing, i) => new Character(data, { playerIndex: i, x, facing });
const inp = (o = {}) => ({ ...NO_INPUT, ...o });
const step = (a, b, ia, ib, combat) => {
  a.update(1 / 60, ia, b);
  b.update(1 / 60, ib, a);
  if (combat) { combat.beginStep(); combat.update([a, b]); }
};

// roll
{
  const a = mk(RAIO, 300, 1, 0), b = mk(TOURO, 700, -1, 1);
  step(a, b, inp(), inp());
  step(a, b, inp({ right: true, hp: true, hk: true, hpPressed: true, hkPressed: true }), inp());
  check('roll starts', a.state === 'roll' && a.rollDir === 1, a.state);
  check('roll untouchable', !a.isHittable());
  const x0 = a.x;
  for (let i = 0; i < 30; i++) step(a, b, inp(), inp());
  check('roll moves forward and ends', a.x > x0 + 40 && a.state !== 'roll', `${a.x - x0} ${a.state}`);
}
// run
{
  const a = mk(RAIO, 300, 1, 0), b = mk(TOURO, 800, -1, 1);
  step(a, b, inp(), inp());
  step(a, b, inp({ right: true }), inp());
  step(a, b, inp(), inp());
  step(a, b, inp({ right: true }), inp());
  for (let i = 0; i < 25; i++) step(a, b, inp({ right: true }), inp());
  check('run after double tap + hold', a.state === 'run', a.state);
  step(a, b, inp(), inp());
  check('run stops on release', a.state !== 'run', a.state);
}
// short hop vs full jump
{
  const peak = (heldFrames) => {
    const a = mk(RAIO, 300, 1, 0), b = mk(TOURO, 800, -1, 1);
    step(a, b, inp(), inp());
    step(a, b, inp({ up: true, upPressed: true }), inp());
    let top = a.y;
    for (let i = 0; i < 90; i++) { step(a, b, inp({ up: i < heldFrames }), inp()); top = Math.min(top, a.y); }
    return 448 - top;
  };
  const shortH = peak(1), longH = peak(30);
  check('short hop lower than full jump', shortH < longH * 0.75, `${shortH} vs ${longH}`);
}
// parry
{
  const a = mk(TOURO, 400, 1, 0), b = mk(RAIO, 460, -1, 1);
  const combat = new CombatSystem();
  step(a, b, inp(), inp(), combat);
  // defender (b, faces left) taps forward (left) while a jabs
  step(a, b, inp({ lp: true, lpPressed: true }), inp({ left: true }), combat);
  let parried = false;
  for (let i = 0; i < 20; i++) {
    step(a, b, inp(), inp({ left: i < 1 }), combat);
    if (combat.hitEvents.some((e) => e.parried)) parried = true;
  }
  check('parry event', parried);
  check('parry: no damage, attacker stunned', b.health === b.maxHealth && ['blockstun', 'idle'].includes(a.state), `${b.health} ${a.state}`);
}
// punish a whiff
{
  const a = mk(RAIO, 400, 1, 0), b = mk(TOURO, 520, -1, 1);
  const combat = new CombatSystem();
  step(a, b, inp(), inp(), combat);
  b.startAttack('hp');
  b.stateTime = b.activeMove.startup + b.activeMove.active + 2; // recovering
  b.x = 900;
  const r = b.receiveHit(a.data.moves.lp, 1, a, {});
  check('punish flag on whiff recovery', r.punish === true);
}
// power mode
{
  const a = mk(RAIO, 300, 1, 0), b = mk(TOURO, 800, -1, 1);
  step(a, b, inp(), inp());
  a.meter = 40;
  step(a, b, inp({ special: true, lp: true, lk: true, specialPressed: true, lpPressed: true, lkPressed: true }), inp());
  check('power needs half bar', a.power === 0);
  a.buffer = {};
  a.meter = 80;
  step(a, b, inp({ special: true, lp: true, lk: true, specialPressed: true, lpPressed: true, lkPressed: true }), inp());
  check('power activates and spends bar', a.power > 400 && a.meter === 0, `${a.power} ${a.meter}`);
  check('power boosts damage', a.damageMultiplier() > 1.2);
  for (let i = 0; i < 700; i++) step(a, b, inp(), inp());
  check('power expires', a.power === 0);
}
// EX special
for (const data of ROSTER) {
  const a = mk(data, 300, 1, 0), b = mk(TOURO, 800, -1, 1);
  step(a, b, inp(), inp());
  a.meter = 60;
  step(a, b, inp({ special: true, hp: true, specialPressed: true, hpPressed: true }), inp());
  check(data.id + ' EX costs bar', a.activeMoveKey === 'exSpNeutral' && a.meter === 35, a.activeMoveKey + ' ' + a.meter);
  const c = mk(data, 300, 1, 0);
  step(c, b, inp(), inp());
  c.meter = 10;
  step(c, b, inp({ special: true, hp: true, specialPressed: true, hpPressed: true }), inp());
  check(data.id + ' no EX under 25', c.activeMoveKey === 'spNeutral', c.activeMoveKey);
  check(data.id + ' EX stronger', data.moves.exSpForward.damage > data.moves.spForward.damage && data.moves.exSpForward.cost === 25);
}
// jump cancel after a connected jab
{
  const a = mk(RAIO, 400, 1, 0), b = mk(TOURO, 450, -1, 1);
  const combat = new CombatSystem();
  step(a, b, inp(), inp(), combat);
  step(a, b, inp({ lp: true, lpPressed: true }), inp(), combat);
  for (let i = 0; i < 12 && !a.moveConnected; i++) step(a, b, inp(), inp(), combat);
  check('jab connected', a.moveConnected);
  step(a, b, inp({ up: true, upPressed: true }), inp(), combat);
  step(a, b, inp({ up: true }), inp(), combat);
  check('jump cancel', a.state === 'jump' && !a.grounded, a.state);
}
// hit reaction poses are finite
{
  const a = mk(RAIO, 400, 1, 0), b = mk(TOURO, 450, -1, 1);
  step(a, b, inp(), inp());
  let ok = true;
  for (const key of ['lp', 'crouchLk', 'lk']) {
    b.receiveHit(a.data.moves[key], 1, a, {});
    for (let t = 0; t < 25; t++) { b.stateTime = t; const p = b.getRenderPose(0.5); if ([p.bodyLean, p.headTilt, p.squash].some(Number.isNaN)) ok = false; }
    b.setState('idle');
  }
  check('hit reaction poses finite', ok);
}
console.log(out.join('\n'));
