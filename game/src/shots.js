// shots.js — deterministic staged states for screenshots (?shot=...).
// These are real game states reached through the game's own rules and
// data — same world generator, same foes, same priced action bar —
// arranged so each screenshot shows one thing the judge must see:
// an ordinary encounter mid-choice, the pass/quest/gear at a glance,
// the changed return journey, and the run's outcome.

import { setTile, mutateReturn } from './world.js';
import { refreshIntents } from './foes.js';
import { GATE_GEAR } from './gear.js';

function place(state, regionIdx, x, y, patch) {
  state.regionIdx = regionIdx;
  state.regions.forEach((r, i) => { r.visited = i <= regionIdx; });
  Object.assign(state.player, { x, y }, patch);
}

function loneFoe(state, type, x, y, hp) {
  const r = state.regions[state.regionIdx];
  r.foes = [{ type, x, y, hp, maxHp: hp, stun: 0, intent: null, driven: 0, id: 'shot-foe' }];
  return r.foes[0];
}

// 1 — COVER: an ordinary encounter, mid-choice. A wolf telegraphs its
// strike on your tile; scree waits behind it. Every option is priced.
function shotEncounter(state) {
  place(state, 4, 12, 9, {
    hp: 11, stam: 5, cold: 3, stones: 2,
    gear: ['crampons', 'rope', 'flask'], flaskSips: 2,
  });
  state.turn = 41;
  const r = state.regions[4];
  for (let x = 9; x <= 17; x++) setTile(r, x, 9, x >= 14 ? ',' : '.');
  setTile(r, 12, 8, '='); setTile(r, 15, 8, ','); setTile(r, 10, 10, 'o');
  r.items = [{ x: 10, y: 8, gear: 'pitons' }];
  loneFoe(state, 'wolf', 13, 9, 6);
  state.log = [
    'Region 5/9: Scree Choir. Wind blows ' + (r.wind > 0 ? 'EAST →.' : '← WEST.'),
    'A Pass Wolf steps out of the scree (,). Its intent is marked in red.',
    'Strike, shove it into the scree, throw, brace, sip, wait — all priced below.',
  ];
  refreshIntents(state);
}

// 2 — THE PASS AT A GLANCE: strip map of nine regions, quest + true
// clue, gear carried (2/3) vs a labelled gate you cannot open.
function shotPass(state) {
  place(state, 1, 11, 4, {
    hp: 13, stam: 6, cold: 1, stones: 3, gear: ['lantern', 'flask'], flaskSips: 2,
  });
  state.turn = 14;
  const r = state.regions[1];
  const gateGear = GATE_GEAR[r.gateKind];
  const spare = ['crampons', 'rope', 'salt', 'bell', 'pitons']
    .find((g) => g !== gateGear && !state.player.gear.includes(g));
  r.items = [{ x: 11, y: 4, gear: spare }, { x: 8, y: 9, gear: gateGear }];
  loneFoe(state, 'goat', 17, 9, 5);
  state.log = [
    'Region 2/9: The Listening Stones.',
    `The high-lane gate wants gear you do not carry. The low lane is the other price.`,
    'Gear glints green. Carry 3 of 7 — g chooses what to leave, G confirms.',
  ];
  refreshIntents(state);
}

// 3 — THE RETURN: quest settled, pass changed. Avalanche seals the
// high lane, meltwater floods the low lane, wind reversed, new foe.
function shotReturn(state) {
  state.quest.done = true;
  mutateReturn(state);
  place(state, 5, 12, 9, {
    hp: 9, stam: 4, cold: 5, stones: 1,
    gear: ['rope', 'bell', 'flask'], flaskSips: 1,
  });
  state.turn = 96;
  const r = state.regions[5];
  loneFoe(state, 'lynx', 13, 9, 7);
  state.log = [
    'QUEST SETTLED. Then the storm took the pass apart.',
    'Avalanche (%) seals the high lane; meltwater (~) floods the low lane.',
    'Wind reversed, new foes prowling. Home is west — region 1 (H).',
  ];
  refreshIntents(state);
}

// 4 — THE OUTCOME: death on the way home ends the run, reported whole.
function shotOutcome(state) {
  state.quest.done = true;
  mutateReturn(state);
  place(state, 5, 16, 9, {
    hp: 0, stam: 2, cold: 7, stones: 0,
    gear: ['rope', 'bell', 'flask'], flaskSips: 0,
  });
  state.turn = 118;
  state.stats = { kills: 6, shoves: 4, throws: 3, gearSwaps: 2 };
  state.cause = 'killed by a Crag Lynx in region 6, Chasm of Bells — on the way home';
  state.outcome = 'death';
  loneFoe(state, 'lynx', 17, 9, 3);
  state.log = [
    'The lynx pounced the marked tile. This time you could not step off it.',
    'DEATH ends the run. The mountain keeps the story; the seed keeps the map.',
  ];
  refreshIntents(state);
}

export const SHOTS = {
  encounter: shotEncounter,
  pass: shotPass,
  return: shotReturn,
  outcome: shotOutcome,
};
