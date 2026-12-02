// Sprite-based fighters. If public/sprites/<id>/ holds a manifest and PNG
// frames, that fighter is drawn from them; otherwise the code-drawn body in
// CharacterSprite.js is used. See docs/ARTE.md for the file format.
//
// Frames are chosen from the game state (idle, walk, hit...) or from the move
// being performed (lp, fHk, spNeutral...). A missing animation falls back to a
// close one (a kick with no art of its own plays the generic "kick", then
// "attack", then "idle"), so art can be added piece by piece.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// state -> animation names to try, in order
const STATE_ANIMS = {
  idle: ['idle'],
  walk_forward: ['walk_forward', 'walk', 'idle'],
  walk_back: ['walk_back', 'walk_forward', 'walk', 'idle'],
  run: ['run', 'dash', 'walk_forward', 'idle'],
  dash: ['dash', 'run', 'walk_forward', 'idle'],
  backdash: ['backdash', 'dash', 'walk_back', 'idle'],
  roll: ['roll', 'crouch', 'idle'],
  crouch: ['crouch', 'idle'],
  land: ['land', 'crouch', 'idle'],
  jump: ['jump', 'idle'],
  block: ['block', 'idle'],
  crouchblock: ['crouchblock', 'block', 'crouch', 'idle'],
  blockstun: ['blockstun', 'block', 'idle'],
  airhit: ['airhit', 'hit', 'idle'],
  knockdown: ['knockdown', 'lose', 'airhit', 'hit', 'idle'],
  lose: ['lose', 'knockdown', 'airhit', 'hit', 'idle'],
  getup: ['getup', 'crouch', 'idle'],
  enter: ['enter', 'jump', 'idle'],
  taunt: ['taunt', 'idle'],
  win: ['win', 'taunt', 'idle'],
  grabbed: ['grabbed', 'hit', 'idle']
};

const LOOPING = new Set(['idle', 'walk', 'walk_forward', 'walk_back', 'run', 'block', 'crouch', 'crouchblock', 'win', 'taunt']);

