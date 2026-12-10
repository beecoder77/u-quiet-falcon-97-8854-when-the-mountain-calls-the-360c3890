// combat.js — EVERY STEP IS PRICED. Before you commit to anything, the
// action bar quotes its full cost in HP, stamina, cold and stones, and
// what the foe's telegraphed intent will do in reply. Terrain is a
// weapon: shove a foe into scree, ice, meltwater or a chasm and the
// mountain does the damage for you — if you priced the shove first.

import { GEAR, GATE_LABEL, carries } from './gear.js';
import { FOES, executeIntent, nearestFoe, refreshIntents } from './foes.js';
import { tileAt, setTile, playerPassable, mutateReturn } from './world.js';

export function region(state) { return state.regions[state.regionIdx]; }

function log(state, line) {
  state.log.push(line);
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

export function strikeDamage(state) { return carries(state, 'pitons') ? 4 : 3; }

function behindTile(state, foe) {
  const p = state.player;
  const dx = Math.sign(foe.x - p.x), dy = Math.sign(foe.y - p.y);
  return { x: foe.x + dx, y: foe.y + dy, dx, dy };
}

function shoveOutcome(state, foe) {
  const r = region(state), b = behindTile(state, foe);
  const ch = tileAt(r, b.x, b.y);
  const occupant = foeAt(state, b.x, b.y);
  if (occupant && occupant !== foe)
    return { text: `into the ${FOES[occupant.type].name} behind it: crash, 2 dmg, stunned 1`, kind: 'rock' };
  if (ch === ',') return { text: 'into SCREE (,): stunned 2 turns, no counter', kind: 'scree' };
  if (ch === '=') return { text: 'onto ICE (=): slides and falls, stunned 1', kind: 'ice' };
  if (ch === '~') return { text: 'into MELTWATER (~): 3 dmg, stunned 1', kind: 'water' };
  if (ch === 'O') return { text: 'into the CHASM (O): it falls. Gone.', kind: 'chasm' };
  if ('#^%+><H!&'.includes(ch)) return { text: 'into ROCK: 2 dmg, stunned 1', kind: 'rock' };
  return { text: 'back 1 tile: its telegraphed blow now misses', kind: 'push' };
}

// Everything that will land on you if you stay on this tile — EVERY
// foe's telegraphed hit, plus shade chill (+2 cold, no HP). The bar
// must quote the whole reply, not just the nearest foe's share.
function incoming(state, excludeFoe = null) {
  const p = state.player, r = region(state);
  let hp = 0, bracedHp = 0, chill = 0, sources = 0;
  for (const foe of r.foes) {
    if (foe.hp <= 0 || foe === excludeFoe || !foe.intent) continue;
    const it = foe.intent;
    if (it.dmg > 0 && it.x === p.x && it.y === p.y) {
      hp += it.dmg; bracedHp += Math.floor(it.dmg / 2); sources++;
    } else if (it.kind === 'chill' && !carries(state, 'salt') &&
        Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y) <= 3) {
      chill += 2; sources++;
    }
  }
  return { hp, bracedHp, chill, sources };
}

function replyText(inc) {
  const parts = [];
  if (inc.hp > 0)
    parts.push(inc.sources > 1 && inc.chill === 0
      ? `telegraphed hits land: -${inc.hp} HP total`
      : `its telegraphed hit lands: -${inc.hp} HP`);
  if (inc.chill > 0) parts.push(`shade chill lands: +${inc.chill} cold`);
  return parts.length ? parts.join(' · ') : 'no hit telegraphed on you';
}

// A thrown stone needs a clear line: rock, peaks, avalanche and gates
// block it. Target = nearest foe within 4 tiles you can actually see.
function lineClear(state, foe) {
  const p = state.player, r = region(state);
  let x = p.x, y = p.y;
  const dx = Math.abs(foe.x - x), dy = Math.abs(foe.y - y);
  const sx = Math.sign(foe.x - x), sy = Math.sign(foe.y - y);
  let err = dx - dy, guard = 0;
  while ((x !== foe.x || y !== foe.y) && guard++ < 12) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === foe.x && y === foe.y) break;
    if ('#^%+'.includes(tileAt(r, x, y))) return false;
  }
  return true;
}

