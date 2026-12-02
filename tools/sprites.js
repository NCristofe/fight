// Dev tool: plays every animation of one fighter's sprites, to check the art
// (size, feet position, speed) before playing. Open /tools/sprites.html?id=raio
// with `npm run dev` running.
import { sprites } from '../src/characters/sprites/SpriteLibrary.js';
import { getFighter } from '../src/characters/roster.js';

const q = new URLSearchParams(location.search);
const id = q.get('id') || 'raio';
sprites.setBase(q.get('base') || '/sprites/');
await sprites.load([id]);
const data = getFighter(id);
const grid = document.getElementById('grid');

if (!sprites.has(id)) {
  grid.textContent = `Sem sprites para "${id}" (precisa de manifest.json e da animacao idle).`;
} else {
  document.getElementById('title').textContent = `Sprites de ${data.name}`;
  const f = sprites.fighters.get(id);
  const cells = Object.keys(f.anims).map((name) => {
    const cell = document.createElement('div');
    cell.className = 'cell';
    const n = f.anims[name].images.length;
    cell.innerHTML = `<b>${name} <small>(${n} quadros, ${f.anims[name].fps || 12} fps)</small></b>`;
    const c = document.createElement('canvas');
    c.width = 220;
    c.height = 260;
    cell.append(c);
    grid.append(cell);
    return { name, ctx: c.getContext('2d') };
  });
  const start = performance.now();
  const tick = (now) => {
    const t = ((now - start) / 1000) * 60;
    for (const { name, ctx } of cells) {
      ctx.clearRect(0, 0, 220, 260);
      // a box the size of the hurtbox, so the scale can be judged against the game
      const { width, height } = data.stats;
      ctx.strokeStyle = 'rgba(120,255,160,0.5)';
      ctx.strokeRect(110 - width / 2, 240 - height, width, height);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(0, 240);
      ctx.lineTo(220, 240);
      ctx.stroke();
      sprites.drawAnim(ctx, data, [name], t, 110, 240, 1);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
