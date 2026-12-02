import { rectsOverlap, separateFighters } from './CollisionSystem.js';
import { STAGE_LEFT, STAGE_RIGHT, GROUND_Y, FIXED_DT } from '../utils/constants.js';

const STORM_REHIT_FRAMES = 5;
const ASSIST_DAMAGE = 0.6;

// Freeze frames on contact: this is what gives hits their weight.
const HIT_STOP = { light: 4, heavy: 8, special: 8, super: 4, duo: 4 };

export class CombatSystem {
  constructor() {
    this.projectiles = [];
    this.hitEvents = [];
    this.throws = [];
  }

  reset() {
    this.projectiles = [];
    this.hitEvents.length = 0;
    this.throws = [];
  }

  /** `shooter` is the fighter or the assisting partner throwing it. */
  spawnProjectile(shooter, key) {
    const move = shooter.data.moves[key];
    const spec = move.projectile;
    this.projectiles.push({
      x: shooter.x + shooter.facing * 52,
      y: GROUND_Y - spec.height - (GROUND_Y - shooter.y),
      dir: shooter.facing,
      owner: shooter.playerIndex,
      fighterId: shooter.data.id,
      assist: Boolean(shooter.owner),
      move,
      key,
      hitsLeft: spec.hits || 1,
      cooldown: 0,
      life: spec.life || 150
    });
    if (!shooter.owner) shooter.projectileOut = true;
  }

  /** Call once per step; hitEvents are cleared here, before partners attack. */
  beginStep() {
    this.hitEvents.length = 0;
  }

  update(fighters) {
    this.updateThrows();
    this.resolveAttacks(fighters);
    this.updateProjectiles(fighters);
    separateFighters(fighters[0], fighters[1]);
    for (const f of fighters) {
      f.projectileOut = this.projectiles.some((p) => p.owner === f.playerIndex && !p.assist);
      f.threatened = this.projectiles.some((p) => p.owner !== f.playerIndex && (f.x - p.x) * p.dir > 0 && Math.abs(f.x - p.x) < 230);
    }
  }

  addHit(attacker, defender, move, result, x, y) {
    let stop = HIT_STOP[move.kind] || 8;
    if (result.blocked) stop = Math.max(3, stop - 3);
    if (defender.health <= 0) stop = 24;
    this.hitEvents.push({
      attackerIndex: attacker.playerIndex,
      blocked: result.blocked,
      armored: result.armored,
      parried: Boolean(result.parried),
      punish: Boolean(result.punish),
      heavy: move.kind !== 'light',
      ko: defender.health <= 0,
      stop,
      x,
      y
    });
  }

  resolveAttacks(fighters) {
    const [a, b] = fighters;
    // decide both sides before applying anything, so simultaneous hits trade
    const contacts = [this.findContact(a, b), this.findContact(b, a)].filter(Boolean);
    for (const contact of contacts) {
      if (contact.grab) this.startThrow(contact);
      else this.applyStrike(contact);
    }
  }

  /** A partner's attack: it can't be hit back and hurts a bit less. */
  resolveAssist(assist, defender) {
    const contact = this.findContact(assist, defender);
    if (contact && !contact.grab) this.applyStrike(contact, assist.owner, ASSIST_DAMAGE);
  }

  findContact(attacker, defender) {
    if (!attacker.isHitActive()) return null;
    const move = attacker.activeMove;
    if (attacker.hitsLandedThisAttack >= (move.hits || 1) || attacker.stateTime < attacker.nextHitFrame) return null;

    if (move.grab) {
      const reach = (attacker.data.stats.width + defender.data.stats.width) / 2 + move.grab.range;
      const dx = (defender.x - attacker.x) * attacker.facing;
      if (dx < -10 || dx > reach || !attacker.grounded || !defender.isGrabbable()) return null;
      return { attacker, defender, move, grab: true };
    }

    const box = attacker.getHitbox();
    if (!box || !defender.isHittable()) return null;
    if (!rectsOverlap(box, defender.getHurtbox())) return null;
    return { attacker, defender, move, box, facing: attacker.facing };
  }

  /** Counter stance: the incoming hit is ignored and answered. */
  tryCounter(defender, x, y) {
    if (!defender.isCountering()) return false;
    defender.startAttack('counterStrike');
    this.hitEvents.push({ attackerIndex: defender.playerIndex, blocked: true, counter: true, heavy: true, stop: 18, x, y });
    return true;
  }

  applyStrike({ attacker, defender, move, box, facing }, credit = attacker, scale = 1) {
    const hits = move.hits || 1;
    attacker.hitsLandedThisAttack += 1;
    attacker.nextHitFrame = attacker.stateTime + (move.rehit || 1);
    attacker.moveConnected = true;
    const hurt = defender.getHurtbox();
    const x = facing > 0 ? Math.max(box.x, hurt.x) + 8 : Math.min(box.x + box.w, hurt.x + hurt.w) - 8;
    const y = Math.max(box.y, hurt.y) + 18;
    if (this.tryCounter(defender, x, y)) {
      attacker.hitsLandedThisAttack = hits;
      return;
    }
    const last = attacker.hitsLandedThisAttack >= hits;
    const result = defender.receiveHit(move, facing, credit, { scale, last });
    if (!attacker.owner) this.pushOffWall(attacker, defender, move, facing);
    this.addHit(credit, defender, move, result, x, y);
  }