function throwTarget(state) {
  const p = state.player, r = region(state);
  let best = null, bestD = Infinity;
  for (const foe of r.foes) {
    if (foe.hp <= 0) continue;
    const d = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (d <= 4 && d < bestD && lineClear(state, foe)) { best = foe; bestD = d; }
  }
  return best ? { foe: best, dist: bestD } : null;
}

function useGearPlan(state) {
  const p = state.player, r = region(state);
  const near = nearestFoe(state, 3);
  const idolNear = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .some(([dx, dy]) => tileAt(r, p.x + dx, p.y + dy) === '&');
  if (idolNear && carries(state, 'salt'))
    return { ok: true, label: 'USE SALT on the idol', price: 'breaks the curse clean · no cold paid', run: 'salt-idol' };
  if (near && carries(state, 'bell') && (near.foe.type === 'beast' || near.foe.type === 'wolf'))
    return { ok: true, label: 'RING THE BELL',
      price: near.foe.type === 'beast'
        ? `drives the Beast back (${near.foe.driven}/2 rings) · it loses its turn`
        : 'the wolf cowers: stunned 2 · costs your turn', run: 'bell' };
  if (near && carries(state, 'salt') && near.foe.type === 'shade')
    return { ok: true, label: 'SCATTER SALT', price: 'the shade flees, stunned 2 · costs your turn', run: 'salt-shade' };
  if (carries(state, 'flask') && p.flaskSips > 0 && (p.hp < p.maxHp || p.cold > 0))
    return { ok: true, label: 'SIP THE FLASK',
      price: `+3 HP, -4 cold · ${p.flaskSips} sip(s) left`, run: 'flask' };
  return { ok: false, label: 'USE GEAR', price: 'nothing carried fits this moment', run: null };
}

// The priced action bar: six options, each quoted before you commit.
export function pricedOptions(state) {
  const p = state.player;
  const near = nearestFoe(state, 4);
  const foe = near && near.foe, d = near && near.dist;
  const def = foe && FOES[foe.type];
  const inc = incoming(state);
  const reply = ` · ${replyText(inc)}`;
  const sd = strikeDamage(state);
  const opts = [];

  if (foe && d === 1) {
    const kills = foe.hp <= sd;
    const after = incoming(state, kills ? foe : null);
    opts.push({ key: '1', id: 'strike', ok: p.stam >= 1, label: `STRIKE ${def.name}`,
      price: kills
        ? `${sd} dmg — KILLS it${after.sources ? ` · ${replyText(after)}` : ', no counter'} · -1 stamina`
        : `${sd} dmg (foe HP ${foe.hp}→${foe.hp - sd})${reply} · -1 stamina` });
  } else opts.push({ key: '1', id: 'strike', ok: false, label: 'STRIKE', price: 'no foe beside you (bump a foe to strike)' });

  if (foe && d === 1) {
    const out = shoveOutcome(state, foe);
    const after = incoming(state, foe); // shoved foe's blow is spent
    opts.push({ key: '2', id: 'shove', ok: p.stam >= 2, label: `SHOVE ${def.name}`,
      price: `${out.text}${after.sources ? ` · ${replyText(after)}` : ''} · -2 stamina` });
  } else opts.push({ key: '2', id: 'shove', ok: false, label: 'SHOVE', price: 'needs a foe beside you — terrain is the weapon' });

  const thrown = throwTarget(state);
  opts.push(thrown && p.stones > 0
    ? { key: '3', id: 'throw', ok: true, label: `THROW STONE at ${FOES[thrown.foe.type].name}`,
        price: `2 dmg from ${thrown.dist} tile(s), no stamina · stones ${p.stones}→${p.stones - 1}${reply}` }
    : { key: '3', id: 'throw', ok: false, label: 'THROW STONE',
        price: p.stones <= 0 ? 'no stones — gather from piles (o)'
          : foe && d <= 4 ? 'no clear line — rock between you and it'
          : 'no foe within 4 tiles' });

  opts.push({ key: '4', id: 'brace', ok: true, label: 'BRACE',
    price: inc.hp > 0
      ? `halve the telegraphed ${inc.hp} HP hit${inc.sources > 1 && inc.chill === 0 ? 's' : ''} → ${inc.bracedHp}` +
        `${inc.chill ? ` · chill still +${inc.chill} cold` : ''} · +1 cold · +1 stamina`
      : inc.chill > 0
        ? `halves HP hits only — shade chill still +${inc.chill} cold · +1 cold · +1 stamina`
        : 'halve the next hit · +1 cold · +1 stamina' });

  const plan = useGearPlan(state);
  if (plan.ok) {
    // Bell/salt spend the target foe's turn; flask and salt-on-idol do not.
    const spendsTarget = plan.run === 'bell' || plan.run === 'salt-shade';
    const after = incoming(state, spendsTarget ? nearestFoe(state, 3)?.foe : null);
    opts.push({ key: '5', id: 'use', ok: true, label: plan.label,
      price: `${plan.price} · ${replyText(after)}` });
  } else opts.push({ key: '5', id: 'use', ok: false, label: plan.label, price: plan.price });

  opts.push({ key: '6', id: 'wait', ok: true, label: 'WAIT / BREATHE',
    price: `+2 stamina · +1 cold${reply}` });
  return opts;
}

