// Cuts a sprite sheet that does not follow the standard grid, using a recipe
// that says which piece goes in which animation.
//
//   node tools/slice-manual.mjs <sheet.png> <id> <recipe.json> [--out public/sprites]
//
// recipe.json:
//   { "minX": 110, "dark": 26,
//     "animations": { "idle": [[118,3],[214,3]], "block": [[307,135,"bottom"]] } }
// Each entry is [x, y] of the top-left corner of a sprite in the sheet (the
// nearest piece is used). A third value "top" or "bottom" cuts a piece that is
// two sprites stuck together and keeps one half. The background is the black
// (or near black) connected to the sheet border. Frames are put on one canvas
// with the feet on the same point, like slice-sheet.mjs.
import fs from 'fs';
import path from 'path';
import { readPng, writePng } from './png.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx > 0 ? process.argv[outIdx + 1] : path.join('public', 'sprites');
const [sheetFile, id, recipeFile] = args;
if (!sheetFile || !id || !recipeFile) {
  console.error('uso: node tools/slice-manual.mjs <folha.png> <id> <receita.json>');
  process.exit(1);
}
const recipe = JSON.parse(fs.readFileSync(recipeFile, 'utf8'));
const { width: W, height: H, data } = readPng(sheetFile);
const MIN_X = recipe.minX ?? 0;
const DARK = recipe.dark ?? 26;

// background: near black connected to the border
const bg = new Uint8Array(W * H);
const stack = [];
const isDark = (k) => data[k * 4] < DARK && data[k * 4 + 1] < DARK && data[k * 4 + 2] < DARK;
const push = (x, y) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const k = y * W + x;
  if (bg[k] || !isDark(k)) return;
  bg[k] = 1;
  stack.push(k);
};
for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
while (stack.length) {
  const k = stack.pop();
  const x = k % W, y = (k / W) | 0;
  push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
}
for (let y = 0; y < H; y++) for (let x = 0; x < MIN_X; x++) bg[y * W + x] = 1;

// connected pieces
const lab = new Int32Array(W * H).fill(-1);
let pieces = [];
for (let k0 = 0; k0 < W * H; k0++) {
  if (bg[k0] || lab[k0] >= 0) continue;
  const px = [k0];
  lab[k0] = pieces.length;
  let x0 = W, x1 = 0, top = H, bottom = 0;
  for (let n = 0; n < px.length; n++) {
    const k = px[n];
    const x = k % W, y = (k / W) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = ny * W + nx;
      if (!bg[nk] && lab[nk] < 0) { lab[nk] = pieces.length; px.push(nk); }
    }
  }
  pieces.push({ px, x0, x1, top, bottom });
}
pieces = pieces.filter((p) => p.px.length >= 25);
// small detached bits (a boot, a glove) belong to the big piece whose box holds them
const bigs = pieces.filter((p) => p.px.length >= 1000);
for (const p of pieces) {
  if (p.px.length >= 1000) continue;
  const home = bigs.find((b) => p.x0 >= b.x0 - 4 && p.x1 <= b.x1 + 4 && p.top >= b.top - 4 && p.bottom <= b.bottom + 4);
  if (home) {
    home.px = home.px.concat(p.px);
    p.px = [];
  }
}
pieces = pieces.filter((p) => p.px.length);

const bbox = (px) => {
  let x0 = W, x1 = 0, top = H, bottom = 0;
  for (const k of px) { const x = k % W, y = (k / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
  return { px, x0, x1, top, bottom };
};
function find(x, y, half) {
  let best = null, bestD = 1e9;
  for (const p of pieces) {
    if (p.px.length < 1000) continue;
    const d = Math.hypot(p.x0 - x, p.top - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (!best || bestD > 14) throw new Error(`nenhuma peca perto de ${x},${y} (a mais proxima esta a ${bestD.toFixed(0)} px)`);
  if (!half) return best;
  // two sprites stuck together: cut where the piece is thinnest
  const h = best.bottom - best.top;
  const count = new Map();
  for (const k of best.px) count.set((k / W) | 0, (count.get((k / W) | 0) || 0) + 1);
  let cut = best.top + Math.round(h / 2), score = Infinity;
  for (let yy = best.top + Math.round(h * 0.3); yy <= best.top + Math.round(h * 0.7); yy++) {
    const s = (count.get(yy) || 0) + Math.abs(yy - (best.top + h / 2)) * 0.4;
    if (s < score) { score = s; cut = yy; }
  }
  return bbox(best.px.filter((k) => (half === 'top' ? ((k / W) | 0) < cut : ((k / W) | 0) >= cut)));
}

const sets = {};
for (const [name, list] of Object.entries(recipe.animations)) sets[name] = list.map(([x, y, half]) => find(x, y, half));
for (const list of Object.values(sets)) list.forEach((f, i) => {
  const h = f.bottom - f.top;
  const from = f.bottom - Math.max(4, Math.round(h * 0.25));
  let sum = 0, n = 0;
  for (const k of f.px) if (((k / W) | 0) >= from) { sum += k % W; n++; }
  list[i] = { ...f, ax: n ? Math.round(sum / n) : Math.round((f.x0 + f.x1) / 2) };
});

let left = 0, right = 0, up = 0;
for (const list of Object.values(sets)) for (const f of list) {
  left = Math.max(left, f.ax - f.x0);
  right = Math.max(right, f.x1 - f.ax);
  up = Math.max(up, f.bottom - f.top);
}
const PAD = 3;
const cw = left + right + PAD * 2, ch = up + PAD * 2;
const dir = path.join(OUT, id);
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const animations = {};
for (const [name, list] of Object.entries(sets)) {
  list.forEach((f, n) => {
    const img = { width: cw, height: ch, data: Buffer.alloc(cw * ch * 4) };
    for (const k of f.px) {
      const x = k % W, y = (k / W) | 0;
      const dx = x - f.ax + left + PAD, dy = y - f.bottom + ch - PAD;
      if (dx < 0 || dy < 0 || dx >= cw || dy >= ch) continue;
      data.copy(img.data, (dy * cw + dx) * 4, k * 4, k * 4 + 3);
      img.data[(dy * cw + dx) * 4 + 3] = 255;
    }
    writePng(path.join(dir, `${name}_${String(n).padStart(2, '0')}.png`), img);
  });
  animations[name] = { frames: list.length, fps: name === 'walk' ? 12 : name === 'idle' ? 6 : name === 'knockdown' ? 8 : 14, loop: name === 'idle' || name === 'walk', ...(recipe.settings?.[name] || {}) };
}
const idle = sets.idle[0];
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ faces: 'right', anchor: [left + PAD, ch - PAD], standHeight: idle.bottom - idle.top, pixelArt: true, altHue: 140, animations }, null, 2) + '\n');
console.log(`${id}: ${Object.keys(animations).length} animacoes, quadro ${cw}x${ch}, altura em pe ${idle.bottom - idle.top}px -> ${dir}`);
