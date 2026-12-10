// world.js — builds the seeded pass: NINE connected regions in a line,
// each with a high lane and a low lane, terrain that can be used as a
// weapon, one labelled gear gate on some regions, and the seed's single
// quest with its true clue. Also mutates the pass for the journey home.

import { makeRng } from './rng.js';
import { GEAR_IDS, GATE_GEAR } from './gear.js';
import { FOES } from './foes.js';

export const W = 28;
export const H = 14;

export const REGION_NAMES = [
  'Pine Trailhead', 'The Listening Stones', 'Icefall Steps',
  'Lantern Gallery', 'Scree Choir', 'Chasm of Bells',
  'Wind Saddle', 'Shade Hollow', 'The High Shrine',
];

const THEMES = ['trail', 'stones', 'ice', 'dark', 'scree', 'chasm', 'wind', 'shade', 'summit'];

export const QUESTS = {
  relic: {
    verb: 'RECOVER THE RELIC',
    detail: 'Take the Sun Relic (!) from its shrine, then get home.',
  },
  curse: {
    verb: 'BREAK THE CURSE',
    detail: 'Salt the curse idol (&) — or smash it and pay in cold.',
  },
  beast: {
    verb: 'DRIVE OUT THE BEAST',
    detail: 'Kill the Pass Beast (B), shove it off, or ring a bell at it twice.',
  },
};

export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return region.grid[y][x];
}

export function setTile(region, x, y, ch) {
  if (x >= 0 && y >= 0 && x < W && y < H) region.grid[y][x] = ch;
}

const BLOCKED = new Set(['#', '^', '%']);
export function isBlockedTile(ch) { return BLOCKED.has(ch); }

// Can the player stand here? Gates and chasms check carried gear.
export function playerPassable(state, region, x, y) {
  const ch = tileAt(region, x, y);
  if (isBlockedTile(ch)) return false;
  if (ch === 'O') return state.player.gear.includes('rope');
  if (ch === '+') {
    const kind = region.gates[`${x},${y}`];
    return state.player.gear.includes(GATE_GEAR[kind]);
  }
  return true;
}

export function foePassable(region, x, y) {
  const ch = tileAt(region, x, y);
  return !isBlockedTile(ch) && ch !== 'O' && ch !== '+';
}

function carve(region, x0, y0, x1, y1, ch = '.') {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) setTile(region, x, y, ch);
}

function scatter(rng, region, ch, count, zone) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 200) {
    const x = rng.int(zone.x0, zone.x1), y = rng.int(zone.y0, zone.y1);
    if (tileAt(region, x, y) === '.') { setTile(region, x, y, ch); placed++; }
  }
}

function freeTile(rng, region, zone, taken) {
  for (let guard = 0; guard < 300; guard++) {
    const x = rng.int(zone.x0, zone.x1), y = rng.int(zone.y0, zone.y1);
    const key = `${x},${y}`;
    if (tileAt(region, x, y) === '.' && !taken.has(key)) {
      taken.add(key);
      return { x, y };
    }
  }
  return { x: zone.x0, y: zone.y0 };
}

