import { MAX_METER, DUO_COST, NO_INPUT } from '../utils/constants.js';

// The CPU plays through the same input interface as a human. It reads ranges
// and move properties from the fighter data, so it works with any character.
// reaction = frames between decisions.
const PROFILES = {
  facil: { reaction: 24, aggression: 0.35, block: 0.15, combo: 0.15, special: 0.15, antiAir: 0.1, team: 0.03 },
  normal: { reaction: 14, aggression: 0.55, block: 0.4, combo: 0.45, special: 0.3, antiAir: 0.35, team: 0.06 },
  dificil: { reaction: 8, aggression: 0.72, block: 0.68, combo: 0.8, special: 0.4, antiAir: 0.65, team: 0.09 }
};

const IDLE = { left: false, right: false, down: false };

export class AIController {
  constructor(difficulty = 'normal', random = Math.random) {
    this.profile = PROFILES[difficulty] || PROFILES.normal;
    this.random = random;
    this.timer = 0;
    this.held = { ...IDLE };
    this.queued = [];
    this.comboRollFor = 0;
  }

  chance(p) {
    return this.random() < p;
  }

  /** How far a normal move reaches, measured between body centers. */
  reach(self, opponent, key) {
    const move = self.data.moves[key];
    if (!move.hitbox) return 0;
    return move.hitbox.x + move.hitbox.w + opponent.data.stats.width / 2 - 6;
  }

  press(buttons, held = {}) {
    this.held = { ...IDLE, ...held };
    this.queued = [].concat(buttons);
  }

  decide(self, opponent, projectiles) {
    const p = this.profile;
    const dx = opponent.x - self.x;
    const dist = Math.abs(dx);
    const dir = Math.sign(dx) || 1;
    const toward = dir > 0 ? 'right' : 'left';
    const away = dir > 0 ? 'left' : 'right';
    const guard = (low) => (this.held = { ...IDLE, [away]: true, down: low });
    this.held = { ...IDLE };

    const incoming = projectiles.find((q) => q.owner !== self.playerIndex && (self.x - q.x) * q.dir > 0 && Math.abs(q.x - self.x) < 200);
    if (incoming && this.chance(p.block + 0.15)) {
      if (this.chance(0.35)) this.press('up', { [toward]: true });
      else guard(incoming.move.level === 'low');
      return;
    }

    const threat = opponent.isAttacking() && dist < 170 && opponent.stateTime < opponent.activeMove.startup + opponent.activeMove.active;
    if (threat && this.chance(p.block)) {
      if (opponent.activeMove.grab) this.press('up', { [away]: true });
      else if (self.data.moves.spDown.counter && this.chance(0.3)) this.press('special', { down: true });
      else guard(opponent.activeMove.level === 'low' || (opponent.activeMove.level !== 'overhead' && this.chance(0.3)));
      return;
    }

    if (self.team && this.chance(p.team)) {
      if (self.meter >= DUO_COST && dist < 260 && this.chance(0.5)) this.press(['assist', 'special']);
      else if (this.chance(0.2)) this.press('tag');
      else if (dist < 320) this.press('assist');
      if (this.queued.length) return;
    }

    const specials = ['spNeutral', 'spForward', 'spDown'].filter((k) => self.data.moves[k].ai);
    const usable = (k) => {
      const { ai } = self.data.moves[k];
      return !ai.counter && dist >= ai.min && dist <= ai.max && self.canUse(k);
    };
    const specialInput = (k) => {
      if (k === 'spDown') this.press('special', { down: true });
      else if (k === 'spForward') this.press('special', { [toward]: true });
      else this.press('special');
    };

    // anti-air
    if (!opponent.grounded && dist < 140 && this.chance(p.antiAir)) {
      const anti = specials.find((k) => self.data.moves[k].ai.antiAir && self.canUse(k));
      if (anti) specialInput(anti);
      else this.press('hp', { down: true });
      return;
    }

    if (opponent.isDown()) {
      this.held = { ...IDLE, [dist > 110 ? toward : away]: dist > 110 || dist < 80 };
      return;
    }

    if (self.meter >= MAX_METER && self.canUse('super') && usable('super') && this.chance(p.special)) {
      this.press(['special', 'hp']);
      return;
    }

    const options = specials.filter(usable);
    if (options.length && this.chance(p.special)) {
      specialInput(options[Math.floor(this.random() * options.length)]);
      return;
    }

    const heavyReach = this.reach(self, opponent, 'hk');
    if (dist <= heavyReach) {
      const blocking = opponent.state === 'block' || opponent.state === 'crouchblock' || opponent.state === 'blockstun';
      if (blocking && dist < 90 && this.chance(p.aggression)) {
        this.press(['lp', 'lk']); // throw
        return;
      }
      if (this.chance(p.aggression)) {
        const down = this.chance(0.35);
        if (dist <= this.reach(self, opponent, 'lp') && this.chance(0.55)) {
          this.press(this.chance(0.7) ? 'lp' : 'lk', { down });
        } else if (!down && this.chance(0.2)) {
          this.press('hp', { [toward]: true });
        } else {
          this.press(this.chance(0.5) ? 'hk' : 'hp', { down });
        }
        return;
      }
      if (this.chance(0.4)) this.held = { ...IDLE, [away]: true };
      return;
    }

    // approach
    this.held = { ...IDLE, [toward]: true };
    if (dist > 150 && dist < 280 && this.chance(0.1)) this.press('up', { [toward]: true });
    else if (!self.grounded && dist < 150) this.press('hk');
  }

  getInput(self, opponent, projectiles = []) {
    this.timer -= 1;

    // follow up a connected hit without waiting for the next decision
    if (self.isAttacking() && self.moveConnected && self.attackId !== this.comboRollFor) {
      this.comboRollFor = self.attackId;
      if (this.chance(this.profile.combo)) {
        const kind = self.activeMove.kind;
        if (self.meter >= MAX_METER && kind !== 'light') this.press(['special', 'hp']);
        else if (kind === 'light') this.press(['lp', 'hp', 'hk'][Math.floor(this.random() * 3)]);
        else if (kind === 'heavy') {
          const toward = opponent.x >= self.x ? 'right' : 'left';
          this.press('special', this.chance(0.5) ? { [toward]: true } : {});
        }
        this.timer = this.profile.reaction;
      }
    } else if (this.timer <= 0) {
      this.decide(self, opponent, projectiles);
      this.timer = this.profile.reaction;
    }

    const input = { ...NO_INPUT, ...this.held };
    // a CPU jump is a full jump: keep up held a few frames (a tap is a short hop)
    if (this.queued.includes('up')) this.upHold = 14;
    if ((this.upHold || 0) > 0) {
      input.up = true;
      this.upHold -= 1;
    }
    for (const button of this.queued) {
      input[button] = true;
      input[`${button}Pressed`] = true;
    }
    this.queued = [];
    return input;
  }
}
