// On-screen controls for one player, exposing the same held/pressed shape as
// the keyboard so InputManager can merge both.
import { HELD_KEYS, BUTTONS } from '../utils/constants.js';

export class TouchController {
  constructor(playerIndex, mode = 'single', team = false) {
    this.playerIndex = playerIndex;
    this.team = team;
    this.held = new Set();
    this.justPressed = new Set();
    this.container = document.createElement('div');
    this.container.className = `touch-controls touch-controls--${mode} touch-controls--p${playerIndex + 1}`;
    this.build();
  }

  addButton(action, label, groupEl) {
    const btn = document.createElement('button');
    btn.className = `touch-btn touch-btn--${action}`;
    btn.textContent = label;

    const press = (e) => {
      e.preventDefault();
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        /* ignore capture errors on unsupported browsers */
      }
      if (!this.held.has(action)) this.justPressed.add(action);
      this.held.add(action);
      btn.classList.add('is-active');
    };
    const release = (e) => {
      e.preventDefault();
      this.held.delete(action);
      btn.classList.remove('is-active');
    };

    btn.addEventListener('pointerdown', press, { passive: false });
    btn.addEventListener('pointerup', release, { passive: false });
    btn.addEventListener('pointercancel', release, { passive: false });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    groupEl.appendChild(btn);
  }

  build() {
    const move = document.createElement('div');
    move.className = 'touch-group touch-group--move';
    this.addButton('up', '▲', move);
    this.addButton('left', '◀', move);
    this.addButton('down', '▼', move);
    this.addButton('right', '▶', move);

    const actions = document.createElement('div');
    actions.className = 'touch-group touch-group--action';
    this.addButton('lp', 'SOCO', actions);
    this.addButton('hp', 'SOCO+', actions);
    this.addButton('special', 'ESPEC.', actions);
    this.addButton('lk', 'CHUTE', actions);
    this.addButton('hk', 'CHUTE+', actions);
    if (this.team) {
      this.addButton('assist', 'AJUDA', actions);
      this.addButton('tag', 'TROCA', actions);
    }

    this.container.appendChild(move);
    this.container.appendChild(actions);
  }

  mount(root) {
    root.appendChild(this.container);
  }

  getState() {
    const state = {};
    for (const key of HELD_KEYS) state[key] = this.held.has(key);
    for (const key of ['up', ...BUTTONS]) state[`${key}Pressed`] = this.justPressed.has(key);
    return state;
  }

  clearJustPressed() {
    this.justPressed.clear();
  }

  destroy() {
    this.container.remove();
  }
}