function damageFoe(state, foe, dmg, how) {
  foe.hp -= dmg;
  const def = FOES[foe.type];
  if (foe.hp <= 0) {
    log(state, `${def.name} ${how}. It will not trouble the pass again.`);
    state.stats.kills++;
    if (foe.type === 'beast') completeQuest(state, 'The Pass Beast is dead.');
  } else log(state, `${def.name} takes ${dmg} dmg (${foe.hp} HP left).`);
}

export function completeQuest(state, line) {
  if (state.quest.done) return;
  state.quest.done = true;
  log(state, `QUEST SETTLED: ${line}`);
  mutateReturn(state);
}

function foeAt(state, x, y) {
  return region(state).foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
}

export function performAction(state, id) {
  if (state.outcome) return;
  state.swapArm = null;
  const p = state.player, r = region(state);
  const near = nearestFoe(state, 4);
  const foe = near && near.foe;

  if (id === 'strike' && foe && near.dist === 1 && p.stam >= 1) {
    p.stam -= 1;
    damageFoe(state, foe, strikeDamage(state), 'falls to your strike');
  } else if (id === 'shove' && foe && near.dist === 1 && p.stam >= 2) {
    p.stam -= 2;
    state.stats.shoves++;
    const out = shoveOutcome(state, foe), b = behindTile(state, foe);
    log(state, `You shove ${FOES[foe.type].name} ${out.text.split(':')[0]}.`);
    if (out.kind === 'chasm') damageFoe(state, foe, 99, 'falls into the chasm');
    else if (out.kind === 'rock') { foe.stun = Math.max(foe.stun, 1); damageFoe(state, foe, 2, 'breaks on the rock'); }
    else {
      foe.x = b.x; foe.y = b.y;
      // A plain push spends the foe's telegraphed blow, as quoted:
      // it was aimed from where it stood, and it no longer stands there.
      if (out.kind === 'push') foe.intent = null;
      if (out.kind === 'scree') foe.stun = Math.max(foe.stun, 2);
      if (out.kind === 'ice') {
        foe.stun = Math.max(foe.stun, 1);
        let nx = foe.x + b.dx, ny = foe.y + b.dy;
        while (tileAt(r, nx, ny) === '=' && !foeAt(state, nx, ny)) { foe.x = nx; foe.y = ny; nx += b.dx; ny += b.dy; }
      }
      if (out.kind === 'water') { foe.stun = Math.max(foe.stun, 1); damageFoe(state, foe, 3, 'drowns in meltwater'); }
    }
  } else if (id === 'throw' && throwTarget(state) && p.stones > 0) {
    const target = throwTarget(state).foe;
    p.stones--;
    state.stats.throws++;
    log(state, `Stone thrown at ${FOES[target.type].name} (${p.stones} left).`);
    damageFoe(state, target, 2, 'falls to a thrown stone');
  } else if (id === 'brace') {
    p.braced = true;
    p.cold = Math.min(12, p.cold + 1);
    p.stam = Math.min(p.maxStam, p.stam + 1);
    log(state, 'You brace against the mountain. +1 cold.');
  } else if (id === 'use') {
    const plan = useGearPlan(state);
    if (!plan.ok) { log(state, 'Nothing you carry fits this moment.'); return; }
    if (plan.run === 'salt-idol') completeQuest(state, 'Salt on the idol — the curse breaks clean.');
    else if (plan.run === 'bell') {
      if (foe.type === 'beast') {
        foe.driven++;
        foe.stun = Math.max(foe.stun, 2);
        log(state, `The bell tolls. The Beast recoils (${foe.driven}/2).`);
        if (foe.driven >= 2) completeQuest(state, 'Rung out of its own pass, the Beast flees.');
      } else { foe.stun = Math.max(foe.stun, 2); log(state, 'The bell tolls; the wolf cowers.'); }
    } else if (plan.run === 'salt-shade') {
      foe.stun = Math.max(foe.stun, 2);
      log(state, 'Salt scattered — the shade tears away.');
    } else if (plan.run === 'flask') {
      p.flaskSips--;
      p.hp = Math.min(p.maxHp, p.hp + 3);
      p.cold = Math.max(0, p.cold - 4);
      log(state, `Hot broth and courage. +3 HP, -4 cold (${p.flaskSips} sips left).`);
    }
  } else if (id === 'wait') {
    p.stam = Math.min(p.maxStam, p.stam + 2);
    p.cold = Math.min(12, p.cold + 1);
    log(state, 'You breathe. The cold breathes back. +1 cold.');
  } else {
    log(state, 'That price cannot be paid right now — read the bar.');
    return; // no turn spent on an impossible action
  }
  endTurn(state);
}

