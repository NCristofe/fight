import { Game } from './game/Game.js';

window.addEventListener('DOMContentLoaded', () => {
  window.__brFighter = new Game();
});

// Offline support / installability. Skipped in dev so cached modules never
// shadow hot-reloaded code.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