  // against a wall the defender can't slide back, so the attacker does
  pushOffWall(attacker, defender, move, dir) {
    const cornered = dir > 0 ? defender.x >= STAGE_RIGHT - 4 : defender.x <= STAGE_LEFT + 4;
    if (cornered && attacker.grounded && !move.rise && !move.lunge) attacker.vx = -dir * move.push * 0.8;
  }

  startThrow({ attacker, defender, move }) {
    if (attacker.state !== 'attack' || defender.state === 'throwing') return;
    // two grabs on the same frame cancel each other
    if (defender.isHitActive() && defender.activeMove.grab) {
      attacker.setState('idle');
      defender.setState('idle');
      attacker.vx = -attacker.facing * 260;
      defender.vx = -defender.facing * 260;
      return;
    }
    attacker.moveConnected = true;
    attacker.hitsLandedThisAttack = 1;
    attacker.setState('throwing');
    attacker.vx = 0;
    defender.setState('grabbed', { restart: true });
    defender.vx = 0;
    defender.vy = 0;
    defender.grabSpin = 0;
    attacker.events.push({ type: 'sfx', sound: 'grab' });
    this.throws.push({ attacker, defender, move, done: false });
  }

  updateThrows() {
    for (const t of this.throws) {
      const { attacker, defender, move } = t;
      const grab = move.grab;
      if (attacker.state !== 'throwing' || defender.state !== 'grabbed') {
        if (defender.state === 'grabbed') defender.knockUp(0, -200);
        t.done = true;
        continue;
      }
      const progress = Math.min(1, attacker.stateTime / grab.impact);
      const arc = Math.sin(progress * Math.PI * 0.85);
      // leaping grabs carry both fighters into the air
      const leap = (grab.leap || 0) * arc;
      attacker.y = GROUND_Y - leap;
      attacker.grounded = leap <= 0;
      attacker.vy = 0;
      defender.x = attacker.x + attacker.facing * grab.offset * (1 - progress * 0.5);
      defender.y = GROUND_Y - leap - grab.lift * arc * (grab.leap ? 0.25 : 1);
      defender.grounded = false;
      defender.grabSpin = grab.spin * progress;
      defender.facing = -attacker.facing;
      defender.clampToStage();

      if (attacker.stateTime >= grab.impact) {
        attacker.y = GROUND_Y;
        attacker.grounded = true;
        defender.y = GROUND_Y - 1;
        const damage = move.damage * attacker.damageMultiplier();
        defender.health = Math.max(0, defender.health - damage);
        defender.flashTimer = 10;
        defender.gainMeter(damage * 0.7);
        if (move.kind !== 'super') attacker.gainMeter(damage);
        const steal = attacker.data.passive?.lifesteal;
        if (steal) attacker.heal(damage * steal);
        attacker.comboCount = 1;
        attacker.comboDamage = damage;
        attacker.comboTimer = 80;
        defender.juggle = 99; // no follow-up hits after a throw
        defender.knockUp(attacker.facing * grab.toss.vx, grab.toss.vy);
        this.hitEvents.push({
          attackerIndex: attacker.playerIndex,
          blocked: false,
          armored: false,
          heavy: true,
          slam: true,
          ko: defender.health <= 0,
          stop: defender.health <= 0 ? 24 : 12,
          x: defender.x,
          y: GROUND_Y - 24
        });
        t.done = true;
      }
    }
    this.throws = this.throws.filter((t) => !t.done);
  }

  updateProjectiles(fighters) {
    const list = this.projectiles;
    for (const proj of list) {
      const spec = proj.move.projectile;
      // a multi-hit projectile drags along while it is hitting
      const speed = proj.cooldown > 0 ? spec.speed * 0.12 : spec.speed;
      proj.x += proj.dir * speed * FIXED_DT;
      proj.life -= 1;
      if (proj.cooldown > 0) proj.cooldown -= 1;
    }

    // opposing projectiles wear each other down
    for (const a of list) {
      for (const b of list) {
        if (a.owner === 0 && b.owner === 1 && a.hitsLeft > 0 && b.hitsLeft > 0) {
          if (rectsOverlap(this.projectileBox(a), this.projectileBox(b))) {
            const wear = Math.min(a.hitsLeft, b.hitsLeft);
            a.hitsLeft -= wear;
            b.hitsLeft -= wear;
          }
        }
      }
    }

    for (const proj of list) {
      if (proj.hitsLeft <= 0 || proj.cooldown > 0) continue;
      const defender = fighters.find((f) => f.playerIndex !== proj.owner);
      const attacker = fighters.find((f) => f.playerIndex === proj.owner);
      if (!defender.isHittable() || !rectsOverlap(this.projectileBox(proj), defender.getHurtbox())) continue;
      if (this.tryCounter(defender, defender.x, proj.y)) {
        proj.hitsLeft = 0;
        continue;
      }
      proj.hitsLeft -= 1;
      const last = proj.hitsLeft === 0;
      proj.cooldown = last ? 0 : STORM_REHIT_FRAMES;
      const knockdown = proj.move.knockdown || (proj.move.projectile.knockdownLast && last);
      const result = defender.receiveHit(proj.move, proj.dir, attacker, {
        knockdown,
        last,
        scale: proj.assist ? ASSIST_DAMAGE : 1
      });
      this.addHit(attacker, defender, proj.move, result, defender.x - proj.dir * 14, proj.y);
    }

    this.projectiles = list.filter((p) => p.hitsLeft > 0 && p.life > 0 && p.x > STAGE_LEFT - 80 && p.x < STAGE_RIGHT + 80);
  }

  projectileBox(p) {
    const r = p.move.projectile.radius;
    return { x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 };
  }
}
