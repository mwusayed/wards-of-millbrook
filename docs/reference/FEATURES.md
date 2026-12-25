# Feature catalogue

Every system the game ships or is built with, under a stable id. For each: what the player gets, how it works from
input or simulation to the visible result, where it is tuned, what it saves, how it is verified, and where its design
and history are. Paths are relative to the repository root; `npx tsx scripts/docs/check.ts` checks that every path and
`file#symbol` reference here still exists.

**Status key:** *shipped* (in the public build), *branch* (on `playcanvas-port`, not published), *dev* (a tool for
building or testing, not in the game).

**How a frame flows** (the normal entry point for almost everything below): the PlayCanvas loader
(`playcanvas/wardsgame.js`) fetches the bundle → `playcanvas/bridge/entry.ts` starts the game with a PlayCanvas renderer
behind a Three.js-shaped shim (`pcrenderer.ts`, `three-shim.ts`) → `src/main.ts` runs the loop: input → player
movement and collision → `src/sim/state.ts#tick` (needs, time, debt) → story (`src/sim/story.ts#updateQuests`) →
townsfolk, enemies and world updates (`src/render/*`) → HUD (`src/ui/hud.ts`). All rules live in `src/sim/` (pure
TypeScript, no DOM), tested headlessly.

## Foundations

| Id | Feature | Status | Player-facing behaviour | Implementation (entry → state → result) | Save | Verification | Design / history |
|---|---|---|---|---|---|---|---|
| F01 | Boot and loading | shipped | Title screen: New game, Continue, Load game | `playcanvas/wardsgame.js` reads the bundle's bytes (gzip by magic number, P24 fix) → `playcanvas/bridge/entry.ts` → `src/main.ts` title (`#go`, `#loadslot`) | — | `playcanvas/tests/loader.cjs` (6/6) | `playcanvas/audit/P24_RELEASE.md` §9 |
| F02 | Time and the day | shipped | 1 game minute per real second; day/night; the clock on the HUD | `src/sim/state.ts#tick` advances `s.minutes`; `src/sim/clock.ts`; `src/sim/days.ts#dayInfo` | `minutes` | `tests/sim.test.ts` | `docs/gdd/core-loop.md` |
| F03 | The body: eight needs | shipped | Needs fall and rise; penalties when strained | `src/sim/balance.ts` (`START_NEEDS`, `NEED_MODIFIERS`), applied in `tick`; HUD bars | `needs` | `tests/sim.test.ts` | `docs/gdd/body-needs.md` |
| F04 | Health, wounds, collapse | shipped | Wounds cap health; a collapse wakes you at home next morning for a fee | `src/sim/state.ts#collapse` | `hp`, `wounds`, `stats.collapses` | `tests/sim.test.ts` | `docs/gdd/body-needs.md` |
| F05 | Stations and use | shipped | E at a bed, basin, privy, table, cistern, desk… | `src/render/world.ts` builds `interactables`; `src/main.ts` interact → station action | per station | `playcanvas/tests/legal-audit.cjs` | `docs/DESIGN.md` §2 |
| F06 | World, collision and climbing | shipped | Local spatial index (ADR-024). Walls, furniture, mantling low edges | colliders `src/render/world.ts`; `src/sim/climb.ts#mantleTop` | — | `tests/sim.test.ts` (climb cases) | `docs/TDD.md` |
| F07 | Saves | shipped | Autosave (Continue) and three slots | `src/sim/state.ts#serialize` / `#deserialize`, key `wards-of-millbrook-save-v1`; slots in `src/main.ts` | everything | `tests/sim.test.ts`, playtest UI save/load | `docs/gdd/saves-settings.md` |
| F08 | Settings and rebinding | shipped | Graphics, audio, controls, accessibility (camera motion, run toggle, text size, high contrast, HUD opacity) | `src/render/settings.ts` (`ACTIONS`, `DEFAULT_BINDINGS`), stored under `wards-of-millbrook-settings` | settings only | `playcanvas/tests/qol.cjs`, `mobile/options.cjs` | `docs/UX_ACCESSIBILITY.md` |
| F09 | Difficulty | shipped | Chosen at New game; changes fees and pressure | `src/sim/balance.ts` `DIFFICULTY` | `difficulty` | `tests/sim.test.ts` | `docs/gdd/core-loop.md` |
| F10 | Audio, music, cues | shipped | Footsteps, weapons, mood music, readable cues | `src/render/audio.ts`, `music.ts`, `cues.ts` | — | `tests/cues.test.ts` (in test:routine) | `docs/ART_BIBLE.md` |
| F11 | Animation and rig | shipped | Local change to the standing and turning carry pose (`stationaryPose`, tested by `tests/rig.test.ts`). Procedural rigged people and beasts; first and third person | `src/render/rig.ts`, `acts.ts`, `viewmodel.ts` | — | `tests/rig.test.ts`, `tests/acts.test.ts` | `docs/gdd/animation.md` |
| F12 | Performance overlay | shipped | Settings → show performance | `src/render/perf.ts` | — | `playcanvas/tests/region-perf.cjs` | `docs/TDD.md` §9 |

