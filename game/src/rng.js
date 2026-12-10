// rng.js — deterministic seeded randomness. One seed string always builds
// the same pass, the same quest and the same true clue, so a run can be
// shared, replayed and screenshotted exactly (?seed=7319).

export function hashSeed(text) {
  // FNV-1a over the seed text, folded to a uint32.
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function makeRng(seedText) {
  // mulberry32: tiny, fast, good enough for a mountain.
  let a = hashSeed(seedText) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), // inclusive
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle(arr) {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

export function randomSeedText() {
  // A fresh, sayable seed for the r key / first visit without ?seed=.
  const words = ['falcon', 'cedar', 'ember', 'glacier', 'harbor', 'juniper',
    'lantern', 'moraine', 'north', 'onyx', 'pine', 'quartz', 'ridge',
    'saddle', 'tarn', 'umber', 'vesper', 'willow', 'yonder', 'zephyr'];
  const w = words[Math.floor(Math.random() * words.length)];
  return `${w}-${Math.floor(100 + Math.random() * 900)}`;
}
