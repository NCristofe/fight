import { STAGE_LEFT, STAGE_RIGHT } from '../utils/constants.js';

export function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const NO_PUSH = new Set(['grabbed', 'throwing', 'knockdown', 'getup', 'lose']);

/** Keeps the two fighters from standing on top of each other. */
export function separateFighters(p1, p2) {
  if (NO_PUSH.has(p1.state) || NO_PUSH.has(p2.state)) return;
  // a high enough jump crosses over the opponent
  if (Math.abs(p1.y - p2.y) > 85) return;
  const minGap = (p1.data.stats.width + p2.data.stats.width) / 2;
  const dx = p2.x - p1.x;
  const dist = Math.abs(dx);
  if (dist >= minGap) return;
  const dir = dx > 0 ? 1 : dx < 0 ? -1 : p1.facing;
  const overlap = (minGap - dist) / 2;
  p1.x = clampStage(p1.x - dir * overlap);
  p2.x = clampStage(p2.x + dir * overlap);
  // if one is pinned to the wall, the other takes the whole correction
  const rest = minGap - Math.abs(p2.x - p1.x);
  if (rest > 0.5) {
    if (p1.x <= STAGE_LEFT || p1.x >= STAGE_RIGHT) p2.x = clampStage(p2.x + dir * rest);
    else p1.x = clampStage(p1.x - dir * rest);
  }
}

function clampStage(x) {
  return Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, x));
}