## Living and working

| Id | Feature | Status | Player-facing behaviour | Implementation | Save | Verification | Design / history |
|---|---|---|---|---|---|---|---|
| F20 | Debt and instalments | shipped | 300 crowns; 60 due weekly; two misses end the game | `src/sim/balance.ts` (`INSTALMENT`, `MISSES_TO_GAMEOVER`); `tick` checks the due day | `debt`, `missed` | `tests/sim.test.ts` | `docs/gdd/economy-debt.md` |
| F21 | Ledger shifts and cases | shipped | Bookkeeping at the Counting House; reconciliations, invoices | `src/sim/ledger.ts#generateShift`, `#checkPosting`; `src/sim/cases.ts#makeCase` | `shift` | `tests/sim.test.ts` | `docs/gdd/work.md` |
| F22 | Contract board | shipped | Sweeps, courier letters, recoveries; pay by danger | `src/sim/contracts.ts` (`generateBoard`); kills credited in `src/sim/state.ts#onKill` by tag | `active`, `board` | `tests/sim.test.ts` | `docs/gdd/work.md` |
| F23 | Shops and services | shipped | Market, bakery, smith (incl. the blasting charge), debt clerk, Trust | `src/sim/reach.ts#buyFrom`; talk-window services in `src/main.ts` | `inventory`, `crowns` | `tests/qol.test.ts` | `docs/gdd/items-activities.md` |
| F24 | Pack and items | shipped | Weight, use, drop, storage chest | `src/sim/pack.ts#assignPack`; inventory in `GameState` | `inventory` | `tests/sim.test.ts` | `docs/gdd/items-activities.md` |
| F25 | Skills and traits | shipped | Skills level with use; traumas and traits from hard events | `src/sim/skills.ts#levelOf`, `#rollTrauma` | `skills`, `traits` | `tests/sim.test.ts` | `docs/CHANGELOG.md` v0.6 |
| F26 | Factions, dialogue and the feed | shipped | Five factions drift; lines remember you | `src/sim/dialogue.ts#greet`, `#remember`; `src/sim/feed.ts` | `factions`, dialogue memory | `tests/sim.test.ts` | `docs/gdd/factions-dialogue.md` |
| F27 | Door events | shipped | Visitors at your door with choices | `src/sim/events.ts#pickDoorEvent`, `#runDoorOption` | flags | `tests/sim.test.ts` | `docs/CHANGELOG.md` |
| F28 | Weather | shipped | Rain, fog; spells and travel feel it | `src/render/weather.ts`; `src/sim/days.ts#weatherSpellMult` | — | `tests/sim.test.ts` | `docs/CHANGELOG.md` v0.6 |
| F29 | Quality of life (P-pack batch) | shipped | Use furniture from any side; knock-out recap; hit direction; look keys; urgent-need pointer | `src/sim/reach.ts`, `src/sim/recap.ts#hitBearing`, `src/sim/urgency.ts#nearestRelief` | — | `tests/qol.test.ts`, `tests/urgency.test.ts`, `playcanvas/tests/qol.cjs` | `playcanvas/audit/` (QoL) |

## Combat and danger

