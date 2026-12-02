// node tools/spritetest.mjs : checks how sprite frames are picked from the game state
import { SpriteLibrary, moveAnims } from '../src/characters/sprites/SpriteLibrary.js';
import { Character } from '../src/characters/Character.js';
import { ROSTER } from '../src/characters/roster.js';
import { NO_INPUT } from '../src/utils/constants.js';

const out = [];
const check = (name, ok, extra = '') => out.push(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);

// fallback chains
check('fHp -> hp -> punch', JSON.stringify(moveAnims('fHp').slice(0, 3)) === '["fHp","hp","punch"]', moveAnims('fHp'));
check('crouchLk -> lk -> kick', moveAnims('crouchLk').includes('kick') && moveAnims('crouchLk')[1] === 'lk', moveAnims('crouchLk'));
check('exSpNeutral -> spNeutral -> special', moveAnims('exSpNeutral').slice(0, 2).join() === 'exSpNeutral,spNeutral' && moveAnims('exSpNeutral').includes('special'));
check('every chain ends in idle', ['lp', 'bHk', 'jumpKick', 'super', 'throw'].every((k) => moveAnims(k).at(-1) === 'idle'));

const frames = (n) => Array.from({ length: n }, () => ({ width: 200, height: 200 }));
const lib = new SpriteLibrary('');
const raio = ROSTER[0];
lib.fighters.set('raio', {
  manifest: { standHeight: 160 },
  anims: {
    idle: { fps: 8, images: frames(4) },
    walk: { fps: 12, images: frames(6) },
    punch: { fps: 12, images: frames(5) },
    hit_high: { fps: 12, images: frames(3) },
    hit: { fps: 12, images: frames(3) },
    jump: { images: frames(5) }
  }
});
const mk = () => new Character(raio, { playerIndex: 0, x: 300, facing: 1 });
const foe = new Character(raio, { playerIndex: 1, x: 700, facing: -1 });

{
  const c = mk();
  c.update(1 / 60, { ...NO_INPUT }, foe);
  const s = lib.snapshot(c, 0);
  check('idle uses idle', s.name === 'idle');
  c.setState('walk_back');
  check('walk_back falls back to walk', lib.snapshot(c, 0).name === 'walk');
  c.setState('crouch');
  check('crouch falls back to idle', lib.snapshot(c, 0).name === 'idle');
}
{
  // attack timeline: windup frames, one strike frame while active, recovery frames
  const c = mk();
  c.update(1 / 60, { ...NO_INPUT }, foe);
  c.startAttack('fHp');
  const m = c.activeMove;
  const seen = [];
  for (let t = 0; t < m.startup + m.active + m.recovery; t++) {
    c.stateTime = t;
    const s = lib.snapshot(c, 0);
    seen.push(s.index);
    if (s.name !== 'punch') check('fHp plays punch', false, s.name);
  }
  const hit = seen[m.startup];
  check('strike frame shown during active frames', seen.slice(m.startup, m.startup + m.active).every((i) => i === hit), seen.join());
  check('frames stay in range and end the move near the last one', Math.max(...seen) <= 4 && seen.at(-1) >= 3, seen.join());
  check('windup comes before the strike', seen[0] < hit, seen.join());
}
{
  const c = mk();
  c.update(1 / 60, { ...NO_INPUT }, foe);
  c.setState('hitstun');
  c.stunFrames = 20;
  c.hitZone = 'high';
  c.stateTime = 1;
  check('hit zone picks hit_high', lib.snapshot(c, 0).name === 'hit_high');
  c.hitZone = 'low';
  check('missing hit_low falls back to hit', lib.snapshot(c, 0).name === 'hit');
  c.stateTime = 40;
  check('hit reaction holds the last frame', lib.snapshot(c, 0).index === 2);
}
{
  const c = mk();
  c.state = 'jump';
  c.vy = -900;
  const rising = lib.snapshot(c, 0).index;
  c.vy = 900;
  const falling = lib.snapshot(c, 0).index;
  check('jump frames follow vertical speed', rising === 0 && falling === 4, `${rising} ${falling}`);
}
console.log(out.join('\n'));
