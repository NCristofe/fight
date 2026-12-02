// Cuts a sprite sheet into the frames the game reads.
//
//   node tools/slice-sheet.mjs <sheet.png> <id>[,<id>...] [--out public/sprites]
//
// The sheet has one row per animation (a dark label at the left names it) and
// one block of rows per fighter, top to bottom, in the order of the ids.
// What it does:
//   1. turns the "painted" checkerboard background transparent (flood fill from
//      the borders, so white gloves enclosed by the outline stay)
//   2. finds every sprite as a connected piece, groups them into rows by height
//      and orders them left to right (so neighbours never leak into a frame)
//   3. puts every frame of a fighter on the same canvas, feet on the same point
//   4. writes <anim>_NN.png and manifest.json
import fs from 'fs';
import path from 'path';
import { readPng, writePng } from './png.mjs';

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx > 0 ? process.argv[outIdx + 1] : path.join('public', 'sprites');
const [sheetFile, idList] = args;
if (!sheetFile || !idList) {
  console.error('uso: node tools/slice-sheet.mjs <folha.png> <id>[,<id>...]');
  process.exit(1);
}
const ids = idList.split(',');

// Rows as they are drawn, top to bottom, with how many frames each has. The
// "hit" and "knockdown" labels share one row: 3 hit reactions, then 2 frames
// lying on the floor. A fighter can have separate punch and kick rows (44 frames
// in all) or one combined attack row (39 frames); the slicer tells them apart by
// counting the sprites it finds.
const COMMON = [['idle', 4], ['walk', 6], ['crouch', 4], ['block', 4], ['jump', 5], ['hitfall', 5]];
const LAYOUTS = [
  [...COMMON, ['punch', 5], ['kick', 5], ['special', 6]],
  [...COMMON, ['attack', 5], ['special', 6]]
];
const total = (rows) => rows.reduce((n, [, c]) => n + c, 0);
const LABEL_X = 135; // everything left of this is label text

const { width: W, height: H, data } = readPng(sheetFile);
const at = (x, y) => (y * W + x) * 4;

// ---- 1. background ----
const isBgColor = (i) => {
  const r = data[i], g = data[i + 1], b = data[i + 2];
  return Math.min(r, g, b) >= 205 && Math.max(r, g, b) - Math.min(r, g, b) <= 16;
};
const bg = new Uint8Array(W * H);
const stack = [];
const push = (x, y) => {
  if (x < 0 || y < 0 || x >= W || y >= H || bg[y * W + x] || !isBgColor(at(x, y))) return;
  bg[y * W + x] = 1;
  stack.push(x, y);
};
for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
while (stack.length) {
  const y = stack.pop();
  const x = stack.pop();
  push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
}
// pockets of checkerboard between limbs: a patch that contains both tones of
// the board (not one flat white like a glove) is background too
{
  const seen = new Uint8Array(W * H);
  for (let y0 = 0; y0 < H; y0++) for (let x0 = 0; x0 < W; x0++) {
    const k0 = y0 * W + x0;
    if (bg[k0] || seen[k0] || !isBgColor(at(x0, y0))) continue;
    const comp = [];
    const st = [x0, y0];
    seen[k0] = 1;
    let light = 0, dark = 0;
    while (st.length) {
      const y = st.pop(), x = st.pop();
      comp.push(x, y);
      const v = data[at(x, y)];
      if (v >= 244) light++; else if (v <= 232) dark++;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = ny * W + nx;
        if (bg[k] || seen[k] || !isBgColor(at(nx, ny))) continue;
        seen[k] = 1;
        st.push(nx, ny);
      }
    }
    if (light > 12 && dark > 12) for (let i = 0; i < comp.length; i += 2) bg[comp[i + 1] * W + comp[i]] = 1;
  }
}
// the label column is not part of any sprite
for (let y = 0; y < H; y++) for (let x = 0; x < LABEL_X; x++) bg[y * W + x] = 1;

// soften the halo: light neutral pixels touching the background become transparent
for (let pass = 0; pass < 2; pass++) {
  const kill = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const k = y * W + x;
    if (bg[k]) continue;
    const i = k * 4;
    const mn = Math.min(data[i], data[i + 1], data[i + 2]);
    const mx = Math.max(data[i], data[i + 1], data[i + 2]);
    if (mn > 168 && mx - mn < 28 && (bg[k - 1] || bg[k + 1] || bg[k - W] || bg[k + W])) kill.push(k);
  }
  for (const k of kill) bg[k] = 1;
}
// drop specks (watermark noise, stray pixels)
{
  const seen = new Uint8Array(W * H);
  for (let y0 = 0; y0 < H; y0++) for (let x0 = 0; x0 < W; x0++) {
    const k0 = y0 * W + x0;
    if (bg[k0] || seen[k0]) continue;
    const comp = [k0];
    seen[k0] = 1;
    for (let n = 0; n < comp.length; n++) {
      const k = comp[n];
      const x = k % W, y = (k / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const nk = ny * W + nx;
        if (!bg[nk] && !seen[nk]) { seen[nk] = 1; comp.push(nk); }
      }
    }
    if (comp.length < 40) for (const k of comp) bg[k] = 1;
  }
}

