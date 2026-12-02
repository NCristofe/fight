import { GROUND_Y, STAGE_LEFT, STAGE_RIGHT, MAX_METER, DUO_COST } from '../utils/constants.js';
import { lerpPose, cyclePose, easeOut, easeIn, easeInOut, clamp01 } from './poses.js';
import { recordDirection, completedMotions, MOTION_COMMANDS } from '../controls/motions.js';

// All times here are in frames (one fixed simulation step each).
const BUFFER_FRAMES = 9; // a button pressed slightly early still comes out
const KARA_FRAMES = 4; // two-button commands may be this far out of sync
const DOUBLE_TAP_FRAMES = 15;
const MAX_LIGHT_CHAIN = 3;
const MAX_JUGGLE = 4;
const KNOCKDOWN_FRAMES = 32;
const GETUP_FRAMES = 14;
const LAND_FRAMES = 5;
const ENTER_FRAMES = 14;
const BLEND_FRAMES = 5;
const GUARD_DISTANCE = 190;

const FREE_STATES = new Set(['idle', 'walk_forward', 'walk_back', 'crouch', 'block', 'crouchblock']);
const BUFFERED = ['lp', 'hp', 'lk', 'hk', 'special', 'assist', 'tag', 'up'];

let nextAttackId = 1;

export class Character {
  constructor(data, { playerIndex, x, facing, label, tag = '', palette = 0 }) {
    this.data = data;
    this.tag = tag;
    this.label = label || data.name;
    this.playerIndex = playerIndex;
    this.palette = palette;
    this.startX = x;
    this.startFacing = facing;
    this.maxHealth = data.stats.maxHealth;
    this.roundsWon = 0;
    this.events = [];
    this.opponent = null;
    this.team = false; // true when this fighter has a partner
    this.projectileOut = false; // set by CombatSystem
    this.threatened = false; // an enemy projectile is close (set by CombatSystem)
    this.frame = 0;
    this.reset(x, facing);
  }

  reset(x = this.startX, facing = this.startFacing) {
    this.x = this.prevX = x;
    this.y = this.prevY = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.grounded = true;
    this.health = this.maxHealth;
    this.meter = this.meter || 0; // the super bar carries over between rounds
    this.flashTimer = 0;
    this.comboCount = 0;
    this.comboDamage = 0;
    this.comboTimer = 0;
    this.juggle = 0;
    this.hitsTaken = 0;
    this.stunFrames = 0;
    this.airJumpsLeft = this.data.stats.airJumps;
    this.airAttackUsed = false;
    this.wantsToCelebrate = false;
    this.holdingBack = false;
    this.holdingDown = false;
    this.buffer = {};
    this.prevHeld = { left: false, right: false };
    this.lastTap = { dir: 0, frame: -999 };
    this.directions = [];
    this.state = 'idle';
    this.stateTime = 0;
    this.blendFrom = null;
    this.lastPose = null;
    this.clearMove();
  }

  /** Replaces who is fighting (tag partner), keeping position, bar and health %. */
  swapTo(data, palette) {
    const fraction = this.health / this.maxHealth;
    this.data = data;
    this.palette = palette;
    this.label = this.tag ? `${data.name} · ${this.tag}` : data.name;
    this.maxHealth = data.stats.maxHealth;
    this.health = this.maxHealth * fraction;
    this.airJumpsLeft = data.stats.airJumps;
    this.directions = [];
    this.lastPose = null;
    this.setState('enter', { restart: true });
    this.blendFrom = null;
  }

  clearMove() {
    this.activeMoveKey = null;
    this.activeMove = null;
    this.moveConnected = false;
    this.hitsLandedThisAttack = 0;
    this.nextHitFrame = 0;
    this.armorUsed = false;
    this.lightChain = 0;
    this.projectileFired = false;
    this.startedBy = null;
  }

  setState(state, { restart = false } = {}) {
    if (this.state === state && !restart) return;
    this.state = state;
    this.stateTime = 0;
    this.blendFrom = this.lastPose;
    if (state !== 'attack' && state !== 'throwing') this.clearMove();
  }