| Id | Feature | Status | Player-facing behaviour | Implementation | Save | Verification | Design / history |
|---|---|---|---|---|---|---|---|
| F30 | Firearms and melee | shipped | Revolver (reload, recoil), melee, dodge | `src/render/viewmodel.ts`; firing and hits in `src/main.ts` | ammo in `inventory` | `playcanvas/tests/sweep.cjs` | `docs/gdd/firearms-combat.md`, `docs/gdd/arms.md` |
| F31 | Magic | shipped | Five spells; mana tied to food and water | `src/sim/balance.ts` `SPELLS`; casting in `src/main.ts` | `sparkLearned` | `tests/sim.test.ts` | `docs/gdd/magic.md` |
| F32 | Enemies: senses, calls, cover, packs | shipped | Hear shots and steps, search, call for help, flee, take cover, hunt in roles | `src/render/enemies.ts`; `src/sim/senses.ts#searchPoint`, `calls.ts`, `cover.ts#chooseCover`, `enemynav.ts` | — | `npm run test:enemies`; `playcanvas/tests/enemy-ai.cjs`, `enemy-sense.cjs`, `enemy-nav.cjs` | `docs/gdd/enemies.md`; P13–P16 in `playcanvas/audit/` |
| F33 | Animal habits | shipped | Day and night habits, dens and patrols | `src/sim/habits.ts#habitFor` | — | `tests/habits.test.ts`; `playcanvas/tests/habits.cjs` | P17 |
| F34 | Bosses and dungeons | shipped | Old Mill (Shade Patriarch), Sunken Chapel (Cinder Wraith), Barrow of King Orm, mine, sea cave | `src/render/boss.ts`, `chapel.ts`, `wraith.ts`, `barrow.ts`, `mine.ts`, `seacave.ts` | quest flags | `tests/sim.test.ts` | `docs/gdd/bosses.md` |

## The world and its people

| Id | Feature | Status | Player-facing behaviour | Implementation | Save | Verification | Design / history |
|---|---|---|---|---|---|---|---|
| F40 | Regions, roads and gates | shipped | Millbrook and the Vale; the East Road to Ashford; the West Road to Fernhollow; the Saltway to Gullhaven through the Salt Gap | `src/render/world.ts`, `east.ts`, `west.ts`, `south.ts`; `src/sim/south.ts` (the gap); see [WORLD.md](WORLD.md) | `discovered`, gap flags | `npm run test:regions` | `docs/gdd/world-travel.md`, `westmarch.md`, `saltway.md` |
| F41 | Map and travel | shipped | Map (M); walk to a place you know | `src/ui/map.ts#openMap` | `discovered` | `playcanvas/tests/qol.cjs` | `docs/gdd/world-travel.md` |
| F42 | Townsfolk schedules (source walkers) | shipped | People keep their hours and walk their routes | `src/render/npcs.ts` (`Townsfolk`), `npcs_east.ts`, `npcs_west.ts`, `npcs_south.ts`; detours `Townsfolk.router` | — | `tests/walker.test.ts`; `playcanvas/tests/week.cjs` | P08, P12; [WORLD.md](WORLD.md) |
| F43 | Homes and daily life | shipped (doorway changes local) | Residents sleep, eat, wash and chat at real furniture. They take turns at entrances and retry a refused walk once. | `src/sim/routine.ts#planDay`, `residents.ts`, `reserve.ts#doorQueueStands`, `#claimDoorWait`; `src/render/life.ts#doorway`, `homes.ts`, `town-homes.ts`, `region-homes.ts` | — | `npm run test:routine`, `test:regions`; `tests/doorway.test.ts`; `playcanvas/tests/life.cjs`, `town-week.cjs` | P09–P11, P20–P23; doorway queue fix (Dec 2026) |
| F44 | Navigation service | shipped (short route fix local) | (behind F42/F43) walk grids per floor with doors | `src/sim/nav.ts` (`NavWorld`, `findPath`, `detourVia`) | — | `tests/nav.test.ts` | P10; [WORLD.md](WORLD.md) |
| F45 | Window lights and chimney smoke | shipped | A home's windows glow and its chimney smokes while someone inside is awake; trades and inns smoke in their hours | `src/render/lights.ts`; `src/render/smoke.ts`; `src/sim/envlife.ts#awakeHomes`, `#chimneyLit` | — | `playcanvas/tests/lights.cjs`, `playcanvas/tests/polish.cjs` | P18 |

## Story

