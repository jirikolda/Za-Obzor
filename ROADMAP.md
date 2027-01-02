---
name: za-obzor
description: Development manual for the game "Za obzor". Read before changing its code, Czech texts, balance, art or save format.
---

# Za obzor: development manual

Slow web caravan game in Czech, mostly for phones, about 4 short visits a day. A wagon pulled by **one donkey** crosses a procedural land in about 15 days (10-20). Each visit shows a surprise and asks one small permanent decision.

The code is the truth for numbers and field formats (file headers document them). If this file disagrees with the code, trust the code and fix this file.

## How to work
- Read only the files the task touches (map below). One chat per larger piece of work.
- Commit straight to `main` unless told otherwise. Publish the artifact only when asked.
- Test logic in Node; take screenshots only for visual changes.
- `npm test` must pass (`node --test test/` fails on Node 22). `fx: slanted weather` corner coverage is flaky (`Math.random`).
- **Definition of done:** every new or changed feature that affects how the game works must be written into this file as part of the same task, in the same commit or push. A task is not finished until this file matches the game (rules, systems, code map, invariants, tools).

## Tech and running
- Plain HTML/CSS/JS ES modules. No framework, build step, backend or npm dependencies. `package.json` needs `"type": "module"`.
- Run locally over HTTP, e.g. `python3 -m http.server` (modules do not load from `file://`).
- Font Jersey 10 (never bold; sizes run large). Default seed `long-road`.
- Text and tuning live in `js/data/`; logic in `js/`.

## Design rules
1. Time does the work. Missing a day is never a failure.
2. Every visit has a surprise, even a 60-second one.
3. One meaningful, permanent choice per visit.
4. If the player is away, the crew decides by traits (forks, events, towns after 6 h). Exceptions: a night raid, and someone already sent into the cave, always wait; nothing moves or is consumed. A cave nobody was sent into is passed by after 6 h.
5. Soft failure only: no game over, no deaths, never a dead save. Someone who `leave`s only stops travelling.
6. Simulation is lazy, pure, deterministic (see below).
7. Biomes, not the real world, set the mood: no real dates, seasons or weather. In-game time comes from the step.
8. Local storage only (guarded with try/catch); export/import; warn before destructive actions. No multiplayer.

## How the simulation works (`js/sim.js`)
- One step = 10 real minutes; 144 steps = a day. `tick` catches up on open, at most 3 days; the rest is dropped. A clock set backwards only re-anchors.
- Step N uses `hash(seed, N)`, never a running RNG, no clock, no `Math.random`. Each kind of roll has its own salt (`SALT`, `WEATHER_SALT`, raid salts); never reuse one.
- State functions return a new state (`advanceTo`, `choose`, `chooseEvent`, `townDo`, `townLeave`, `raidDo`, `caveDo`) and `null` when the action is not allowed.
- Order in a step: item effects, healing, crew takes over town/fork/event/cave after 6 h, raid check, event slot (cave first, then romance beat), then weather mood, supplies, movement, milestones.
- The caravan halts at a fork, town, event with choices, raid or cave. Junctions with one way out are passed.
- Every player and crew decision goes to `s.decisions`; `replay` must rebuild the journey from them. Crew picks read traits and hash only, never `res` or morale.
- Game state `g` is the road graph (`buildGraph(generateWorld(seed))`). Tests may set `g.raids = false`, `g.caves = false` or `g.deck`.

Time units differ, watch them:

| What | Unit |
|---|---|
| Item `days`, injuries, romance gaps | 144 steps |
| Supply rates (`SUPPLY.DAY`) | 22 travelling steps |
| Event `cooldown` and `after` | written in steps, scaled by `COOLDOWN_SCALE` 1/6 |
| Weather block | 18 steps (3 h) |
| Event slot | every 6 steps (1 h), 70 % chance |
| In-game hour | 6 steps; the journey starts at 7:00 |

## Code map

| Area | Files |
|---|---|
| Screens, UI wiring | `js/main.js`, `index.html`, `css/style.css` |
| Map | `worldgen.js` (terrain, towns, roads), `roadgraph.js`, `mapimage.js`, `mapview.js` (camera, input), `fog.js` |
| Simulation, save | `sim.js`, `state.js`, `pack.js`, `rng.js`, `backup.js` |
| Events | `events.js` (engine, validation, format), `data/events*.js` |
| Crew | `crew.js`, `data/crew-data.js` |
| Supplies, weather | `supplies.js`, `weather.js`, `weatherfx.js` (visual only) |
| Towns | `town.js`, `data/town-data.js` |
| Visit screen | `visit.js`, `scene.js`, `sprites.js`, `data/visit-data.js` |
| Campfire | `talk.js`, `campfire.js`, `campfolk.js`, `data/talk-data.js` |
| Raids | `raid.js` (rules), `raidview.js`, `data/raid-data.js`, `data/raid-art.js` (generated) |
| Mountain cave | `cave.js` (rules), `caveview.js`, `data/cave-data.js` |
| Romance | `love.js`, `data/events-love.js` |
| Endings, shelf | `ending.js`, `legacy.js`, `trophy.js`, `data/ending-data.js` |
| First days | `onboarding.js`, `story.js`, `land.js` (milestones, road hints) |
| Opening notes | `moments.js`, `data/moments-data.js` |

