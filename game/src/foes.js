// foes.js — the pass's inhabitants and their TELEGRAPHED INTENT.
// Every foe shows exactly what it will do next turn, and on which tile
// the blow will land (highlighted on the map). Step off that tile and
// the blow misses: the telegraph is a promise the game keeps.

import { carries } from './gear.js';

export const FOES = {
  wolf:  { glyph: 'W', name: 'Pass Wolf',  hp: 6,  dmg: 2, note: 'stalks, then bites the marked tile' },
  goat:  { glyph: 'g', name: 'Scree Goat', hp: 5,  dmg: 2, note: 'charges in a straight line' },
  lynx:  { glyph: 'L', name: 'Crag Lynx',  hp: 7,  dmg: 3, note: 'pounces from 2 tiles away' },
  shade: { glyph: 's', name: 'Cold Shade', hp: 5,  dmg: 1, note: 'chills you from 3 tiles; fears salt' },
  beast: { glyph: 'B', name: 'THE PASS BEAST', hp: 13, dmg: 3, note: 'the quest itself, with teeth' },
};

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function foeTileOk(region, x, y, state) {
  const ch = region.grid[y] && region.grid[y][x];
  if (!ch || '#^%O+'.includes(ch)) return false;
  if (state.player.x === x && state.player.y === y) return false;
  return !region.foes.some((f) => f.hp > 0 && f.x === x && f.y === y);
}

function stepToward(state, region, foe, away = false) {
  const p = state.player;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let best = null, bestScore = away ? -Infinity : Infinity;
  for (const [dx, dy] of dirs) {
    const x = foe.x + dx, y = foe.y + dy;
    if (!foeTileOk(region, x, y, state)) continue;
    const score = Math.abs(x - p.x) + Math.abs(y - p.y);
    if (away ? score > bestScore : score < bestScore) { bestScore = score; best = { x, y }; }
  }
  return best;
}

export function computeIntent(state, region, foe) {
  const p = state.player, def = FOES[foe.type];
  if (foe.hp <= 0) return null;
  if (foe.stun > 0)
    return { kind: 'stunned', x: foe.x, y: foe.y, dmg: 0,
      text: `${def.name} is STUNNED (${foe.stun}) — it will do nothing` };
  const d = dist(foe, p);
  const aligned = foe.x === p.x || foe.y === p.y;

  if (foe.type === 'shade') {
    if (carries(state, 'salt') && d <= 3) {
      const step = stepToward(state, region, foe, true);
      return { kind: 'move', ...(step || foe), dmg: 0,
        text: `Cold Shade recoils from your SALT — it will flee` };
    }
    if (d <= 3)
      return { kind: 'chill', x: p.x, y: p.y, dmg: 0,
        text: `Cold Shade will CHILL you: +2 cold (salt would ward it)` };
  }
  if (foe.type === 'goat' && aligned && d >= 2 && d <= 3)
    return { kind: 'charge', x: p.x, y: p.y, dmg: def.dmg,
      text: `Scree Goat will CHARGE the marked tile for ${def.dmg} — step aside!` };
  if (foe.type === 'lynx' && d === 2)
    return { kind: 'pounce', x: p.x, y: p.y, dmg: def.dmg,
      text: `Crag Lynx will POUNCE the marked tile for ${def.dmg}` };
  if (d === 1)
    return { kind: 'strike', x: p.x, y: p.y, dmg: def.dmg,
      text: `${def.name} will STRIKE the marked tile for ${def.dmg} HP` };
  if (d <= 7) {
    const step = stepToward(state, region, foe);
    if (step)
      return { kind: 'move', ...step, dmg: 0,
        text: `${def.name} will prowl to the marked tile` };
  }
  return { kind: 'wait', x: foe.x, y: foe.y, dmg: 0, text: `${def.name} watches, for now` };
}

export function refreshIntents(state) {
  const region = state.regions[state.regionIdx];
  for (const foe of region.foes) foe.intent = computeIntent(state, region, foe);
}

export function nearestFoe(state, maxDist = 99) {
  const region = state.regions[state.regionIdx];
  let best = null, bestD = Infinity;
  for (const foe of region.foes) {
    if (foe.hp <= 0) continue;
    const d = dist(foe, state.player);
    if (d < bestD) { bestD = d; best = foe; }
  }
  return bestD <= maxDist ? { foe: best, dist: bestD } : null;
}

// Execute one foe's telegraphed intent after the player's turn.
// Returns log lines; damage is applied to state.player directly.
export function executeIntent(state, region, foe) {
  const p = state.player, def = FOES[foe.type], it = foe.intent;
  const log = [];
  if (foe.hp <= 0 || !it) return log;
  if (foe.stun > 0) { foe.stun--; log.push(`${def.name} reels, stunned.`); return log; }

  const hitPlayer = (raw, how) => {
    if (p.x !== it.x || p.y !== it.y) {
      log.push(`${def.name} ${how} the marked tile — you are not there. Miss!`);
      return;
    }
    let dmg = raw;
    if (p.braced) { dmg = Math.floor(dmg / 2); log.push('Your brace halves the blow.'); }
    p.hp -= dmg;
    log.push(`${def.name} ${how} you for ${dmg} HP.`);
    state.cause = `killed by a ${def.name} in region ${region.idx + 1}, ${region.name}`;
  };

  if (it.kind === 'strike') hitPlayer(it.dmg, 'strikes');
  else if (it.kind === 'pounce') {
    hitPlayer(it.dmg, 'pounces on');
    const step = stepToward(state, region, foe);
    if (step) { foe.x = step.x; foe.y = step.y; }
  } else if (it.kind === 'charge') {
    const dx = Math.sign(p.x - foe.x), dy = Math.sign(p.y - foe.y);
    hitPlayer(it.dmg, 'charges into');
    // The goat ends its charge beside where it aimed, scree or not.
    let nx = foe.x, ny = foe.y;
    for (let i = 0; i < 3; i++) {
      const tx = nx + dx, ty = ny + dy;
      if (!foeTileOk(region, tx, ty, state)) break;
      nx = tx; ny = ty;
      if (Math.abs(nx - it.x) + Math.abs(ny - it.y) <= 1) break;
    }
    foe.x = nx; foe.y = ny;
    if (region.grid[foe.y][foe.x] === ',') {
      foe.stun = 1;
      log.push('The goat skids in scree (,) and stuns itself!');
    }
  } else if (it.kind === 'chill') {
    if (dist(foe, p) <= 3 && !carries(state, 'salt')) {
      p.cold = Math.min(12, p.cold + 2);
      log.push('The Cold Shade drinks your warmth: +2 cold.');
      state.cause = `frozen by a Cold Shade in region ${region.idx + 1}, ${region.name}`;
    } else log.push('The shade reaches — and finds no warmth to take.');
  } else if (it.kind === 'move') {
    if (foeTileOk(region, it.x, it.y, state)) { foe.x = it.x; foe.y = it.y; }
  }
  return log;
}