  isFree() {
    return this.grounded && FREE_STATES.has(this.state);
  }

  isAttacking() {
    return this.state === 'attack';
  }

  isCrouching() {
    if (this.state === 'attack') return Boolean(this.activeMove.crouching);
    if (this.state === 'blockstun') return this.crouchedBlockstun;
    return this.state === 'crouch' || this.state === 'crouchblock';
  }

  isDown() {
    return this.state === 'knockdown' || this.state === 'getup' || this.state === 'lose';
  }

  inWindow(range) {
    return Boolean(range) && this.stateTime >= range[0] && this.stateTime <= range[1];
  }

  /** Can this fighter be touched by strikes and projectiles right now? */
  isHittable() {
    if (this.health <= 0 || this.isDown()) return false;
    if (this.state === 'grabbed' || this.state === 'throwing') return false;
    if (this.state === 'airhit' && this.juggle >= MAX_JUGGLE) return false;
    if (this.state === 'backdash' && this.stateTime < 8) return false;
    if (this.state === 'enter' && this.stateTime < ENTER_FRAMES - 4) return false;
    if (this.state === 'attack' && this.inWindow(this.activeMove.invuln)) return false;
    return true;
  }

  isGrabbable() {
    // no grabbing out of hit/block stun: grabs are a mix-up, not a combo filler
    return this.isHittable() && this.grounded && this.state !== 'hitstun' && this.state !== 'blockstun';
  }

  isCountering() {
    return this.state === 'attack' && this.inWindow(this.activeMove.counter);
  }

  hasArmor() {
    return this.state === 'attack' && !this.armorUsed && this.inWindow(this.activeMove.armor);
  }

  isFurious() {
    const p = this.data.passive;
    return Boolean(p?.furyBelow && this.health > 0 && this.health / this.maxHealth < p.furyBelow);
  }

  damageMultiplier() {
    return this.isFurious() ? this.data.passive.furyDamage : 1;
  }

  gainMeter(amount) {
    this.meter = Math.min(MAX_METER, this.meter + amount);
  }

  heal(amount) {
    if (this.health > 0) this.health = Math.min(this.maxHealth, this.health + amount);
  }

  /** Guard is simply holding away from the opponent, as in arcade fighters. */
  canGuard() {
    if (!this.grounded) return false;
    if (this.state === 'blockstun') return true;
    return FREE_STATES.has(this.state) && this.holdingBack;
  }

  // ----- Input -----

  /**
   * Remembers button presses for a few frames. Also called during hit-stop,
   * so nothing the player presses while the screen is frozen gets lost.
   */
  bufferInput(input) {
    this.recordDirection(input);
    for (const button of BUFFERED) {
      if (!input[`${button}Pressed`]) continue;
      this.buffer[button] = {
        ttl: BUFFER_FRAMES,
        down: input.down,
        left: input.left,
        right: input.right,
        motions: completedMotions(this.directions, this.facing, this.frame)
      };
    }
    for (const [key, dir] of [['left', -1], ['right', 1]]) {
      if (input[key] && !this.prevHeld[key]) {
        if (this.lastTap.dir === dir && this.frame - this.lastTap.frame <= DOUBLE_TAP_FRAMES) {
          this.buffer.dash = { ttl: BUFFER_FRAMES, dir };
          this.lastTap = { dir: 0, frame: -999 };
        } else {
          this.lastTap = { dir, frame: this.frame };
        }
      }
      this.prevHeld[key] = Boolean(input[key]);
    }
    // forward, down, forward is a motion input, not a double tap
    if (input.down) this.lastTap = { dir: 0, frame: -999 };
  }

  recordDirection(input) {
    recordDirection(this.directions, input, this.frame);
  }

  ageBuffer() {
    for (const key of Object.keys(this.buffer)) {
      this.buffer[key].ttl -= 1;
      if (this.buffer[key].ttl <= 0) delete this.buffer[key];
    }
  }