| Id | Feature | Status | Player-facing behaviour | Implementation | Save | Verification | Design / history |
|---|---|---|---|---|---|---|---|
| F50 | Quest engine and journal | shipped | Quests, stages, the tracked objective and compass, the journal | `src/sim/story.ts` (`QUESTS`, `#updateQuests`, `#chooseTalk`, `#talkChoices`); journal in `src/ui/panels.ts` | `quests`, `story.flags` | `tests/sim.test.ts` | `docs/gdd/quests-story.md`; [STORIES.md](STORIES.md) |
| F51 | The main story and its endings | shipped | mq0–mq4; Aldric's verdict by where the stones went; free play after | `src/sim/story.ts#aldricVerdict`; ending screen in `src/main.ts` | `story.ending`, `freePlay` | `tests/sim.test.ts`, `playcanvas/tests/closing.cjs` | [base-main](stories/base-main.md) |
| F52 | Side stories (base) | shipped | 24 side quests across the Vale and the regions | `src/sim/story.ts`, `src/sim/west.ts`, `src/sim/south.ts` | `quests` | `tests/sim.test.ts` | [base-side](stories/base-side.md) |
| F53 | The Charter of the Living: framework | branch | After the true ending: 60 quests, evidence, knowledge, decisions shown before commitment | `src/sim/charter.ts` (state in `story.flags` `mbx:` keys, `CHARTER.enabled`), `charter_kit.ts`, `charter_quests.ts`; props in `src/render/charter.ts` | `story.flags` (`mbx:`) | `npm run test:charter`; `playcanvas/tests/charter.cjs` | `narrative/` N00–N11; [STORIES.md](STORIES.md) |
| F54 | Charter main line and finale | branch | M01–M12: the investigation, the hearing, a permanent policy, the finale fight or shutdown, the closing | `src/sim/charter_main.ts`, `charter_finale.ts`; projection spawns in `src/main.ts` | `mbx:` | `tests/charter_main.test.ts`, `tests/charter_finale.test.ts`; route Q | [charter-main](stories/charter-main.md) |
| F55 | Charter repeatable work | branch | Repairs, deliveries, hazard reports, inspections; one fee per instance | `src/sim/charter_work.ts` | `mbx:v:k*`, `mbx:n:paid:*` | `tests/charter_work.test.ts` | [charter-work](stories/charter-work.md) |
| F56 | The Weight of Rain: rooms and jobs | shipped | After the Charter: ten main jobs, eight side stories, two paid rounds, seven rooms under the mill, twelve machines worked by hand | `src/lowglass.ts`, `src/lowglass_play.ts`, `src/lowglass_works.ts`; rules in `src/sim/lowglass/jobs.ts`, `works.ts`, `rounds.ts` | `story.flags` `lg:` keys; `extra.lowglass` during a visit | `npm run test:lowglass`; `playcanvas/tests/lowglass/chapter.cjs` | [LOWGLASS](../dev/LOWGLASS.md); [records](stories/weight-of-rain.md) |
| F57 | The rain fork | shipped | B takes it out; six techniques on 1 to 6, each with a price and a reason when it says no | `src/sim/lowglass/fork.ts`, `weather.ts`, `combat.ts`; `src/ui/lowglass.ts` | `lg:step`, `lg:fact` | `tests/lowglass_fork.test.ts`, `tests/lowglass_weather.test.ts`; `playcanvas/tests/lowglass/fork.cjs` | [LOWGLASS](../dev/LOWGLASS.md) |
| F58 | The works' machinery | shipped | Eight kinds with their own tells; each can be stopped without a blow | `src/sim/lowglass/profiles.ts`, `machines.ts`, `crew.ts`, `boss.ts`; `src/lowglass_foes.ts` | `lg:foe` | `tests/lowglass_machines.test.ts`, `tests/lowglass_crew.test.ts`; `playcanvas/tests/lowglass/works.cjs` | [LOWGLASS](../dev/LOWGLASS.md) |

## Auto Play and tools

