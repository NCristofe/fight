import { ARENAS } from '../game/arenas.js';
import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../utils/constants.js';

const THUMB_W = 240;
const THUMB_H = 135;

export class StageSelect {
  /** onDone receives an index into ARENAS, or -1 for a random stage. */
  constructor(root, audio, { onDone, onBack }) {
    this.audio = audio;
    this.onDone = onDone;
    this.onBack = onBack;
    this.cursor = 0;
    this.done = false;
    this.time = 0;

    this.el = document.createElement('div');
    this.el.className = 'screen stage-screen';
    this.el.innerHTML = `
      <div class="screen-shade"></div>
      <h2>ESCOLHA O MAPA</h2>
      <div class="stage-grid">
        ${ARENAS.map(
          (a, i) => `
          <button class="stage-card" data-index="${i}">
            <canvas width="${THUMB_W * 2}" height="${THUMB_H * 2}"></canvas>
            <span>${a.name}</span>
          </button>`
        ).join('')}
        <button class="stage-card stage-card--random" data-index="${ARENAS.length}">
          <div class="stage-question">?</div>
          <span>Aleatorio</span>
        </button>
      </div>
      <footer class="screen-footer">
        <button class="btn" data-action="back">VOLTAR</button>
      </footer>
      <p class="screen-hint">Setas ou A / D escolhem · Enter confirma</p>
    `;
    root.appendChild(this.el);

    this.cards = [...this.el.querySelectorAll('.stage-card')];
    this.cards.forEach((card, i) => {
      card.addEventListener('mouseenter', () => this.focus(i));
      card.addEventListener('focus', () => this.focus(i));
      card.addEventListener('click', () => this.pick(i));
    });
    this.el.querySelector('[data-action="back"]').addEventListener('click', () => this.back());

    this.onKey = (e) => {
      if (e.repeat) return;
      const n = this.cards.length;
      const step = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1, ArrowUp: -3, KeyW: -3, ArrowDown: 3, KeyS: 3 }[e.code];
      const confirm = e.code === 'Enter' || e.code === 'Space';
      if (step) this.focus((this.cursor + step + n) % n);
      else if (confirm && !e.target?.matches?.('button:not(.stage-card)')) this.pick(this.cursor);
      else if (e.code === 'Escape') this.back();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', this.onKey);

    this.drawThumbs(800);
    this.refresh();
  }

  drawThumbs(time) {
    ARENAS.forEach((arena, i) => {
      const ctx = this.cards[i].querySelector('canvas').getContext('2d');
      ctx.setTransform((THUMB_W * 2) / LOGICAL_WIDTH, 0, 0, (THUMB_H * 2) / LOGICAL_HEIGHT, 0, 0);
      arena.draw(ctx, time);
    });
  }

  // only the highlighted stage is animated
  update(dt) {
    this.time += dt * 1000;
    const arena = ARENAS[this.cursor];
    if (!arena) return;
    const ctx = this.cards[this.cursor].querySelector('canvas').getContext('2d');
    ctx.setTransform((THUMB_W * 2) / LOGICAL_WIDTH, 0, 0, (THUMB_H * 2) / LOGICAL_HEIGHT, 0, 0);
    arena.draw(ctx, 800 + this.time);
  }

  focus(i) {
    if (this.done || this.cursor === i) return;
    this.cursor = i;
    this.audio.sfx('menu');
    this.refresh();
  }

  refresh() {
    this.cards.forEach((c, i) => c.classList.toggle('is-focused', i === this.cursor));
  }

  pick(i) {
    if (this.done) return;
    this.done = true;
    this.cursor = i;
    this.refresh();
    this.audio.sfx('confirm');
    this.onDone(i < ARENAS.length ? i : -1);
  }

  setWaiting() {
    this.cards.forEach((c) => (c.disabled = true));
    this.el.querySelector('h2').textContent = 'AGUARDANDO OPONENTE...';
  }

  back() {
    this.audio.sfx('back');
    this.onBack();
  }

  destroy() {
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }
}