  isForward(press) {
    return this.facing > 0 ? press.right && !press.left : press.left && !press.right;
  }

  isBack(press) {
    return this.facing > 0 ? press.left && !press.right : press.right && !press.left;
  }

  /** Picks the directional variant of a normal: down, forward, back or neutral. */
  normalKey(base, press) {
    const cap = base[0].toUpperCase() + base.slice(1);
    if (press.down) return 'crouch' + cap;
    if (this.isForward(press) && this.data.moves['f' + cap]) return 'f' + cap;
    if (this.isBack(press) && this.data.moves['b' + cap]) return 'b' + cap;
    return base;
  }

  /** Turns the buffered buttons into the move they ask for, if any. */
  readCommand() {
    const { lp, hp, lk, hk, special } = this.buffer;

    // two-button commands first. The first button of the pair may already have
    // started its own move a few frames ago.
    const early = this.state === 'attack' && this.stateTime <= KARA_FRAMES ? this.startedBy : null;
    const has = (name) => Boolean(this.buffer[name]) || early === name;
    const pair = (a, b) => has(a) && has(b) && (this.buffer[a] || this.buffer[b]);
    if (this.canUse('super')) {
      const heavyButton = ['hp', 'hk'].find((h) => pair('special', h));
      if (heavyButton) return { key: 'super', buttons: ['special', heavyButton] };
    }
    if (pair('lp', 'lk') && this.grounded) return { key: 'throw', buttons: ['lp', 'lk'] };

    // motion + button
    if (this.grounded) {
      for (const command of MOTION_COMMANDS) {
        const names = command.button === 'punch' ? ['hp', 'lp'] : ['hk', 'lk'];
        const button = names.find((n) => this.buffer[n]?.motions.includes(command.motion));
        if (button && this.canUse(command.key)) return { key: command.key, buttons: [button], motion: true };
      }
    }

    // special button + direction
    if (special) {
      let key = 'spNeutral';
      if (special.down) key = 'spDown';
      else if (this.isForward(special)) key = 'spForward';
      else if (this.isBack(special) && this.data.moves.spBack) key = 'spBack';
      return { key, buttons: ['special'] };
    }

    if (!this.grounded) {
      if (hp || lp) return { key: 'jumpPunch', buttons: [hp ? 'hp' : 'lp'] };
      if (hk || lk) return { key: 'jumpKick', buttons: [hk ? 'hk' : 'lk'] };
      return null;
    }

    if (hp) return { key: this.normalKey('hp', hp), buttons: ['hp'] };
    if (hk) return { key: this.normalKey('hk', hk), buttons: ['hk'] };
    if (lp) return { key: this.normalKey('lp', lp), buttons: ['lp'] };
    if (lk) return { key: this.normalKey('lk', lk), buttons: ['lk'] };
    return null;
  }

  canUse(key) {
    const move = this.data.moves[key];
    if (!move || Boolean(move.air) === this.grounded) return false;
    if (move.kind === 'super' && this.meter < MAX_METER) return false;
    if (move.projectile && this.projectileOut) return false;
    return true;
  }

  canCancelInto(key) {
    const from = this.activeMove.kind;
    const to = this.data.moves[key].kind;
    // pressing the second button of a pair a few frames late still counts
    if ((to === 'super' || to === 'throw') && from !== to && from !== 'throw' && this.stateTime <= KARA_FRAMES) return true;
    if (!this.moveConnected) return false;
    if (from === 'light') {
      if (to === 'light') return this.lightChain < MAX_LIGHT_CHAIN;
      return to !== 'throw';
    }
    if (from === 'heavy') return to === 'special' || to === 'super';
    if (from === 'special') return to === 'super';
    return false;
  }

  tryCommand({ cancel = false } = {}) {
    const command = this.readCommand();
    if (!command || !this.canUse(command.key)) return false;
    if (cancel && !this.canCancelInto(command.key)) return false;
    for (const button of command.buttons) delete this.buffer[button];
    if (command.motion) {
      // one motion, one special
      this.directions = [];
      delete this.buffer.dash;
    }
    this.startAttack(command.key);
    this.startedBy = command.buttons[0];
    return true;
  }

