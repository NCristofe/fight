// Dev tool: draws every fighter in a grid of poses, so the art can be checked
// without playing. Open /tools/poses.html with `npm run dev` running.
// ?moves=lp,hp,... picks the columns; ?scale=1.5 zooms; ?t=0.5 samples
// attacks at that fraction of their startup (1 = strike pose).
import { ROSTER } from '../src/characters/roster.js';
import { drawCharacter } from '../src/characters/CharacterSprite.js';

const params = new URLSearchParams(location.search);
const scale = Number(params.get('scale') || 1);
const only = params.get('who');
const fighters = only ? ROSTER.filter((f) => only.split(',').includes(f.id)) : ROSTER;
const columns = (params.get('moves') || 'guard,walk0,walk1,crouch,jumpRise,block,hit,lp,hp,lk,hk,fHp,crouchHk,spNeutral').split(',');

const cellW = 190 * scale;
const cellH = 250 * scale;
const canvas = document.getElementById('c');
canvas.width = cellW * columns.length;
canvas.height = cellH * fighters.length;
const ctx = canvas.getContext('2d');

function poseFor(f, key) {
  if (key.startsWith('walk')) return f.poses.walk[Number(key.slice(4))];
  if (f.poses[key]) return f.poses[key];
  const move = f.moves[key];
  if (!move) return null;
  return move.strike;
}

fighters.forEach((f, row) => {
  columns.forEach((key, col) => {
    const x = col * cellW;
    const y = row * cellH;
    ctx.fillStyle = (row + col) % 2 ? '#34314a' : '#2e2c40';
    ctx.fillRect(x, y, cellW, cellH);
    ctx.fillStyle = '#bbb';
    ctx.fillText(`${f.name} · ${key}`, x + 6, y + 14);
    const pose = poseFor(f, key);
    if (!pose) return;
    ctx.save();
    ctx.translate(x + cellW / 2, y + cellH - 20 * scale);
    ctx.scale(scale, scale);
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.moveTo(-90, 0);
    ctx.lineTo(90, 0);
    ctx.stroke();
    drawCharacter(ctx, 0, 0, 1, pose, f.look, { time: 0 });
    ctx.restore();
  });
});
document.title = 'ready';