## Game systems
- **Start:** welcome screen (world key), then departure day in the home town: pick 5 of 8 people and fill the wagon. Splash `#splash` shows at least 2 s on load.
- **Visit screen:** opens by itself after 3 h away or when a decision waits. Scene, digest of what happened, the one pending decision.
- **Crew:** 5 at start, 3 minimum, 8 maximum. Roles scout, cook, wright, healer, trader, guard; 2-3 traits; skills 0-5; pair relationships -2..2.
- **Supplies:** food, water, morale, cart (0-100) and coin. Empty stores slow the caravan and sour the mood; it never stops.
- **Events:** about 380, most with choices. Filtered by biome, progress, stores, weather, traits, skills, pairs, items and flags.
- **Moments:** 450 no-choice, no-effect notes added to the journal on opening the game, at most one per 60 min. Not drawn by the sim.
- **Things and companions** (`items-data.js`): all in `s.items`; companions set a flag of the same id and leave after `days`. The lent "Oslík" is a second, temporary donkey, not the one pulling the wagon. Effects are in `BOON`.
- **Towns:** market, rest, recruit, rumour, choice of road out. The crew runs errands after 6 h.
- **Raids:** forest nights only, at most 3 a journey, due by progress. 7x7 puzzle with logs, crates, barrels and up to 2 guards; nothing on the outer ring; the dog adds one blocker. Maps have no spare piece.
- **Mountain cave:** rare (mountain roads only, at most two a journey and at least a day apart; many journeys find none), only with more than 3 members. The player passes by or sends one fit member in; the crew alone always passes by. A 6x6 logic puzzle: numbers count neighbouring pits (8 ways), walking is 4 ways, loot is visible and never on a pit, every layout can be finished without guessing, the torch is the solver's path plus 3. Out early keeps the loot, a dead torch halves it. A fall loses the member who went in for good (too badly hurt to go on: they leave, nobody dies) and the loot. A scout anywhere in the crew checks one cell, a wright forgives one fall. Each move is a saved decision, so reloading takes nothing back.
- **Campfire:** one new memory per 3 real hours from one member (`tellerOf`); each journey tells one of three chapters per role; hearing one out is an achievement. No effect on the sim.
- **Romance:** at most one man-woman pair with relationship 2 per journey; beats in order from `s.flags` (`love-*`); `story` events are never drawn at random; one player choice before the confession.
- **End:** title by losses and morale, chronicle, trophy on the shelf, one heir (person, item or coins) for the next journey.

## Czech text rules
- All player-facing text is natural Czech with gender agreement; town and crew names are English.
- Names never decline: nominative or a fixed phrase ("města {from}") only.
- Gendered forms for one person: `{who|šel|šla}`; campfire speech uses `{masc|fem}`.
- Two people in one sentence: present tense, no gendered past.
- Placeholders: `{who}`, `{who2}`, `{who.role}`. Counts go through `plural()` (`main.js`).
- The wagon is pulled by a donkey: singular "osel". No horses anywhere in the world; other travellers' animals are donkeys too (oxen, camels, mules and cattle are fine).

## Adding content
**Event:** add to the matching `data/events-*.js`; format is in the header of `events.js`.
- Unique kebab-case `id`; never rename or reuse an existing one (saves store them).
- Either `effect` or at least two `choices` with `cs`, `out`, `effect`, `pref`.
- Effects that can make someone `leave` only fire above 3 members.
- Then run `npm test` (`validateDeck` catches bad fields).

**Ordering matters** (picked or remembered by index): append rumours, moments (ids are group + position) and campfire role stories at the end.

**Road hints** (`land-data.js`) claim what a biome costs; keep them in step with `BIOME_SPEED` and `supplies-data.js`.

**Item or companion:** `ITEMS` and, if it does something, `BOON` plus the code that reads it (`sim.js`, `supplies.js`, `town.js`); optionally an epilogue line and `KEEPSAKE` art (`scene.js`).

## Code invariants
- Save shape change: bump `SAVE_VERSION` (now 17), add a migration, extend `validate` (`state.js`).
- The stored save is packed (`pack.js`): a new journal field goes into `EXTRA`, a new decision shape into both packers.
- Map output change: bump `WORLD_VERSION` (now 2); `generateWorld(seed, { ver })` must still build older maps.
- Editing the event deck must not strand saves.
- For crew actions or costs use `active()` or `fit()` (`crew.js`), not `s.crew`, which keeps departed members.
- Storage keys keep their old names (`dlouha-cesta.*`, `longroad.*`); renaming loses players' progress.

## Tools
- `node tools/tune-journey.mjs [seeds] [KEY=value]`: journey length and how busy days are. Reference: four visits a day, median 15 days (5-95 % about 12-39); once a day, 23.
- Proofreading (`tools/proofread-cs.mjs`): `extract` writes `proofread/texty-cs.md` and `map.json`; `apply <file>` writes corrections into the sources. Apply before editing sources. Before re-extracting, run `apply proofread/texty-cs.md --dry`: it must report 0 changes, or edits would be lost. `extract` needs `acorn` (set `ACORN` to its path).
- Art originals are in `assets/scene/source/`; rebuild with `tools/convert-{scene,camp,arrival,raid}-assets.py`, `make-splash.py`, `make-ui-icons.py` (Pillow; some need numpy, scipy). Wagon part positions are set in the scene script; after rebuilding, sync `LOOK[..].ground` (`visit-data.js`).

## Publishing
- Live artifact: slug `9aaeb469-e714-4a2a-87cb-7bb0c4dd1645`, https://claude.ai/artifact/L6rFVnR2MQjSwibVmtCrJY. It lags the repo.
- To publish: `get_artifact`, then `publish_files` in `patch` mode.
- The artifact sandbox has no service workers, downloads, push or outside fetch, so the deck is JS, not JSON. Those features would need separate hosting.

## Ideas
`CREW-BEHAVIOR.md` (Czech) holds ideas for deeper crew behaviour. It is not a plan, and the design rules above win over it (for example, no deaths).
