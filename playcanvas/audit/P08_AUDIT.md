# P08 — Residents, homes and quest-service windows (audit)

Stage B, step 1. **Read-only audit: no game code was changed.** Branch `playcanvas-port`, built from RC1 (`c791951` + Stage A report `b2a7577`).
Everything below was extracted from the running build or from the TypeScript sources; anything marked *proposal* is not approved.

Evidence folder: `playcanvas/audit/p08/`

| File | What it is |
| --- | --- |
| `world.json` | Runtime dump from the built game (new game, day 1 07:00): all 67 `folk` with their stops *after* `alignStops`, 48 roofed buildings, 1,531 colliders, 256 interactables, 99 named places. Made by `tools/dump-world.cjs` (served through request routing, nothing saved). |
| `quest-deps.json` | Every NPC that `QUESTS` (src/sim/story.ts) depends on: 29 quests, 33 NPCs, offers, talks, `where` targets and hour rules. `tools/quest-deps.ts`. |
| `registry.json`, `registry.csv`, `REGISTRY.md` | The resident registry, one row per entry (67), with exact effective windows. `tools/analyse.cjs`, `tools/plan.cjs`. |
| `geometry.json`, `grids.json` | Millbrook survey on the bot's grid rules (0.25 m cells, 0.30 m clearance, colliders over 0.62 m): 18 routes, free-ground sites, door fronts. `grids.json` is a regenerable intermediate (not committed). |
| `data-plan.json` | The proposed Stage B data plan (households, routines, protection classes, quest pins, pilot layout). `tools/plan.cjs`. |
| `validate-output.txt` | `tools/validate-plan.cjs` result: **141 PASS, 6 WARN, 0 FAIL**. |
| `millbrook-survey.png`, `millbrook-sites.png`, `pilot-bakery-layout.png` | Survey map, the nine U2 site panels, and the pilot layout proposal. `tools/map.py`. |

Reproduce: `node playcanvas/audit/p08/tools/dump-world.cjs && npx tsx playcanvas/audit/p08/tools/quest-deps.ts > playcanvas/audit/p08/quest-deps.json && node playcanvas/audit/p08/tools/analyse.cjs && node playcanvas/audit/p08/tools/plan.cjs && npx tsx playcanvas/audit/p08/tools/validate-plan.cjs && python3 -I playcanvas/audit/p08/tools/map.py playcanvas/audit/p08`

## 1. Acceptance

| P08 acceptance item | Result |
| --- | --- |
| All 67 residents have a row or an explicit missing-source issue | **Met.** 67 registry entries: 17 Millbrook, 22 East, 16 West, 12 South, matching U2. Two source discrepancies reported (section 2). |
| Protected service windows extracted from real code | **Met.** Windows come from the runtime stops through the game's own `stopAt` rule (minute-exact, including the first-stop fallback), plus the hour rules found in code and 25 place claims in quest text, each checked against `QUESTS` by the validator. |
| All home proposals accounted for | **Met.** All 15 U2 rows (17 residents) map to a household with an existing building or a verified free site, except Pip (kept open, D16). Garth is an extra row U2 does not list (owner choice O3). |
| Owner choices limited to genuine blockers | **Met.** Three: O1 Pip, O2 upper floors, O3 Garth. None blocks P09. Four defaults are listed for confirmation, not as blockers. |
| Validated data plan | **Met.** `data-plan.json`, 141 checks pass, 6 deliberate warnings (section 9). |
| Single pilot household with reasons | **Bram's bakery** (section 10). |

## 2. Roster coverage and discrepancies

The registry is the `NPCS` array in `src/render/npcs.ts` plus `EAST_NPCS`, `WEST_NPCS` and `SOUTH_NPCS`, read at runtime.

| Group (U2) | Source | Entries | U2 |
| --- | --- | --- | --- |
| Millbrook | `npcs.ts` (no region field) | 17 | 17 |
| East | `npcs_east.ts` (`region: 'east'`) | 22 | 22 |
| West | `npcs_west.ts` (`'march'` ×15, `'west'` ×1) | 16 | 16 |
| South | `npcs_south.ts` (`'coast'`) | 12 | 12 |

