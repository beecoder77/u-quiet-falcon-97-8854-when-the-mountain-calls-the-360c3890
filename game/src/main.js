// main.js — wires the pass together: seed from ?seed= (or a fresh one),
// optional staged screenshot state from ?shot=, keyboard turns, render.

import { newGame } from './world.js';
import { refreshIntents } from './foes.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { SHOTS } from './shots.js';
import { randomSeedText } from './rng.js';

const params = new URLSearchParams(location.search);
let state = newGame(params.get('seed') || randomSeedText());
const shot = params.get('shot');
if (shot && SHOTS[shot]) SHOTS[shot](state);
refreshIntents(state);
render(state);

bindInput(
  () => state,
  () => render(state),
  () => {
    state = newGame(randomSeedText());
    refreshIntents(state);
    render(state);
  },
);
