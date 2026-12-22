# World and navigation

## The map (game units are metres; x east, z south)
| Place | Where | Built in | Reached by |
|---|---|---|---|
| **Millbrook** (the square, homes, the Counting House, the market, the bakery, the smithy) | x −46…48, z −32…36 | `src/render/world.ts`, `src/render/town-homes.ts` | start |
| **The Whispering Vale** (the Old Mill and its cellar, the Whisper Stones, the cairns, the Sunken Chapel's door) | around the town, to x −72…100, z −36…140 | `src/render/world.ts` | open |
| **East Road → Brookfield** (farm) and **Ashford** (high street at z 12.5) | Brookfield x 84–142, Ashford x 205–310 | `src/render/east.ts`, `east-homes.ts` | the east road (portal at x 96) |
| **West Road → Fernhollow** (Lake Hallow) | x −305…−236 | `src/render/west.ts`, `region-homes.ts` | the West Gate (Renn's key), the West Road |
| **The Saltway → Gullhaven** and the lighthouse | x −24…156, z 300…392 | `src/render/south.ts` | the **Salt Gap** rockfall (z ≈ 147) must be blasted first (`src/sim/south.ts`) |
| **Dungeons:** the Old Mill cellar and the Sunken Chapel (with their bosses), the Barrow of King Orm, a mine, a sea cave | mill and chapel at z −385…−285 (separate spaces) | `boss.ts`, `chapel.ts`, `barrow.ts`, `mine.ts`, `seacave.ts` | hatches and doors (scripted transitions, not walkable geometry) |

**Locked crossings:**
- **The West Gate** opens with Captain Renn's key.
- **The Salt Gap** is a rockfall. Dorran sells a blasting charge (25 crowns); you set it with E and walk at least 12 m clear before the 8 s fuse burns down (`BLAST` in `src/sim/balance.ts`).
- **Home doors** are open in the shipped game. A locked door's box seals that home: all 22 were checked by `tests/navmesh-pilot/doors.ts`.

**Shared home entrances.** In `src/render/life.ts`, `LifeDriver.doorway` lets one resident through at a time.
The outside waiter keeps a claim on the authored waiting place until the door is available. Additional waiters in a
stress test use distinct places on the same side, up to `LIFE_QUEUE_PLACES`. The floor grid limits placement and
the claims expire without being written to a save. In `tests/doorway.test.ts`, Renn and Vole walk into the Watch
barracks in sequence. Separate tests simulate a blocked entrance and check all seven shared-home layouts.

**Refused routes.** A walker waits in place after a refusal. The driver checks progress against the intended
destination or its approach, retries once at three seconds, and reports a stall at ten seconds if still stuck.
A route within one cell retains both endpoints for distance calculations.

**No upper floors.** Every collider stands on the ground: `world.colliders` are boxes with a height and no base
height. The navigation service supports stair links between floors, but the shipped game declares none (`src/main.ts`
builds `NavWorld` with an empty stair list).

## Three ways things find their way
1. **The navigation service** (`src/sim/nav.ts`; used by residents and townsfolk detours).
   - Builds one grid per floor: `town` (Millbrook), `east-ashford`, `east-farm`, `west-fernhollow` and `south-gullhaven`.
     Cells are 0.25 m; the actor radius is 0.3 m.
   - Every collider taller than 0.05 m blocks. Home doors are boxes that block only when locked.
   - Answers with a path, or with a reason (`start-blocked`, `goal-blocked`, `no-route`).
   - `detourVia` returns the corners round a blocked straight line, or `null` when the line is clear.
2. **Townsfolk on source schedules** (`src/render/npcs.ts`) walk straight between their stops' `via` waypoints, with local
   steering (`walk()`). Far from the player they move without collision. Near the player, a walker that has made no
   progress for 2 s walks straight on through (F5, `a88c346`): a last resort that keeps the source timetable.
3. **Auto Play's own grids** (`playcanvas/bridge/autoplay/nav.ts`): see [AUTOPLAY.md](AUTOPLAY.md#movement-and-navigation).
   - They exist separately from the service because they are tuned for the player's body: 0.3 m radius; steps up to
     0.62 m are walked over; learned blocked cells from stuck events.
   - They cover the Vale (with Millbrook), the two dungeons and, since this pass, `east`, `west` and `south` areas joined
     by portals on the roads.

## Townsfolk routes: baseline, cause, fix
**Baseline** (`playcanvas/tests/playtest/npc-routes.cjs`, 819f80a; evidence in
`playcanvas/audit/playtest/npc-routes-baseline.json`). One game day per place, observer in the centre; walkers walking
through walls in view:

| Place | Millbrook | Ashford | Fernhollow | Gullhaven |
|---|---|---|---|---|
| Walkers | 0 | 4 | 4 | 1 |
| Seconds | 0 | 7.2 | 7.5 | 1.5 |

The Ashford spots were beside the high street near x 243–246 (z 17–28). The Fernhollow spots were around x −239 (z 5).

**Cause.**
- The detour router (`Townsfolk.router`, P12b `0b33d2f`) asked only the `town` floor.
- A walker's own `via` legs never asked it at all: a faithful-port rule, pinned by a test.

So in the regions, every via leg that crossed a wall was walked through.

**Fix** (`ea1b52a`):
- `src/main.ts` picks the floor that holds both ends of a leg (town or region).
- `src/render/npcs.ts` checks each own via leg, and the last leg to the stop, once as it begins. A clear leg gets
  `null` and is walked exactly as the source walks it.
- `tests/walker.test.ts` proves a via leg into a wall goes round by the door with no second spent in a wall.

**After the local changes.** I replayed the nine source-schedule walkers flagged in the original trace for 24 hours
at 30 ticks per second. The [candidate 6 geometry and routes](../../playcanvas/audit/playtest/local-dec20/regional-before.json)
and [local routes](../../playcanvas/audit/playtest/local-dec20/regional-after.json) used the same starting time and
fixed observer positions. The metric counts seconds in the walker's fallback mode, which allows it to cross obstacles.

| Sample | Walkers | Seconds before | Seconds after | Stops reached after |
|---|---:|---:|---:|---:|
| Ashford | 4 | 1.07 | 0 | 14 of 14 |
| Fernhollow | 4 | 6.87 | 0 | 11 of 11 |
| Gullhaven | 1 | 0.70 | 0 | 2 of 2 |

Mags now exits Ashford by the road and Treloar retraces his way out of the inn. The Fernhollow grid runs from
x = −311 to x < −234 so it includes Osric's jetty and both approaches to Cadoc's waypoint. Stops and hours stay
the same. This is an isolated comparison using the local walker with captured and edited routes. The full browser
measurement above uses a different population. See [test records](../dev/TESTS.md#results).

## Navmesh pilot
*Bounded pilot; not in the browser build.* Code: `tests/navmesh-pilot/pilot.ts` and `doors.ts`. Evidence:
`playcanvas/audit/playtest/navmesh-pilot.json` and `doors.json`.

**Input.** The game's own colliders, dumped from the running build by `playcanvas/tests/playtest/dump-geometry.cjs`
(1,779 colliders, 22 doors).

**Bake.** Recast via `recast-navigation` 0.44.0 (WASM, a pinned dev dependency only):
- the boxes become solids on a flat floor;
- cell 0.1 m, cell height 0.05 m, actor radius 0.3 m, height 1.8 m, climb 0.35 m, slope 45°;
- built per site: 15–515 ms per site in Node (the largest is the whole Ashford floor).

**Compared on the same geometry and routes** with the game's grid (`buildGrid`, 0.25 m cells, radius 0.3 m):

| Site | Routes | Both found | Through a wall | Path length (mesh vs grid) | Clearance (mesh / grid) | Query time (mesh / grid) |
|---|---|---|---|---|---|---|
| Junction: Ashford high street × hill road, with the ghosting walkers' stops | 6 (+1 snap test) | all | none | 0.2–5 % shorter | 0.32–0.35 m / 0.45–0.55 m | 0.013–0.029 ms / 0.27–6.8 ms |
| Entrance: the player's house (step → bed, → cistern) | 2 | both | none | 1–2 % shorter | 0.34–0.41 / 0.53–0.59 m | 0.009–0.011 / 0.07–0.08 ms |
| Entrance: the Counting House (square → ledger desk, clerk) | 2 | both | none | 0.3–1.5 % shorter | 0.40–0.61 / 0.63 m | 0.009–0.011 / 0.12–0.66 ms |
| Door permission: the bakery, open then locked | 1 | open: both; locked: both refuse | — | — | — | — |

- **Snapping.** A goal inside a wall: the grid answers `goal-blocked`. The mesh finds no surface within the 0.5 m
  bound and refuses rather than snapping further. The bakery goal at (12, 12) stands on furniture: the grid answers `goal-blocked`; the mesh snaps it by 0.5 m, its limit, and its path then passes 0.298 m from a collider, just under the actor radius (a point to watch if the mesh is adopted).
- **Partial routes.** With the bakery door locked, the mesh's path ends 2.7 m short, outside, and reports where.
- **Floors and steps.** No stairs and no step colliders (0.05–0.35 m) exist in the shipped game, so the step and
  slope limits and floor links had nothing to cross. This is recorded as absent, not as tested.
- **Browser cost** (not adopted): the WASM file is 340 KB raw, 130 KB gzipped (measured from the package), plus a
  per-floor bake at load.

**Conclusion.** On this geometry the grid produced no wrong route; the problems found came from coverage (above). The
mesh is much faster per query and slightly shorter, but hugs walls closer. It would pay off for long regional queries
if CPU time becomes a budget problem. Until then the grid stays, and the pilot is kept to re-run on new geometry.

## Movement costs in the local build

F06 uses a conservative spatial index in `src/render/world.ts`. All actual contacts still use the existing
box solver. The comparison in `tests/world_collision.test.ts` checks gates, doors, steps, replacement of a
box at the same list length and 5,000 paired moves. Pass the captured geometry as its first file argument
to repeat the full-world comparison. See ADR-024.

## Four-town browser rerun, 21 December

The [browser observations](../../playcanvas/audit/playtest/local-dec21/npc.json) covered 24 simulated hours per
town. Each observation started from a separate disposable copy, with the observer placed in town and health
and needs maintained. The browser timed out opening the third town. The remaining two ran on fresh pages.
The counter tracks time in a mode that allows walking through obstacles. It cannot rule out every visual overlap.

| Town | Earlier seconds | Rerun seconds | Walkers in fallback on rerun |
|---|---:|---:|---:|
| Millbrook | 0 | 0 | 0 |
| Ashford | 7.2 | 0 | 0 |
| Fernhollow | 7.5 | 0 | 0 |
| Gullhaven | 1.5 | 0 | 0 |