| Id | Feature | Status | Player-facing behaviour | Implementation | Save | Verification | Design / history |
|---|---|---|---|---|---|---|---|
| F60 | Auto Play | shipped (Charter awareness on branch, route fixes local) | ] on/off, [ mode; five modes; waits at final choices | `playcanvas/bridge/autoplay/index.ts` (loop), `arbiter.ts`, `planner.ts`, `story.ts`, `sidestories.ts`, `fortune.ts`, `selfcare.ts`, `explore.ts`, `safety.ts`, `combat.ts`, `nav.ts`, `menus.ts` | `wards-autoplay-memory` (separate key) | `playcanvas/tests/control.cjs`, `modes.cjs`, `planners.cjs`, `legal-audit.cjs`; `tests/charter_bot.test.ts`, `tests/bot_nav.test.ts` | [AUTOPLAY.md](AUTOPLAY.md) |
| F61 | Debug hooks | dev | `window.__game`, `__autoplay`, `__ch` | `src/main.ts` (`__game`), `playcanvas/bridge/autoplay/index.ts` (`__autoplay`) | — | used by every harness | [TESTS.md](../dev/TESTS.md) |
| F62 | Browser test harness | dev | — | `playcanvas/tests/*.cjs` (Playwright, the bundle served by `serve-route.cjs`); playtest runs in `playcanvas/tests/playtest/`, including the pause and menu checks in `playcanvas/tests/playtest/handoff.test.cjs` | — | [TESTS.md](../dev/TESTS.md) | [TESTS.md](../dev/TESTS.md) |
| F63 | Build and release | dev | — | `playcanvas/build.mjs` (esbuild → `playcanvas/dist/` (game.js and game.js.gz)); PlayCanvas Editor upload; see [BUILD.md](../dev/BUILD.md) | — | `playcanvas/tests/loader.cjs` | `playcanvas/audit/P24_RELEASE.md` |
| F64 | Navmesh pilot | dev | — | `tests/navmesh-pilot/pilot.ts`, `doors.ts` (Recast 0.44.0, dev dependency only) | — | `playcanvas/audit/playtest/navmesh-pilot.json` | [WORLD.md](WORLD.md#navmesh-pilot) |
| F66 | Touch controls | branch | a floating stick, a swiped view, deed buttons, a weapon ring; left hand, sizes, moved buttons, aiming help, lock-on | `src/touch/logic.ts` (rules), `layer.ts` (fingers), `style.ts`; `src/main.ts` (`thumb`, `touchFrame`) | `wards-of-millbrook-settings` | `tests/touch.test.ts`, `playcanvas/tests/mobile/fingers.cjs`, `arrange.cjs`, `options.cjs`, `back.cjs` | [MOBILE.md](../player/MOBILE.md), [research](../dev/MOBILE-RESEARCH.md) |
| F67 | Phone and tablet layout | branch | the HUD and every panel fitted to the screen, upright and sideways, clear of the notch | `src/touch/style.ts`, `src/ui/hud.ts` | — | `playcanvas/tests/mobile/panels.cjs` (14 sizes) | [compatibility](../qa/MOBILE-COMPATIBILITY.md) |
| F68 | Auto Play by hand | branch | the strip and the window; taking over, carrying on, journeys, errands, fights handed over; waits while you look at a panel; stops and says so when the page is hidden | `playcanvas/bridge/autoplay/hand.ts`, `sheet.ts`, `index.ts` | `wards-autoplay-options`, `wards-autoplay-session` | `tests/hand.test.ts`, `playcanvas/tests/mobile/auto.cjs`, `back.cjs` | [AUTOPLAY.md](AUTOPLAY.md#by-hand-0110) |
| F69 | Installable game | branch | Home Screen icon, play without a network, updates when asked | `playcanvas/pwa.mjs`, `playcanvas/pwa/sw.js`, `boot.js`; `src/ui/app.ts` | — | `playcanvas/tests/mobile/app.cjs` | [BUILD.md](../dev/BUILD.md#the-installable-game) |
| F70 | Save files | branch | all saves out to one file, and in again after showing what it holds | `src/sim/savefile.ts`, `src/ui/savefile.ts` | reads and writes the ordinary slots | `tests/savefile.test.ts`, `playcanvas/tests/mobile/app.cjs` | [MOBILE.md](../player/MOBILE.md) |
| F71 | Quality and pace | branch | six qualities, a first guess for a new phone, a resolution that follows the frame time | `src/render/pace.ts`, `src/render/world.ts` (merging), `playcanvas/bridge/pcrenderer.ts` | settings | `tests/pace.test.ts`, `playcanvas/tests/mobile/quality.cjs`, `merged.cjs`, `same.cjs` | [PERFORMANCE.md](../qa/PERFORMANCE.md) |
| F72 | Graphics taken away | branch | the game is saved, says so, and picks up when they return | `playcanvas/bridge/lost.ts` | saves first | `playcanvas/tests/mobile/app.cjs` | [PERFORMANCE.md](../qa/PERFORMANCE.md) |
| F73 | Game controllers | branch | play and every panel by controller | `src/input/pad.ts` | — | `tests/pad.test.ts`, `playcanvas/tests/mobile/pad.cjs` (simulated) | [MOBILE.md](../player/MOBILE.md) |
| F65 | Docs generation and coverage | dev | — | `scripts/docs/gen-stories.ts`, `scripts/docs/check.ts` | — | the check itself | this page |

## Changed in this pass (playtest and navigation, Dec 2026)
- **F42** now includes return waypoints for Mags and Treloar and extends the Fernhollow grid to the jetty and east exit. See the [regional sample](../../playcanvas/audit/playtest/local-dec20/regional-after.json).
  The npc-routes baseline had 16.2 s/day of visible wall-walking across three regions. Tests: `tests/walker.test.ts`.
- **F60:** regional walk grids (east, west, south) and portals; the Charter's main line in Story mode after the ending;
  decision stages left to the player ("Waiting for you"); bounded retries for uses that change nothing; a labelled test
  driver. Before/after: [AUTOPLAY.md](AUTOPLAY.md).
- **F50:** `Stage.decision` marks a stage that only a commitment ends (set by `src/sim/charter_kit.ts`).