export function movePlayer(state, dx, dy) {
  if (state.outcome) return;
  state.swapArm = null;
  const p = state.player, r = region(state);
  const nx = p.x + dx, ny = p.y + dy;
  const foe = foeAt(state, nx, ny);
  if (foe) { // bump = strike, at the quoted price
    if (p.stam < 1) { log(state, 'Too winded to strike — wait or brace.'); return; }
    p.stam -= 1;
    damageFoe(state, foe, strikeDamage(state), 'falls to your strike');
    endTurn(state);
    return;
  }
  const ch = tileAt(r, nx, ny);
  if (ch === '&') { // smash the curse idol, paying in cold
    p.cold = Math.min(12, p.cold + 2);
    r.idolHp = (r.idolHp ?? 6) - strikeDamage(state);
    log(state, `You smash the idol (${Math.max(0, r.idolHp)} HP left). The curse bites: +2 cold. Salt would be clean.`);
    if (r.idolHp <= 0) completeQuest(state, 'The idol shatters; the curse dies with it.');
    endTurn(state);
    return;
  }
  if (ch === '!') {
    p.x = nx; p.y = ny;
    setTile(r, nx, ny, '.');
    completeQuest(state, 'The Sun Relic is yours, warm as a held coal.');
    endTurn(state);
    return;
  }
  if (!playerPassable(state, r, nx, ny)) {
    if (ch === '+') {
      const kind = r.gates[`${nx},${ny}`];
      log(state, `GATE: ${GATE_LABEL[kind]}. You do not carry it — the low lane is the other price.`);
    } else if (ch === 'O') log(state, 'A chasm. Without a ROPE, that step is death — you refuse it.');
    else if (ch === '%') log(state, 'Avalanche rubble. The high lane is sealed; find another way.');
    else log(state, 'Rock. The mountain says no.');
    return; // bumping a wall costs no turn
  }
  stepOnto(state, nx, ny, dx, dy);
  endTurn(state);
}