function makeRegion(rng, idx) {
  const grid = Array.from({ length: H }, () => Array(W).fill('#'));
  const region = {
    idx, name: REGION_NAMES[idx], theme: THEMES[idx], grid,
    gates: {}, items: [], foes: [], changed: [],
    wind: rng.chance(0.5) ? 1 : -1, // +1 blows east, -1 blows west
    visited: idx === 0,
  };
  // Peaks along the top, rock below: the pass is a shelf between them.
  for (let x = 0; x < W; x++) {
    grid[0][x] = rng.chance(0.75) ? '^' : '#';
    grid[1][x] = rng.chance(0.4) ? '^' : '#';
    grid[H - 1][x] = '#';
    grid[H - 2][x] = rng.chance(0.35) ? '#' : '.';
  }
  // Two lanes (high y2-5, low y8-11) joined west, middle and east,
  // with alcoves in the rock band between them for cover and caches.
  carve(region, 1, 2, 26, 5);
  carve(region, 1, 8, 26, 11);
  carve(region, 2, 2, 3, 11);
  carve(region, 13, 2, 14, 11);
  carve(region, 24, 2, 25, 11);
  carve(region, rng.int(5, 7), 6, rng.int(9, 11), 7);
  carve(region, rng.int(16, 18), 6, rng.int(20, 22), 7);
  carve(region, 1, 6, 2, 6);   // west exit stub
  carve(region, 25, 6, 26, 6); // east exit stub
  // Rock pillars inside the lanes: cover to fight around, never a seal.
  scatter(rng, region, '#', 6, { x0: 5, x1: 22, y0: 2, y1: 11 });
  // Terrain by theme — every kind is a weapon or a price (see combat.js).
  const lane = { x0: 4, x1: 23, y0: 2, y1: 11 };
  if (region.theme === 'ice' || region.theme === 'summit') scatter(rng, region, '=', 16, lane);
  if (region.theme === 'scree' || region.theme === 'stones') scatter(rng, region, ',', 16, lane);
  if (region.theme === 'chasm') scatter(rng, region, 'O', 9, lane);
  if (region.theme === 'dark' || region.theme === 'shade') scatter(rng, region, ',', 6, lane);
  scatter(rng, region, ',', 5, lane);          // loose scree everywhere
  scatter(rng, region, '=', 4, lane);          // stray ice patches
  scatter(rng, region, 'o', 2, lane);          // stone piles to throw
  if (idx === 2 || idx === 5) {                // hearths: warmth, if you reach them
    const p = freeTile(rng, region, { x0: 12, x1: 15, y0: 8, y1: 11 }, new Set());
    setTile(region, p.x, p.y, 'F');
  }
  // Exits. Region 1 holds home (H); region 9 is the far end.
  setTile(region, 1, 6, idx === 0 ? 'H' : '<');
  if (idx < 8) setTile(region, 26, 6, '>');
  return region;
}

// NO SOFT-LOCKS, EVER. Scatter (rock pillars, chasms) and the return
// storm (avalanche) can seal a pocket — worst case the avalanche
// entombs the player beside the quest. This finds the cheapest route
// a gearless player could walk (8-dir, gates/chasms impassable) and,
// only if that route must cross blocked tiles, clears exactly those
// tiles to rubble (,). A region that is already open is untouched.
export function ensureRoute(region, from, to) {
  const costOf = (x, y) => {
    const ch = tileAt(region, x, y);
    if (ch === '+') return 100; // never clear a labelled gate
    return '#^%O'.includes(ch) ? 4 : 0;
  };
  const key = (x, y) => `${x},${y}`;
  const dist = new Map([[key(from.x, from.y), 0]]);
  const prev = new Map();
  const open = [[0, from.x, from.y]];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
    const [d, x, y] = open.splice(bi, 1)[0];
    if (d > (dist.get(key(x, y)) ?? Infinity)) continue;
    if (x === to.x && y === to.y) break;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const nd = d + costOf(nx, ny);
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), [x, y]);
        open.push([nd, nx, ny]);
      }
    }
  }
  if (!dist.has(key(to.x, to.y))) return;
  let cur = [to.x, to.y];
  while (cur) {
    const [x, y] = cur;
    if ('#^%O'.includes(tileAt(region, x, y))) setTile(region, x, y, ',');
    cur = prev.get(key(x, y));
  }
}

function spawnFoe(rng, region, type, taken, zone) {
  const p = freeTile(rng, region, zone || { x0: 8, x1: 24, y0: 2, y1: 11 }, taken);
  const foe = {
    type, x: p.x, y: p.y, hp: FOES[type].hp, maxHp: FOES[type].hp,
    stun: 0, intent: null, driven: 0, id: `${region.idx}-${type}-${p.x}-${p.y}`,
  };
  region.foes.push(foe);
  return foe;
}