/** Animation names to try for a move key, most specific first. */
export function moveAnims(key) {
  const names = [key];
  // exSpNeutral -> spNeutral, fHp / bHp / crouchHp -> hp
  const stripped = key.replace(/^ex(?=[A-Z])/, '');
  if (stripped !== key) names.push(stripped[0].toLowerCase() + stripped.slice(1));
  const base = stripped.replace(/^(crouch|f|b)(?=[A-Z])/, '');
  if (base !== stripped) names.push(base[0].toLowerCase() + base.slice(1));
  const lower = base[0].toLowerCase() + base.slice(1);
  if (/(^|[a-z])(lp|hp)$/i.test(lower) || lower === 'lp' || lower === 'hp') names.push('punch');
  else if (/(lk|hk)$/i.test(lower)) names.push('kick');
  else if (lower.startsWith('jump')) names.push('jump_attack');
  else if (lower.startsWith('sp') || lower === 'super' || lower === 'duo' || lower === 'counterStrike') names.push('special');
  names.push('attack', 'idle');
  return names;
}

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export class SpriteLibrary {
  constructor(base = '') {
    this.base = base;
    this.fighters = new Map();
    this.tinted = new WeakMap();
  }

  setBase(base) {
    this.base = base.endsWith('/') ? base : base + '/';
  }

  has(id) {
    return this.fighters.has(id);
  }

  /** Loads every fighter that has a manifest; the rest keep the drawn body. */
  async load(ids) {
    await Promise.all(ids.map((id) => this.loadFighter(id)));
  }

  async loadFighter(id) {
    try {
      const res = await fetch(`${this.base}${id}/manifest.json`);
      if (!res.ok) return;
      const manifest = await res.json();
      const anims = {};
      await Promise.all(
        Object.entries(manifest.animations || {}).map(async ([name, a]) => {
          const urls = Array.from({ length: a.frames }, (_, i) => `${this.base}${id}/${name}_${String(i).padStart(2, '0')}.png`);
          const images = await Promise.all(urls.map(loadImage));
          if (images.length && images.every(Boolean)) anims[name] = { ...a, images };
        })
      );
      if (!anims.idle) return;
      const portrait = manifest.portrait ? await loadImage(`${this.base}${id}/${manifest.portrait}`) : null;
      this.fighters.set(id, { manifest, anims, portrait });
    } catch {
      // no sprites for this fighter
    }
  }

  pick(id, names) {
    const f = this.fighters.get(id);
    for (const name of names) if (f.anims[name]) return name;
    return 'idle';
  }

  /**
   * Which frame a Character shows right now: { id, name, index }.
   * a is the 0..1 progress into the current simulation step.
   */
  snapshot(char, a = 0) {
    const id = char.data.id;
    const f = this.fighters.get(id);
    const t = char.stateTime + a;
    let name;
    let index = 0;

    if ((char.state === 'attack' || char.state === 'throwing') && char.activeMove) {
      const move = char.activeMove;
      name = this.pick(id, moveAnims(char.activeMoveKey));
      const n = f.anims[name].images.length;
      if (char.state === 'throwing') {
        index = Math.min(n - 1, Math.floor((t / move.grab.duration) * n));
      } else {
        const total = move.startup + move.active + move.recovery;
        const hit = f.anims[name].hitFrame ?? clamp(Math.round((n * move.startup) / total), 0, n - 1);
        if (t < move.startup) index = Math.floor((t / move.startup) * hit);
        else if (t < move.startup + move.active) index = hit;
        else index = hit + Math.floor(((t - move.startup - move.active) / move.recovery) * (n - hit));
        index = clamp(index, 0, n - 1);
      }
    } else {
      let names = STATE_ANIMS[char.state] || ['idle'];
      if (char.state === 'hitstun') {
        const zone = char.hitZone || 'mid';
        names = [`hit_${zone}`, 'hit', 'idle'];
      }
      name = this.pick(id, names);
      const anim = f.anims[name];
      const n = anim.images.length;
      const fps = anim.fps || 12;
      if (char.state === 'jump') {
        // from the first frame (rising) to the last (falling) with vertical speed
        index = Math.round(clamp((char.vy + 450) / 900, 0, 1) * (n - 1));
      } else if (char.state === 'hitstun' || char.state === 'blockstun') {
        // the reaction plays out over the whole stun, then holds
        index = Math.min(n - 1, Math.floor((t / Math.max(6, char.stunFrames || 20)) * n * 1.6));
      } else if (anim.loop ?? LOOPING.has(name)) {
        const speed = char.state === 'walk_forward' || char.state === 'walk_back' ? Math.max(0.7, Math.abs(char.vx) / 230) : 1;
        index = Math.floor((t * fps * speed) / 60) % n;
      } else {
        index = Math.min(n - 1, Math.floor((t * fps) / 60));
      }
    }
    return { id, name, index };
  }

  scaleFor(data, anim, image) {
    const m = this.fighters.get(data.id).manifest;
    if (m.scale) return m.scale;
    const stand = m.standHeight || image.height * 0.8;
    return (data.stats.height * 1.08) / stand;
  }

  tint(image, color) {
    let perImage = this.tinted.get(image);
    if (!perImage) this.tinted.set(image, (perImage = new Map()));
    let c = perImage.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = image.width;
      c.height = image.height;
      const g = c.getContext('2d');
      g.drawImage(image, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      perImage.set(color, c);
    }
    return c;
  }

  /** Draws a snapshot with its feet at (x, feetY). */
  drawSnapshot(ctx, data, snap, x, feetY, facing, { flash = false, tint = null, alpha = 1, glow = null, palette = 0 } = {}) {
    const f = this.fighters.get(snap.id);
    const anim = f.anims[snap.name];
    const image = anim.images[snap.index];
    const [ax, ay] = anim.anchor || f.manifest.anchor || [image.width / 2, image.height - 2];
    const scale = this.scaleFor(data, anim, image);
    const flip = f.manifest.faces === 'left' ? -1 : 1;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, feetY);
    ctx.scale(facing * flip * scale, scale);
    // pixel art stays crisp when scaled up instead of turning blurry
    ctx.imageSmoothingEnabled = !f.manifest.pixelArt;
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 22;
    }
    if (palette > 0 && f.manifest.altHue != null && 'filter' in ctx) ctx.filter = `hue-rotate(${f.manifest.altHue}deg)`;
    const flat = tint || (flash ? '#ffffff' : null);
    ctx.drawImage(flat ? this.tint(image, flat) : image, -ax, -ay);
    ctx.restore();
  }

  draw(ctx, char, x, feetY, a, opts) {
    this.drawSnapshot(ctx, char.data, this.snapshot(char, a), x, feetY, char.facing, opts);
  }

  /** Plays one named animation (select screen, viewer): t in frames. */
  drawAnim(ctx, data, names, tFrames, x, feetY, facing, opts = {}) {
    const id = data.id;
    const f = this.fighters.get(id);
    const name = this.pick(id, names);
    const anim = f.anims[name];
    const n = anim.images.length;
    const index = Math.floor((tFrames * (anim.fps || 12)) / 60) % n;
    this.drawSnapshot(ctx, data, { id, name, index }, x, feetY, facing, opts);
  }

  /** Square portrait image: portrait file if any, else a crop around the head. */
  drawPortrait(ctx, data, size, facing = 1) {
    const f = this.fighters.get(data.id);
    if (f.portrait) {
      ctx.save();
      if (facing < 0) {
        ctx.translate(size, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(f.portrait, 0, 0, size, size);
      ctx.restore();
      return;
    }
    const anim = f.anims.idle;
    const image = anim.images[0];
    const [ax, ay] = anim.anchor || f.manifest.anchor || [image.width / 2, image.height - 2];
    const stand = f.manifest.standHeight || image.height * 0.8;
    const crop = stand * 0.5;
    const cx = ax;
    const cy = ay - stand * 0.86;
    ctx.save();
    if (facing < 0) {
      ctx.translate(size, 0);
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = !f.manifest.pixelArt;
    ctx.drawImage(image, cx - crop / 2, cy - crop / 2, crop, crop, 0, 0, size, size);
    ctx.restore();
  }
}

export const sprites = new SpriteLibrary(typeof document !== 'undefined' ? new URL('sprites/', document.baseURI).href : '');