function stepOnto(state, nx, ny, dx, dy) {
  const p = state.player, r = region(state);
  p.x = nx; p.y = ny;
  let ch = tileAt(r, nx, ny);

  if (ch === '>' || ch === '<') {
    const next = state.regionIdx + (ch === '>' ? 1 : -1);
    state.regionIdx = Math.max(0, Math.min(8, next));
    const nr = region(state);
    nr.visited = true;
    p.x = ch === '>' ? 2 : 25;
    p.y = 6;
    log(state, `Region ${state.regionIdx + 1}/9: ${nr.name}. Wind blows ${nr.wind > 0 ? 'EAST →' : '← WEST'}.`);
    if (state.phase === 'return' && nr.changed.length)
      log(state, `Changed here: ${nr.changed.join('; ')}.`);
    // Arrival turn: this region's foes show their intent but do not
    // execute it — you cannot be hit by a telegraph you never saw.
    state.justEntered = true;
    refreshIntents(state);
    return;
  }
  if (ch === 'H' && state.phase === 'return' && state.quest.done) {
    state.outcome = 'win';
    log(state, 'Home. The door, the fire, the story. You made it back.');
    return;
  }
  if (ch === 'o') {
    p.stones += 2;
    setTile(r, nx, ny, '.');
    log(state, `Gathered stones (o): you carry ${p.stones}.`);
  }
  if (ch === 'F') {
    // Warmth once, then it burns low: spend it now or save it for the
    // way home — stepping on and off cannot farm the cold away.
    p.cold = Math.max(0, p.cold - 3);
    setTile(r, nx, ny, '.');
    log(state, 'A shepherd hearth (F): -3 cold, then it burns low behind you.');
  }
  if (ch === '~') {
    p.cold = Math.min(12, p.cold + 2);
    log(state, 'Meltwater to the knees: +2 cold.');
    state.cause = `frozen wading meltwater in region ${r.idx + 1}, ${r.name}`;
  }
  if (ch === ',' && !carries(state, 'pitons')) {
    if (p.stam > 0) { p.stam--; log(state, 'Scree (,) shifts underfoot: -1 stamina. Pitons would spare you.'); }
    else { p.cold = Math.min(12, p.cold + 1); log(state, 'Scree, on empty lungs: +1 cold.'); }
  }
  if (ch === 'O') log(state, 'Your rope sings over the chasm. You cross.');
  if (ch === '=' && !carries(state, 'crampons')) {
    let slid = 0;
    while (tileAt(r, p.x, p.y) === '=') {
      const tx = p.x + dx, ty = p.y + dy;
      // Exits, home and quest tiles catch your boots: a slide never
      // dumps you standing on one without its effect firing.
      if (!playerPassable(state, r, tx, ty) || foeAt(state, tx, ty) ||
          '><H!&'.includes(tileAt(r, tx, ty))) break;
      p.x = tx; p.y = ty; slid++;
      if (tileAt(r, p.x, p.y) === '~') { p.cold = Math.min(12, p.cold + 2); log(state, 'The slide ends in meltwater: +2 cold.'); }
    }
    if (slid) log(state, `ICE (=): you slide ${slid} tile(s). Crampons would have held.`);
  }
  const item = r.items.find((it) => it.x === p.x && it.y === p.y);
  if (item) log(state, `Here: ${GEAR[item.gear].name} — ${GEAR[item.gear].short}. ` +
    (p.gear.length < 3 ? 'Press g to take it (carry 3).'
      : 'Hands full: g chooses what to leave, G confirms the swap.'));
}

