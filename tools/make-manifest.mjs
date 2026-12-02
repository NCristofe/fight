// Builds public/sprites/<id>/manifest.json from the PNG frames in that folder.
//
//   node tools/make-manifest.mjs raio
//
// Frames are named <animation>_<NN>.png (idle_00.png, idle_01.png, lp_00.png...).
// Re-run it whenever you add or remove frames; it keeps the values you edited by
// hand (fps, loop, hitFrame, anchor, scale...) for animations that already exist.
import fs from 'fs';
import path from 'path';

const id = process.argv[2];
if (!id) {
  console.error('uso: node tools/make-manifest.mjs <id do lutador>   (raio, touro, jade, beto, onca)');
  process.exit(1);
}
const dir = path.join(process.env.SPRITES_DIR || path.join('public', 'sprites'), id);
if (!fs.existsSync(dir)) {
  console.error(`pasta nao encontrada: ${dir}`);
  process.exit(1);
}

const files = fs.readdirSync(dir).filter((f) => /^(.+)_(\d+)\.png$/.test(f));
const groups = {};
for (const f of files) {
  const [, name, num] = f.match(/^(.+)_(\d+)\.png$/);
  (groups[name] ||= []).push(Number(num));
}

// PNG width and height live in the IHDR chunk
function pngSize(file) {
  const b = fs.readFileSync(file);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

const manifestPath = path.join(dir, 'manifest.json');
const old = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : {};

const first = files[0] ? pngSize(path.join(dir, files[0])) : [256, 256];
const manifest = {
  // "right" if the art faces right, "left" if it faces left
  faces: old.faces || 'right',
  // where the feet touch the floor, in frame pixels (default: bottom center)
  anchor: old.anchor || [Math.round(first[0] / 2), first[1] - 4],
  // height in pixels of the standing character in the idle frame. It decides the size in game
  standHeight: old.standHeight || Math.round(first[1] * 0.8),
  // hue rotation (degrees) for the second palette (mirror match), optional
  altHue: old.altHue ?? 140,
  animations: {}
};
if (fs.existsSync(path.join(dir, 'portrait.png'))) manifest.portrait = 'portrait.png';

const LOOPS = new Set(['idle', 'walk', 'walk_forward', 'walk_back', 'run', 'block', 'crouch', 'crouchblock', 'win', 'taunt']);
const FPS = { idle: 8, walk: 12, walk_forward: 12, walk_back: 12, run: 14 };

for (const [name, nums] of Object.entries(groups).sort()) {
  nums.sort((a, b) => a - b);
  const frames = nums.length;
  const gap = nums.some((n, i) => n !== i);
  if (gap) console.warn(`aviso: ${name} tem numeros pulados (${nums.join(',')}); os quadros precisam ir de 00 em sequencia`);
  manifest.animations[name] = { frames, fps: FPS[name] || 12, loop: LOOPS.has(name), ...(old.animations?.[name] || {}), frames };
}

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
console.log(`${manifestPath}: ${Object.keys(manifest.animations).length} animacoes, ${files.length} quadros`);
if (!manifest.animations.idle) console.warn('aviso: sem a animacao "idle" o lutador continua usando o desenho de codigo');
