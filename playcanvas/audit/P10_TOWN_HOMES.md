# P10 — Town homes and reliable routes

Branch `playcanvas-port`, commits `f83fe08..` (plan, then seven implementation commits). Nothing is published or pushed.
Plan: `docs/superpowers/plans/2026-12-04-p10-town-homes-and-navigation.md`. Evidence: `/home/claude/evidence/p10/`.

## 1. Acceptance

| P10 acceptance item | Result | Evidence |
| --- | --- | --- |
| Every approved resident has a unique bed and a reachable table, privy and wash spot | **Pass.** 10 residents, 10 beds, none shared; every bed, seat, privy and basin is reached from the street door on the game's own walk grid | `tests/homes.test.ts` (unique beds, anchors), `town-life.cjs doorAnchorsFree`, `bedsAt0200` |
| All routes respect collision and locked doors | **Pass.** Routes cross only free cells; a locked door gives `no-route`; residents never push through walls, and none was inside a wall while walking over a full day | `tests/nav.test.ts`, `fullDayAll` (walls 0 for all ten) |
| Two-way doorway fixture | **Pass.** Renn walks out of the barracks as Vole walks in (four timings): one holds the doorway, the other steps aside, both get through | `twoWayDoorway` |
| Upstairs fixture | **Pass, pure only.** A route climbs a stair link to an upstairs bed and picks the shorter of two stairs. No approved home has an upper floor (owner choice O2), so there is no in-game upstairs case yet | `tests/nav.test.ts` |
| Ordinary walkers never stall over 10 s | **Pass.** Longest stall over a full day for all ten: 0.17 s (game-time seconds of walking, intentional waits excluded) | `fullDayAll` |
| Missing assignments reported, kept apart from geometry | **Done.** Section 3 | — |

Also required by the prompt and checked:
- **Navigation independent of the bot bridge:** the game's simulation imports nothing from the bridge (legal-action audit: 0 writes).
- **Bot pathfinder audited:** section 6.
- **No visible actor warped by a test:** fixtures set the clock, the player and, where labelled, a quest stage or a reservation; residents are never placed.
- **Far mode without per-NPC grids:** one town grid serves everyone.
- **Player home, map coordinates, quest triggers and existing entrances preserved:** section 7.

## 2. What was built

**Navigation service** (`src/sim/nav.ts`, pure TypeScript):
- One walk grid per floor and actor radius (0.25 m cells), built from the colliders when first needed.
- A cell is free only when an actor fits anywhere inside it, so a straight leg through free cells keeps its clearance after smoothing.
- A* over 8 neighbours with no corner cutting and an unweighted octile heuristic. A test checks the cost against a reference Dijkstra over 200 random fields.
- Every failure is a reason, never a silently moved goal: `start-blocked`, `goal-blocked`, `no-route`, `out-of-region`.
- Doors are open, closed (passable) or locked; only locking or unlocking rebuilds a grid.
- Floors are joined by stair links; grids are cached by floor, radius and topology version.
- The town grid covers x −46..48, z −32..36: 376 × 272 cells.

**Homes** (`src/render/homekit.ts`, `src/render/town-homes.ts`, built by `src/render/homes.ts`). Every home has:
- a bed for each resident (frame, straw mattress, blanket, pillow and a shelf over the head);
- a table with a stool for each resident;
- a screened privy cubicle whose door shuts only while it is in use;
- a basin, plus a chest and a hearth where they fit;
- a 1.2 m doorway with approach, threshold, exit and waiting anchors.

