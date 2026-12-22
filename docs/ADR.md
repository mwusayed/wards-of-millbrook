# Architecture decision records

Each record: the context, the decision, and what it costs. New decisions are appended; a reversed decision is
marked *Superseded by ADR-n*, not deleted.

---

### ADR-001 — No engine: Three.js in one page
- **Context.** The game is published as a claude.ai artifact: one HTML page plus files, opened in a browser, no installer.
- **Decision.** Write the game directly on Three.js with TypeScript and Vite. No game engine, no physics library.
- **Consequences.** Full control of the frame loop, small bundle, nothing to license. We write our own collision
  (circles against boxes), animation, AI and UI. (v0.1)

### ADR-002 — Rules apart from the scene
- **Context.** Body needs, money, quests and combat numbers must be testable quickly and without a GPU.
- **Decision.** `src/sim` is pure TypeScript with no Three.js or DOM. The scene reads the state; it never owns rules data.
- **Consequences.** 70 rules tests run in about a second. A little duplication where the scene keeps its own
  positions and animation state. (v0.1)

### ADR-003 — Procedural art, no asset files
- **Context.** Artifact size limits, no licensing questions, and a consistent look across many regions.
- **Decision.** Every model is built from primitives at load with flat-shaded standard materials; repeated props
  are instanced. No textures, models or sound files.
- **Consequences.** Tiny downloads and one coherent style (see `docs/ART_BIBLE.md`). Detail comes from shape and
  colour, not texture. Load time grows with the world (still a few seconds). (v0.1)

### ADR-004 — A fixed pool of point lights
- **Context.** In WebGL, changing the number of lights recompiles every lit shader, which caused hitches when lamps came on.
- **Decision.** Six point lights exist from the start and move to the lamps nearest the player, fading out and in
  as they move (`render/lights.ts`).
- **Consequences.** Zero runtime recompiles and a fixed per-pixel cost. Far lamps look lit only through their
  emissive glass. (v0.3)

### ADR-005 — Compile every shader at load
- **Context.** First use of a material (a spell flash, the shower, a boss) caused a one-off stall.
- **Decision.** `prewarm()` makes hidden things visible, compiles the whole scene once, and hides them again.
- **Consequences.** A slightly longer load; no stalls in play. A new material must exist in the scene at load. (v0.3)

### ADR-006 — Inertial blending instead of crossfades
- **Context.** Crossfading clips (v0.3–v0.6) smeared walk cycles into mush and made attacks feel late.
- **Decision.** Follow the current clip exactly; when the clip changes or a joint jumps, decay the old offset with a
  critically damped spring (`Humanoid.apply`, `decay`).
- **Consequences.** Crisp cycles and smooth transitions at the cost of storing an offset and velocity per joint. (v0.7)

### ADR-007 — Gait phase driven by distance
- **Context.** Time-driven walk cycles slide the feet whenever speed changes.
- **Decision.** The gait phase advances by distance travelled divided by stride length (`Humanoid.stride`).
- **Consequences.** Feet plant at any speed; every walker must report its real speed. (v0.7)

### ADR-008 — Dungeon interiors off the map
- **Context.** Interiors need their own lighting, fog and music, and must not be visible from the overworld.
- **Decision.** Each interior is built at a far-away spot (the mill at z −320, the chapel at x 160 z −320, the mine
  at x 330 z −330). Doors teleport the player and set `world.dungeon`.
- **Consequences.** No streaming. Culling is trivial: while inside, only that interior draws. Area tests use
  coordinates (`inMillArea`, `inChapelArea`, `inMineArea`). (v0.4)

### ADR-009 — Region cells and static batching
- **Context.** The Eastern Reach tripled the world; Ashford alone drew about 590 meshes.
- **Decision.** Sort the overworld into 80 m cells shown only within fog distance + 25 m; inside each cell, merge
  meshes that share a material and never change. Anything animated is registered and left alone.
- **Consequences.** Ashford fell to about 280 draw calls. Every object animated after load must be registered or
  it will be frozen into a merged mesh. (v0.7; extended to static groups in v0.8)

### ADR-010 — Versioned saves with step migrations and forward fill
- **Context.** Players keep saves across updates.
- **Decision.** Each save carries a version. `deserialize` migrates one version at a time, then fills any field a
  newer build added from the new-game defaults (`NEW_V4()`).
- **Consequences.** Every pass adds defaults and a migration test. A field is never renamed in place. (v0.2, v5 in v0.7)