  /** Partner commands. Returns true if the fighter's own action was replaced. */
  tryTeamCommand() {
    if (!this.team) return false;
    const { assist, special, tag } = this.buffer;
    const attacking = this.state === 'attack';
    const cancellable = !attacking || this.moveConnected || this.stateTime <= KARA_FRAMES;

    if (assist && special && cancellable && this.grounded && this.meter >= DUO_COST) {
      delete this.buffer.assist;
      delete this.buffer.special;
      this.events.push({ type: 'duo' });
      return true;
    }
    // wait a moment before a lone assist, in case Especial is coming with it
    if (assist && (assist.ttl <= BUFFER_FRAMES - 3 || this.meter < DUO_COST)) {
      delete this.buffer.assist;
      this.events.push({ type: 'assist' });
    }
    if (tag && this.isFree()) {
      delete this.buffer.tag;
      this.events.push({ type: 'swap' });
      return true;
    }
    return false;
  }

  startAttack(key) {
    const move = this.data.moves[key];
    const chain = this.state === 'attack' && move.kind === 'light' ? this.lightChain : 0;
    if (!move.air && this.opponent) this.facing = this.opponent.x >= this.x ? 1 : -1;
    this.setState('attack', { restart: true });
    this.clearMove();
    this.activeMoveKey = key;
    this.activeMove = move;
    this.lightChain = chain + (move.kind === 'light' ? 1 : 0);
    this.attackId = nextAttackId++;
    if (!move.air) this.vx = 0;
    if (move.air) this.airAttackUsed = true;
    if (move.kind === 'super') {
      this.meter = 0;
      this.events.push({ type: 'super', name: move.name });
    }
    this.events.push({ type: 'sfx', sound: move.sfx });
  }

  // ----- Simulation -----

  holdStill() {
    this.prevX = this.x;
    this.prevY = this.y;
  }

  update(dt, input, opponent) {
    this.opponent = opponent;
    this.holdStill();
    this.frame += 1;
    this.stateTime += 1;
    if (this.flashTimer > 0) this.flashTimer -= 1;
    if (this.comboTimer > 0) this.comboTimer -= 1;
    this.holdingBack = Boolean(this.facing > 0 ? input.left && !input.right : input.right && !input.left);
    this.holdingDown = Boolean(input.down);
    this.bufferInput(input);

    this.think(input, opponent);
    this.physics(dt);
    this.ageBuffer();
  }

  think(input, opponent) {
    const turnToOpponent = () => {
      if (opponent) this.facing = opponent.x >= this.x ? 1 : -1;
    };
    const recover = () => {
      this.setState('idle');
      turnToOpponent();
      this.handleFreeInput(input);
    };

    switch (this.state) {
      case 'lose':
      case 'grabbed':
      case 'airhit':
      case 'taunt':
        return;
      case 'knockdown':
        this.vx *= 0.82;
        if (this.stateTime >= KNOCKDOWN_FRAMES) this.setState('getup');
        return;
      case 'getup':
        this.vx = 0;
        if (this.stateTime >= GETUP_FRAMES) recover();
        return;
      case 'enter':
        this.vx = 0;
        if (this.stateTime >= ENTER_FRAMES) recover();
        return;
      case 'hitstun':
      case 'blockstun':
        this.vx *= 0.82;
        if (this.stateTime >= this.stunFrames) recover();
        return;
      case 'throwing':
        this.vx = 0;
        if (this.stateTime >= this.activeMove.grab.duration) this.setState('idle');
        return;
      case 'attack':
        if (this.tryTeamCommand()) return;
        this.updateAttack(input);
        return;
      case 'dash':
      case 'backdash': {
        const s = this.data.stats;
        const length = this.state === 'dash' ? s.dashFrames : s.backdashFrames;
        this.vx *= 0.93;
        // a forward dash can be cut into an attack once it has started moving
        if (this.state === 'dash' && this.stateTime > 4 && this.tryCommand()) return;
        if (this.stateTime >= length) recover();
        return;
      }
      case 'land':
        this.vx *= 0.6;
        if (this.stateTime >= LAND_FRAMES) recover();
        return;
      case 'jump':
        this.tryTeamCommand();
        this.handleAirInput(input);
        return;
      case 'win':
        this.vx = 0;
        return;
      default:
        turnToOpponent();
        this.handleFreeInput(input);
    }
  }