| Home | Residents | Site | Doorway |
| --- | --- | --- | --- |
| `hh_bakery` (P09) | Bram | existing shell 12..20 × 6..13 | west, z 9.5 |
| `hh_cael` | Widow Cael | existing closed shell 24..31 × −6..2, opened | west, z −2 (where the door was painted) |
| `hh_store` | Sera | existing closed shell −30..−22 × 12..19, opened | east, z 17.2 (clear of the alley behind the Tankard, P08) |
| `hh_chapel_cell` | Maren | new cell on the chapel's west wall, −21.75..−18 × −22..−17.5 | through the chapel's west wall at z −20.4, south of the pews |
| `hh_smith_cottage` | Dorran | new, 33..39 × 13.5..18.5 | west, z 16 |
| `hh_petch_cottage` | Old Petch | new, −7..−1 × −14.75..−9.75 | south, x −4 |
| `hh_fenn_cottage` | Fenn | new, −40.5..−35.5 × −23..−17 | south, x −38 |
| `hh_herb_cottage` | Yara | new, −9..−3 × −22.5..−17.5 | south, x −6 |
| `hh_watch_barracks` | Captain Renn, Sergeant Vole | new, 1.75..6.75 × 15.5..23.5 | south, x 4.25 |

The sites are the P08 survey's best free sites. The tests confirm:
- no new building overlaps an existing collider (the cell leans only on the chapel wall);
- all 18 P08 town routes stay open and grow by at most 10% or 2 m with the homes in place.

The top-down plan of every layout is `/home/claude/evidence/p10/homes-plan.png`.

**Day plans** (`src/sim/routine.ts`, `src/sim/residents.ts`):
- A plan can now hold several work windows. Between them the resident walks at the boundary, as the source walker does.
- A window may run past midnight, for Vole's night shift.
- Meals and drinks whose time falls in a window are taken there, in place.
- Bram's 36 recorded P09 plans are unchanged.
- Walking minutes were measured on the town grid (`tests/homes.test.ts` checks each leg).

