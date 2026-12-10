# The Toll of the Pass — When the Mountain Calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/beecoder77/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/beecoder77/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for make.fun's ["When the Mountain Calls: The ASCII Roguelike"](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) bounty. One `@` crosses a seeded mountain pass of **nine connected regions** on keyboard turns. The seed sets exactly one quest — recover a relic, break a curse, or drive out a beast — with a **true clue** pointing the way. Then the storm changes the pass, and you have to get home through the mountain it became. Death ends the run, with its outcome shown.

**Every step is priced.** That is the whole design:

- **Telegraphed intent.** Every foe shows what it will do next turn, and the exact tile its blow will land on (marked red). Step off that tile and the blow misses — the telegraph is a promise the game keeps. Wolves stalk and bite the marked tile, scree goats charge in a line, crag lynxes pounce from two tiles, cold shades chill you from three (unless you carry salt).
- **Priced choices.** Before you commit, the action bar quotes all six options in HP, stamina, cold and stones — including what every foe's telegraphed intent will do in reply (hits and shade chill alike). *Strike: 3 dmg, its hit lands −2 HP · Shove: into scree, stunned 2, no counter, −2 stamina · Throw stone: 2 dmg down a clear line, stones 2→1 · Brace: halve the hit, +1 cold · Sip the flask: +3 HP, −4 cold · Wait: +2 stamina, +1 cold.* An ordinary wolf is a real decision, every time.
- **Terrain is a weapon.** Shove foes into scree (`,` stuns), onto ice (`=` slides and fells), into meltwater (`~` drowns) or a chasm (`O` is gone). Wind gusts — direction and countdown shown — shove you *and* the foes. Ice slides you, scree eats stamina, meltwater chills: the same tiles price your steps too.
- **Gear gates danger, and you carry 3 of 7.** Crampons (icefall), rope (chasm), lantern (dark gallery, slower cold), salt pouch (curse ward), brass bell (beasts), pitons (scree, harder strikes), hot flask (heal/warm). Gates are labelled with the gear they want; the low lane always remains as the other price. Choosing gear *is* the decision — with full hands, `g` chooses which piece to leave behind and `G` confirms the swap. Hearths warm you once, then burn low: spend the warmth now or save it for the way home.
- **The pass changes on the way back.** Settling the quest triggers the storm: avalanche (`%`) seals high lanes, meltwater floods low lanes, wind reverses, a gate is smashed open, new foes prowl. Home is region 1 (`H`) — if the changed mountain lets you reach it.

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
# or open game/index.html in desktop Chrome — no network, no build step
```

Hand in / grade locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## How to play

- **Move:** arrows / WASD / vi-keys (`h j k l`, diagonals `y u b n`). Bump a foe to strike it at the quoted price.
- **1–6:** the priced actions — strike, shove, throw stone, brace, use gear, wait/breathe.
- **g:** take gear underfoot; with full hands, `g` cycles which piece to leave and **G** confirms the swap (carry limit 3). **?** help. **r** new seed.
- **Seed:** shown in the panel; `?seed=glacier-555` replays the exact pass, quest and clue. Screenshot states: `?shot=encounter|pass|return|outcome&seed=glacier-555`.
- **Win:** settle the quest in region 8–9, then return west to `H` in region 1. **Lose:** HP or cold runs out — the outcome panel reports seed, quest, turns and cause.

## Design notes

- Deterministic seeded RNG (`game/src/rng.js`): one seed = one pass, one quest, one true clue.
- Source split by job: `rng.js` (seeds), `gear.js` (7 gear, gates, carry limit), `world.js` (nine regions, quest/clue, return mutation), `foes.js` (telegraphed intent), `combat.js` (the priced action bar and terrain weapons), `render.js` (strip map, region, panel), `input.js` (keyboard turns), `shots.js` (staged screenshot states), `main.js` (wiring).
- Alpine-night palette, big glyphs, few panels — the map, quest, clue, gear and intent read at a glance, even shrunk.
- No network, no external assets, no libraries. **Art: original ASCII glyphs drawn in code — no external asset pack** (credited on screen, as required).

<sub>Entered on [make.fun](https://make.fun/?ref=ws337zp2&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
