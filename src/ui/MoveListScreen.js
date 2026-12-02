import { keyLabel } from '../utils/keyLabel.js';
import { ROSTER, getFighter } from '../characters/roster.js';
import { MOTION_COMMANDS } from '../controls/motions.js';

// Commands are described relative to a fighter facing right.
const GROUPS = [
  {
    title: 'ESPECIAIS',
    rows: [
      ['spNeutral', (k) => k.special],
      ['spForward', (k) => `→ + ${k.special}`],
      ['spBack', (k) => `← + ${k.special}`],
      ['spDown', (k) => `↓ + ${k.special}`],
      ['exSpNeutral', (k) => `${k.special} + ${k.hp}`],
      ['exSpForward', (k) => `→ + ${k.special} + ${k.hp}`],
      ['exSpBack', (k) => `← + ${k.special} + ${k.hp}`],
      ['exSpDown', (k) => `↓ + ${k.special} + ${k.hp}`],
      ['super', (k) => `${k.special} + ${k.hp}`],
      ['throw', (k) => `${k.lp} + ${k.lk}`]
    ]
  },
  {
    title: 'GOLPES BASICOS',
    rows: [
      ['lp', (k) => k.lp],
      ['hp', (k) => k.hp],
      ['lk', (k) => k.lk],
      ['hk', (k) => k.hk],
      ['fLp', (k) => `→ + ${k.lp}`],
      ['fHp', (k) => `→ + ${k.hp}`],
      ['fLk', (k) => `→ + ${k.lk}`],
      ['fHk', (k) => `→ + ${k.hk}`],
      ['bLp', (k) => `← + ${k.lp}`],
      ['bHp', (k) => `← + ${k.hp}`],
      ['bLk', (k) => `← + ${k.lk}`],
      ['bHk', (k) => `← + ${k.hk}`],
      ['crouchLp', (k) => `↓ + ${k.lp}`],
      ['crouchHp', (k) => `↓ + ${k.hp}`],
      ['crouchLk', (k) => `↓ + ${k.lk}`],
      ['crouchHk', (k) => `↓ + ${k.hk}`],
      ['jumpPunch', () => 'ar + soco'],
      ['jumpKick', () => 'ar + chute']
    ]
  }
];

/** What a move does, read from its data. */
function describe(move) {
  const notes = [];
  if (move.cost) notes.push(`EX: gasta ${move.cost}% da barra`);
  if (move.counter) return notes.concat('janela maior de contragolpe').join(' · ');
  if (move.grab) notes.push('agarrao: ignora defesa');
  if (move.projectile) notes.push(move.projectile.style === 'wave' ? 'onda no chao: pule' : 'projetil');
  if (move.hits > 1 || move.projectile?.hits > 1) notes.push('varios acertos');
  if (move.armor) notes.push('aguenta um golpe');
  if (move.lowProfile) notes.push('passa por baixo');
  if (move.level === 'low') notes.push('baixo: defenda agachado');
  if (move.level === 'overhead' && !move.air) notes.push('fura defesa agachada');
  if (move.launch) notes.push('anti-aereo');
  if (move.knockdown) notes.push('derruba');
  const text = notes.join(' · ');
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}

function commandText(key, command, labels) {
  const motion = MOTION_COMMANDS.find((m) => m.key === key);
  if (!motion) return `<b>${command(labels)}</b>`;
  const button = motion.button === 'punch' ? 'soco' : 'chute';
  return `<b>${command(labels)}</b> <small>ou ${motion.text} + ${button}</small>`;
}

export function labelsFor(keymap) {
  return Object.fromEntries(Object.entries(keymap).map(([k, v]) => [k, keyLabel(v)]));
}

function moveTable(keymap, fighter) {
  const labels = labelsFor(keymap);
  return GROUPS.map(
    (group) => `
    <h4>${group.title}</h4>
    <div class="movelist-table">
      ${group.rows
        .map(
          ([key, command]) => `
        <div class="movelist-row movelist-row--${fighter.moves[key].kind}">
          <span class="movelist-name">${fighter.moves[key].name}</span>
          <span class="movelist-keys">${commandText(key, command, labels)}</span>
          <span class="movelist-desc">${describe(fighter.moves[key])}</span>
        </div>`
        )
        .join('')}
    </div>`
  ).join('');
}

