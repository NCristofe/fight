import { ROUNDS_TO_WIN, MAX_METER, DUO_COST } from '../utils/constants.js';
import { getFighter } from '../characters/roster.js';
import { drawPortrait } from '../characters/CharacterSprite.js';
import { ASSIST_COOLDOWN, SWAP_COOLDOWN } from '../game/TeamSystem.js';
import { MoveListScreen, labelsFor } from './MoveListScreen.js';

const side = (n) => `
  <div class="hud-player hud-player--p${n}">
    <canvas class="hud-portrait" width="128" height="128"></canvas>
    <div class="hud-bars">
      <div class="health-bar"><div class="health-lag"></div><div class="health-fill"></div></div>
      <div class="hud-line">
        <span class="hud-name"></span>
        <span class="round-pips">${'<i></i>'.repeat(ROUNDS_TO_WIN)}</span>
      </div>
      <div class="hud-partner hidden">
        <canvas width="64" height="64"></canvas>
        <div>
          <span class="hud-partner-name"></span>
          <div class="cooldown"><div></div></div>
        </div>
      </div>
      <div class="hud-fury">FURIA!</div>
    </div>
  </div>`;

const meter = (n) => `
  <div class="super super--p${n}">
    <div class="super-bar"><div class="super-fill"></div><span class="super-mark hidden" style="--at:${(DUO_COST / MAX_METER) * 100}%"></span></div>
    <span class="super-label">SUPER</span>
  </div>`;

export class FightHUD {
  constructor(root, fight, callbacks) {
    this.root = root;
    this.fight = fight;
    this.callbacks = callbacks;
    this.paused = false;
    this.matchEndShown = false;
    this.moves = null;
    this.shown = [{}, {}];

    const online = Boolean(fight.online);
    const keys = labelsFor(callbacks.settings.keymap.p1);
    const team = Boolean(fight.team);

    this.el = document.createElement('div');
    this.el.className = 'fight-hud';
    this.el.innerHTML = `
      <div class="hud-top">
        ${side(1)}
        <div class="hud-center">
          <div class="hud-timer">60</div>
          <button class="hud-pause-btn" aria-label="Pausar">II</button>
        </div>
        ${side(2)}
      </div>
      <div class="hud-combo hud-combo--p1"></div>
      <div class="hud-combo hud-combo--p2"></div>
      <div class="hud-banner"></div>
      <div class="hud-super"></div>
      <div class="hud-training ${fight.isTraining ? '' : 'hidden'}"></div>
      <div class="hud-bottom">
        ${meter(1)}
        <div class="hud-hints ${callbacks.showHints ? '' : 'hidden'}">
          <span><b>${keys.lp} ${keys.hp}</b> socos</span>
          <span><b>${keys.lk} ${keys.hk}</b> chutes</span>
          <span><b>${keys.special}</b> especial</span>
          <span><b>tras</b> defende</span>
          ${team ? `<span><b>${keys.assist}</b> parceiro</span><span><b>${keys.tag}</b> troca</span>` : ''}
        </div>
        ${meter(2)}
      </div>
      <div class="intro hidden">
        <div class="intro-band intro-band--top"></div>
        <div class="intro-band intro-band--bottom"></div>
        <div class="intro-card"></div>
        <div class="intro-vs hidden"></div>
        <p class="intro-skip">Aperte um golpe ou toque para pular</p>
      </div>
      <div class="hud-pause-overlay hidden">
        <div class="pause-box">
          <h2>${online ? 'MENU' : 'PAUSADO'}</h2>
          <button class="btn" data-action="resume">CONTINUAR</button>
          <button class="btn" data-action="moves">GOLPES</button>
          ${online ? '' : '<button class="btn" data-action="restart">REINICIAR LUTA</button>'}
          <button class="btn" data-action="menu">MENU PRINCIPAL</button>
        </div>
      </div>
      <div class="hud-matchend hidden">
        <div class="matchend-box">
          <h2 class="matchend-title"></h2>
          <button class="btn" data-action="rematch">REVANCHE</button>
          <button class="btn" data-action="menu">MENU PRINCIPAL</button>
        </div>
      </div>
    `;
    root.appendChild(this.el);
    if (team) this.el.querySelectorAll('.hud-partner, .super-mark').forEach((el) => el.classList.remove('hidden'));

    this.el.querySelector('.hud-pause-btn').addEventListener('click', () => this.togglePause());
    this.el.querySelectorAll('.hud-pause-overlay button').forEach((btn) => {
      btn.addEventListener('click', () => this.handlePauseAction(btn.dataset.action));
    });
    this.el.querySelectorAll('.hud-matchend button').forEach((btn) => {
      btn.addEventListener('click', () => this.handleMatchEndAction(btn.dataset.action));
    });
    this.el.querySelector('.intro').addEventListener('pointerdown', () => callbacks.onSkipIntro());

    this.onKey = (e) => {
      // while the move list is open, Escape only closes the list
      if (e.code === 'Escape' && !this.moves) this.togglePause();
    };
    window.addEventListener('keydown', this.onKey);
    this.refresh();
  }