Discrepancies (none invented away):

1. **67 entries are 66 people.** Gorse Smeath has two entries: `gorse_lost` ("staring at nothing", at the Ring of Nine) until `gorseFreed`, then `gorse` at the Smeaths' camp (`presentNow`, src/main.ts:2257). Any household plan must treat them as one resident with one bed.
2. **Garth** ("Watchman Odo Garth, West Gate") is filed in `WEST_NPCS` with `region: 'west'`, but his only stop is Millbrook's West Gate (−39.8, 8.6), and he appears only after `westGateOpen`. U2's Millbrook home table does not list him. Owner choice O3.
3. Naming only: "Watchman Pell, West Gate" (East file) guards Ashford's west gate, not Millbrook's.
4. One dead stop: the no-name man's `0–6` stop can never be chosen (`stopAt` maps hours before 06:00 to 24+); it is at the same spot as his `16–30` stop, so behaviour is unaffected.
5. **37 of 67 residents have first-stop fallback hours.** When no stop covers an hour, `stopAt` uses the first stop, so effective windows differ from declared ones. Examples: Brannic declared 08–17 at his desk, effective 06–17; Petch declared 08–18 on his bench, effective 06–18; Dorran's forge, Lira's Spire foot and Tolan's counter all start at 06:00 instead of 07:00. The plan protects the **effective** windows: that is what players meet today.
6. Text that the schedules do not support: Brannic's redink line "Tolan is at the Tankard until two" (Tolan never leaves the counter); the Ashford coach board "7 TO 20" (no hour check in `takeCoach`); Sela "her house by night" (she stands outside an Ashford house, not in it). Recorded, not changed.

## 3. Quest-service windows

### Rules in code that assume where someone is

| Rule | Where | Effect |
| --- | --- | --- |
| `nightNow` = hour ≥ 20 or < 4 | src/sim/story.ts:27 | mq4 stages 1–2: "After 20:00, tell Renn you are ready". Renn must be reachable at the gate 20:00–04:00. |
| `marrowAtDesk` = 07:00–19:00 | src/sim/south.ts:111 | sq2 customs desk: "come back when he has gone home (after 19:00)". Decided by the clock, not his position; protects both directions. |
| `canStartShift` 08:00–15:00 | src/sim/state.ts:589 | Ledger shifts at Brannic's desk. |
| `presentNow` | src/main.ts:2257 | Aldric only after `gateHeld`; Tolan until `tolanGone`; Garth after `westGateOpen`; Gorse states; Vane/Sully while `crownFate ≠ 2`; Marrow while `collectorFate ≠ 1`; Lowdy by tide or 10–18 / 22–06. |
| Talk radius 2.6 m, `npc:` compass targets | src/main.ts:575, 2262 | Talking works wherever the NPC stands; the journal and the bot follow the live position. |

### The six named working locations (guide section 6)

| Resident | Effective source windows | Quest text | Protection proposal |
| --- | --- | --- | --- |
| Old Petch | 06:00–18:00 bench in the square (sit); 18:00–06:00 Tankard north door | mq1:0 "Speak with Old Petch in the square" | spot 06:00–18:00 |
| Tolan | 06:00–19:00 and 19:00–06:00, both at the clerk counter | mq0:2 "Ask Tolan at the Counting House" | spot 06:00–19:00; night becomes available (WARN) |
| Captain Renn | 06:00–10:00 gate; 10:00–14:00 square by the board; 14:00–06:00 gate | mq4:0–2 (gate, nightNow), wq1:0 "the South Gate by day, the square at midday" | spot 06:00–23:00; 23:00–06:00 available, pinned to the gate on mq4 nights (WARN) |
| Lira Voss | 06:00–20:00 Spire foot; 20:00–06:00 beside the Spire door | mq2:0 "at the foot of Aldric's Spire" | spot 06:00–20:00 |
| Aldric Voss | all day at the Spire foot (only after `gateHeld`) | mq4:3 "has come down from the Spire" | place, all day |
| Maren | all day in the chapel | mq1/mq3 stone choices, herbs, well; healing is talk-menu only | place 06:00–22:00; cell 22:00–06:00 available (WARN) |

