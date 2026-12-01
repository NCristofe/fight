import { STORAGE_KEYS } from './constants.js';

// Player 1 uses the usual PC fighting-game layout: WASD plus a block of
// buttons under the right hand. Player 2 uses the arrows and the number pad.
const DEFAULT_SETTINGS = {
  musicVolume: 0.6,
  sfxVolume: 0.8,
  difficulty: 'normal',
  showHints: true,
  keymap: {
    p1: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', lp: 'KeyU', hp: 'KeyI', lk: 'KeyJ', hk: 'KeyK', special: 'KeyO', assist: 'KeyL', tag: 'KeyP' },
    p2: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', lp: 'Numpad4', hp: 'Numpad5', lk: 'Numpad1', hk: 'Numpad2', special: 'Numpad6', assist: 'Numpad3', tag: 'NumpadAdd' }
  },
  controlMode: 'auto' // 'auto' | 'keyboard' | 'touch'
};

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const Storage = {
  loadSettings() {
    let stored = safeParse(read(STORAGE_KEYS.SETTINGS), null);
    if (!stored) {
      // keep volumes and difficulty from the old version, but not its keys
      const { keymap, ...old } = safeParse(read(STORAGE_KEYS.OLD_SETTINGS), {});
      stored = old;
    }
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      keymap: {
        p1: { ...DEFAULT_SETTINGS.keymap.p1, ...stored.keymap?.p1 },
        p2: { ...DEFAULT_SETTINGS.keymap.p2, ...stored.keymap?.p2 }
      }
    };
  },
  saveSettings(settings) {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      /* storage unavailable (private mode, quota) - ignore, settings stay in-memory */
    }
  },
  loadRecords() {
    return safeParse(read(STORAGE_KEYS.RECORDS), { wins: {}, matches: 0 });
  },
  saveRecords(records) {
    try {
      localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(records));
    } catch {
      /* ignore */
    }
  }
};

export { DEFAULT_SETTINGS };
