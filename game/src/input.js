// input.js — keyboard turns only. Arrows / WASD / vi-keys move (bump a
// foe to strike at the quoted price), 1-6 fire the priced actions,
// g takes or swaps gear, ? toggles help, r deals a new seed.

import { movePlayer, performAction, pickupGear } from './combat.js';

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};
const ACTIONS = { 1: 'strike', 2: 'shove', 3: 'throw', 4: 'brace', 5: 'use', 6: 'wait' };

export function bindInput(getState, onChange, onNewSeed) {
  window.addEventListener('keydown', (ev) => {
    const state = getState();
    const key = ev.key;
    if (key === '?') { state.help = !state.help; onChange(); return; }
    if (key === 'r' || key === 'R') { onNewSeed(); return; }
    if (state.help || state.outcome) return;
    if (MOVES[key]) {
      ev.preventDefault();
      movePlayer(state, MOVES[key][0], MOVES[key][1]);
      onChange();
    } else if (ACTIONS[key]) {
      performAction(state, ACTIONS[key]);
      onChange();
    } else if (key === 'g' || key === 'G') {
      pickupGear(state, key === 'G'); // g chooses what to leave, G confirms
      onChange();
    }
  });
}