### ADR-011 — One game minute per real second
- **Context.** Body needs must matter within a session without being a chore.
- **Decision.** Time runs at 60× while live; sleeping, working and travelling skip time in chunks.
- **Consequences.** A game day is 24 real minutes of free play. Balance numbers are per game hour. (v0.1)

### ADR-012 — Synthesized audio
- **Context.** No sound files (ADR-003), but the world must not be silent.
- **Decision.** Effects and music are made with Web Audio at runtime from oscillators and noise.
- **Consequences.** Zero download size for audio; the sound palette is simple. Audio cannot be checked headlessly. (v0.3)

### ADR-013 — Test hooks ship in the build
- **Context.** Browser suites must drive the real published build.
- **Decision.** `window.__game` stays in production. Normal play never calls it.
- **Consequences.** A curious player can cheat from the console; acceptable for a single-player browser game. (v0.2)

### ADR-014 — Night spawns are tagged enemies that sink at dawn
- **Context.** The Downs should fill with the dead at night and empty by day, without a second enemy system.
- **Decision.** At 20:00 the game spawns enemies tagged `night` (counts from `W.nightSpawns`, which reads the crown's
  fate); at dawn each is told to `sink` (2.4 s, no reward, then removed). Spawns near the player rise out of the ground.
- **Consequences.** One code path for every enemy; nothing to save (night spawns are not persisted, and come back
  the next night or after a load). (v0.8)

### ADR-015 — The off-map dungeons are told apart by x
- **Context.** The barrow sits west of the mill under the map (x −180); the old test `inMillArea` (z < −270, x < 100)
  would have claimed it.
- **Decision.** Mill: −100 ≤ x < 100; barrow: x < −100; chapel: 100 ≤ x < 250; mine: x ≥ 250. Each also has its own
  region group for culling.
- **Consequences.** Saves made inside any dungeon restore into the right one. A fifth dungeon needs its own band. (v0.8)

### ADR-016 — Lighting is a mechanic, not only a mood
- **Context.** The art pillar is lamplight against the dark; the barrow boss is built on it.
- **Decision.** Braziers are light-pool anchors that can be switched on and off (`LightAnchor.on`), paired with a fire
  mesh. Darkness is a hemisphere-light level per dungeon (`world.barrowDark`), never a change in light count.
- **Consequences.** No shader recompiles when the lights go out (ADR-004 holds). The boss reads `lit` directly. (v0.8)

### ADR-017 — Characters and animals are baked into one skinned mesh each
- **Context.** The v0.8 bench measured up to 828 draw calls at Ashford against a budget of 400. A townsperson was
  ~24 part meshes (each drawn again in the shadow pass), so 18 visible people cost over 800 calls on their own.
- **Decision.** Every articulated model (the humanoid rig, hounds/wolves/boars, farm animals) is built from parts as
  before, then `bakeSkinned()` (`render/bake.ts`) merges the parts into one `SkinnedMesh`: one bone per existing
  joint, weight 1, part colours moved into vertex colours. Joints keep animating exactly as before. Parts with a
  special material (double-sided, see-through, glowing, metal, named) stay separate; parts sharing such a material
  on one joint are merged into one mesh. Culling uses the rest-pose bounds plus a margin.
- **Consequences.** About one draw call per character (plus shadow), from ~24. Worst heading anywhere outdoors fell
  to 371. Code that recolours a part after construction would no longer work (none does; `tint()` still works on
  the whole model). Two shader programs were added (skinned, skinned depth), compiled at load. (v0.8)

### ADR-018 — The shader prewarm forces each depth-material variant
- **Context.** three.js shares one depth material for shadows and only re-picks its program when instancing or
  skinning changes, so which variant (front, back, double-sided) gets compiled depends on draw order. The bench
  caught one compile during play: the double-sided instanced rocks at Copper Hollow.
- **Decision.** `prewarm()` draws, for each instanced shadow-caster material, a plain caster followed by an
  instanced one at the shadow box's centre, so every instanced depth variant exists before play.
- **Consequences.** Zero programs compiled during the bench route (22 at load, 22 after). A new instanced caster
  material is covered automatically. (v0.8)

### ADR-019 — Auto Play never makes a one-way choice; it waits for the player
- **Context.** The Charter's final choices (`TalkOpt.commit`) are permanent for a game. N03 added a guard so the bot
  never presses them. After the ending, the bot also needs to keep playing the Charter's main line without
  deciding for the player, and without looping on a decision stage's reversible options (M10's drafts).
- **Options.** (a) A policy table naming choices the bot may make (`COMMIT_POLICY`, empty); (b) skip the quest; (c) stop
  at the decision and wait.
