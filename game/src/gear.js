// gear.js — the seven pieces of gear and the dangers they gate.
// You can carry only THREE. That limit is the game's central decision:
// every gate in the pass is labelled with the gear it wants, and whatever
// you leave behind is a price you chose to pay somewhere else.

export const CARRY_LIMIT = 3;

export const GEAR = {
  crampons: {
    id: 'crampons', glyph: 'c', name: 'CRAMPONS',
    short: 'ice does not slide you; icefall gate opens',
    gate: 'icefall', use: null,
  },
  rope: {
    id: 'rope', glyph: 'r', name: 'ROPE',
    short: 'chasm gate opens; shoves never drop you',
    gate: 'chasm', use: null,
  },
  lantern: {
    id: 'lantern', glyph: 'l', name: 'LANTERN',
    short: 'dark gallery gate opens; cold rises half as fast',
    gate: 'dark', use: null,
  },
  salt: {
    id: 'salt', glyph: 'S', name: 'SALT POUCH', // capital: 's' is the Cold Shade
    short: 'curse ward: shades cannot chill you; breaks curses',
    gate: 'curse', use: 'ward the ground: shades flee, curse breaks',
  },
  bell: {
    id: 'bell', glyph: 'b', name: 'BRASS BELL',
    short: 'beasts hate it: ring to drive beasts and wolves off',
    gate: 'beast', use: 'ring: beasts/wolves within 3 flee or cower',
  },
  pitons: {
    id: 'pitons', glyph: 'p', name: 'PITONS',
    short: 'strike +1 dmg; scree costs you no stamina',
    gate: 'scree', use: null,
  },
  flask: {
    id: 'flask', glyph: 'f', name: 'HOT FLASK',
    short: '2 sips: each +3 HP and -4 cold',
    gate: null, use: 'sip: +3 HP, -4 cold (2 sips)',
  },
};

export const GEAR_IDS = Object.keys(GEAR);

// Which gear a gate tile demands, by gate kind.
export const GATE_GEAR = {
  icefall: 'crampons',
  chasm: 'rope',
  dark: 'lantern',
  curse: 'salt',
  beast: 'bell',
  scree: 'pitons',
};

export const GATE_LABEL = {
  icefall: 'ICE FALL — needs CRAMPONS',
  chasm: 'CHASM BRIDGE — needs ROPE',
  dark: 'DARK GALLERY — needs LANTERN',
  curse: 'CURSE WARD — needs SALT POUCH',
  beast: 'BEAST GATE — needs BRASS BELL',
  scree: 'SCREE CHUTE — needs PITONS',
};

export function carries(state, gearId) {
  return state.player.gear.includes(gearId);
}

export function gearLine(state) {
  const held = state.player.gear.map((id) => GEAR[id].name).join(' · ');
  return `${held || '(empty hands)'}  (${state.player.gear.length}/${CARRY_LIMIT})`;
}