### Quest pins

25 stages name a place for a resident (for example lure:1 "Return the lure to Fenn at the Tankard", eq1:1 "Reeve Garrow in the Reeve's Hall, on the square", sq2:6 "the customs house"). Proposal: **while such a stage is active, that resident keeps the exact source schedule** (no home or private time). This protects every place claim without touching dialogue, and costs nothing once the stage is done. Offers carry no place claim, so offers only require the giver to stay talkable. Every pin is checked against `QUESTS` text by the validator.

### Protection classes (proposal)

`spot` stay within 1 m of the source stop; `place` stay inside the named building; `available` present, reachable and talkable (in bed counts; private acts allowed only here, per D09); `routine` no protection. Residents with talk-only services (13: Vole, Renn, Maren, no-name man, Merrin, Ilse, Corwin, Tamsin, Oskar, Edda, Pell, Hobb, Mags) are `available` around the clock until D17 is decided.

## 4. Current shop behaviour (audited before any closing hours)

- **No closing hours exist in code.** Every counter interactable trades or serves at any hour and greets in the keeper's name whether the keeper is there or not. Example: West's `smithy_west` says "Tobin Crake wipes his hands…" while Tobin is at the Heron and Reed (18:00–23:00) or in a cottage (23:00–06:00).
- Millbrook counters: `market` (Bram's bread and Sera's sundries; market day −15%), `bar` and `dice` (Tankard; festival free ale), `anvil` (forge), `flame` (blessing, 5 crowns), `clerk` (debt book), `board` (contracts), `ledger_desk` (shift starts 08:00–15:00, one a day).
- **Talk-menu-only services** follow the provider, wherever they stand, at any hour: Maren's healing and draughts, the no-name man's fence, Vole/Renn tag bounties, and in the regions Ilse, Corwin, Oskar, Tamsin, Mags, Hobb, Merrin, Edda and Pell. Corwin's gunsmith trade opens at the Drowned Lantern in the evening.
- Regional counters: Drowned Lantern bar and rental bed, bath, Lodge board and stores, shrine, coach posts; Heron and Reed bar and bed, Tobin's smithy, smokehouse, slipway, Gammer Thrush, the burners' trade; Anchor and Gull bar and bed, chandlery, fish auction, shipwright, sea chapel, notice post, customs desk.
- Player rental beds (`inn_bed`, `inn_bed_w`, `inn_bed_s`) share buildings with residents' night anchors (Jory, Merrin, Harl, Mags, Joss, Osric, Liss, Teague, Jowan). Resident beds must stay distinct.
- **Default until D17 is decided:** keep all of the above; residents stay talkable in bed; no counter closes.

## 5. Weather, night and time

- Weather is **per day**, deterministic from day and save seed (`dayInfo`, src/sim/days.ts): clear, overcast, rain, fog, storm; `isWet` = rain or storm. Day events: market, pilgrims, raidWarning, festival, tinker.
- **No season or temperature data exists.** "Cold nights postpone washing" cannot be wired honestly; proposal: wash in the morning, and let rain or storm send optional outdoor moments indoors.
- `G.hour` is an integer. Gameplay darkness (`nightAmount(hour) > 0.5`, src/main.ts:704) therefore runs 18:00–06:59; NPCs use fractional hours.
- Gate nights are quest state (`gateStarted` until `gateHeld`); `raidWarning` is a day event with no attack.
- Clock: 1 game minute per real second. An NPC walking at 1.6 m/s covers 1.6 m per game minute.
- Randomness: combat and gameplay use the saved `gameplayRng`; NPC fidgets and other cosmetics use `Math.random` (src/sim/rng.ts:22). Routine jitter must come from its own seeded stream, which keeps combat randomness untouched. NPC positions do affect state through the feed's `nearNpc` and through the bot's `npc:` targets, so Stage B traces will need a documented re-baseline.

