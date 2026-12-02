import { ROSTER, getFighter } from '../characters/roster.js';
import { drawCharacter, drawPortrait } from '../characters/CharacterSprite.js';
import { sprites } from '../characters/sprites/SpriteLibrary.js';
import { lerpPose, easeOut, clamp01 } from '../characters/poses.js';
import { MoveListScreen } from './MoveListScreen.js';

const PREVIEW_W = 300;
const PREVIEW_H = 250;
const SHOWCASE = ['lp', 'hk', 'spNeutral', 'spForward'];

const stars = (n) => '■'.repeat(n) + '<i>' + '■'.repeat(5 - n) + '</i>';

export class CharacterSelect {
  /**
   * sides: [{ label, keys: 'p1'|'p2' }] - who has to choose.
   * With a team, each side picks a lead and then a partner.
   * onDone({ teams: [[ids], ...], team })
   */
  constructor(root, audio, settings, { sides, team = false, allowTeam = false, onDone, onBack }) {
    this.root = root;
    this.audio = audio;
    this.settings = settings;
    this.sides = sides;
    this.team = Boolean(team);
    this.onDone = onDone;
    this.onBack = onBack;
    this.picked = [];
    this.cursor = 0;
    this.time = 0;
    this.done = false;
    this.waiting = false;
    this.moves = null;

    this.el = document.createElement('div');
    this.el.className = 'screen select-screen';
    this.el.innerHTML = `
      <div class="screen-shade"></div>
      <header class="select-head">
        <h2 class="select-title"></h2>
        <div class="mode-toggle ${allowTeam ? '' : 'hidden'}">
          <button data-mode="solo">1 x 1</button>
          <button data-mode="team">DUPLA</button>
        </div>
      </header>
      <div class="select-stage">
        <canvas class="select-preview" width="${PREVIEW_W * 2}" height="${PREVIEW_H * 2}"></canvas>
        <div class="select-info"></div>
      </div>
      <div class="select-grid">
        ${ROSTER.map(
          (f, i) => `
          <button class="select-face" data-index="${i}">
            <canvas width="168" height="168"></canvas>
            <span>${f.name}</span>
          </button>`
        ).join('')}
      </div>
      <div class="select-picks"></div>
      <footer class="screen-footer">
        <button class="btn" data-action="back">VOLTAR</button>
        <button class="btn" data-action="moves">VER GOLPES</button>
      </footer>
      <p class="screen-hint">A / D escolhe · Enter confirma · G mostra os golpes${allowTeam ? ' · T muda 1x1 / dupla' : ''}</p>
    `;
    root.appendChild(this.el);

    this.preview = this.el.querySelector('.select-preview');
    this.faces = [...this.el.querySelectorAll('.select-face')];
    this.faces.forEach((face, i) => {
      drawPortrait(face.querySelector('canvas'), ROSTER[i]);
      face.addEventListener('mouseenter', () => this.focus(i));
      face.addEventListener('focus', () => this.focus(i));
      face.addEventListener('click', () => this.pick(i));
    });
    this.el.querySelector('[data-action="back"]').addEventListener('click', () => this.back());
    this.el.querySelector('[data-action="moves"]').addEventListener('click', () => this.openMoves());
    this.el.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => this.setTeam(b.dataset.mode === 'team')));
    this.allowTeam = allowTeam;

    this.onKey = (e) => {
      if (e.repeat || this.moves) return; // the move list handles its own keys
      const confirm = e.code === 'Enter' || e.code === 'Space';
      // let Enter press whichever other button has the focus
      if (confirm && e.target?.matches?.('button:not(.select-face)')) return;
      const n = ROSTER.length;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.focus((this.cursor + n - 1) % n);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.focus((this.cursor + 1) % n);
      else if (confirm || e.code === 'KeyU') this.pick(this.cursor);
      else if (e.code === 'KeyG') this.openMoves();
      else if (e.code === 'KeyT' && this.allowTeam) this.setTeam(!this.team);
      else if (e.code === 'Escape') this.back();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', this.onKey);

    this.refresh();
  }

  get picksPerSide() {
    return this.team ? 2 : 1;
  }

  get currentSide() {
    return Math.min(this.sides.length - 1, Math.floor(this.picked.length / this.picksPerSide));
  }

  setTeam(team) {
    if (team === this.team || this.waiting) return;
    this.team = team;
    this.picked = [];
    this.done = false;
    this.audio.sfx('select');
    this.refresh();
  }

  openMoves() {
    if (this.moves) return;
    this.audio.sfx('confirm');
    this.moves = new MoveListScreen(this.root, this.audio, this.settings, {
      fighterId: ROSTER[this.cursor].id,
      player: this.sides[this.currentSide].keys,
      overlay: true,
      onBack: () => this.closeMoves()
    });
  }

  closeMoves() {
    this.moves?.destroy();
    this.moves = null;
  }

  /** Online: the pick is locked while the other player chooses. */
  setWaiting() {
    this.waiting = true;
    this.faces.forEach((c) => (c.disabled = true));
    this.el.querySelector('.select-title').textContent = 'AGUARDANDO OPONENTE...';
  }

  focus(i) {
    if (this.cursor === i || this.waiting) return;
    this.cursor = i;
    this.time = 0;
    this.audio.sfx('menu');
    this.refresh();
  }

  pick(i) {
    if (this.done) return;
    const id = ROSTER[i].id;
    // a team can't have the same fighter twice
    const first = this.picked.length - (this.picked.length % this.picksPerSide);
    if (this.picked.slice(first).includes(id)) {
      this.audio.sfx('back');
      return;
    }
    this.cursor = i;
    this.picked.push(id);
    this.audio.sfx('confirm');
    this.refresh();
    if (this.picked.length < this.sides.length * this.picksPerSide) return;
    this.done = true;
    const teams = this.sides.map((_, s) => this.picked.slice(s * this.picksPerSide, (s + 1) * this.picksPerSide));
    this.onDone({ teams, team: this.team });
  }

  back() {
    this.audio.sfx('back');
    if (this.picked.length && !this.waiting) {
      this.done = false;
      this.picked.pop();
      this.refresh();
    } else {
      this.onBack();
    }
  }

  refresh() {
    const fighter = ROSTER[this.cursor];
    const side = this.sides[this.currentSide];
    const role = this.team ? (this.picked.length % 2 === 0 ? ' · TITULAR' : ' · PARCEIRO') : '';
    this.el.querySelector('.select-title').textContent = `${side.label}${role}`;
    this.el.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('is-active', (b.dataset.mode === 'team') === this.team));
    this.faces.forEach((face, i) => {
      face.classList.toggle('is-focused', i === this.cursor);
      face.classList.toggle('is-picked', this.picked.includes(ROSTER[i].id));
    });
    this.el.querySelector('.select-info').innerHTML = `
      <h3 style="color:${fighter.color}">${fighter.name}</h3>
      <p class="select-role">${fighter.title} · ${fighter.difficulty}</p>
      <p class="select-blurb">${fighter.blurb}</p>
      <div class="select-ratings">
        ${Object.entries(fighter.ratings).map(([k, v]) => `<span>${k}</span><b>${stars(v)}</b>`).join('')}
      </div>
      <div class="select-traits">${fighter.traits.map((t) => `<em>${t}</em>`).join('')}</div>
    `;
    this.el.querySelector('.select-picks').innerHTML = this.sides
      .map((s, i) => {
        const ids = this.picked.slice(i * this.picksPerSide, (i + 1) * this.picksPerSide);
        const names = Array.from({ length: this.picksPerSide }, (_, k) => (ids[k] ? getFighter(ids[k]).name : '?'));
        return `<span class="select-pick">${s.label}: <b>${names.join(' + ')}</b></span>`;
      })
      .join('');
    this.draw();
  }

  update(dt) {
    this.time += dt * 60;
    this.draw();
  }

  // the highlighted fighter shows off some moves
  previewPose(fighter) {
    const P = fighter.poses;
    const idle = lerpPose(P.guard, P.breathe, 0.5 - 0.5 * Math.cos(this.time / 11));
    const slot = 56;
    const move = fighter.moves[SHOWCASE[Math.floor(this.time / slot) % SHOWCASE.length]];
    const t = (this.time % slot) - 18;
    if (t < 0) return idle;
    if (t < 8) return lerpPose(P.guard, move.windup, easeOut(t / 8));
    if (t < 12) return lerpPose(move.windup, move.strike, (t - 8) / 4);
    if (t < 26) return move.strike;
    return lerpPose(move.strike, P.guard, clamp01((t - 26) / 12));
  }

  draw() {
    const fighter = ROSTER[this.cursor];
    const ctx = this.preview.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, PREVIEW_W, PREVIEW_H);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(PREVIEW_W / 2, PREVIEW_H - 16, 78, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(PREVIEW_W / 2, PREVIEW_H - 18);
    ctx.scale(1.3, 1.3);
    // a mirror pick gets the alternate colors, as in the fight
    const mirrored = this.picked.length >= 1 && this.sides.length > 1 && this.currentSide === 1 && this.picked.includes(fighter.id);
    if (sprites.has(fighter.id)) {
      sprites.drawAnim(ctx, fighter, ['idle'], this.time, 0, 0, 1, { palette: mirrored ? 1 : 0 });
      return;
    }
    drawCharacter(ctx, 0, 0, 1, this.previewPose(fighter), fighter.look, { palette: mirrored ? 1 : 0, time: this.time * 16 });
  }

  destroy() {
    this.closeMoves();
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }
}
