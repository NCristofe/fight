// Urban stages, drawn by code. Each draws the whole 960x540 logical area;
// `t` is time in ms for the animated details.
import { LOGICAL_WIDTH as W, LOGICAL_HEIGHT as H, GROUND_Y as G } from '../utils/constants.js';

// Deterministic pseudo-random so static scenery never shimmers between frames.
const rnd = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const rect = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

function gradient(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  rect(ctx, 0, y0, W, y1 - y0, g);
}

function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  rect(ctx, x - r, y - r, r * 2, r * 2, g);
}

function poly(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
}

function stroke(ctx, points, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function text(ctx, value, x, y, size, color, { angle = 0, outline = null, glowColor = null } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.font = `${size}px Bangers, Impact, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = size * 0.18;
    ctx.lineJoin = 'round';
    ctx.strokeText(value, 0, 0);
  }
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 16;
  }
  ctx.fillStyle = color;
  ctx.fillText(value, 0, 0);
  ctx.restore();
}

// Bystanders at the back: rounded shoulders, hair, varied clothes (tinted by the
// stage color so they sit in the scene), some cheering with both arms up.
function crowd(ctx, t, y, color, seed, scale = 1) {
  const tints = [0, 18, -14, 30, -24, 8];
  const hairs = ['#1a1214', '#2b1b14', '#3b2a1c', '#0e0c10', '#4a3424'];
  for (let row = 0; row < 2; row++) {
    const rowScale = scale * (row ? 0.86 : 1);
    const base = y - row * 10;
    for (let i = 0; i < 21; i++) {
      const id = seed + i + row * 40;
      const x = 10 + i * 47 + rnd(id) * 24 + (row ? 20 : 0);
      const bob = Math.max(0, Math.sin(t / (170 + rnd(id + 3) * 170) + i * 1.7)) * 6 * (rnd(id + 8) > 0.4 ? 1 : 0.3);
      const h = (50 + rnd(id * 5) * 22) * rowScale;
      const top = base - h - bob;
      const w = (24 + rnd(id + 2) * 8) * rowScale;
      // each person wears their own muted color on top of the stage's tone
      const [r0, g0, b0] = shiftColor(color, tints[(i + row) % tints.length] - row * 10);
      const r = Math.min(255, r0 + rnd(id + 11) * 70) | 0;
      const g = Math.min(255, g0 + rnd(id + 12) * 55) | 0;
      const b = Math.min(255, b0 + rnd(id + 13) * 70) | 0;
      const shade = `rgb(${r},${g},${b})`;
      const dark = `rgb(${r * 0.7 | 0},${g * 0.7 | 0},${b * 0.7 | 0})`;
      // arms up for the excited ones
      if (rnd(id + 9) > 0.62) {
        const sway = Math.sin(t / 150 + i) * 3;
        for (const side of [-1, 1]) {
          if (rnd(id + side * 7) > 0.35) stroke(ctx, [[x + side * w * 0.42, top + 20 * rowScale], [x + side * w * 0.7 + sway, top - 10 * rowScale - bob]], shade, 6 * rowScale);
        }
      }
      // torso with sloped shoulders
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, base);
      ctx.lineTo(x - w / 2, top + 22 * rowScale);
      ctx.quadraticCurveTo(x - w / 2, top + 11 * rowScale, x - w * 0.22, top + 10 * rowScale);
      ctx.lineTo(x + w * 0.22, top + 10 * rowScale);
      ctx.quadraticCurveTo(x + w / 2, top + 11 * rowScale, x + w / 2, top + 22 * rowScale);
      ctx.lineTo(x + w / 2, base);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.fillRect(x + w * 0.12, top + 14 * rowScale, w * 0.38, base - top);
      // head and hair
      const hr = 8.5 * rowScale;
      ctx.fillStyle = dark;
      ctx.fillRect(x - 3 * rowScale, top + 4 * rowScale, 6 * rowScale, 9 * rowScale);
      ctx.beginPath();
      ctx.arc(x, top, hr, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hairs[(i + row * 3) % hairs.length];
      ctx.beginPath();
      ctx.arc(x, top - 1.5 * rowScale, hr * 1.02, Math.PI, 0);
      ctx.fill();
    }
  }
}

function shiftColor(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amount));
  return [c((n >> 16) & 255), c((n >> 8) & 255), c(n & 255)];
}

// Distant buildings: lit from above, rooftop clutter, warm and cool windows
// that glow, and a haze that fades the lower part into the distance.
function skyline(ctx, seed, base, minH, maxH, color, windowColor, t) {
  let x = -10;
  const [cr, cg, cb] = shiftColor(color, 0);
  for (let i = 0; x < W; i++) {
    const w = 60 + rnd(seed + i) * 70;
    const h = minH + rnd(seed + i * 3) * (maxH - minH);
    const g = ctx.createLinearGradient(0, base - h, 0, base);
    g.addColorStop(0, `rgb(${Math.min(255, cr + 26)},${Math.min(255, cg + 24)},${Math.min(255, cb + 30)})`);
    g.addColorStop(1, color);
    rect(ctx, x, base - h, w, h, g);
    rect(ctx, x, base - h, w, 2, 'rgba(255,255,255,0.14)'); // roof edge catching light
    rect(ctx, x, base - h, 2, h, 'rgba(255,255,255,0.07)');
    rect(ctx, x + w - 3, base - h, 3, h, 'rgba(0,0,0,0.25)');
    // rooftop clutter
    const kind = Math.floor(rnd(seed + i * 7) * 4);
    if (kind === 0) {
      rect(ctx, x + w * 0.2, base - h - 8, w * 0.3, 8, color);
      rect(ctx, x + w * 0.2 + 4, base - h - 12, 10, 4, color);
    } else if (kind === 1) {
      stroke(ctx, [[x + w * 0.6, base - h], [x + w * 0.6, base - h - 26]], color, 2);
      rect(ctx, x + w * 0.6 - 4, base - h - 28, 8, 3, '#ff5a4a');
    } else if (kind === 2) {
      rect(ctx, x + w * 0.3, base - h - 14, 22, 14, color);
      rect(ctx, x + w * 0.3 - 3, base - h - 17, 28, 4, color);
    }
    for (let wy = base - h + 10; wy < base - 14; wy += 18) {
      for (let wx = x + 8; wx < x + w - 12; wx += 15) {
        const n = rnd(wx * 7.3 + wy * 1.7 + seed);
        if (n <= 0.6) continue;
        const flicker = n > 0.985 && Math.sin(t / 400 + n * 40) > 0;
        const warm = n > 0.8;
        if (!flicker) {
          ctx.fillStyle = warm ? 'rgba(255,214,120,0.16)' : 'rgba(150,170,255,0.1)';
          ctx.fillRect(wx - 2, wy - 2, 11, 13);
        }
        rect(ctx, wx, wy, 7, 9, flicker ? '#1b1b30' : warm ? '#ffd98a' : windowColor);
      }
    }
    x += w + 4;
  }
  // distance haze: the bottom of the skyline dissolves into the sky
  const haze = ctx.createLinearGradient(0, base - maxH, 0, base);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(1, 'rgba(120,90,170,0.22)');
  rect(ctx, 0, base - maxH - 30, W, maxH + 30, haze);
}

function neonStreet(ctx, t) {
  gradient(ctx, 0, G, [[0, '#0b0724'], [0.7, '#2a1050'], [1, '#5a1b63']]);
  glow(ctx, 760, 90, 90, 'rgba(255,230,255,0.35)');
  ctx.fillStyle = '#f3e9ff';
  ctx.beginPath();
  ctx.arc(760, 90, 26, 0, Math.PI * 2);
  ctx.fill();
  skyline(ctx, 3, 330, 110, 250, '#1a1238', '#6c5bb0', t);
  skyline(ctx, 21, 372, 70, 190, '#100c24', '#ffd36b', t);

  // shop fronts
  rect(ctx, 0, 300, W, G - 300, '#171226');
  const shops = [['BAR DO ZE', '#ff3d81'], ['ACADEMIA', '#2ee6ff'], ['PASTEL 24H', '#ffd23f'], ['TATTOO', '#7dff6a']];
  shops.forEach(([name, color], i) => {
    const x = 20 + i * 240;
    rect(ctx, x, 318, 200, 130, '#221a38');
    rect(ctx, x + 14, 370, 76, 78, '#0d0a18');
    rect(ctx, x + 106, 364, 80, 54, '#36507a');
    rect(ctx, x + 106, 388, 80, 3, '#171226');
    const on = Math.sin(t / 130 + i * 9) > -0.93;
    glow(ctx, x + 100, 340, 110, on ? `${color}40` : '#00000000');
    text(ctx, name, x + 100, 340, 30, on ? color : '#4a3f63', { glowColor: on ? color : null });
  });

  // wet asphalt with neon reflections
  gradient(ctx, G - 8, H, [[0, '#2a2438'], [1, '#0c0a12']]);
  rect(ctx, 0, G - 8, W, 5, '#6b6480');
  shops.forEach(([, color], i) => {
    for (let j = 0; j < 5; j++) {
      const x = 60 + i * 240 + rnd(i * 11 + j) * 110;
      ctx.globalAlpha = 0.18 + 0.08 * Math.sin(t / 300 + j + i);
      rect(ctx, x, G + 6 + j * 14, 40 + rnd(j) * 50, 3, color);
    }
  });
  ctx.globalAlpha = 1;
  for (let x = 20; x < W; x += 130) poly(ctx, [[x, 508], [x + 66, 508], [x + 58, 516], [x - 8, 516]], '#8a835c');
}

function graffitiAlley(ctx, t) {
  gradient(ctx, 0, G, [[0, '#241a1c'], [1, '#5a3328']]);
  for (let y = 0; y < G; y += 18) {
    for (let x = -20 + ((y / 18) % 2) * 22; x < W; x += 44) {
      rect(ctx, x + 1, y + 1, 42, 16, rnd(x * 3 + y) > 0.5 ? '#7a3f31' : '#6b362b');
    }
  }
  // windows with fire escape
  for (const x of [70, 400, 760]) {
    rect(ctx, x, 40, 120, 100, '#1a1418');
    rect(ctx, x + 8, 48, 104, 84, rnd(x) > 0.4 ? '#ffcb6b' : '#3d5578');
    rect(ctx, x + 58, 48, 4, 84, '#1a1418');
    rect(ctx, x - 20, 140, 160, 8, '#191519');
    for (let i = 0; i <= 10; i++) rect(ctx, x - 20 + i * 15.6, 112, 3, 30, '#191519');
    stroke(ctx, [[x + 120, 148], [x + 160, 240]], '#191519', 6);
  }
  text(ctx, 'VALE TUDO', 330, 262, 92, '#ffd23f', { angle: -0.08, outline: '#141018' });
  text(ctx, 'RUA 7', 700, 250, 70, '#2ee6ff', { angle: 0.07, outline: '#141018' });
  text(ctx, 'SEM REGRAS', 545, 330, 34, '#ff3d81', { angle: -0.03, outline: '#141018' });
  // paint splashes
  for (let i = 0; i < 40; i++) {
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ['#ff3d81', '#2ee6ff', '#7dff6a', '#ffd23f'][i % 4];
    ctx.beginPath();
    ctx.arc(180 + rnd(i) * 640, 240 + rnd(i + 50) * 120, 2 + rnd(i + 9) * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // lamp with cone of light
  rect(ctx, 168, 150, 8, 26, '#111');
  poly(ctx, [[150, 182], [194, 182], [300, G], [44, G]], 'rgba(255,214,130,0.12)');
  glow(ctx, 172, 182, 46, 'rgba(255,214,130,0.9)');
  crowd(ctx, t, G, '#24161a', 5, 1.05);
  // dumpsters and barrel fire
  for (const x of [20, 820]) {
    rect(ctx, x, 372, 120, 76, '#2f6b4d');
    rect(ctx, x - 4, 362, 128, 14, '#24523b');
    rect(ctx, x + 8, 386, 104, 4, '#1c3f2d');
  }
  rect(ctx, 706, 392, 44, 56, '#3a3436');
  glow(ctx, 728, 390, 70, 'rgba(255,140,40,0.45)');
  for (let i = 0; i < 5; i++) {
    const h = 18 + Math.sin(t / 90 + i * 2) * 8;
    poly(ctx, [[708 + i * 8, 394], [712 + i * 8, 394 - h], [718 + i * 8, 394]], i % 2 ? '#ffb02e' : '#ff5b1f');
  }
  gradient(ctx, G - 4, H, [[0, '#4b4346'], [1, '#1c181a']]);
  for (let i = 0; i < 40; i++) rect(ctx, rnd(i + 200) * W, G + 8 + rnd(i + 300) * 80, 14 + rnd(i) * 30, 2, '#2e282b');
}

function rooftopSunset(ctx, t) {
  gradient(ctx, 0, G, [[0, '#2b1a5c'], [0.45, '#c2456a'], [0.8, '#ff9250'], [1, '#ffd27a']]);
  glow(ctx, 520, 250, 190, 'rgba(255,230,160,0.8)');
  ctx.fillStyle = '#fff0c2';
  ctx.beginPath();
  ctx.arc(520, 250, 52, 0, Math.PI * 2);
  ctx.fill();
  // distant hill covered in houses
  poly(ctx, [[0, 250], [150, 180], [330, 262], [450, 322], [650, 326], [800, 214], [960, 244], [960, 420], [0, 420]], '#5a2c52');
  const colors = ['#c95b4a', '#e8a04a', '#4a8f9c', '#d6c7a4', '#8a5fa0'];
  for (let i = 0; i < 150; i++) {
    const x = rnd(i) * W;
    const ridge = x < 330 ? 205 + Math.abs(x - 150) * 0.45 : x > 650 ? 236 + Math.abs(x - 800) * 0.4 : 326;
    const y = ridge + rnd(i + 40) * (390 - ridge);
    const w = 20 + rnd(i + 80) * 22;
    rect(ctx, x, y, w, 20, colors[i % colors.length]);
    rect(ctx, x - 2, y - 4, w + 4, 5, '#4a2440');
    rect(ctx, x + 5, y + 6, 6, 7, rnd(i + 7) > 0.5 ? '#ffe08a' : '#3a1f3a');
  }
  ctx.globalAlpha = 0.28;
  rect(ctx, 0, 170, W, 260, '#ff8a5c');
  ctx.globalAlpha = 1;
  // power lines
  for (const [y, sag] of [[96, 34], [126, 46]]) {
    ctx.strokeStyle = '#2a1228';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(W / 2, y + sag * 2, W, y - 14);
    ctx.stroke();
  }
  // kites
  for (const [x, y, color] of [[250, 90, '#2ee6ff'], [720, 70, '#7dff6a']]) {
    const dx = Math.sin(t / 700 + x) * 16;
    poly(ctx, [[x + dx, y - 16], [x + dx + 12, y], [x + dx, y + 16], [x + dx - 12, y]], color);
    stroke(ctx, [[x + dx, y + 16], [x + dx - 14, y + 44], [x + dx - 6, y + 70]], color, 2);
  }
  // water tanks, antenna and parapet
  for (const x of [60, 800]) {
    rect(ctx, x + 10, 380, 8, 50, '#3b1d33');
    rect(ctx, x + 82, 380, 8, 50, '#3b1d33');
    rect(ctx, x, 300, 100, 84, '#2f6f96');
    rect(ctx, x - 6, 292, 112, 12, '#24546f');
    rect(ctx, x, 336, 100, 5, '#24546f');
  }
  stroke(ctx, [[720, 400], [720, 270]], '#2a1228', 5);
  for (let i = 0; i < 3; i++) stroke(ctx, [[698, 282 + i * 16], [742, 282 + i * 16]], '#2a1228', 3);
  rect(ctx, 0, 398, W, 50, '#8a4a3c');
  for (let x = 0; x < W; x += 46) rect(ctx, x, 398, 2, 50, '#6a342c');
  rect(ctx, 0, 392, W, 10, '#b56a52');
  // clothes line
  stroke(ctx, [[170, 332], [330, 340]], '#3b1d33', 2);
  for (let i = 0; i < 5; i++) {
    const sway = Math.sin(t / 500 + i) * 3;
    poly(ctx, [[180 + i * 30, 333], [202 + i * 30, 334], [200 + i * 30 + sway, 370], [182 + i * 30 + sway, 368]], colors[(i + 2) % colors.length]);
  }
  gradient(ctx, G - 4, H, [[0, '#9a7166'], [1, '#42282c']]);
  for (let x = -100; x < W + 100; x += 90) stroke(ctx, [[x + 40, G], [x - 40, H]], '#6a4a48', 2);
}

function subway(ctx, t) {
  rect(ctx, 0, 0, W, G, '#c9d0c8');
  for (let y = 40; y < 330; y += 24) rect(ctx, 0, y, W, 2, '#a9b2aa');
  for (let x = 0; x < W; x += 34) rect(ctx, x, 40, 2, 290, '#a9b2aa');
  rect(ctx, 0, 0, W, 40, '#2c3138');
  for (let x = 60; x < W; x += 180) {
    const on = !(x === 600 && Math.sin(t / 60) > 0.6 && Math.sin(t / 900) > 0.4);
    rect(ctx, x, 30, 100, 8, on ? '#f5fff4' : '#5d655f');
    if (on) glow(ctx, x + 50, 40, 80, 'rgba(240,255,240,0.55)');
  }
  rect(ctx, 0, 92, W, 40, '#1d4fa8');
  text(ctx, 'ESTAÇÃO CENTRAL  →  LINHA 7', W / 2, 113, 28, '#ffffff');
  // tunnel and passing train
  rect(ctx, 0, 190, W, 170, '#14161c');
  const cycle = (t % 7000) / 7000;
  const trainX = W + 200 - cycle * (W * 3);
  for (let car = 0; car < 3; car++) {
    const x = trainX + car * 400;
    if (x > W || x + 390 < 0) continue;
    rect(ctx, x, 204, 390, 142, '#b9c0c9');
    rect(ctx, x, 300, 390, 14, '#d63a3a');
    for (let i = 0; i < 4; i++) rect(ctx, x + 22 + i * 94, 226, 66, 54, '#ffe9a6');
  }
  rect(ctx, 0, 358, W, 6, '#5a6068');
  // pillars and posters
  for (const x of [130, 480, 830]) {
    rect(ctx, x - 28, 132, 56, G - 132, '#6f7a74');
    rect(ctx, x - 28, 132, 10, G - 132, '#8b968f');
    rect(ctx, x - 22, 200, 44, 70, '#ffd23f');
    text(ctx, 'LUTA', x, 224, 20, '#14161c');
    text(ctx, 'HOJE', x, 248, 20, '#d63a3a');
  }
  crowd(ctx, t, G - 14, 'rgba(36,40,52,0.88)', 31, 0.92);
  gradient(ctx, G - 14, H, [[0, '#8f8a80'], [1, '#3d3a37']]);
  rect(ctx, 0, G - 14, W, 12, '#f2c318');
  for (let x = 8; x < W; x += 22) rect(ctx, x, G - 11, 8, 6, '#b8920c');
  for (let x = -200; x < W + 200; x += 110) stroke(ctx, [[W / 2 + (x - W / 2) * 0.7, G], [x, H]], '#6b665f', 2);
}

function court(ctx, t) {
  gradient(ctx, 0, G, [[0, '#4fa3e0'], [1, '#d8f0ff']]);
  for (let i = 0; i < 4; i++) {
    const x = ((i * 290 + t / 120) % (W + 200)) - 100;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    for (const [dx, dy, r] of [[0, 0, 22], [26, -10, 28], [56, 0, 20]]) ctx.arc(x + dx, 60 + i * 18 + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  skyline(ctx, 55, 300, 60, 200, '#7d93b0', '#c4d6ea', t);
  // apartment blocks
  const blocks = ['#d9885b', '#e6c36a', '#8fb7a2'];
  for (let i = 0; i < 3; i++) {
    const x = i * 330 - 10;
    rect(ctx, x, 190 + (i % 2) * 30, 290, 210, blocks[i]);
    for (let y = 206 + (i % 2) * 30; y < 360; y += 36) {
      for (let wx = x + 20; wx < x + 270; wx += 52) rect(ctx, wx, y, 26, 22, '#3c4f6b');
    }
  }
  // chain-link fence
  crowd(ctx, t, 398, '#2c2f3d', 71, 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 250, W, 150);
  ctx.clip();
  ctx.strokeStyle = 'rgba(70,78,90,0.55)';
  ctx.lineWidth = 1.5;
  for (let x = -160; x < W + 160; x += 22) {
    stroke(ctx, [[x, 250], [x + 150, 400]], 'rgba(60,68,80,0.5)', 1.5);
    stroke(ctx, [[x + 150, 250], [x, 400]], 'rgba(60,68,80,0.5)', 1.5);
  }
  ctx.restore();
  rect(ctx, 0, 246, W, 6, '#4a5260');
  for (let x = 30; x < W; x += 150) rect(ctx, x, 246, 6, 170, '#4a5260');
  // basketball hoop
  rect(ctx, 846, 190, 8, 220, '#2a2f3a');
  rect(ctx, 798, 186, 70, 48, '#f4f4f4');
  rect(ctx, 820, 208, 28, 22, '#d63a3a');
  stroke(ctx, [[790, 236], [832, 236]], '#ff7a1a', 5);
  rect(ctx, 0, 398, W, 50, '#a8553c');
  text(ctx, 'QUADRA DA QUEBRADA', 300, 423, 30, '#ffe9c9');
  gradient(ctx, G - 4, H, [[0, '#d0704a'], [1, '#8d4430']]);
  ctx.strokeStyle = '#f4e8da';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(W / 2, 496, 130, 34, 0, 0, Math.PI * 2);
  ctx.stroke();
  stroke(ctx, [[W / 2, G], [W / 2, H]], '#f4e8da', 3);
  stroke(ctx, [[0, 460], [W, 460]], '#f4e8da', 3);
}

// ----- finishing: texture, light, haze, weather and vignette -----

let noiseTile = null;
function noisePattern(ctx) {
  if (noiseTile) return noiseTile;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let i = 0; i < 256 * 256; i++) {
    const v = 128 + (rnd(i * 1.37) - 0.5) * 70 + (rnd(Math.floor(i / 256) * 3.1) - 0.5) * 10;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  noiseTile = ctx.createPattern(c, 'repeat');
  return noiseTile;
}

function shaft(ctx, x, y, topW, botW, h, color) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - topW / 2, y);
  ctx.lineTo(x + topW / 2, y);
  ctx.lineTo(x + botW / 2, y + h);
  ctx.lineTo(x - botW / 2, y + h);
  ctx.fill();
}

function weather(ctx, t, kind) {
  if (kind === 'rain') {
    ctx.strokeStyle = 'rgba(190,210,255,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const sp = 0.7 + rnd(i + 5) * 0.6;
      const x = (rnd(i) * (W + 200) - t * 0.05 * sp) % (W + 200);
      const y = (rnd(i + 9) * H + t * 0.9 * sp) % H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 16);
    }
    ctx.stroke();
  } else {
    const warm = kind === 'embers';
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const x = (rnd(i) * W + Math.sin(t / 1300 + i) * 24 + t * 0.012 * (1 + rnd(i + 2))) % W;
      const y = warm ? H - ((rnd(i + 9) * H + t * 0.02 * (0.5 + rnd(i))) % H) : (rnd(i + 9) * (G - 40) + Math.sin(t / 1700 + i * 2) * 14);
      ctx.fillStyle = warm ? `rgba(255,${150 + rnd(i) * 80 | 0},80,${0.25 + rnd(i + 4) * 0.3})` : `rgba(255,244,220,${0.14 + rnd(i + 4) * 0.2})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + rnd(i + 6) * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}

// per-stage lighting: [x, y, radius, color] glows, [x, y, topW, botW, h, color] shafts
const LOOKS = {
  neon: {
    haze: 'rgba(110,40,120,0.34)', grade: 'rgba(70,20,110,0.16)', fx: 'rain',
    glows: [[130, 360, 150, 'rgba(255,61,129,0.22)'], [370, 360, 150, 'rgba(46,230,255,0.2)'], [610, 360, 150, 'rgba(255,210,63,0.2)'], [850, 360, 150, 'rgba(125,255,106,0.18)']],
    shafts: [[100, 250, 10, 150, 200, 'rgba(255,230,190,0.2)'], [860, 250, 10, 150, 200, 'rgba(255,230,190,0.2)']],
    props: lampPosts
  },
  beco: {
    haze: 'rgba(60,40,70,0.3)', grade: 'rgba(20,10,40,0.2)', fx: 'dust',
    glows: [[200, 120, 220, 'rgba(255,170,90,0.22)'], [760, 150, 200, 'rgba(120,200,255,0.16)']],
    shafts: [[250, 0, 40, 220, 400, 'rgba(255,215,160,0.18)']]
  },
  laje: {
    haze: 'rgba(255,150,90,0.3)', grade: 'rgba(255,120,60,0.1)', fx: 'embers',
    glows: [[520, 250, 360, 'rgba(255,220,150,0.3)']],
    shafts: []
  },
  metro: {
    haze: 'rgba(80,100,120,0.2)', grade: 'rgba(30,50,80,0.12)', fx: 'dust',
    glows: [[110, 40, 150, 'rgba(235,255,230,0.3)'], [290, 40, 150, 'rgba(235,255,230,0.3)'], [470, 40, 150, 'rgba(235,255,230,0.3)'], [830, 40, 150, 'rgba(235,255,230,0.3)']],
    shafts: [[110, 40, 100, 220, 380, 'rgba(235,255,225,0.14)'], [290, 40, 100, 220, 380, 'rgba(235,255,225,0.14)'], [470, 40, 100, 220, 380, 'rgba(235,255,225,0.12)'], [830, 40, 100, 220, 380, 'rgba(235,255,225,0.14)']]
  },
  quadra: {
    haze: 'rgba(255,225,170,0.22)', grade: 'rgba(255,170,90,0.08)', fx: 'dust',
    glows: [[120, 40, 420, 'rgba(255,245,200,0.45)']],
    shafts: [[140, 0, 30, 360, 460, 'rgba(255,245,200,0.12)']]
  }
};

function lampPosts(ctx, t) {
  for (const x of [100, 860]) {
    rect(ctx, x - 3, 252, 6, G - 252, '#0d0a18');
    rect(ctx, x - 3, 252, 26 * Math.sign(480 - x), 5, '#0d0a18');
    const lx = x + 24 * Math.sign(480 - x);
    glow(ctx, lx, 262, 46, 'rgba(255,236,190,0.7)');
    rect(ctx, lx - 9, 255, 18, 6, '#fff0cf');
  }
}

function finish(ctx, t, id) {
  const look = LOOKS[id];
  if (!look) return;
  // horizon haze
  const hz = ctx.createLinearGradient(0, G - 170, 0, G);
  hz.addColorStop(0, 'rgba(0,0,0,0)');
  hz.addColorStop(1, look.haze);
  rect(ctx, 0, G - 170, W, 170, hz);
  look.props?.(ctx, t);
  // light
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c] of look.glows) glow(ctx, x, y, r, c);
  for (const [x, y, tw, bw, h, c] of look.shafts) shaft(ctx, x, y, tw, bw, h, c);
  ctx.globalCompositeOperation = 'source-over';
  // floor: darker toward the viewer with a soft sheen where the fight happens
  const floor = ctx.createLinearGradient(0, G, 0, H);
  floor.addColorStop(0, 'rgba(255,255,255,0.1)');
  floor.addColorStop(0.35, 'rgba(0,0,0,0.05)');
  floor.addColorStop(1, 'rgba(0,0,0,0.42)');
  rect(ctx, 0, G - 4, W, H - G + 4, floor);
  weather(ctx, t, look.fx);
  // grit
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = noisePattern(ctx);
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  rect(ctx, 0, 0, W, H, look.grade);
  // vignette
  const v = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.68);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.5)');
  rect(ctx, 0, 0, W, H, v);
}

const finished = (id, draw) => (ctx, t) => {
  draw(ctx, t);
  finish(ctx, t, id);
};

export const ARENAS = [
  { id: 'neon', name: 'Avenida Neon', draw: finished('neon', neonStreet) },
  { id: 'beco', name: 'Beco do Grafite', draw: finished('beco', graffitiAlley) },
  { id: 'laje', name: 'Laje no Fim de Tarde', draw: finished('laje', rooftopSunset) },
  { id: 'metro', name: 'Estação de Metrô', draw: finished('metro', subway) },
  { id: 'quadra', name: 'Quadra da Quebrada', draw: finished('quadra', court) }
];