export function newGame(seed) {
  const rng = makeRng(seed);
  const regions = REGION_NAMES.map((_, i) => makeRegion(rng, i));

  // The seed's ONE quest, far up the pass (region 8 or 9).
  const questType = rng.pick(['relic', 'curse', 'beast']);
  const questRegion = rng.chance(0.5) ? 7 : 8;
  const qr = regions[questRegion];
  const takenQ = new Set();
  let questTile;
  if (questType === 'relic') {
    const p = freeTile(rng, qr, { x0: 22, x1: 25, y0: 3, y1: 5 }, takenQ);
    setTile(qr, p.x, p.y, '!');
    questTile = p;
    spawnFoe(rng, qr, 'lynx', takenQ, { x0: 18, x1: 23, y0: 2, y1: 11 });
  } else if (questType === 'curse') {
    const p = freeTile(rng, qr, { x0: 22, x1: 25, y0: 3, y1: 5 }, takenQ);
    setTile(qr, p.x, p.y, '&');
    questTile = p;
    qr.idolHp = 6;
    spawnFoe(rng, qr, 'shade', takenQ, { x0: 18, x1: 23, y0: 2, y1: 11 });
    spawnFoe(rng, qr, 'shade', takenQ, { x0: 16, x1: 22, y0: 8, y1: 11 });
  } else {
    const beast = spawnFoe(rng, qr, 'beast', takenQ, { x0: 21, x1: 24, y0: 3, y1: 5 });
    questTile = { x: beast.x, y: beast.y };
  }

  // Three labelled gear gates, sealing the HIGH lane of regions 2, 4, 6.
  // The low lane always remains — longer, colder, and patrolled. Gear is
  // a choice between prices, never a hard lock.
  const gateKinds = rng.shuffle(['icefall', 'chasm', 'dark', 'curse', 'beast', 'scree']).slice(0, 3);
  const gateRegions = [1, 3, 5];
  gateRegions.forEach((ri, i) => {
    const region = regions[ri];
    for (let y = 2; y <= 5; y++) {
      setTile(region, 14, y, '+');
      region.gates[`14,${y}`] = gateKinds[i];
    }
    region.gateKind = gateKinds[i];
  });

  // All seven gear pieces are somewhere in regions 1-7. Gate gear sits
  // before its gate; quest gear (salt/bell) is reachable by region 5.
  const gearOrder = rng.shuffle(GEAR_IDS);
  const placedAt = {};
  gearOrder.forEach((gearId, i) => {
    let ri = Math.min(i, 6);
    const gateIdx = gateKinds.findIndex((k) => GATE_GEAR[k] === gearId);
    if (gateIdx >= 0) ri = Math.max(0, gateRegions[gateIdx] - 1);
    if ((questType === 'curse' && gearId === 'salt') ||
        (questType === 'beast' && gearId === 'bell')) ri = Math.min(ri, 4);
    const region = regions[ri];
    const taken = new Set(region.items.map((it) => `${it.x},${it.y}`));
    const p = freeTile(rng, region, { x0: 3, x1: 12, y0: 2, y1: 11 }, taken);
    region.items.push({ x: p.x, y: p.y, gear: gearId });
    placedAt[gearId] = ri;
  });

  // Ordinary foes: the encounters the whole game is priced around.
  const foeByTheme = {
    trail: ['goat'], stones: ['goat', 'wolf'], ice: ['wolf', 'lynx'],
    dark: ['shade', 'wolf'], scree: ['goat', 'goat'], chasm: ['lynx'],
    wind: ['wolf', 'goat'], shade: ['shade', 'lynx'], summit: ['lynx', 'wolf'],
  };
  regions.forEach((region, i) => {
    const taken = new Set(region.foes.map((f) => `${f.x},${f.y}`));
    for (const type of foeByTheme[region.theme]) spawnFoe(rng, region, type, taken);
    if (i >= 6 && rng.chance(0.7)) spawnFoe(rng, region, rng.pick(['wolf', 'shade']), taken);
  });

  // Guarantee the promise: with NO gear at all, every region can be
  // crossed west<->east, the quest can be reached, and every gear
  // piece can be reached (so 3-of-7 is a choice, never a lock).
  for (const region of regions) {
    ensureRoute(region, { x: 1, y: 6 }, { x: 26, y: 6 });
    for (const item of region.items)
      ensureRoute(region, { x: 1, y: 6 }, { x: item.x, y: item.y });
  }
  ensureRoute(qr, { x: 1, y: 6 }, questTile);

  const clueGear = questType === 'curse' ? ' Salt breaks it clean.'
    : questType === 'beast' ? ' A brass bell drives it; so does a long fall.'
    : ' Its guardian watches the high lane.';
  const clue = `TRUE CLUE: east, always east — it waits in region ${questRegion + 1}, ` +
    `${REGION_NAMES[questRegion]}.${clueGear}`;

  return {
    seed: String(seed),
    rng: makeRng(`${seed}:play`),
    turn: 0, phase: 'out', regionIdx: 0, regions,
    quest: { type: questType, regionIdx: questRegion, done: false },
    clue, log: [
      'The mountain called. You answered with empty hands.',
      clue,
      'Carry 3 of 7 gear. Every step from here is priced.',
    ],
    player: {
      x: 2, y: 6, hp: 14, maxHp: 14, stam: 6, maxStam: 6,
      cold: 0, stones: 3, gear: [], braced: false, flaskSips: 2,
    },
    outcome: null, help: false, banner: null, cause: null,
    stats: { kills: 0, shoves: 0, throws: 0, gearSwaps: 0 },
  };
}