## 6. Rig poses for home life

Available in `rig.ts`: `sleep` (lying; the player's beds use it), `sit`, `drinkMug` (seated sip), `eat` and `drink` (standing), `wash` (standing basin), `bathe`, `stir`, `sweep`, `stretch`, `kneel`, `sitGround`, `talk`, `wave`, `lookAround`, `crossArms`, `mourn`. Missing (P11): bed entry and exit, seated spoon eating, bench-nap nodding, paired chat choreography. The privy needs no pose: the resident is hidden behind a closed door. The pilot can run on existing clips.

## 7. Geometry survey (Millbrook)

**Floor levels.** Every town building is a single-storey shell with eaves at 3.0–4.2 m (Tankard 3.4, Counting House 3.6, chapel 4.2). There are no stairs, no upper-floor colliders and no floor ids anywhere in town; colliders are 2D boxes with a height. The tallest regional roof is the Reeve's Hall at 5.2 m. U2's "Tankard upstairs" and "Counting House rooms above" therefore need roof raises plus floor ids (P10), or ground-floor alternatives.

**Closed shells.** Only three: Bram's bakery (12..20 × 6..13), Widow Cael's house (24..31 × −6..2) and Sera's store (−30..−22 × 12..19). Each has walls on all four sides, a door mesh drawn on the outside, no interior collider and 51.6 m² inside. Aldric's Spire is a solid cylinder (box −39..−33 × 19..25, 12 m) with no interior. Every regional building has a real door gap.

**Corridors.** 18 routes between hubs (house door, well, board, Counting House, clerk, Tankard, chapel, smithy, Spire, three gates, market, and the three proposed shell doorways) were searched on the bot's grid rules: **all reachable**, tightest clearance about 0.5 m at existing doorways. A 1.5 m buffer around these routes is kept free in the site search.

**Free ground** (best site per U2 proposal: route buffer 1.5 m, 0.8 m from anything solid, stops and interactables kept clear, 1.5 m inside the palisade; annexes must share the parent's wall):

| U2 home | Best site (x, z in m) | Candidates |
| --- | --- | --- |
| Dorran, cottage behind the smithy (6 × 5) | 33..39, 13.5..18.5 | 3,202 |
| Petch, cottage near the square | −7..−1, −14.75..−9.75 | 3,749 |
| Fenn, cottage by the west wall | −40.5..−35.5, −23..−17 | 2,856 |
| Yara, herb cottage by the chapel garden | −9..−3, −22.5..−17.5 | 3,590 |
| Maren, cell sharing the chapel's west wall (3 × 3.5) | −20.75..−17.75, −21.5..−18 | 206 |
| Renn and Vole, barracks (5 × 8) | 1.75..6.75, 15.5..23.5 | 395 |
| Brannic, ground-floor annex on the Counting House north wall (4 × 4) | 11..15, −17.75..−13.75 | 498 |
| Tomlin and Tolan, rooms attached to the Tankard | **none**: routes run along all four walls | 0 |
| Tomlin and Tolan, detached rooms beside the Tankard (4 × 4) | −17.25..−13.25, 17.25..21.25 | 132 |
| No-name man, inn stable (5 × 4) | −8..−3, 14..18 | 250 |

**Access conflicts.**
- Sera's store would open east into a 1.7 m alley behind the Tankard for z 12..15 (about 1.1 m walkable after clearance). Put its doorway north of z 15.6.
- Maren's east-wall cell option overlaps Yara's best cottage site. Use the west wall.
- Bram's source night stop (16, 13.8) sits on the walking line along the bakery's south wall.
- NPC walkers push straight through walls after 3 s stuck (`Townsfolk.update`). Ghosting through new interiors is possible until P10's navigation replaces it.

## 8. U2 home proposals: accounting

| Resident(s) | U2 proposal | Proposed household and building | Status |
| --- | --- | --- | --- |
| Bram | Room behind bakery | `hh_bakery`: open a west doorway where the door is drawn, furnish | **Pilot (P09)** |
| Sera | Store back room | `hh_store`: doorway north of z 15.6, furnish | P10 |
| Widow Cael | Her house | `hh_cael`: west doorway near her stops, furnish | P10 |
| Tomlin; Tolan | Tankard upstairs; rented inn room | `hh_tankard`: loft (roof raise and floor ids) or detached rooms | P10, **O2** |
| Maren | Cell beside chapel | `hh_chapel_cell`: west-wall annex | P10 |
| Brannic | Counting House rooms above | `hh_counting`: loft or north-wall annex | P10, **O2** |
| Dorran | Cottage behind smithy | `hh_smith_cottage` | P10 |
| Aldric and Lira | Spire, separate rooms | `hh_spire`: needs a hollow ground floor; separate rooms need floor ids or a partition | P10, **O2** |
| Renn and Vole | South Gate barracks | `hh_watch_barracks`: two bunks, mess, shared privy and trough | P10, shifts D10 |
| Old Petch | Cottage near square | `hh_petch_cottage` | P10 |
| Fenn | Cottage by west wall | `hh_fenn_cottage`, pelt rack outside clear of the west-gate route | P10 |
| Yara | Herb cottage by chapel garden | `hh_herb_cottage` | P10 |
| Pip | Not decided | **open** (D16): source schedule kept | **O1** |
| The no-name man | Inn stable loft at night | `hh_tankard_stable`: loft or ground-level hay loft | P10, **O2** |
| Garth (not in U2) | — | default: third barracks bunk | **O3** |

Residents outside Millbrook get registry rows only: role label, candidate home (a non-inn building within 3 m of their 02:00 stop, if any), night exception and protection. U2 has no regional home table, so no regional household is proposed.
- 11 regional residents spend 02:00 in an inn; four of them run it or work there.
- 23 have no home building near their 02:00 stop.

These are inputs for a later regional stage, not gaps in P08.

## 9. Data plan

Proposed files (to confirm in P09): `src/sim/residents.ts` (data), `src/sim/routine.ts` (pure planner), tunables in the existing `src/sim/balance.ts`, `src/render/life.ts` (presentation adapter) and `src/render/homes.ts` (shared home kit).

`data-plan.json` holds:
- conventions;
- 13 households;
- 67 resident rows: source windows, protection windows, pins, routine targets for Millbrook, and bed, seat, privy and wash anchor ids;
- 25 pins;
- the owner choices;
- the pilot layout.

Routine targets carry wake, three meals, privy 2–4 (outside spot and place windows), one wash and optional moments. Wake, meals and bed get ±30 min jitter from a per-resident, per-day stream. No new save fields are needed.

Validator (`tools/validate-plan.cjs`): **141 PASS, 0 FAIL, 6 WARN.** It checks:
- roster coverage;
- every Millbrook row has a household or an open item;
- unique beds;
- each household has a building or a verified site;
- each of the 25 pins against `QUESTS`;
- protection windows cover every resident's day exactly;
- spot windows use one source position;
- the six named locations are protected;
- the pilot's furniture, anchors and reachability;
- the pilot's walk to the stall and its morning and evening timing;
- every site against colliders and the palisade.

The 6 warnings are deliberate, listed so nobody mistakes them for preserved behaviour. Each is a source window where a resident now stands at work around the clock and the proposal gives them a bed instead:

| Resident | Change |
| --- | --- |
| Tolan | 660 min (night at the counter → Tankard room) |
| Fenn | 600 min |
| Maren | 480 min |
| Vole | 450 min |
| Renn | 420 min (except mq4 nights) |
| Tomlin | 390 min |

All six stay talkable. None of these residents is built in P09.

## 10. Pilot household: Bram's bakery

Reasons:
1. **The shell exists and is empty.** 7.7 × 6.7 m inside, no interior collider, and a door already drawn on the west wall facing free ground. The route from the market reaches the door.
2. **One resident.** No shared bed, no household narrative to decide.
3. **Existing dialogue already fits a baker's hours.** 05:00–08:00 "Up before the bread! First loaf's still hot."; 21:00–05:00 "Ovens are cold, friend. Come at dawn." No new lines are needed.
4. **Light quest load.** The side quest `bakers` (offer and one talk) has no place claim. His work window 06:00–20:00 at the market stall stays exact, and the `market` counter trades whether he is there or not, so D17 is untouched.
5. **Small move at night.** His source night stop is 0.8 m outside the bakery's south wall, so sleeping inside moves him a few metres.
6. **Off the main path.** No main-quest step and no sim hour rule depends on him.

Proposed layout (`pilot-bakery-layout.png`, validated):
- 1.2 m west doorway at z 8.9..10.1;
- oven and dough table along the north wall;
- bed along the east wall, chest at its foot;
- basin on the east wall;
- table and stool;
- a 1.4 × 1.8 m privy cubicle in the south-east corner with a 0.8 m door.

Anchors (all reachable from the doorway: bed 6.4 m, seat 4.4, privy 6.7, wash 5.6, dough 3.4):
- bed, seat, privy, wash and dough work inside;
- a doorstep sweeping spot outside.

Walk to the stall: 20.9 m, about 13 game minutes.

Proposed day (targets, ±30 min jitter on wake, meals and bed):

| Time | Activity |
| --- | --- |
| 04:30 | Wake |
| — | Privy, wash, breakfast at the table |
| — | Dough work until he leaves at about 05:40 |
| 06:00–20:00 | At the stall (spot; noon snack in place) |
| About 20:14 | Home: privy, supper |
| — | Doorstep sweeping on dry days, table on wet days |
| 21:30 | Bed |

Worst case: even with a 05:00 wake, privy, wash, breakfast and the walk fit before 06:00; dough work absorbs the slack. At 02:00 he is in bed. Talk stays possible while he sleeps, so access to `bakers` is unchanged.

Risks to watch in P09:
- His left-hand loaf prop must hide during sleep, privy and wash.
- The bakery doorway changes the bot's walk grid (a dead end, no through-route).
- Traces change wherever the bot passes him (feed `nearNpc`).

## 11. Owner choices

Genuine blockers (none blocks P09):
- **O1 Pip's household** (D16). Blocks only Pip's home. Default: source schedule.
- **O2 Upper floors.** Tankard rooms (Tomlin, Tolan), Counting House rooms (Brannic), the stable loft (no-name man) and the Spire rooms (Aldric, Lira). Either approve roof raises plus floor ids and stairs, or take the ground-floor sites above. Blocks those five homes in P10.
- **O3 Garth's household.** Default: third barracks bunk.

Defaults to confirm (work proceeds on them unless changed):

| Item | Default |
| --- | --- |
| **D10 Watch shifts** | Renn is day captain: gate and square as in the source, barracks 23:00–05:00, on the gate 20:00–04:00 on mq4 nights. Vole is night sergeant: gate 17:30–10:00, bunk by day. |
| **D17** | No counter closes. Residents stay talkable in bed. |
| **D09** | Private acts only outside spot and place windows, short, behind a closed door. |
| **Weather** | Morning washing (no temperature data). Rain or storm sends optional moments indoors. |

## 12. Limits

- The runtime dump is one new-game state (day 1, 07:00). Stops are static data, so this does not affect windows. Presence flags at other story points are taken from `presentNow` source, not observed.
- Free-ground search is a heuristic on the bot's grid: routes are single shortest paths between chosen hubs, not every desire line. Sites are candidates for P10, not approved placements, and must be checked in-engine and visually.
- No in-engine screenshots were taken for P08 (nothing was built). The figures are plan-view drawings of dumped data.
- The pilot layout is a proposal; P09 must build it and check poses, clipping and the privy door visually.
- Stage B work stays local on `playcanvas-port`: nothing is deployed, and the GitHub push is still not approved.

Cross-track notes for the narrative track were added to `/home/claude/narr/NARRATIVE_INTAKE.md`:
- the bible calls Renn "he";
- it relies on an "inn loft", a "barracks public desk", a "public sleeping shelter" and a "bakery public counter" that does not exist.
