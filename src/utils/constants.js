// Logical resolution the whole game is simulated and drawn at (16:9).
// The Renderer scales this up to fill whatever physical screen is available.
export const LOGICAL_WIDTH = 960;
export const LOGICAL_HEIGHT = 540;

export const GROUND_Y = 448;
export const STAGE_LEFT = 60;
export const STAGE_RIGHT = LOGICAL_WIDTH - 60;

export const FIXED_DT = 1 / 60;

export const ROUND_TIME_SECONDS = 60;
export const ROUNDS_TO_WIN = 2; // best of 3

export const MAX_METER = 100; // super bar
export const DUO_COST = 60; // part of the bar a partner attack spends

// Buttons that matter when pressed. Directions are only ever held.
export const BUTTONS = ['lp', 'hp', 'lk', 'hk', 'special', 'assist', 'tag'];
export const HELD_KEYS = ['left', 'right', 'up', 'down', ...BUTTONS];
export const PRESS_KEYS = ['upPressed', ...BUTTONS.map((b) => `${b}Pressed`)];
export const INPUT_KEYS = [...HELD_KEYS, ...PRESS_KEYS];
export const NO_INPUT = Object.freeze(Object.fromEntries(INPUT_KEYS.map((k) => [k, false])));

export const STORAGE_KEYS = {
  SETTINGS: 'brfighter.settings.v2',
  OLD_SETTINGS: 'brfighter.settings.v1',
  RECORDS: 'brfighter.records.v1'
};