  togglePause() {
    this.setPaused(!this.paused);
  }

  setPaused(paused) {
    this.paused = paused;
    this.el.querySelector('.hud-pause-overlay').classList.toggle('hidden', !paused);
    this.callbacks.onPauseToggle?.(paused);
  }

  handlePauseAction(action) {
    if (action === 'resume') this.setPaused(false);
    else if (action === 'restart') this.callbacks.onRestart?.();
    else if (action === 'menu') this.callbacks.onMenu?.();
    else if (action === 'moves') {
      const guest = this.fight.online === 'guest';
      this.moves = new MoveListScreen(this.root, this.callbacks.audio, this.callbacks.settings, {
        fighterId: (guest ? this.fight.p2 : this.fight.p1).data.id,
        overlay: true,
        onBack: () => this.closeMoves()
      });
    }
  }

  closeMoves() {
    // closing happens inside the Escape key event; wait for it to finish
    const moves = this.moves;
    moves?.destroy();
    setTimeout(() => {
      if (this.moves === moves) this.moves = null;
    });
  }

  handleMatchEndAction(action) {
    if (action === 'rematch') this.callbacks.onRematch?.();
    else if (action === 'menu') this.callbacks.onMenu?.();
  }

  /** Cutscene overlay: 0/1 introduce a fighter, 2 is the VS card, -1 hides. */
  showIntro(step) {
    const intro = this.el.querySelector('.intro');
    intro.classList.toggle('hidden', step < 0);
    this.el.classList.toggle('is-intro', step >= 0);
    if (step < 0) return;
    const { p1, p2 } = this.fight;
    const card = this.el.querySelector('.intro-card');
    const vs = this.el.querySelector('.intro-vs');
    card.classList.toggle('hidden', step === 2);
    vs.classList.toggle('hidden', step !== 2);
    if (step === 2) {
      vs.innerHTML = `<span style="color:${p1.data.color}">${p1.data.name}</span><b>VS</b><span style="color:${p2.data.color}">${p2.data.name}</span>`;
      return;
    }
    const fighter = step === 0 ? p1 : p2;
    card.className = `intro-card intro-card--p${step + 1}`;
    // restart the slide-in animation
    void card.offsetWidth;
    card.classList.add('is-in');
    card.innerHTML = `
      <h3 style="color:${fighter.data.color}">${fighter.data.name}</h3>
      <p class="intro-title">${fighter.data.title}</p>
      <p class="intro-line">“${fighter.data.intro.line}”</p>
    `;
  }

  /** Flashes the name of a super move. */
  announce(text) {
    const el = this.el.querySelector('.hud-super');
    el.textContent = text.toUpperCase();
    el.classList.add('is-visible');
    clearTimeout(this.superTimer);
    this.superTimer = setTimeout(() => el.classList.remove('is-visible'), 900);
  }