// ---- 2. sprites as connected pieces ----
const label = new Int32Array(W * H).fill(-1);
const pieces = [];
for (let y0 = 0; y0 < H; y0++) for (let x0 = 0; x0 < W; x0++) {
  const k0 = y0 * W + x0;
  if (bg[k0] || label[k0] >= 0) continue;
  const px = [k0];
  label[k0] = pieces.length;
  let x1 = x0, x2 = x0, y1 = y0, y2 = y0;
  for (let n = 0; n < px.length; n++) {
    const k = px[n];
    const x = k % W, y = (k / W) | 0;
    x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nk = ny * W + nx;
      if (!bg[nk] && label[nk] < 0) { label[nk] = pieces.length; px.push(nk); }
    }
  }
  pieces.push({ px, x0: x1, x1: x2 + 1, top: y1, bottom: y2 + 1 });
}
// detached bits of one frame (sparks, a floating glove) join the piece they sit next to
function merge(list, margin) {
  let changed = true;
  while (changed) {
    changed = false;
    outer: for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.x0 - margin < b.x1 && b.x0 - margin < a.x1 && a.top - margin < b.bottom && b.top - margin < a.bottom && (a.px.length < 220 || b.px.length < 220)) {
        a.px = a.px.concat(b.px);
        a.x0 = Math.min(a.x0, b.x0); a.x1 = Math.max(a.x1, b.x1);
        a.top = Math.min(a.top, b.top); a.bottom = Math.max(a.bottom, b.bottom);
        list.splice(j, 1);
        changed = true;
        break outer;
      }
    }
  }
  return list;
}
const sprites = merge(pieces.filter((c) => c.px.length >= 60), 4);
sprites.sort((a, b) => a.top + a.bottom - (b.top + b.bottom));

// Fighters are stacked: split the sprites at the widest empty bands of the sheet
const onRow = new Array(H).fill(0);
for (const c of sprites) for (const k of c.px) onRow[(k / W) | 0]++;
const bands = [];
for (let y = 0; y < H; ) {
  if (onRow[y]) { y++; continue; }
  let e = y;
  while (e < H && !onRow[e]) e++;
  if (y > 0 && e < H) bands.push({ y, size: e - y });
  y = e;
}
const splits = bands.sort((a, b) => b.size - a.size).slice(0, ids.length - 1).map((b) => b.y).sort((a, b) => a - b);
const blocks = ids.map((_, i) => sprites.filter((c) => {
  const mid = (c.top + c.bottom) / 2;
  return mid >= (i ? splits[i - 1] : 0) && mid < (i < splits.length ? splits[i] : H);
}));

// ---- 3 + 4. per fighter ----
ids.forEach((id, fi) => {
  const mine = blocks[fi];
  const rows = LAYOUTS.find((l) => total(l) === mine.length);
  if (!rows) {
    console.error(`${id}: encontrei ${mine.length} sprites, mas os layouts conhecidos tem ${LAYOUTS.map(total).join(' ou ')}. Veja se a folha tem a mesma grade.`);
    console.error(mine.map((c) => `${c.x0},${c.top} ${c.x1 - c.x0}x${c.bottom - c.top}`).join(' | '));
    process.exit(1);
  }
  const frames = {};
  let at0 = 0;
  for (const [name, count] of rows) {
    frames[name] = mine.slice(at0, at0 + count).sort((a, b) => a.x0 - b.x0);
    at0 += count;
  }
  if (frames.attack) {
    frames.punch = frames.attack;
    frames.kick = frames.attack;
    delete frames.attack;
  }
  frames.hit = frames.hitfall.slice(0, 3);
  frames.knockdown = frames.hitfall.slice(3);
  delete frames.hitfall;
  // a juggled fighter in the air reuses the hit reactions
  frames.airhit = frames.hit;

  const withAnchor = (f) => {
    // horizontal anchor: centroid of the lowest quarter (the feet, or the body on the floor)
    const h = f.bottom - f.top;
    const from = f.bottom - Math.max(4, Math.round(h * 0.25));
    let sum = 0, n = 0;
    for (const k of f.px) { const y = (k / W) | 0; if (y >= from) { sum += k % W; n++; } }
    return { ...f, ax: n ? Math.round(sum / n) : Math.round((f.x0 + f.x1) / 2) };
  };
  const sets = Object.fromEntries(Object.entries(frames).map(([name, list]) => [name, list.map(withAnchor)]));

  let left = 0, right = 0, up = 0;
  for (const list of Object.values(sets)) for (const f of list) {
    left = Math.max(left, f.ax - f.x0);
    right = Math.max(right, f.x1 - f.ax);
    up = Math.max(up, f.bottom - f.top);
  }
  const PAD = 3;
  const cw = left + right + PAD * 2;
  const ch = up + PAD * 2;
  const dir = path.join(OUT, id);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  const animations = {};
  for (const [name, list] of Object.entries(sets)) {
    list.forEach((f, n) => {
      const img = { width: cw, height: ch, data: Buffer.alloc(cw * ch * 4) };
      for (const k of f.px) {
        const x = k % W, y = (k / W) | 0;
        const dx = x - f.ax + left + PAD;
        const dy = y - f.bottom + ch - PAD; // feet on the bottom margin
        if (dx < 0 || dy < 0 || dx >= cw || dy >= ch) continue;
        data.copy(img.data, (dy * cw + dx) * 4, k * 4, k * 4 + 3);
        img.data[(dy * cw + dx) * 4 + 3] = 255;
      }
      writePng(path.join(dir, `${name}_${String(n).padStart(2, '0')}.png`), img);
    });
    animations[name] = {
      frames: list.length,
      fps: name === 'walk' ? 12 : name === 'idle' ? 6 : name === 'knockdown' ? 8 : 14,
      loop: name === 'idle' || name === 'walk'
    };
  }
  const idle = sets.idle[0];
  const manifest = {
    faces: 'right',
    anchor: [left + PAD, ch - PAD],
    standHeight: idle.bottom - idle.top,
    pixelArt: true,
    altHue: 140,
    animations
  };
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${id}: ${Object.keys(animations).length} animacoes, quadro ${cw}x${ch}, altura em pe ${manifest.standHeight}px -> ${dir}`);
});
