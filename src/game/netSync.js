// State streamed from the online host to the guest, which only draws it.
import { getFighter } from '../characters/roster.js';
import { Character } from '../characters/Character.js';

const round1 = (v) => Math.round(v * 10) / 10;

function packFighter(c) {
  return {
    id: c.data.id,
    p: c.palette,
    x: round1(c.x),
    y: round1(c.y),
    f: c.facing,
    s: c.state,
    st: c.stateTime,
    fr: c.frame,
    vy: Math.round(c.vy),
    g: c.grounded ? 1 : 0,
    hp: round1(c.health),
    mt: Math.round(c.meter),
    fl: c.flashTimer,
    mk: c.activeMoveKey,
    au: c.armorUsed ? 1 : 0,
    sf: c.stunFrames,
    hs: c.heavyStun ? 1 : 0,
    cb: c.crouchedBlockstun ? 1 : 0,
    gs: Math.round(c.grabSpin || 0),
    cc: c.comboCount,
    cd: Math.round(c.comboDamage),
    ct: c.comboTimer,
    rw: c.roundsWon,
    pw: c.power,
    hz: c.hitZone,
    hw: c.hitPower
  };
}

function unpackFighter(c, d) {
  if (c.data.id !== d.id) {
    c.data = getFighter(d.id);
    c.label = c.tag ? `${c.data.name} · ${c.tag}` : c.data.name;
    c.maxHealth = c.data.stats.maxHealth;
    c.lastPose = null;
    c.blendFrom = null;
  } else if (c.state !== d.s || d.st < c.stateTime) {
    c.blendFrom = c.lastPose; // cross-fade poses on the guest too
  }
  c.palette = d.p;
  c.x = d.x;
  c.y = d.y;
  c.facing = d.f;
  c.state = d.s;
  c.stateTime = d.st;
  c.frame = d.fr;
  c.vy = d.vy;
  c.grounded = Boolean(d.g);
  c.health = d.hp;
  c.meter = d.mt;
  c.flashTimer = d.fl;
  c.activeMoveKey = d.mk;
  c.activeMove = d.mk ? c.data.moves[d.mk] : null;
  c.armorUsed = Boolean(d.au);
  c.stunFrames = d.sf;
  c.heavyStun = Boolean(d.hs);
  c.crouchedBlockstun = Boolean(d.cb);
  c.grabSpin = d.gs;
  c.comboCount = d.cc;
  c.comboDamage = d.cd;
  c.comboTimer = d.ct;
  c.roundsWon = d.rw;
  c.power = d.pw || 0;
  c.hitZone = d.hz;
  c.hitPower = d.hw;
}

export function packSnapshot(fight, combat) {
  const { p1, p2, round, team, intro, superFreeze } = fight;
  return {
    t: 'snap',
    a: packFighter(p1),
    b: packFighter(p2),
    r: {
      ph: round.phase,
      msg: round.message,
      tl: Math.round(round.timeLeft * 100) / 100,
      rn: round.roundNumber,
      mw: round.matchWinner ? (round.matchWinner === p1 ? 0 : 1) : -1
    },
    pr: combat.projectiles.map((p) => [Math.round(p.x), Math.round(p.y), p.dir, p.owner, p.key, p.fighterId]),
    tm: team
      ? team.sides.map((s) => ({
          partner: s.partner,
          ac: s.assistCooldown,
          sc: s.swapCooldown,
          ally: s.assist ? packFighter(s.assist) : null
        }))
      : null,
    in: intro && !intro.done ? intro.step : -1,
    sf: superFreeze
  };
}

export function applySnapshot(fight, combat, m) {
  const { p1, p2, round, team } = fight;
  unpackFighter(p1, m.a);
  unpackFighter(p2, m.b);
  round.phase = m.r.ph;
  round.message = m.r.msg;
  round.timeLeft = m.r.tl;
  round.roundNumber = m.r.rn;
  round.matchWinner = m.r.mw < 0 ? null : m.r.mw === 0 ? p1 : p2;
  fight.superFreeze = m.sf;
  combat.projectiles = m.pr.map(([x, y, dir, owner, key, fighterId]) => ({
    x,
    y,
    dir,
    owner,
    key,
    fighterId,
    move: getFighter(fighterId).moves[key]
  }));
  if (!team || !m.tm) return;
  team.sides.forEach((side, i) => {
    const d = m.tm[i];
    side.partner = d.partner;
    side.assistCooldown = d.ac;
    side.swapCooldown = d.sc;
    if (!d.ally) {
      side.assist = null;
      return;
    }
    if (!side.assist) {
      side.assist = new Character(getFighter(d.ally.id), { playerIndex: i, x: d.ally.x, facing: d.ally.f });
      side.assist.owner = i === 0 ? p1 : p2;
    }
    unpackFighter(side.assist, d.ally);
    side.assist.holdStill();
  });
}
