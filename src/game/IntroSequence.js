// Pre-match cutscene: the camera visits each fighter while it taunts, then
// shows the VS card. Any attack button skips it.
const STEPS = [
  { who: 0, frames: 150 },
  { who: 1, frames: 150 },
  { who: null, frames: 70 }
];
const SKIPPABLE_AFTER = 20;

export class IntroSequence {
  constructor(fighters) {
    this.fighters = fighters;
    this.step = -1;
    this.time = 0;
    this.total = 0;
    this.done = false;
  }

  get subject() {
    const s = STEPS[this.step];
    return s && s.who !== null ? this.fighters[s.who] : null;
  }

  /** Advances one frame. Returns effects to show. */
  update(skip) {
    if (this.done) return [];
    this.total += 1;
    if (skip && this.total > SKIPPABLE_AFTER) {
      this.finish();
      return [];
    }
    const effects = [];
    if (this.step < 0 || this.time >= STEPS[this.step].frames) {
      this.step += 1;
      this.time = 0;
      if (this.step >= STEPS.length) {
        this.finish();
        return [];
      }
      const who = this.subject;
      for (const f of this.fighters) f.setState(f === who ? 'taunt' : 'idle', { restart: true });
      if (who) effects.push({ k: 'sfx', s: who.data.intro.effect === 'roar' ? 'roar' : 'taunt' });
    }
    this.time += 1;
    for (const f of this.fighters) {
      f.holdStill();
      f.frame += 1;
      f.stateTime += 1;
    }
    const who = this.subject;
    if (who) {
      const x = Math.round(who.x);
      const effect = who.data.intro.effect;
      if (effect === 'quake' && this.time === 66) effects.push({ k: 'quake', x });
      if (effect === 'sparks' && this.time % 18 === 0) effects.push({ k: 'sparks', x, c: who.data.color });
      if (effect === 'roar' && this.time > 34 && this.time < 90 && this.time % 12 === 0) effects.push({ k: 'roar', x });
    }
    return effects;
  }

  finish() {
    this.done = true;
    this.step = STEPS.length;
    for (const f of this.fighters) f.setState('idle', { restart: true });
  }
}
