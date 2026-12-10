// render.js — draws the whole game as big, high-contrast ASCII that
// still reads when shrunk: a nine-region strip map on top, the current
// region large on the left, seed/quest/clue/gear/intent panel on the
// right, and the priced action bar along the bottom. Alpine-night
// palette; every glyph is original, drawn in code.

import { GEAR, GATE_LABEL, GATE_GEAR, CARRY_LIMIT } from './gear.js';
import { FOES, nearestFoe } from './foes.js';
import { QUESTS, tileAt, W, H } from './world.js';
import { pricedOptions, gustIn } from './combat.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TILE_CLASS = {
  '#': 'rock', '^': 'peak', '.': 'trail', ',': 'scree', '=': 'ice',
  '~': 'water', 'O': 'chasm', '+': 'gate', '<': 'exit', '>': 'exit',
  'H': 'home', 'F': 'hearth', 'o': 'stones', '!': 'quest', '&': 'quest',
  '%': 'avalanche',
};

function mapHtml(state) {
  const r = state.regions[state.regionIdx];
  const intentTiles = new Set();
  for (const foe of r.foes)
    if (foe.hp > 0 && foe.intent && (foe.intent.dmg > 0 || foe.intent.kind === 'chill'))
      intentTiles.add(`${foe.intent.x},${foe.intent.y}`);
  const foeAt = new Map(r.foes.filter((f) => f.hp > 0).map((f) => [`${f.x},${f.y}`, f]));
  const itemAt = new Map(r.items.map((it) => [`${it.x},${it.y}`, it]));
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const key = `${x},${y}`;
      let ch = tileAt(r, x, y), cls = TILE_CLASS[ch] || 'trail';
      if (itemAt.has(key)) { ch = GEAR[itemAt.get(key).gear].glyph; cls = 'gear'; }
      if (foeAt.has(key)) {
        const foe = foeAt.get(key);
        ch = FOES[foe.type].glyph;
        cls = foe.stun > 0 ? 'foe stunned' : 'foe';
      }
      if (state.player.x === x && state.player.y === y) { ch = '@'; cls = 'player'; }
      if (intentTiles.has(key)) cls += ' intent';
      html += `<span class="cell ${cls}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function stripHtml(state) {
  return state.regions.map((r, i) => {
    const marks = [];
    if (i === 0) marks.push('HOME H');
    if (i === state.quest.regionIdx) marks.push(state.quest.done ? 'QUEST ✓' : '★ QUEST');
    if (r.gateKind) marks.push(`GATE: ${GEAR[GATE_GEAR[r.gateKind]].name}`);
    const cls = i === state.regionIdx ? 'strip-box here' : r.visited ? 'strip-box seen' : 'strip-box';
    return `<div class="${cls}"><div class="strip-n">${i + 1}${i < 8 ? ' →' : ''} <span class="strip-name">${esc(r.name)}</span></div>` +
      `<div class="strip-mark">${esc(marks.join(' · '))}</div></div>`;
  }).join('');
}

function bar(label, val, max, cls) {
  const filled = Math.max(0, Math.min(max, val));
  return `<span class="stat"><b>${label}</b> <span class="bar ${cls}">` +
    `${'█'.repeat(filled)}${'░'.repeat(max - filled)}</span> ${val}/${max}</span>`;
}

function panelHtml(state) {
  const p = state.player, r = state.regions[state.regionIdx];
  const quest = QUESTS[state.quest.type];
  const near = nearestFoe(state, 99);
  const gearRows = p.gear.length
    ? p.gear.map((id) => `<div class="gear-row"><b>${GEAR[id].name}</b> — ${esc(GEAR[id].short)}</div>`).join('')
    : '<div class="gear-row dim">empty hands — gear glints green on the map</div>';
  let intentBox = '<div class="intent-box calm">No foe in this region. The price here is only cold.</div>';
  if (near) {
    const foe = near.foe, def = FOES[foe.type];
    intentBox = `<div class="intent-box"><div class="intent-head">⚠ FOE INTENT — ${def.name} ` +
      `(${foe.glyph || def.glyph}, ${foe.hp}/${foe.maxHp} HP, ${near.dist} tile(s) away)</div>` +
      `<div>${esc(foe.intent ? foe.intent.text : '…')} <span class="dim">(${esc(def.note)}; red tile = where it lands)</span></div></div>`;
    const others = r.foes.filter((f) => f.hp > 0 && f !== foe && f.intent &&
      ((f.intent.dmg > 0 && f.intent.x === p.x && f.intent.y === p.y) ||
       f.intent.kind === 'chill'));
    if (others.length)
      intentBox += `<div class="intent-box">Also priced in: ` +
        others.map((f) => esc(f.intent.text)).join(' · ') + `</div>`;
  }
  const swapBox = state.swapArm
    ? `<div class="gate-box">SWAP? Take ${GEAR[state.swapArm.gear].name}, leave ` +
      `${GEAR[state.swapArm.drop].name} here — g chooses another piece to leave, G confirms</div>`
    : '';
  const gateBox = r.gateKind
    ? `<div class="gate-box">GATE (+): ${GATE_LABEL[r.gateKind]} — ` +
      `${p.gear.includes(GATE_GEAR[r.gateKind]) ? 'carried ✓ high lane open' : 'NOT carried ✗ low lane is the price'}</div>`
    : '';
  const changedBox = state.phase === 'return' && r.changed.length
    ? `<div class="changed-box">CHANGED HERE: ${esc(r.changed.join('; '))}</div>` : '';
  return `
    <div class="panel-line big">SEED <b>${esc(state.seed)}</b> · REGION <b>${state.regionIdx + 1}/9</b> — ${esc(r.name)}</div>
    <div class="panel-line quest-line">QUEST: <b>${quest.verb}</b>${state.quest.done ? ' ✓ SETTLED — GET HOME' : ''}</div>
    <div class="panel-line dim">${esc(quest.detail)}</div>
    <div class="panel-line clue">${esc(state.clue)}</div>
    <div class="panel-line">GEAR carried <b>(${p.gear.length}/${CARRY_LIMIT})</b> — choosing gear IS the decision:</div>
    ${gearRows}
    <div class="stats-line">${bar('HP', p.hp, p.maxHp, 'hp')} · ${bar('STAM', p.stam, p.maxStam, 'stam')} · ${bar('COLD', p.cold, 12, 'cold')}</div>
    <div class="panel-line">STONES ○ <b>${p.stones}</b> · TURN <b>${state.turn}</b> · ` +
    `WIND <b>${r.wind > 0 ? 'EAST →' : '← WEST'}</b>, gust in ${gustIn(state)} turn(s) — pushes you AND foes</div>
    ${intentBox}${swapBox}${gateBox}${changedBox}`;
}

function actionsHtml(state) {
  const opts = pricedOptions(state);
  return `<div class="actions-head">EVERY STEP IS PRICED — choose with keys 1–6 (move: arrows / WASD / vi-keys, bump = strike):</div>` +
    `<div class="actions-grid">` + opts.map((o) =>
      `<div class="action ${o.ok ? '' : 'off'}"><span class="action-key">${o.key}</span> ` +
      `<b>${esc(o.label)}</b><div class="action-price">${esc(o.price)}</div></div>`).join('') + `</div>`;
}

function overlayHtml(state) {
  if (state.help) {
    return `<div class="overlay"><h2>HOW TO CROSS</h2>
      <p><b>Goal:</b> settle the seed's one quest in region 8–9, then return west to HOME (H) in region 1. Death ends the run.</p>
      <p><b>Move:</b> arrows / WASD / vi-keys (h j k l). Bump a foe to strike it. <b>1–6</b> priced actions. <b>g</b> take gear; with full hands <b>g</b> chooses what to leave and <b>G</b> confirms the swap (carry 3 of 7). <b>?</b> help. <b>r</b> new seed.</p>
      <p><b>Priced choices:</b> foes telegraph their next blow on a red tile — step off it and it misses. Shove foes into scree (,), ice (=), meltwater (~) or chasms (O). Throw stones down a clear line. Brace, wait, ring, salt, sip — every option quotes its full cost first, including every foe's reply and shade chill.</p>
      <p><b>Terrain prices:</b> ice slides (crampons hold), scree costs stamina (pitons spare), meltwater +2 cold, chasms need rope, hearths (F) warm you once then burn low, wind gusts shove everyone.</p>
      <p class="dim">Press ? to close.</p></div>`;
  }
  if (state.outcome) {
    const win = state.outcome === 'win';
    return `<div class="overlay outcome ${win ? 'win' : 'death'}">
      <h2>${win ? '★ YOU CAME HOME ★' : '✝ THE MOUNTAIN KEEPS YOU'}</h2>
      <p class="outcome-line">${win
        ? 'Quest settled, changed pass crossed twice, story intact.'
        : esc(state.cause || 'Death ends the run.')}</p>
      <p>SEED <b>${esc(state.seed)}</b> · QUEST <b>${QUESTS[state.quest.type].verb}</b> ${state.quest.done ? '✓' : '✗'} · TURNS <b>${state.turn}</b></p>
      <p>Reached region <b>${state.regionIdx + 1}/9</b> · foes felled <b>${state.stats.kills}</b> · shoves <b>${state.stats.shoves}</b> · stones thrown <b>${state.stats.throws}</b> · gear swaps <b>${state.stats.gearSwaps}</b></p>
      <p>Gear at the end: <b>${state.player.gear.map((id) => GEAR[id].name).join(' · ') || 'empty hands'}</b></p>
      <p class="dim">Press <b>r</b> for a new seed — the mountain will price it differently.</p></div>`;
  }
  return '';
}

export function render(state) {
  document.getElementById('strip').innerHTML = stripHtml(state);
  document.getElementById('map').innerHTML = mapHtml(state);
  document.getElementById('panel').innerHTML = panelHtml(state);
  document.getElementById('actions').innerHTML = actionsHtml(state);
  document.getElementById('log').innerHTML =
    state.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join('');
  const banner = document.getElementById('banner');
  if (state.phase === 'return' && !state.outcome) {
    banner.textContent = '⚠ THE PASS HAS CHANGED — avalanche, meltwater, reversed wind. Get home to region 1 (H) ⚠';
    banner.className = 'show';
  } else { banner.textContent = ''; banner.className = ''; }
  document.getElementById('overlay').innerHTML = overlayHtml(state);
}