**Driver** (`src/render/life.ts`), one per approved resident:
- Order: route first, then claim, approach, enter, loop, leave. A refused route claims nothing and is logged.
- The home doorway is claimed one person at a time (bounded, renewed while passing); someone else waits at its waiting anchor.
- After 3 s without progress the resident re-routes; at 10 s the stall is logged. Residents never push through walls.
- While a quest stage pins them, they keep the source schedule and walk there.
- A privy door never shuts while the player stands in the cubicle.
- A source stop that nobody can stand on (Petch's seat on the well bench) is stepped onto from the nearest standable point, as a home stool is. The source walker reached it only by pushing through after 3 s stuck.

## 3. Assignments: who has a home, who does not

Built (10 of the 15 Millbrook residents U2 assigns homes): Bram, Sera, Widow Cael, Maren, Dorran, Old Petch, Fenn, Yara, Captain Renn and Sergeant Vole.

Not built. Each keeps its source schedule unchanged:

| Resident | Why | Owner choice |
| --- | --- | --- |
| Pip | Household not decided; no invented biography | O1 |
| Tomlin, Tolan | Tankard upstairs or rented room: needs an upper floor (roof raise and floor ids) or the detached-rooms site | O2 |
| Brannic | Counting House rooms above: upper floor or the north-wall annex site | O2 |
| Aldric, Lira | The Spire: hollow ground floor and separate rooms need floor ids or a partition | O2 |
| The man with no name | Stable loft at night: upper floor or a ground-level hay loft | O2 |
| Garth | Not in U2; default proposal is a third barracks bunk | O3 |

These are household decisions, not geometry faults. The navigation service already supports floors and stairs, so whichever O2 answer is chosen needs only layout data and stair links.

## 4. Protected windows, quest pins and the day

| Resident | Work windows (protection) | Wake → bed | Notes |
| --- | --- | --- | --- |
| Bram | 06:00–20:00 stall (spot) | 04:30 → 21:30 | unchanged from P09 |
| Sera | 06–11 market, 11–13 well, 13–19 market (available) | 04:30 → 22:30 | |
| Widow Cael | 08:00–19:00 by her door (available) | 06:00 → 21:00 | midday meal by her door |
| Maren | 06:00–22:00 chapel (place) | 04:45 → 23:00 | meals in the chapel |
| Dorran | 06:00–18:00 anvil (spot) | 04:30 → 22:00 | walk goes round the smithy (16 min) |
| Old Petch | 06:00–18:00 well bench (spot) | 04:35 → 21:00 | pinned by mq1 stage 0 |
| Fenn | 09:00–23:00 Tankard seat (place) | 07:20 → 00:30 | pinned by lure stage 1 |
| Yara | 06–12 by the chapel, 12–18 market (available) | 04:45 → 21:30 | |
| Captain Renn | 06–10 gate, 10–14 square, 14–23 gate (spot) | 04:40 → 00:00 | pinned by mq4 stages 0–2 and wq1 stage 0 |
| Sergeant Vole | 17:30–10:00 gate (spot), night role | 16:10 → 11:00 | D10 default shift |

Evidence:
- **Windows held:** `windowsKept` samples every minute of a full day. Each resident is within 1.2 m of their source stop throughout every window, except during the walk in from the previous window (as the source does). Result: 0 exceptions.
- **02:00:** `bedsAt0200`: nine residents in their own beds, Vole on the gate.
- **Full day** (`fullDayAll`): for each of the ten, 3 meals, 2–4 privy visits at their own privy, 1 wash, 1 moment, 0 missed activities, 0 refused routes.

**Quest pins** follow the P08 rule: while a stage that names a resident's place is active, they keep the exact source schedule.
- **Waking at night:** in `pinAtNight`, lure stage 1 starts at 02:00. Fenn gets up and walks the 40 m to his Tankard seat in about 26 game minutes, with no jumps and never inside a wall.
- **Gate night:** in `gateNightShelter`, mq4 stage 1 keeps Renn on the gate 20:00–01:00. No resident takes an outdoor moment, including after midnight.
- **Consequence for a new game:** the opening stage mq1:0 ("in the square") is active from the start. Old Petch therefore keeps his source schedule, and does not use his cottage, until that stage is done. The ordinary-day fixtures switch pins off through a labelled hook on the drivers (no game state is changed).

## 5. Shared spaces, reloads and near/far

- **Doorway:** `twoWayDoorway`: four timings; the doorway was held by one at a time, Renn stepped aside three times and Vole once, longest stall 0.13 s.
- **Privy shared by two** (Review Focus 2): `sharedPrivy`. With the barracks privy held (labelled reservation), Renn waits visibly outside it, then goes in and finishes.
- **Player in a privy cubicle** (Review Focus 1): `playerInCubicle`. Bram waits outside with the door open; once the player leaves he goes in and the door shuts. A player who stays past his privy slot makes him miss it, recorded as `occupied`.
- **Reload in a doorway** (Review Focus 3): `reloadInDoorway`. A save and reload while Dorran stands in his doorway puts him back on his route, never inside a wall; he reaches his supper.
- **Near/far** (Review Focus 5): `nearFarDoorway`. Petch walks home unseen; the player arrives beside his door mid-walk; Petch is never inside a wall and is in bed at night. Far walkers move along the same waypoints, each leg collision-free.
- **Bram's P09 fixtures:** all 11 still pass, including reload, far mode and same seed.

## 6. Bot pathfinder audit (guide section 7)

The bot's pathfinder is `playcanvas/bridge/autoplay/nav.ts` (Stage A). Read from the source on 2026-12-04:

| Property | Bot (bridge) | Game navigation (`src/sim/nav.ts`, P10) |
| --- | --- | --- |
| Cell | 0.25 m (`CS`) | 0.25 m (`NAV_CELL`) |
| Actor radius | 0.30 m (`R`), one class | per grid; 0.30 m for townsfolk (`NAV_NPC_RADIUS`), cached per radius |
| Inflation | cell centre inside the box grown by R on each axis (square corners) | whole cell at least the radius from every box (rounded corners), so any point in a free cell is clear |
| Colliders skipped | `h <= 0.62` m: the player steps up | `h <= 0.05` m: townsfolk cannot step up |
| Extra blocking | cells the bot got stuck in three times (saved in its memory), and short-lived cells around a stuck bot | none; locked doors only |
| Neighbours | 8, no squeezing past corners | 8, no squeezing past corners |
| Heuristic | octile × 1.2 (inconsistent: shorter routes can be missed) | octile, unweighted (consistent with costs 1 and √2); checked against a reference Dijkstra over 200 random fields |
| Costs | `Float32Array` | `Float64Array` (P08 found Float32 costs dropping nodes) |
| Start and goal | both moved to the nearest free cell up to 27 rings (6.75 m) away, silently | goal refused when the actor cannot stand there; a start or goal whose cell is not fully free joins the grid within 0.75 m along a line that crosses no box |
| Failure | `null` | a reason: `start-blocked`, `goal-blocked`, `no-route`, `out-of-region` |
| Smoothing | Bresenham line of sight; a diagonal step does not check its two side cells | cell traversal that needs both side cells free where the line passes a cell corner |
| Regions | vale 688 × 704 cells (484,352), mill 320 × 400, chapel 320 × 400 | town 376 × 272 cells (102,272); one grid per floor and radius, built when first needed |
| Memory | 17 bytes a cell (cells, costs, two stamps, parents): about 8.2 MB for the vale | the same layout without the learned cells: about 1.7 MB for the town |
| Doors and floors | none | open, closed (passable) and locked doors; floors joined by stair links |

Decision: the bot keeps its own pathfinder in Stage B (guide section 7: "Stage A can continue its existing private pathfinder
while the later service is validated"). Its higher step-up, learned cells and per-player snapping suit a player character, not
a townsperson. The game's simulation does not import it, and it does not import the game's service.

## 7. Changes to existing behaviour (for review)

1. **Ten residents leave their old night positions.** The source stands them outside or at work at night: Sera outside her store, Petch by the Tankard door, Dorran in the smithy, Fenn and Maren where they work all day, Renn on the gate 14:00–06:00, Cael by her door, Yara by the chapel. Now they go home outside their protected windows. Every protected window from P08 is kept, and residents stay talkable in bed (D17).
2. **Wake and bed times differ from the P08 proposals.** The 30-minute jitter has to fit the morning (privy, wash, breakfast, walk, 5-minute margin) and the evening, so several residents rise earlier:
   - Sera 04:30 (P08 05:00);
   - Maren 04:45 (05:30), bed 23:00 (22:00);
   - Dorran 04:30 (05:15);
   - Petch 04:35 (05:00);
   - Fenn 07:20 (08:00), bed 00:30 (23:30);
   - Yara 04:45 (05:30);
   - Renn 04:40 (05:00), bed 00:00 (23:00);
   - Vole 16:10 (17:00), bed 11:00 (10:30).

   All are template data in `src/sim/residents.ts`.
3. **Buildings.**
   - Widow Cael's house and Sera's store were closed shells with painted doors. They are now open and furnished, with the same footprints, roofs and names.
   - The chapel gains a doorway in its west wall into Maren's cell. Its south entrance is unchanged.
   - Five new buildings stand at the P08 sites.
   - The player's house, its bed and interactions, every interactable and every quest trigger are untouched.
4. **The walker.** For the ten life-driven residents only:
   - waypoints are taken within 0.3 m (not 0.7 m);
   - a stuck walker no longer pushes through walls;
   - a walker can be told to step aside and wait.

   Everyone else walks exactly as before.
5. **A P09 bug fixed.** On a gate night the shelter rule dropped at midnight for the plan that began the evening before (a resident could step out to sweep at 00:00). It now covers yesterday's plan too. Found by `gateNightShelter`.
6. **Test harness seeds.** World building now draws more `Math.random` numbers. The harness's derived game seed therefore shifts as in P09, and P09's `shelterMidMoment` now finds its dry day on day 4 instead of day 2. Matched campaigns use `RESEED=1` as before.

## 8. Regression evidence (final build)

Logs: `/home/claude/evidence/p10/`. Build `game.js` sha256 `afb3c3acd5ae6988…` (copy in `/home/claude/port/baseline/p10-game.js`).

| Check | P09 final | P10 final |
| --- | --- | --- |
| Rules tests | 111/111 | 111/111 |
| Day planner / home layouts / reservations / navigation | 15 / 9 / 6 / — | 20 / 20 / 6 / 19 |
| Legal-action audit of the bot | pass | pass (0 writes into game objects) |
| Bram's life fixtures (in game) | 10/10 | 11/11 (adds `navRoutesBram`) |
| Town life fixtures (in game) | — | 11/11 |
| P02 scenario fixtures | 5/5 | 5/5 |
| Control fixtures | 11/11 | 11/11 |
| Mode fixtures | 7/7 | 7/7 |
| Mode planner runs | 9/9 | 9/9 |
| Game's browser suites | 184/185 (one intermittent) | 185/185 |
| Real-time check | pass | pass, 0 page errors, 0 console errors |
| Story to the true ending, harness seeds 101–104 | 4/4 | **3/4** (days 6, —, 28, 11); seed 102 stopped at the 90-day cap, see below |
| Story to the true ending, matched campaigns (`RESEED=1`, same game seeds on both bundles) | 2/4: 101 stopped at the 90-day cap, 102 day 42, 103 stopped at the 40-minute wall-clock cap (day 34), 104 day 8 | **4/4** (days 8, 8, 7, 19), 0 missed instalments, 0 page errors |

Notes:
- **Seed 102 with the harness's own seed** ran a campaign with game seed 511758. That seed is not comparable with any earlier build, because the harness derives it from the random draws world building makes, and P10 builds more.
  - The bot cleared the debt and spent most of the campaign on the Cinder Wraith in the Sunken Chapel (mq3): 427 planner lines and 157 fights.
  - It reached the South Gate defence (mq4) only on day 90, and the run stopped at the harness's 90-day cap.
  - No line shows a resident missing or unreachable, and the chapel dungeon has no homes.
  - Whether this campaign also stalls on P09 **cannot be checked**: that game seed cannot be reproduced on another bundle. It stays unverified.
  - On matched campaigns, where every build plays the same game seed, P10 reaches the true ending on all four seeds. The P09 bundle reaches it on two of the same four (`full-p09.log`, `full-p10.log`; the two ran side by side on a two-core machine, which is why P09's seed 103 hit the wall-clock cap).
  - The bot's campaign length swings widely with small route changes (P09: days 8 to 90+ on these seeds). One stalled campaign is evidence about the bot's planning, not about the homes.
- **Matched 6-day traces** (`RESEED=1`) differ from both RC1 and P09 on every seed, at the same place each time.
  - The first difference is a bot key release about 3 ticks apart, near tick 1,000, while the bot sprints from home to the Counting House. Its next action (pressing E at tick 1,173) is the same.
  - The bot's own pathfinder builds its grid from the town's colliders, so the new buildings change its routes. In those six days, all three builds miss 0 instalments with 1–4 collapses.
- **Side Stories run** (`side10`): the bot finished `bakers`, `ring`, `lure` and `coat`; `well` (stage 1) and `herbs` (stage 0) were waiting for dark and better arms, the planner's own stated reasons. P09 finished six. Like the Story seeds, this run's campaign depends on the bundle's world-building draws, so the two are not the same campaign.
- **Visual check:** 17 shots, every new or opened home by day from its street and at night inside (`/home/claude/evidence/p10/shots/`, eight copied to `playcanvas/audit/p10/shots/`). Every resident was where the plan puts them, with 0 page errors. Looked at: beds, stools, tables, privy cubicles and doorways render as laid out. Maren's priestess robe sticks out as a cone from the shared sleep pose (section 9).

## 9. Known issues and limits

- **No in-game upstairs:** no approved home has an upper floor until O2 is decided. The upstairs route is proven only by the pure fixture.
- **Maren's doorstep moment** is in the chapel aisle, because her only door opens into the chapel. On wet or gate nights it moves to her seat.
- **Street doors** stand open and are never closed or locked (no door animation; P11). They are navigation doors in state `open`, ready to be locked by a story rule.
- **Inherited animation limits:** the shared sleep pose (one forearm raised, on top of the blanket), seated meals reusing the sip loop, and no sit-up when talked to in bed are unchanged from P09 (P11). With Maren's robe, the shared sleep pose leaves the robe sticking out as a cone (`hh_chapel_cell-2-night-0200`).
- **Store interior:** Sera trades at the market as before; her store is furnished as her home, with no shop counter inside.
- **Pins in a new game:** Old Petch is pinned to his source schedule by mq1 stage 0 until it is done (section 4).
- **Fixture time:** stalls are measured in game-time seconds of walking. At normal speed that equals real seconds; the fixtures run faster than real time.