// THE PASS HAS CHANGED: called the moment the quest is settled. Every
// region is mutated — avalanche, meltwater, reversed wind, new foes —
// so the way home is a different mountain from the way out.
export function mutateReturn(state) {
  const rng = makeRng(`${state.seed}:return`);
  state.phase = 'return';
  state.banner = 'THE PASS HAS CHANGED — get home to region 1 (H)';
  for (const region of state.regions) {
    region.wind = -region.wind;
    region.changed = [`wind reversed ${region.wind > 0 ? 'EAST →' : '← WEST'}`];
    // Avalanche seals a stretch of the high lane — never on the player
    // or beside them (that entombs the run), never burying gear or foes.
    const ax = rng.int(17, 20);
    for (let x = ax; x <= ax + 2; x++)
      for (let y = 2; y <= 5; y++) {
        const ch = tileAt(region, x, y);
        const nearPlayer = region.idx === state.regionIdx &&
          Math.abs(state.player.x - x) <= 1 && Math.abs(state.player.y - y) <= 1;
        const occupied = region.items.some((it) => it.x === x && it.y === y) ||
          region.foes.some((f) => f.hp > 0 && f.x === x && f.y === y);
        if (ch !== '>' && ch !== '<' && ch !== 'H' && ch !== '!' && ch !== '&' &&
            !nearPlayer && !occupied)
          setTile(region, x, y, '%');
      }
    region.changed.push('avalanche % seals high lane');
    // Meltwater floods the low lane; stray ice becomes water too.
    const fx = rng.int(5, 8);
    for (let x = fx; x <= fx + 4; x++)
      for (let y = 8; y <= 11; y++)
        if (tileAt(region, x, y) === '.' || tileAt(region, x, y) === ',')
          setTile(region, x, y, '~');
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (tileAt(region, x, y) === '=' && rng.chance(0.4)) setTile(region, x, y, '~');
    region.changed.push('meltwater ~ floods low lane (+2 cold)');
    // One gate is smashed by the storm; the others still demand gear.
    if (region.gateKind && region.idx === 3) {
      for (let y = 2; y <= 5; y++) { setTile(region, 14, y, ','); delete region.gates[`14,${y}`]; }
      region.changed.push('storm smashed this gate open (rubble ,)');
      region.gateKind = null;
    }
    // New foes prowl the changed pass.
    const taken = new Set(region.foes.map((f) => `${f.x},${f.y}`));
    if (region.idx > 0) {
      spawnFoe(rng, region, rng.pick(['wolf', 'lynx', 'shade']), taken);
      region.changed.push('new foe prowls');
    }
  }
  // The changed pass must still be crossable home with no gear, and
  // the player must be able to walk out of wherever the storm caught
  // them — the return is a harder price, never a sealed tomb.
  for (const region of state.regions)
    ensureRoute(region, { x: 1, y: 6 }, { x: 26, y: 6 });
  ensureRoute(state.regions[state.regionIdx],
    { x: state.player.x, y: state.player.y }, { x: 1, y: 6 });
  state.log.push('Storm. Avalanche. Meltwater. THE PASS HAS CHANGED.');
  state.log.push('Home is west, region 1 (H). The mountain charges twice.');
}
