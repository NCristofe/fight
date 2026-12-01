import { RAIO } from './fighters/raio.js';
import { TOURO } from './fighters/touro.js';
import { JADE } from './fighters/jade.js';
import { BETO } from './fighters/beto.js';
import { FERA } from './fighters/fera.js';

// To add a fighter: create a file in fighters/ and list it here. The select
// screen, move list, AI, team mode and online all read from this array.
export const ROSTER = [RAIO, TOURO, JADE, BETO, FERA];

export function getFighter(id) {
  return ROSTER.find((f) => f.id === id) || ROSTER[0];
}