- **Decision.** (c). A stage that only a commitment ends is marked `Stage.decision`. The bot presses each of its other
  steps once, goes to the person (or the place, for a dialog decision), says "Waiting for you: <options>" and holds
  until the stage moves. The guard (a) stays, empty.
- **Tradeoffs.** A bot-only playthrough stops at every main-line decision until a human answers; this is the intended
  behaviour. Sources: `playcanvas/bridge/autoplay/story.ts#decisionWaiting`, `tests/charter_bot.test.ts`. (Dec 2026)

### ADR-020 — Source walkers ask for a detour on their own via legs
- **Context.** P12b gave walkers a detour router for Millbrook only and deliberately left the source's own `via`
  waypoints untouched (faithful port). The playtest baseline measured walkers walking through walls in view in all three
  regions (16.2 s per day in total).
- **Decision.** The router uses whichever floor holds both ends, and each own via leg (and the last leg to the stop) is
  checked once as it begins. A clear leg returns `null` and is walked exactly as the source walks it.
- **Tradeoffs.** The source timetable can run a little late where a detour is longer (the source's own late walkers
  are recorded in P24). The F5 walk-through stays as the last resort. Sources: `src/render/npcs.ts`, `src/main.ts`,
  `tests/walker.test.ts`. (Dec 2026)

### ADR-021 — Keep the grid; the navmesh stays a pilot
- **Context.** The playtest brief asked for a navigation-mesh pilot on representative geometry, compared with the grid.
- **Evidence.** On a junction, two entrances and a locked door, both planners found every route with no segment through
  a wall, and both refuse the locked door. Recast was 10–300× faster per query and 0.2–5 % shorter, but passed
  0.32–0.35 m from walls against the grid's 0.45–0.63 m. One snapped goal passed 0.298 m from a collider. The library
  costs 130 KB gzipped plus a bake per floor. The shipped geometry has no stairs or steps to test floor handling on.
- **Decision.** Not adopted in the browser build. The problems found came from coverage, fixed in the grid users
  (ADR-020) and the bot (regional grids). The pilot stays in `tests/navmesh-pilot/` to re-run on new geometry.
- **Revisit when** query time becomes a frame-budget problem, or multi-floor buildings arrive. (Dec 2026)

### ADR-022 — Story records are generated from the game data and checked
- **Context.** A hand-written reference for 89 quests (60 of them new) would drift from the code.
- **Decision.** `scripts/docs/gen-stories.ts` writes one record per quest from the quest definitions, the narrative
  catalogue, the source and the tests. `scripts/docs/check.ts` fails on a missing or stale record, a broken link or
  path, a missing symbol, an unknown npm script, a control binding the guide does not show, or a feature without
  verification. How each arc was made is written by hand in `docs/reference/STORIES.md`. (Dec 2026)

### ADR-023 — Waiting outside a shared home
- Each of the seven shared homes currently has two residents. One can pass while the other waits at the authored
  place. More than one outside waiter is a stress case tested with extra claims.
- Keep one claim per crossing and one per occupied waiting place. Use the authored place first. Extra places must be
  at least one walker diameter apart and have a clear straight path from the first. If there is no room, wait in place.
- The reservations expire and stay out of saves. They control access to the doorway. They do not simulate body
  collisions or guarantee arrival order. See `src/sim/reserve.ts`, `src/render/life.ts` and `tests/doorway.test.ts`.

### ADR-024 — Skipping clear collision checks
- A CPU profile of travel on the eastern road showed the two-pass box solver was the largest named cost.
- The world indexes fixed footprints in four-metre cells with a one-metre margin. The fast path accepts a clear
  move only for a radius up to one metre. A possible contact still uses both ordered passes over the original
  list, since being pushed out of a box may put the walker inside a second box.
- Changing a door's height works through its existing reference. Replace footprints with splice and add them
  with push. Both invalidate the index. Never edit horizontal bounds in place. No index is saved.
- The bridge now compares its last transform at the precision of the source matrix. The 16-value CPU copy
  costs an extra 64 bytes per entry. GPU data remains unchanged. Sprites still face the camera every frame.

## ADR-025: One owner per evidence id; quest order is tested at random (22 Dec 2026)
**Context.** Two quests wrote the same evidence id. Every scripted route did them in the one order that worked, so 133 tests and 14
browser routes passed while the main story could be stopped for good.
**Decision.** An evidence id belongs to one quest, checked from the sources. `tests/charter_order.test.ts` also plays the Charter
with random players, who must finish every one-time quest. Old ids are read, told apart by provenance, and never rewritten.
**Consequences.** No migration. A new quest that reuses an id fails the suite.
