// Dev tool: one arena with two fighters, as in a fight.
//   ?arena=0..4 &a=raio &b=touro &t=ms
// Drawn bodies: &pa=guard|lp|... (a pose or a move's strike pose), same for pb.
// Sprites (public/sprites): &sa=idle|walk_forward|crouch|jump|hitstun|knockdown|attack:lp:6
//   (attack:<move>:<frame>), same for sb, plus &boxes=1 to show the hurtbox and hitbox.
import { ARENAS } from '../src/game/arenas.js';
import { getFighter } from '../src/characters/roster.js';
import { drawCharacter } from '../src/characters/CharacterSprite.js';
import { sprites } from '../src/characters/sprites/SpriteLibrary.js';
import { Character } from '../src/characters/Character.js';
import { GROUND_Y } from '../src/utils/constants.js';

const q = new URLSearchParams(location.search);
const c = document.getElementById('c');
const ctx = c.getContext('2d');
ctx.scale(2, 2);
const arena = ARENAS[Number(q.get('arena') || 0)];
arena.draw(ctx, Number(q.get('t') || 1200));

const A = getFighter(q.get('a') || 'raio');
const B = getFighter(q.get('b') || 'touro');
sprites.setBase('/sprites/');
await sprites.load([A.id, B.id]);

const pose = (f, key) => (key.startsWith('walk') ? f.poses.walk[0] : f.poses[key] || f.moves[key]?.strike || f.poses.guard);
ctx.fillStyle = 'rgba(0,0,0,0.4)';
for (const x of [380, 580]) {
  ctx.beginPath();
  ctx.ellipse(x, GROUND_Y + 5, 40, 9, 0, 0, 7);
  ctx.fill();
}

function place(data, x, facing, poseKey, spriteKey) {
  if (sprites.has(data.id)) {
    const ch = new Character(data, { playerIndex: facing > 0 ? 0 : 1, x, facing });
    const [kind, move, frame] = (spriteKey || 'idle').split(':');
    if (kind === 'attack') {
      ch.startAttack(move);
      ch.stateTime = Number(frame || 0);
    } else {
      ch.setState(kind);
      ch.stateTime = Number(move || 4);
      if (kind === 'jump') ch.vy = Number(frame || 0);
      if (kind === 'hitstun') ch.stunFrames = 20;
    }
    sprites.draw(ctx, ch, x, GROUND_Y, 0, {});
    if (q.get('boxes')) {
      const hb = ch.getHurtbox();
      ctx.strokeStyle = 'rgba(80,255,140,0.9)';
      ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
      const hit = ch.activeMove?.hitbox;
      if (hit) {
        const bx = facing > 0 ? x + hit.x : x - hit.x - hit.w;
        ctx.strokeStyle = 'rgba(255,70,70,0.9)';
        ctx.strokeRect(bx, GROUND_Y - hit.y, hit.w, hit.h);
      }
    }
  } else {
    drawCharacter(ctx, x, GROUND_Y, facing, pose(data, poseKey || 'guard'), data.look, {});
  }
}
place(A, 380, 1, q.get('pa'), q.get('sa'));
place(B, 580, -1, q.get('pb'), q.get('sb'));
document.title = 'ready';