  handleFreeInput(input) {
    const s = this.data.stats;
    if (this.wantsToCelebrate) {
      this.vx = 0;
      this.setState('win');
      return;
    }
    if (this.tryTeamCommand() || this.tryCommand()) return;

    if (this.buffer.up) {
      delete this.buffer.up;
      this.jump(input);
      return;
    }

    if (this.buffer.dash && !input.down) {
      const forward = this.buffer.dash.dir === this.facing;
      this.vx = this.buffer.dash.dir * s.dashSpeed * (forward ? 1 : 0.85);
      delete this.buffer.dash;
      this.setState(forward ? 'dash' : 'backdash', { restart: true });
      this.events.push({ type: 'sfx', sound: 'dash' });
      return;
    }

    const back = this.facing > 0 ? input.left && !input.right : input.right && !input.left;
    // the guard pose only shows when there is something to guard against
    const danger =
      this.threatened ||
      Boolean(this.opponent && this.opponent.state === 'attack' && Math.abs(this.opponent.x - this.x) < GUARD_DISTANCE);

    if (input.down) {
      this.vx = 0;
      this.setState(back && danger ? 'crouchblock' : 'crouch');
      return;
    }
    if (back && danger) {
      this.vx = 0;
      this.setState('block');
      return;
    }

    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir === 0) {
      this.vx = 0;
      this.setState('idle');
      return;
    }
    const forward = dir === this.facing;
    this.vx = dir * (forward ? s.walkForward : s.walkBack);
    this.setState(forward ? 'walk_forward' : 'walk_back');
  }

  jump(input) {
    const s = this.data.stats;
    this.vy = s.jumpVelocity;
    this.vx = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * s.jumpDrift;
    this.grounded = false;
    this.airAttackUsed = false;
    this.airJumpsLeft = s.airJumps;
    this.setState('jump', { restart: true });
    this.events.push({ type: 'sfx', sound: 'jump' });
  }

  handleAirInput(input) {
    const s = this.data.stats;
    if (this.buffer.up && this.airJumpsLeft > 0 && this.stateTime > 8) {
      delete this.buffer.up;
      this.airJumpsLeft -= 1;
      this.airAttackUsed = false;
      this.vy = s.jumpVelocity * 0.85;
      this.vx = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * s.jumpDrift;
      if (this.opponent) this.facing = this.opponent.x >= this.x ? 1 : -1;
      this.setState('jump', { restart: true });
      this.events.push({ type: 'sfx', sound: 'jump' });
      this.events.push({ type: 'dust' });
      return;
    }
    if (!this.airAttackUsed) this.tryCommand();
  }

  updateAttack(input) {
    const move = this.activeMove;
    const t = this.stateTime;
    const activeEnd = move.startup + move.active;
    const total = activeEnd + move.recovery;

    if ((t >= move.startup || t <= KARA_FRAMES) && this.tryCommand({ cancel: true })) return;

    if (!move.air) {
      if (move.rise && t === move.startup) {
        this.vy = move.rise.vy;
        this.vx = this.facing * move.rise.vx;
        this.grounded = false;
      } else if (move.lunge && t < activeEnd) {
        // slow down on contact instead of running through the opponent
        const speed = this.moveConnected ? move.lunge * 0.2 : move.lunge;
        this.vx = t < move.startup * 0.5 ? this.vx * 0.7 : this.facing * speed;
        if (move.lift && t === move.startup && this.grounded) {
          this.vy = move.lift * 14;
          this.grounded = false;
        }
      } else if (this.grounded) {
        this.vx *= 0.75;
      }
    }

    if (move.projectile && !this.projectileFired && t >= move.startup) {
      this.projectileFired = true;
      this.events.push({ type: 'projectile', key: this.activeMoveKey });
    }
    if (move.sfx === 'slam' && t === move.startup) this.events.push({ type: 'quake' });

    if (t >= total) {
      if (!this.grounded) {
        this.setState('jump');
        this.airJumpsLeft = 0;
        this.airAttackUsed = true;
      } else {
        this.setState('idle');
        this.handleFreeInput(input);
      }
    }
  }

  physics(dt) {
    if (this.state === 'grabbed') return; // CombatSystem places grabbed fighters
    if (!this.grounded) this.vy += this.data.stats.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      if (!this.grounded) this.land();
    } else if (this.y < GROUND_Y) {
      this.grounded = false;
    }
    this.clampToStage();
  }

  land() {
    this.grounded = true;
    this.vy = 0;
    if (this.state === 'airhit') {
      this.juggle = 0;
      this.events.push({ type: 'dust' });
      this.events.push({ type: 'sfx', sound: 'fall' });
      this.vx *= 0.4;
      this.setState(this.health <= 0 ? 'lose' : 'knockdown');
    } else if (this.state === 'jump') {
      this.vx = 0;
      this.setState('idle');
    } else if (this.state === 'attack' && (this.activeMove.air || this.activeMove.rise)) {
      // air attacks and leaping specials have landing lag; ground lunges don't
      this.vx = 0;
      this.setState('land');
    }
  }

  // ----- Being hit -----

  /**
   * Applies a strike or projectile. `dir` is the direction the hit pushes.
   * opts: knockdown, scale (damage), last (final hit of a multi-hit move).
   */
  receiveHit(move, dir, attacker, { knockdown = move.knockdown, scale = 1, last = true } = {}) {
    const crouched = this.state === 'blockstun' ? this.crouchedBlockstun : this.holdingDown;
    const blocked = this.canGuard() && !(move.level === 'low' && !crouched) && !(move.level === 'overhead' && crouched);
    const power = attacker.damageMultiplier() * scale;

    if (blocked) {
      // only specials and supers hurt through a guard, and never knock out
      const chips = move.kind === 'special' || move.kind === 'super' || move.kind === 'duo';
      const damage = chips ? move.damage * (move.chip || 0) * power : 0;
      this.health = Math.max(1, this.health - damage);
      this.crouchedBlockstun = crouched;
      this.setState('blockstun', { restart: true });
      this.stunFrames = move.blockstun;
      this.vx = (dir * move.push * 0.8) / this.data.stats.weight;
      this.gainMeter(3);
      attacker.gainMeter(4);
      return { damage, blocked: true, armored: false };
    }

    const inCombo = this.state === 'hitstun' || this.state === 'airhit';
    this.hitsTaken = inCombo ? this.hitsTaken + 1 : 1;
    const scaling = Math.max(0.45, 1 - (this.hitsTaken - 1) * 0.1);
    const damage = move.damage * scaling * power;
    this.health = Math.max(0, this.health - damage);
    this.flashTimer = 7;
    this.gainMeter(damage * 0.9);
    if (move.kind !== 'super' && move.kind !== 'duo') attacker.gainMeter(damage * 1.4);
    const steal = attacker.data.passive?.lifesteal;
    if (steal) attacker.heal(damage * steal);

    attacker.comboCount = inCombo ? attacker.comboCount + 1 : 1;
    attacker.comboDamage = inCombo ? attacker.comboDamage + damage : damage;
    attacker.comboTimer = 80;

    if (this.health > 0 && this.hasArmor() && move.kind !== 'super') {
      this.armorUsed = true;
      return { damage, blocked: false, armored: true };
    }

    const weight = this.data.stats.weight;
    // earlier hits of a multi-hit move keep the target close for the next one
    const push = last ? move.push : 40;
    if (this.health <= 0) {
      this.knockUp((dir * 300) / weight, -460);
    } else if (!this.grounded || (last && (move.launch || knockdown))) {
      const launch = last && move.launch ? move.launch : { vx: push * 0.5, vy: !last ? -220 : knockdown && this.grounded ? -330 : -380 };
      if (last) this.juggle = this.state === 'airhit' ? this.juggle + 1 : 1;
      this.knockUp((dir * launch.vx) / weight, launch.vy);
    } else {
      this.setState('hitstun', { restart: true });
      this.stunFrames = move.hitstun;
      this.heavyStun = move.kind !== 'light';
      this.vx = (dir * push) / weight;
    }
    return { damage, blocked: false, armored: false };
  }

  knockUp(vx, vy) {
    this.setState('airhit', { restart: true });
    this.vx = vx;
    this.vy = vy;
    this.grounded = false;
    if (this.y >= GROUND_Y) this.y = GROUND_Y - 1;
  }

  clampToStage() {
    this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, this.x));
  }

  // ----- Boxes -----

  getHurtbox() {
    const { width, height } = this.data.stats;
    let h = height;
    if (this.state === 'attack' && this.inWindow(this.activeMove.lowProfile)) h = height * 0.42;
    else if (this.isCrouching()) h = height * 0.62;
    else if (!this.grounded) h = height * 0.78;
    return { x: this.x - width / 2, y: this.y - h, w: width, h };
  }

  isHitActive() {
    const m = this.activeMove;
    return this.state === 'attack' && this.stateTime >= m.startup && this.stateTime < m.startup + m.active;
  }

  /** Strike box, or null (grabs and projectiles are resolved separately). */
  getHitbox() {
    if (!this.isHitActive() || !this.activeMove.hitbox) return null;
    const b = this.activeMove.hitbox;
    const x = this.facing > 0 ? this.x + b.x : this.x - b.x - b.w;
    return { x, y: this.y - b.y, w: b.w, h: b.h };
  }

  // ----- Animation -----

  celebrate() {
    this.wantsToCelebrate = true;
  }

  targetPose(a = 0) {
    const P = this.data.poses;
    const t = this.stateTime + a;
    const speed = Math.max(0.6, Math.abs(this.vx) / 240);

    switch (this.state) {
      case 'idle':
        return lerpPose(P.guard, P.breathe, 0.5 - 0.5 * Math.cos(t / 11));
      case 'walk_forward':
      case 'walk_back': {
        const fwd = this.state === 'walk_forward';
        const frames = fwd ? P.walk : [P.walk[2], P.walk[1], P.walk[0], P.walk[3]];
        const pose = cyclePose(frames, t * (fwd ? 0.145 : 0.125) * speed);
        return { ...pose, offsetY: pose.offsetY - 1.5 * Math.abs(Math.sin(t * 0.145 * speed * Math.PI)) };
      }
      case 'dash':
        return P.dash;
      case 'backdash':
        return P.backdash;
      case 'crouch':
        return P.crouch;
      case 'land':
        return { ...P.crouch, squash: 0.94 };
      case 'jump': {
        const pose = lerpPose(P.jumpRise, P.jumpFall, easeInOut(clamp01((this.vy + 300) / 600)));
        // crouch first on take-off, stretch while rising
        if (t < 4) return lerpPose(P.crouch, pose, easeOut(t / 4));
        return { ...pose, squash: this.vy < -200 ? 1.04 : 1 };
      }
      case 'block':
        return P.block;
      case 'crouchblock':
        return P.crouchBlock;
      case 'blockstun': {
        const base = this.crouchedBlockstun ? P.crouchBlock : P.block;
        return { ...base, offsetX: base.offsetX - 8 * (1 - clamp01(t / this.stunFrames)) };
      }
      case 'hitstun': {
        const hurt = this.heavyStun ? P.hitHeavy : P.hit;
        // a quick shake on impact that dies out, then ease back to guard
        const shake = Math.sin(t * 2.4) * 3 * Math.max(0, 1 - t / 8);
        const pose = lerpPose(hurt, P.guard, easeIn(clamp01(t / this.stunFrames)));
        return { ...pose, offsetX: pose.offsetX + shake };
      }
      case 'airhit':
        return { ...P.airhit, spin: P.airhit.spin - Math.min(45, t * 3) };
      case 'knockdown':
      case 'lose':
        return P.down;
      case 'getup':
        return t < GETUP_FRAMES / 2
          ? lerpPose(P.down, P.getup, easeOut(clamp01(t / (GETUP_FRAMES / 2))))
          : lerpPose(P.getup, P.guard, clamp01((t - GETUP_FRAMES / 2) / (GETUP_FRAMES / 2)));
      case 'enter':
        return lerpPose(P.jumpFall, P.guard, easeOut(clamp01(t / ENTER_FRAMES)));
      case 'taunt':
        return this.tauntPose();
      case 'win':
        return lerpPose(P.win, P.guard, 0.12 - 0.12 * Math.cos(t / 14));
      case 'grabbed':
        return { ...P.grabbed, spin: this.grabSpin || 0 };
      case 'throwing':
        return this.throwPose();
      case 'attack':
        return this.attackPose(a);
      default:
        return P.guard;
    }
  }

  // each intro pose eases in and is held for a moment
  tauntPose() {
    const frames = [this.data.poses.guard, ...this.data.intro.frames, this.data.poses.guard];
    const step = 30;
    const i = Math.min(frames.length - 2, Math.floor(this.stateTime / step));
    const k = clamp01((this.stateTime - i * step) / 14);
    return lerpPose(frames[i], frames[i + 1], easeOut(k));
  }

  // anticipation (guard -> windup), a fast snap into the strike with a little
  // overshoot, hold while active, then a smooth return.
  attackPose(a = 0) {
    const move = this.activeMove;
    const guard = move.crouching ? this.data.poses.crouch : move.air ? this.data.poses.jumpFall : this.data.poses.guard;
    const t = this.stateTime + a;
    if (t < move.startup) {
      const k = t / move.startup;
      return k < 0.6 ? lerpPose(guard, move.windup, easeInOut(k / 0.6)) : lerpPose(move.windup, move.strike, easeIn((k - 0.6) / 0.4));
    }
    const after = t - move.startup - move.active;
    if (after < 0) {
      const into = t - move.startup;
      if (move.hits && move.rehit) {
        // multi-hit moves pump between the two poses, once per hit
        const phase = (into % move.rehit) / move.rehit;
        return lerpPose(move.strike, move.windup, phase < 0.5 ? 0 : (phase - 0.5) * 1.4);
      }
      // overshoot past the strike pose for a few frames, then settle
      return into < 3 ? lerpPose(move.windup, move.strike, 1 + 0.16 * (1 - into / 3)) : move.strike;
    }
    const k = clamp01(after / move.recovery);
    return k < 0.25 ? move.strike : lerpPose(move.strike, guard, easeInOut((k - 0.25) / 0.75));
  }

  throwPose() {
    const move = this.activeMove;
    const { impact, duration } = move.grab;
    const t = this.stateTime;
    if (t < impact) return lerpPose(move.strike, move.hold, easeOut(clamp01(t / (impact * 0.6))));
    const slam = this.data.poses.crouch;
    if (t < impact + 5) return lerpPose(move.hold, slam, clamp01((t - impact) / 5));
    return lerpPose(slam, this.data.poses.guard, clamp01((t - impact - 5) / (duration - impact - 5)));
  }

  /** Pose to draw, cross-faded for a few frames after every state change. */
  getRenderPose(alpha = 0) {
    const a = Math.min(1, Math.max(0, alpha));
    let pose = this.targetPose(a);
    const len = this.state === 'attack' || this.state === 'hitstun' ? 3 : BLEND_FRAMES;
    if (this.blendFrom && this.stateTime + a < len) {
      pose = lerpPose(this.blendFrom, pose, easeOut((this.stateTime + a + 1) / (len + 1)));
    }
    pose = { ...pose, air: !this.grounded };
    this.lastPose = pose;
    return pose;
  }
}
