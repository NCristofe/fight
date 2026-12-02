import { LOGICAL_WIDTH, LOGICAL_HEIGHT, GROUND_Y } from '../utils/constants.js';
import { drawCharacter } from '../characters/CharacterSprite.js';
import { Secondary } from '../characters/art/secondary.js';
import { sprites } from '../characters/sprites/SpriteLibrary.js';

const MAX_ZOOM = 1.36;
const lerpX = (f, alpha) => f.prevX + (f.x - f.prevX) * alpha;
const lerpY = (f, alpha) => f.prevY + (f.y - f.prevY) * alpha;

class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  spawnImpact(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 90 + Math.random() * 180;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 260 + Math.random() * 200,
        maxLife: 460,
        size: 3 + Math.random() * 4,
        color
      });
    }
  }

  spawnDust(x, y, facing) {
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: x - facing * 10,
        y,
        vx: -facing * (40 + Math.random() * 60),
        vy: -30 - Math.random() * 40,
        life: 300,
        maxLife: 300,
        size: 5 + Math.random() * 4,
        color: 'rgba(210,205,195,0.55)'
      });
    }
  }

  /** Short streak lines flying out from a hit - the "impact" juice. */
  spawnSpark(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 240 + Math.random() * 260;
      this.particles.push({
        type: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 140 + Math.random() * 100,
        maxLife: 220,
        color
      });
    }
  }

  /** Comic-style star burst at the point of contact. */
  spawnBurst(x, y, color, radius = 34) {
    this.particles.push({ type: 'burst', x, y, radius, color, angle: Math.random() * 6, life: 130, maxLife: 130 });
  }

  /** One expanding ring. */
  spawnRing(x, y, color, grow = 34) {
    this.particles.push({ type: 'ring', x, y, radius: 6, grow, life: 220, maxLife: 220, color });
  }

  clear() {
    this.particles = [];
  }

  update(dt) {
    for (const p of this.particles) {
      p.life -= dt * 1000;
      if (p.type === 'ring' || p.type === 'burst') continue;
      if (p.type !== 'spark') p.vy += 500 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = t;
      if (p.type === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + (1 - t) * p.grow, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.type === 'burst') {
        ctx.globalAlpha = Math.min(1, t * 1.6);
        for (const [k, color] of [[1, p.color], [0.55, '#ffffff']]) {
          ctx.fillStyle = color;
          ctx.beginPath();
          for (let i = 0; i < 16; i++) {
            const r = (i % 2 ? 0.34 : 1) * p.radius * k * (1.25 - t * 0.4);
            const a = p.angle + (i / 16) * Math.PI * 2;
            ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
          }
          ctx.fill();
        }
      } else if (p.type === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = new ParticleSystem();
    this.trails = new Map(); // fighter -> recent afterimages
    this.secondary = new Map(); // fighter -> hair/tail simulation
    this.swipes = new Map(); // fighter -> recent hand/foot positions
    this.lastDraw = new Map();
    this.camera = { x: LOGICAL_WIDTH / 2, zoom: 1 };
    this.shakeMag = 0;
    this.shakeUntil = 0;
    this.shakeStart = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.resize());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas.parentElement;
    const scale = Math.min(parent.clientWidth / LOGICAL_WIDTH, parent.clientHeight / LOGICAL_HEIGHT);
    this.canvas.style.width = `${LOGICAL_WIDTH * scale}px`;
    this.canvas.style.height = `${LOGICAL_HEIGHT * scale}px`;
    // render at the displayed size, so big windows stay sharp
    const resolution = Math.min(2.5, Math.max(1, scale * dpr));
    this.canvas.width = Math.round(LOGICAL_WIDTH * resolution);
    this.canvas.height = Math.round(LOGICAL_HEIGHT * resolution);
    this.dpr = resolution;
  }

  shake(magnitude, durationMs) {
    const now = performance.now();
    if (magnitude < this.shakeMag * this.shakeRemaining(now)) return;
    this.shakeMag = magnitude;
    this.shakeStart = now;
    this.shakeUntil = now + durationMs;
  }

  shakeRemaining(now) {
    if (now >= this.shakeUntil) return 0;
    return (this.shakeUntil - now) / (this.shakeUntil - this.shakeStart);
  }

  beginFrame(now = performance.now()) {
    const ctx = this.ctx;
    const k = this.shakeRemaining(now) * this.shakeMag;
    this.shakeX = k ? (Math.random() - 0.5) * 2 * k : 0;
    this.shakeY = k ? (Math.random() - 0.5) * 2 * k : 0;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, this.shakeX * this.dpr, this.shakeY * this.dpr);
    ctx.clearRect(-20, -20, LOGICAL_WIDTH + 40, LOGICAL_HEIGHT + 40);
  }

  /** Where the camera wants to be to keep both fighters large on screen. */
  frameFighters(a, b) {
    const dist = Math.abs(a.x - b.x);
    const zoom = Math.max(1, Math.min(MAX_ZOOM, LOGICAL_WIDTH / (dist + 340)));
    return { x: (a.x + b.x) / 2, zoom };
  }

  /** Eases toward the target; pass snap to jump there. */
  moveCamera(target, snap = false) {
    const ease = snap ? 1 : 0.12;
    this.camera.x += (target.x - this.camera.x) * ease;
    this.camera.zoom += (target.zoom - this.camera.zoom) * ease;
  }

  /** World-space drawing from here on. The camera zooms about the floor. */
  applyCamera() {
    const { zoom } = this.camera;
    const half = LOGICAL_WIDTH / (2 * zoom);
    const cx = Math.max(half, Math.min(LOGICAL_WIDTH - half, this.camera.x));
    const k = this.dpr * zoom;
    const tx = (LOGICAL_WIDTH / 2 - cx * zoom + (this.shakeX || 0)) * this.dpr;
    const ty = (LOGICAL_HEIGHT * (1 - zoom) + (this.shakeY || 0)) * this.dpr;
    this.ctx.setTransform(k, 0, 0, k, tx, ty);
  }

  drawArena(arena, t) {
    arena.draw(this.ctx, t);
  }

  drawFighter(fighter, alpha = 1, time = performance.now(), opacity = 1, animAlpha = alpha) {
    const pose = fighter.getRenderPose(animAlpha);
    let sim = this.secondary.get(fighter);
    if (!sim) this.secondary.set(fighter, (sim = new Secondary()));
    const dt = Math.min(0.05, Math.max(0, (time - (this.lastDraw.get(fighter) ?? time)) / 1000));
    this.lastDraw.set(fighter, time);
    const open = ['hitstun', 'airhit', 'knockdown', 'taunt', 'lose'].includes(fighter.state) ? 1 : fighter.state === 'attack' && fighter.isHitActive() ? 0.7 : 0;
    const x = lerpX(fighter, alpha);
    const y = lerpY(fighter, alpha);
    const useSprite = sprites.has(fighter.data.id);
    const snap = useSprite ? sprites.snapshot(fighter, animAlpha) : null;
    this.drawAfterimages(fighter, x, y, pose, snap);

    let glow = null;
    if (fighter.hasArmor()) glow = '#ffd23f';
    else if (fighter.isCountering()) glow = '#5fd4ff';
    else if (fighter.isFurious()) glow = '#ff4a2a';
    else if (fighter.power > 0) glow = '#ff9a2a';
    else if (fighter.state === 'enter') glow = '#ffffff';
    if (useSprite) {
      sprites.drawSnapshot(this.ctx, fighter.data, snap, x, y, fighter.facing, {
        palette: fighter.palette,
        flash: fighter.flashTimer > 4,
        alpha: opacity,
        glow
      });
      return;
    }
    const tips = drawCharacter(this.ctx, x, y, fighter.facing, pose, fighter.data.look, {
      palette: fighter.palette,
      flash: fighter.flashTimer > 4,
      alpha: opacity,
      glow,
      time,
      mouth: open,
      secondary: sim,
      dt
    });
    this.drawSwipes(fighter, tips, time);
  }

  // A fading streak behind whichever hand or foot is moving fast: this is what
  // makes a punch or kick read as one smooth motion instead of two poses.
  drawSwipes(fighter, tips, time) {
    let rec = this.swipes.get(fighter);
    if (!rec) this.swipes.set(fighter, (rec = {}));
    const attacking = fighter.state === 'attack' || fighter.state === 'throwing';
    const ctx = this.ctx;
    for (const key of ['handFront', 'handBack', 'footFront', 'footBack']) {
      const list = (rec[key] = rec[key] || []);
      const p = tips[key];
      const last = list[list.length - 1];
      if (!last || time - last.t > 4) list.push({ x: p.x, y: p.y, t: time });
      while (list.length && time - list[0].t > 120) list.shift();
      if (!attacking || list.length < 3) continue;
      const first = list[0];
      const speed = Math.hypot(p.x - first.x, p.y - first.y);
      if (speed < 26) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = key.startsWith('foot') ? 'rgba(255,255,255,0.8)' : 'rgba(255,240,200,0.8)';
      for (let i = 1; i < list.length; i++) {
        const k = i / list.length;
        ctx.globalAlpha = k * 0.55;
        ctx.lineWidth = 2 + k * (key.startsWith('foot') ? 9 : 7);
        ctx.beginPath();
        ctx.moveTo(list[i - 1].x, list[i - 1].y);
        ctx.lineTo(list[i].x, list[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Ghost copies behind dashes, specials and supers.
  drawAfterimages(fighter, x, y, pose, snap = null) {
    let trail = this.trails.get(fighter);
    if (!trail) {
      trail = [];
      this.trails.set(fighter, trail);
    }
    const kind = fighter.activeMove?.kind;
    const fast = fighter.state === 'dash' || fighter.state === 'run' || fighter.state === 'roll' || fighter.state === 'backdash' || kind === 'special' || kind === 'super' || kind === 'duo';
    const last = trail[trail.length - 1];
    if (!last || last.frame !== fighter.frame || last.look !== fighter.data.look) {
      trail.push({ x, y, pose, snap, data: fighter.data, facing: fighter.facing, frame: fighter.frame, look: fighter.data.look, on: fast });
      if (trail.length > 7) trail.shift();
    }
    if (!fast) return;
    for (const i of [1, 4]) {
      const ghost = trail[i];
      if (!ghost?.on || ghost.look !== fighter.data.look) continue;
      const opts = { tint: fighter.data.color, alpha: i === 1 ? 0.14 : 0.28 };
      if (ghost.snap && sprites.has(ghost.snap.id)) sprites.drawSnapshot(this.ctx, ghost.data, ghost.snap, ghost.x, ghost.y, ghost.facing, opts);
      else drawCharacter(this.ctx, ghost.x, ghost.y, ghost.facing, ghost.pose, ghost.look, opts);
    }
  }

  drawProjectile(p, time) {
    const ctx = this.ctx;
    const spec = p.move.projectile;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.dir, 1);
    if (spec.style === 'wave') {
      // chunks of pavement bursting from the floor
      const base = GROUND_Y - p.y;
      for (let i = 0; i < 4; i++) {
        const h = (spec.radius * 2.4 - i * 9) * (0.75 + 0.25 * Math.sin(time / 40 + i * 2));
        ctx.fillStyle = i % 2 ? '#6d6d7a' : spec.color;
        ctx.strokeStyle = '#17171d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-i * 16 - 12, base);
        ctx.lineTo(-i * 16 + 2, base - h);
        ctx.lineTo(-i * 16 + 14, base);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (spec.style === 'roar') {
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.95 - i * 0.28;
        ctx.strokeStyle = spec.color;
        ctx.lineWidth = 7 - i * 1.5;
        ctx.beginPath();
        ctx.arc(-i * 20 - 14, 0, spec.radius * (1.1 - i * 0.18) * (1 + 0.08 * Math.sin(time / 30)), -1.05, 1.05);
        ctx.stroke();
      }
    } else {
      const r = spec.radius * (1 + 0.08 * Math.sin(time / 35));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.9);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, spec.color);
      g.addColorStop(1, 'rgba(20,90,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(-r * 0.4, 0, r * 2.3, r * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#eaffff';
      ctx.lineWidth = 2;
      const bolts = spec.style === 'storm' ? 7 : 3;
      for (let i = 0; i < bolts; i++) {
        let a = Math.random() * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let step = 1; step <= 3; step++) {
          a += (Math.random() - 0.5) * 1.4;
          ctx.lineTo(Math.cos(a) * r * 0.55 * step, Math.sin(a) * r * 0.55 * step);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Darkens the stage while a super is starting. */
  dim(amount) {
    this.ctx.save();
    this.ctx.fillStyle = `rgba(5, 4, 14, ${amount})`;
    this.ctx.fillRect(-20, -20, LOGICAL_WIDTH + 40, LOGICAL_HEIGHT + 40);
    this.ctx.restore();
  }

  drawShadow(fighter, alpha = 1) {
    const ctx = this.ctx;
    const height = Math.max(0, GROUND_Y - fighter.y);
    const size = fighter.data.stats.width * 0.75 * Math.max(0.45, 1 - height / 360);
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(lerpX(fighter, alpha), GROUND_Y + 5, size, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