// Taking gear with full hands is the game's central decision, so the
// player chooses what to leave: g cycles the piece to drop (no turn
// spent), G confirms the swap. Moving or acting cancels the choice.
export function pickupGear(state, confirm = false) {
  if (state.outcome) return;
  const p = state.player, r = region(state);
  const idx = r.items.findIndex((it) => it.x === p.x && it.y === p.y);
  if (idx < 0) { log(state, 'No gear underfoot. Gear glints as a green letter.'); return; }
  const item = r.items[idx];
  if (p.gear.includes(item.gear)) { log(state, `You already carry ${GEAR[item.gear].name}.`); return; }
  if (p.gear.length < 3) {
    p.gear.push(item.gear);
    r.items.splice(idx, 1);
    state.swapArm = null;
    log(state, `Took ${GEAR[item.gear].name} (${p.gear.length}/3). ${GEAR[item.gear].short}.`);
    endTurn(state);
    return;
  }
  const arm = state.swapArm;
  const armedHere = arm && arm.x === p.x && arm.y === p.y && arm.gear === item.gear &&
    p.gear.includes(arm.drop);
  if (confirm && armedHere) {
    p.gear = p.gear.filter((g) => g !== arm.drop);
    p.gear.push(item.gear);
    r.items[idx] = { x: p.x, y: p.y, gear: arm.drop };
    state.stats.gearSwaps++;
    state.swapArm = null;
    log(state, `SWAP: left ${GEAR[arm.drop].name} here, took ${GEAR[item.gear].name}. Every choice is a price.`);
    endTurn(state);
    return;
  }
  const drop = armedHere
    ? p.gear[(p.gear.indexOf(arm.drop) + 1) % p.gear.length]
    : p.gear[0];
  state.swapArm = { x: p.x, y: p.y, gear: item.gear, drop };
  log(state, `SWAP? Take ${GEAR[item.gear].name}, leave ${GEAR[drop].name} here — ` +
    'g chooses another piece to leave, G confirms. No turn spent yet.');
}

export function endTurn(state) {
  if (state.outcome) { refreshIntents(state); return; }
  const p = state.player, r = region(state);
  state.turn++;

  // Foes keep their telegraphed promises — except on the arrival
  // turn in a new region, when you have not seen the telegraph yet.
  if (!state.justEntered) {
    for (const foe of r.foes) {
      if (foe.hp <= 0) continue;
      for (const line of executeIntent(state, r, foe)) log(state, line);
      if (p.hp <= 0) break;
    }
  }
  state.justEntered = false;
  p.braced = false;

  // Wind gust every third turn, direction shown in the panel.
  if (state.turn % 3 === 0 && p.hp > 0) {
    const dir = r.wind;
    const tx = p.x + dir;
    if (playerPassable(state, r, tx, p.y) && !foeAt(state, tx, p.y) &&
        !['>', '<', 'H', '!', '&'].includes(tileAt(r, tx, p.y))) {
      p.x = tx;
      log(state, `GUST: the wind shoves you ${dir > 0 ? 'EAST →' : '← WEST'}.`);
    } else log(state, `GUST: wind howls ${dir > 0 ? 'EAST →' : '← WEST'}, but you hold.`);
    for (const foe of r.foes) {
      if (foe.hp <= 0) continue;
      const fx = foe.x + dir;
      const ch = tileAt(r, fx, foe.y);
      if (!'#^%O+'.includes(ch) && !foeAt(state, fx, foe.y) && !(p.x === fx && p.y === foe.y))
        foe.x = fx;
    }
  }

  // Cold is the slow price of the whole crossing (~420 turns of pure
  // walking there and back, more with fights and detours). At one
  // tick per 40 turns a gearless crossing ends near cold 10 — tight,
  // survivable with hearths/flask, comfortable with a lantern (half
  // rate). Faster than this and cold alone kills perfect play.
  const coldEvery = carries(state, 'lantern') ? 80 : 40;
  if (state.turn % coldEvery === 0) {
    p.cold = Math.min(12, p.cold + 1);
    log(state, `The cold deepens: ${p.cold}/12.${carries(state, 'lantern') ? ' Your lantern slows it.' : ''}`);
  }
  if (p.cold >= 8 && p.hp > 0 && state.turn % 2 === 0) {
    p.hp -= 1;
    log(state, 'Deep cold gnaws: -1 HP. Find warmth (F, flask) or hurry.');
    state.cause = `frozen on the pass in region ${r.idx + 1}, ${r.name}`;
  }
  p.stam = Math.min(p.maxStam, p.stam + 1);

  if (p.hp <= 0 || p.cold >= 12) {
    state.outcome = 'death';
    if (p.cold >= 12 && p.hp > 0)
      state.cause = `frozen solid in region ${r.idx + 1}, ${r.name}`;
    log(state, `DEATH ends the run: ${state.cause || 'the mountain kept you'}.`);
  }
  refreshIntents(state);
}

export function gustIn(state) {
  return 3 - (state.turn % 3); // turns until the next gust lands
}