  refresh() {
    const { p1, p2, round, team } = this.fight;
    this.el.querySelector('.hud-timer').textContent = round.infiniteTime ? '∞' : Math.ceil(round.timeLeft);
    [p1, p2].forEach((fighter, i) => this.refreshSide(fighter, i, team));

    const banner = this.el.querySelector('.hud-banner');
    if (round.message && round.phase !== 'matchend' && this.fight.intro.done) {
      banner.textContent = round.message;
      banner.classList.add('is-visible');
    } else {
      banner.classList.remove('is-visible');
    }

    if (this.fight.isTraining && p1.activeMove) {
      this.el.querySelector('.hud-training').textContent = p1.activeMove.name;
    }

    if (round.phase === 'matchend' && !this.matchEndShown && round.matchWinner) {
      this.matchEndShown = true;
      this.el.querySelector('.hud-matchend').classList.remove('hidden');
      this.el.querySelector('.matchend-title').textContent = `${round.matchWinner.label.toUpperCase()} VENCEU!`;
    }
  }

  refreshSide(fighter, i, team) {
    const root = this.el.querySelector(`.hud-player--p${i + 1}`);
    const shown = this.shown[i];
    const percent = Math.max(0, (fighter.health / fighter.maxHealth) * 100);

    // portraits are only redrawn when who is fighting changes
    const key = `${fighter.data.id}:${fighter.palette}`;
    if (shown.key !== key) {
      shown.key = key;
      drawPortrait(root.querySelector('.hud-portrait'), fighter.data, { palette: fighter.palette, facing: i === 0 ? 1 : -1 });
      root.querySelector('.hud-name').textContent = fighter.label;
    }
    root.querySelector('.health-fill').style.width = `${percent}%`;
    root.querySelector('.health-lag').style.width = `${percent}%`;
    root.querySelector('.health-bar').classList.toggle('is-low', percent < 25);
    root.querySelector('.hud-fury').classList.toggle('is-visible', fighter.isFurious());
    root.querySelectorAll('.round-pips i').forEach((pip, n) => pip.classList.toggle('won', n < fighter.roundsWon));

    const bar = this.el.querySelector(`.super--p${i + 1}`);
    bar.querySelector('.super-fill').style.width = `${(fighter.meter / MAX_METER) * 100}%`;
    bar.classList.toggle('is-full', fighter.meter >= MAX_METER);
    bar.classList.toggle('is-duo', Boolean(team) && fighter.meter >= DUO_COST);
    bar.querySelector('.super-label').textContent = fighter.meter >= MAX_METER ? 'SUPER PRONTO!' : team && fighter.meter >= DUO_COST ? 'DUPLA PRONTA' : 'SUPER';
    this.refreshCombo(i, fighter);

    if (!team) return;
    const mine = team.sides[i];
    const partner = root.querySelector('.hud-partner');
    if (shown.partner !== mine.partner) {
      shown.partner = mine.partner;
      const data = getFighter(mine.partner);
      drawPortrait(partner.querySelector('canvas'), data, { facing: i === 0 ? 1 : -1 });
      partner.querySelector('.hud-partner-name').textContent = data.name;
    }
    const wait = mine.assistCooldown / ASSIST_COOLDOWN;
    partner.querySelector('.cooldown div').style.width = `${(1 - wait) * 100}%`;
    partner.classList.toggle('is-ready', mine.assistCooldown === 0);
    partner.classList.toggle('is-locked', mine.swapCooldown > SWAP_COOLDOWN * 0.05);
  }

  refreshCombo(i, fighter) {
    const el = this.el.querySelector(`.hud-combo--p${i + 1}`);
    if (fighter.comboCount > 1 && fighter.comboTimer > 0) {
      el.innerHTML = `<b>${fighter.comboCount}</b> HITS <small>${Math.round(fighter.comboDamage)} de dano</small>`;
      el.classList.add('is-visible');
    } else {
      el.classList.remove('is-visible');
    }
  }

  destroy() {
    clearTimeout(this.superTimer);
    this.moves?.destroy();
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }
}
