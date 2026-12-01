import { KeyboardController } from './KeyboardController.js';
import { TouchController } from './TouchController.js';
import { HELD_KEYS, BUTTONS } from '../utils/constants.js';

function mergeOr(a, b) {
  const out = {};
  for (const key of Object.keys(a)) out[key] = Boolean(a[key] || b[key]);
  return out;
}

export class InputManager {
  constructor(settings) {
    this.settings = settings;
    this.keyboard = new KeyboardController();
    this.touch = {};
    this.refreshGameCodes();
  }

  refreshGameCodes() {
    const km = this.settings.keymap;
    this.keyboard.setGameCodes([...Object.values(km.p1), ...Object.values(km.p2)]);
  }

  enableTouch(playerIndices, mode, root, team) {
    this.disableTouch();
    for (const idx of playerIndices) {
      const controller = new TouchController(idx, mode, team);
      controller.mount(root);
      this.touch[idx] = controller;
    }
  }

  disableTouch() {
    for (const idx of Object.keys(this.touch)) this.touch[idx].destroy();
    this.touch = {};
  }

  pollPlayer(playerIndex) {
    const km = playerIndex === 0 ? this.settings.keymap.p1 : this.settings.keymap.p2;
    const kb = this.keyboard;
    const state = {};
    for (const key of HELD_KEYS) state[key] = kb.isHeld(km[key]);
    for (const key of ['up', ...BUTTONS]) state[`${key}Pressed`] = kb.wasPressed(km[key]);
    const touch = this.touch[playerIndex];
    return touch ? mergeOr(state, touch.getState()) : state;
  }

  endStep() {
    this.keyboard.clearJustPressed();
    for (const idx of Object.keys(this.touch)) this.touch[idx].clearJustPressed();
  }

  destroy() {
    this.keyboard.destroy();
    this.disableTouch();
  }
}