// picture of the keys, as they sit on the keyboard
function controlsDiagram(keymap) {
  const k = labelsFor(keymap);
  const cap = (key, label, extra = '') => `<span class="keycap ${extra}"><b>${key}</b><small>${label}</small></span>`;
  return `
    <div class="keys">
      <div class="keys-block">
        <div class="keys-row">${cap(k.up, 'pular')}</div>
        <div class="keys-row">${cap(k.left, 'andar')}${cap(k.down, 'agachar')}${cap(k.right, 'andar')}</div>
      </div>
      <div class="keys-block">
        <div class="keys-row">${cap(k.lp, 'soco', 'is-punch')}${cap(k.hp, 'soco forte', 'is-punch')}${cap(k.special, 'especial', 'is-special')}${cap(k.tag, 'trocar', 'is-team')}</div>
        <div class="keys-row">${cap(k.lk, 'chute', 'is-kick')}${cap(k.hk, 'chute forte', 'is-kick')}${cap(k.assist, 'parceiro', 'is-team')}</div>
      </div>
    </div>
  `;
}

/**
 * Move reference, opened from the main menu, the character select or the pause
 * menu (overlay: true).
 */
export class MoveListScreen {
  constructor(root, audio, settings, { fighterId = ROSTER[0].id, player = 'p1', overlay = false, onBack }) {
    this.audio = audio;
    this.settings = settings;
    this.fighterId = fighterId;
    this.player = player;
    this.onBack = onBack;

    this.el = document.createElement('div');
    this.el.className = `screen movelist-screen${overlay ? ' is-overlay' : ''}`;
    this.el.innerHTML = `
      <div class="screen-shade"></div>
      <h2>GOLPES</h2>
      <div class="movelist-tabs">
        ${ROSTER.map((f) => `<button data-fighter="${f.id}">${f.name}</button>`).join('')}
        <span></span>
        <button data-player="p1">TECLAS J1</button>
        <button data-player="p2">TECLAS J2</button>
      </div>
      <div class="movelist-controls"></div>
      <div class="movelist-body">
        <div class="panel movelist-moves"></div>
        <div class="panel movelist-rules"></div>
      </div>
      <footer class="screen-footer">
        <button class="btn" data-action="back">VOLTAR</button>
      </footer>
    `;
    root.appendChild(this.el);

    this.el.querySelectorAll('[data-fighter]').forEach((b) => b.addEventListener('click', () => this.show(b.dataset.fighter, this.player)));
    this.el.querySelectorAll('[data-player]').forEach((b) => b.addEventListener('click', () => this.show(this.fighterId, b.dataset.player)));
    const back = this.el.querySelector('[data-action="back"]');
    back.addEventListener('click', () => this.close());

    this.onKey = (e) => {
      const step = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0;
      if (e.code === 'Escape') {
        e.preventDefault();
        this.close();
      } else if (step) {
        const i = ROSTER.findIndex((f) => f.id === this.fighterId);
        this.show(ROSTER[(i + step + ROSTER.length) % ROSTER.length].id, this.player);
      }
    };
    window.addEventListener('keydown', this.onKey);

    this.render();
    back.focus({ preventScroll: true });
  }

  show(fighterId, player) {
    this.audio.sfx('menu');
    this.fighterId = fighterId;
    this.player = player;
    this.render();
  }

  close() {
    this.audio.sfx('back');
    this.onBack();
  }

  render() {
    const fighter = getFighter(this.fighterId);
    const keymap = this.settings.keymap[this.player];
    const k = labelsFor(keymap);
    this.el.querySelectorAll('[data-fighter]').forEach((b) => b.classList.toggle('is-active', b.dataset.fighter === fighter.id));
    this.el.querySelectorAll('[data-player]').forEach((b) => b.classList.toggle('is-active', b.dataset.player === this.player));
    this.el.querySelector('.movelist-controls').innerHTML = controlsDiagram(keymap);
    this.el.querySelector('.movelist-moves').innerHTML = `
      <h3 style="color:${fighter.color}">${fighter.name.toUpperCase()} · ${fighter.title.toUpperCase()}</h3>
      ${moveTable(keymap, fighter)}
    `;
    this.el.querySelector('.movelist-rules').innerHTML = `
      <h3>COMO LUTAR</h3>
      <p><strong>Defender:</strong> segure para <em>tras</em>. Golpes baixos: tras + baixo.</p>
      <p><strong>Combos:</strong> acertou, aperte o proximo: soco → soco forte → especial.</p>
      <p><strong>Correr:</strong> dois toques para o lado.</p>
      <p><strong>Super:</strong> barra cheia, ${k.special} + ${k.hp}.</p>
      <p><strong>Dupla:</strong> ${k.assist} chama o parceiro, ${k.tag} troca de lutador, ${k.assist} + ${k.special} faz o ataque conjunto (60% da barra).</p>
      <p><strong>Direcoes:</strong> as setas valem olhando para a direita; do outro lado, inverta.</p>
    `;
  }

  destroy() {
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }
}
