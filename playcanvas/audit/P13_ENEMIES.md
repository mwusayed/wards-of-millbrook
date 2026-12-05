# P13: Enemy capabilities and numeric navigation

Branch `playcanvas-port`. Plan: `docs/superpowers/plans/2026-12-05-p13-enemy-navigation.md`. Everything in sections 1 to 3 is read from the source at commit `7de4b1e` (the P13 plan); file and line references are to that commit. Sections 4 onwards are written from test logs only.

## 1. The roster

**The source has 14 enemy kinds and 5 bosses, 19 in all. The documents say 18.** The 14 kinds are the `EnemyKind` union in `src/sim/contracts.ts:28`. The bosses are ordinary `Enemy` records (the body is a `shade` for the Patriarch and the Wraith, a `hollow`, a `wight` or a `crab` for the others) driven by their own controllers with `external = true`, so the enemy AI loop skips them (`enemies.ts` `update`: `if (e.external) continue`). No 18-entry list exists anywhere in the source; the count of 18 cannot be reconciled with it, and P13 creates no kind to match it.

### 1.1 The 14 kinds (`src/render/enemies.ts` DEFS and RESIST)

| Kind | Name | HP | Speed m/s | Sight m | Reach m | Wind-up s | Damage | Recover s | Radius m | Resistances (damage multiplier) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| hound | Hollow Hound | 55 | 6.2 | 24 | 1.7 | 0.45 | 12 | 0.7 | 0.5 | none |
| raider | Road Raider | 80 | 4.4 | 22 | 2.0 | 0.6 | 18 | 0.8 | 0.4 | none |
| shade | Shade Caster | 60 | 3.0 | 28 | 13 | 0.85 | 14 | 1.6 | 0.4 | fire 1.2 |
| drowned | Drowned Acolyte | 120 | 2.5 | 20 | 2.1 | 0.75 | 17 | 1.1 | 0.42 | frost 0.5, fire 1.25, spark 1.3 |
| imp | Inferno Imp | 38 | 5.0 | 26 | 12 | 0.5 | 9 | 0.9 | 0.3 | fire 0.25, frost 1.6; immune to burning |
| wolf | Thornwood Wolf | 46 | 6.9 | 26 | 1.6 | 0.36 | 10 | 0.55 | 0.45 | fire 1.2 |
| boar | Tusker Boar | 135 | 4.6 (charge 11.5) | 18 | 9 | 0.95 | 24 | 1.3 (+1.4 after a wall) | 0.55 | bullet 0.85, melee 0.8, frost 1.3 |
| bandit | Ash Road Crossbowman | 72 | 4.0 | 30 | 24 | 0.95 | 15 | 1.7 | 0.4 | none |
| hollow | Hollowed Miner | 105 | 2.4 | 17 | 2.3 | 0.85 | 20 | 1.15 | 0.42 | frost 0.7, bullet 0.85, spark 1.6, fire 1.1 |
| wight | Barrow Wight | 150 | 2.7 | 20 | 2.3 | 0.9 | 22 | 1.2 | 0.42 | bullet 0.75, fire 1.5, frost 0.4, melee 1.1 |
| wisp | Grave-light | 26 | 3.6 | 24 | 1.8 | 0.7 | 16 | 0.5 | 0.3 | bullet 0.7, fire 0.5, frost 1.3, spark 2.0, melee 1.3 |
| crab | Shore Crab | 40 | 4.8 | 16 | 1.3 | 0.4 | 9 | 0.7 | 0.45 | bullet 0.6, frost 1.5, melee 0.8, spark 1.2 |
| smuggler | Cove Smuggler | 85 | 4.3 | 22 | 2.0 | 0.6 | 17 | 0.8 | 0.4 | none |
| pistoleer | Cove Pistoleer | 60 | 4.0 | 30 | 22 | 1.1 | 18 | 3.0 | 0.4 | none |

- **Elites** (`elite` flag or a tag starting `elite`): HP ×2.2, damage ×1.3, sight +6 m, drawn 1.22× larger. Radius and speed are unchanged.
- **Status:** burning deals 3 every 0.5 s for 3 s; slow halves every move for 3 s.
- **Hits:** a hit of 15 or more interrupts a chase or recovery into `hit` for 0.35 s, or 0.7 s for a hit of 30 % of max HP. It never interrupts a wind-up or a strike.

### 1.2 Attacks and special movement

| Kind | Attack | Movement in a chase |
| --- | --- | --- |
| hound, wolf | Melee bite; on the strike it lunges 1.4 m (through `collide`) | Straight at the player. A wolf at 2–7 m first circles (side-step at 0.8 speed) for about 1.4–1.7 s, then darts in. |
| raider, smuggler, drowned, hollow, wight | Melee swing | Straight at the player, until within 0.85 × reach. |
| crab | Melee pinch; after it, a 0.45 s back-off at 0.6 speed | At 1.6–6 m it sidles round at 0.75 speed for about 1.1–1.6 s, then darts in. |
| boar | Wind-up, then a straight charge at 11.5 m/s for up to 0.75 s; hits once within 1.5 m. A wall ends the charge and stuns it for 1.4 s more. | Approaches until within 8.5 m with sight, then winds up. |
| shade, imp | A projectile (orb 13 m/s, imp fireball) | Keeps a band (shade 8–13 m, imp 5–10 m), strafing sideways at 0.7. |
| bandit, pistoleer | A crossbow bolt (30 m/s) or a pistol shot (42 m/s) with a little random spread | Keeps a band (bandit 9–18 m, pistoleer 10–16 m), strafing. |
| wisp | It bursts: everything within 2.6 m takes the cold (full damage within 1.3 m, 0.6× beyond), and the light is gone | Weaves in, side to side, until within 0.8 × reach. |

The melee damage executor is in the wind-up branch of `update`: on the strike, the player is hurt if the 2D distance is under reach + 0.4 m and the enemy faces within about 72°. Ranged damage is the projectile's hit test (0.7 m). P13 changes none of this.

### 1.3 States and transitions (`AIState`)

`idle → chase → windup → strike → recover → chase`, with `hit` and `return` beside them, and `dead` at the end.

- **idle:**
  - It chases on sight. Sight is re-tested every 0.20–0.25 s (from `gameplayRng`), as a ray against the colliders within the kind's sight.
  - The drowned, hollows and wights stand still.
  - Every other kind wanders at 0.3 speed toward a point within ±6 m of home, picking a new point (from `gameplayRng`) on arrival or every 6 s.
- **chase:**
  - It returns when the player is down, or when it is more than 48 m from home, unless its tag is `gate`.
  - Otherwise it moves by kind (section 1.2).
  - It winds up when in range: melee within 0.85 × reach after 0.2 s of chase; ranged with sight and within reach after 0.8 s (imp), 1.6 s (bandit) or 1.2 s (others); the boar within 8.5 m with sight after 0.5 s; the wisp within 0.8 × reach after 0.15 s.
  - **A chase does not need sight to continue.** It moves toward the player's real position. This is why an enemy grinds on a wall: it keeps walking into the wall between it and a player it can no longer see, until something else ends the chase.
- **windup → strike → recover → chase:**
  - the wind-up lasts the kind's time;
  - the strike holds 0.3 s, or the length of the boar's charge;
  - the recovery lasts the kind's recover time.
- **return:**
  - It walks home at 0.8 speed.
  - Within 2 m of home it turns idle and heals 20.
  - With sight of the player, within 30 m of home, it chases again.
- **dead:** it is removed after 7 s; a wisp after 0.6 s.
- **Sinking:** a night enemy sinks at dawn, taking 2.4 s, with no reward.

### 1.4 Capabilities (new, `src/sim/enemynav.ts` `ENEMY_CAPS`)

**Doors and climbing.** No kind opens a door and no kind climbs. Enemies collide at y = 0 with no step-up (`collide(…, D.radius)`), so every box above 0.05 m blocks them; the player's climbable ledges do not apply to them.

**Homes today.** A home's door box (`render/homes.ts`) has a height of 0 while the door is open, so today an enemy can walk in through an open door. P13's enemy grids treat every home doorway as shut, whatever the door's state.

**Floors.** Every enemy lives on the ground floor. Upper floors and stairs are never reachable.

**Terrain.**
- All kinds wade, as the source does.
- The real water is the west marsh (`inMarshWater`), the coast flats with the tide (`inDeepFlats`, deep beyond z 368) and the sea cave's flood and grotto.
- Water slows and harms the player only; no enemy reads it.
- The table can mark terrain to avoid per kind, and the area grids honour it (tested). The shipped table marks none, because the source does not.

**The wisp.** It is marked `float` for the record, but it collides on the ground like the rest.

## 2. Spawn and reset rules (`src/main.ts`)

### 2.1 Tags, places and resets

| Tag | Where, what | Reset |
| --- | --- | --- |
| `null` (ambient) | `spawnAmbient` once a game day: each site in `SITE_KIND` is topped up to 2 (wolves 3, or 2 once the Reach is warded). Coast sites hold mixed groups once the salt gap is open. The toll stops for good once cleared; the heath road only spawns with the west gate open. | Topped up daily; never removed. |
| contract id | Sweep contracts top up at the site when the player is over 30 m away; recovery contracts spawn 2 at the cairn. Elite per contract. | `clearTag` on abandon. |
| `mill` | The Old Mill: 2 hounds, plus a shade and a hound until the mill is cleared. | Removed on leaving the mill or on collapse. |
| `patriarch_call` | Patriarch phase summons: up to 2 shades. | Removed on boss reset or death. |
| `well` | The well event: 3 shades in a ring of 7 m, chasing at once. | Ordinary deaths. |
| `gate` | The South Gate, 3 waves: 4 hounds + 2 raiders; 3 raiders + 3 shades + 2 hounds; 3 shades + 3 hounds + 2 elite raiders. Spawned at x ±13, z 58–68, chasing with sight. | `clearTag('gate')` on collapse. **Never leashes.** |
| `chapel`, `wraith_call` | The chapel: 2 drowned and 2 imps placed exactly; the Wraith's imp calls. | Removed on leaving or collapse. |
| `mine`, `engine_call` | The mine: hollows placed exactly; the Engine's hollow calls. | Removed on leaving or collapse. |
| `fold` | The east fold: 4 wolves, chasing. | Ordinary deaths. |
| `toll` | The toll tower: 5 crossbowmen. Clearing the toll also kills the ambient crossbowmen. | Ordinary deaths. |
| `barrow`, `orm_call` | The barrow antechamber and coffin wights, rising; King Orm's wight calls. | Removed on leaving or collapse. |
| `night` | West nights (20:00–05:00, player west of x −56): wights, wisps and drowned, by the crown fate (2/3/2, 1/2/2 or 0/1/0). | Sink at dawn. |
| `gorse` | Smoke on the Heath: 3 wisps circling Gorse. | Ordinary deaths. |
| `seacave`, `mother_call` | The sea cave: 2 smugglers and a pistoleer, placed; the Wreck Mother's crab calls. | Removed on leaving or collapse. |
| `prewarm` | The loading prewarm: one of every kind in front of the camera, for shader compilation. | Cleared at once. |

- **Spawn placement.**
  - Every spawn is scattered ±4 m around home (from `gameplayRng`), then pushed out of colliders.
  - The placed spawns (chapel, mine, barrow, sea cave, mill) then set the position exactly.
- **Leash.**
  - A chase gives up beyond 48 m from home (not `gate`).
  - A return turns back into a chase only within 30 m of home.

### 2.2 Bosses (each `external`, with its own arena controller)

| Boss | File | HP | Speed | Reach | Radius | Calls |
| --- | --- | --- | --- | --- | --- | --- |
| Shade Patriarch | `render/boss.ts` | 640 | 2.2 | 3.2 | 0.9 | 2 shades (`patriarch_call`) |
| Cinder Wraith | `render/wraith.ts` | 820 | 3.4 | 2.8 | 0.7 | 2 imps (`wraith_call`) |
| Warden Engine | `render/mine.ts` | 1250 | 2.4 | 3.4 | 1.1 | hollows (`engine_call`) |
| King Orm | `render/barrow.ts` | 1100 | 2.2 | 3.6 | 0.9 | wights (`orm_call`) |
| Wreck Mother | `render/seacave.ts` | 1300 | 2.6 | 4.2 | 1.8 | crabs (`mother_call`) |

Each boss resets to full HP, idle, when its arena resets (leaving or collapse), and removes or kills its calls. Bosses move only within their arenas under their controllers. **P13 navigation never moves a boss.** Their calls are ordinary enemies and follow the rules of their kind.

## 3. Differences between the documents and the source

1. **18 kinds** (guide section 8, the P13 prompt): the source has 14 kinds and 5 bosses (section 1).
2. **Far enemies** (`docs/gdd/enemies.md`): "Enemies more than 120 m away (Manhattan) are hidden and skip their AI unless chasing." The source runs every enemy's AI every tick, wherever it is (`main.ts` calls `enemies.update` for the whole list). It only hides enemies beyond the fog distance + 8 m (`main.ts`, the v0.9.3 visibility cull). P13 keeps the source.
3. **Five sight checks a second** (guide section 8): the source re-tests every 0.20–0.25 s, so 4–5 a second.
4. **Gate wave size.** P13's plan (Review Focus 1) assumed about 20 enemies in a gate wave. The largest wave is 8 (section 2.1). The fixture uses the real waves.
5. **The return walk** (`docs/gdd/enemies.md` 6, and section 1.3 above): the docs say an enemy beyond 48 m "gives up and returns, healing 20". In the source, `return` passes its home vector to `move()`, which scales that vector to one step in place, so the "within 2 m of home" test reads the step (about 0.1 m) and passes at once. A returning enemy therefore turns idle on the next tick, where it stands, heals 20, and drifts home only by the idle wander (0.3 × speed toward a point within 6 m of home). Seen again within its sight, it chases, and at 48 m it heals 20 again. Shown by the node fixture `region boundary` (the return state lasts one tick). P13 keeps this. Whether to make it a real walk home is the owner's call, because it changes difficulty.
6. **Squeezing** (found by the P13 node fixtures): the source's `collide` resolves each box separately in two passes, so a body can slip through a gap slightly narrower than itself. A boar (1.1 m) passes a 1.05 m gap. Enemy navigation never routes through a gap narrower than the body. A kind with navigation on therefore holds where, without it, it would squeeze through.

## 4. What P13 adds

**Capabilities and area maps (`src/sim/enemynav.ts`):**
- `ENEMY_CAPS`: per kind, the radius, `walk` or `float`, no doors, no climbing, and terrain to avoid (none).
- `AreaMaps`: one walk grid per encounter window and enemy radius.
  - The window is 128 m square, centred on the enemy's home snapped to 32 m, so the 48 m leash lies inside it.
  - Grids are built lazily, kept least-recently-used, eight at most.
  - Every box above 0.05 m blocks, the same rule as `collide` at y = 0.
  - Every home's doorway and every privy door blocks enemies whether it is open or shut.
  - The grid radius is the body's less half a cell, so a free cell's centre keeps the full body clear.
  - Connected components are labelled with the build.
  - A change in the collider list (the mill gate, the chapel gate, the barrow slab) drops the grids.

**Searches (`src/sim/nav.ts`):**
- A* has an expansion cap (`search-cap`).
- A goal in another component is answered `no-route` without a search.
- The search scratch is shared by grid size.
- `nearestFree` finds the nearest free cell.
- A route's exact end checks look only at the boxes near each end.
- The town's own navigation (P10–P12) gives the same answers; the routine suite is green, 141 tests to 145.

**`RouteQueue`:** one search a tick, oldest request first. An enemy's newer request replaces its older one and keeps its place.

**`NavAgent`:** each enemy's steering. It never draws randomness and never moves anything itself; `collide` and separation stay authoritative.
- **Direct** while the line on its grid is clear. This uses the source's own movement vector unchanged, so open ground moves exactly as before.
- **Route** round what blocks the line.
- **Hold**, an intentional wait (reason `unreachable`), when there is no way. It re-asks once a second and gives up after 20 s.
- **Stalls.** A stall is under 0.3 m of movement in 2 s while it means to move. The first stall replans, the second backs off for 1 s, the third gives up (`stalled`). Progress resets the stage.
- **Reasons** it reports: `clear`, `routed`, `queued`, `no-route`, `out-of-area`, `search-cap`, `replan`, `backoff`, `stalled`, `unreachable`.

**`EnemyManager`** asks the agent only where the source walks toward a target:
- the melee approach, the boar's approach and the wolf's and crab's direct approach;
- a ranged kind or a grave-light out of sight;
- the idle wander.

It never asks in a wind-up, strike, recovery, hit, circle, strafe or charge.

**Rules in the manager:**
- A chase that gives up returns (as at the leash; a gate attacker waits instead).
- Only enemies within 64 m of the player navigate, and at most one grid is built a tick.
- A dead or removed enemy's route work is cancelled.
- No save field. The save's top-level keys are unchanged (fixture `reloadMidChase`).

**Which kinds navigate.** `balance.ts` `ENEMY_NAV_KINDS` lists every kind but the drowned (section 6).

**Tunables** (all in `balance.ts`):
- `ENEMY_NAV_AREA` 128, `_AREA_SNAP` 32, `_MAX_GRIDS` 8, `_RADIUS_SLACK` 0.125;
- `_MAX_EXPAND` 40000, `_SEARCHES_PER_TICK` 1, `_GOAL_SNAP` 3;
- `_REPLAN_M` 2, `_REPLAN_S` 1, `_WAYPOINT_M` 0.5;
- `_PROGRESS_M` 0.3, `_STALL_S` 2, `_BACKOFF_S` 1, `_GIVEUP_S` 20;
- `_ACTIVE_M` 64, `_BUILDS_PER_TICK` 1.

No stat, attack, telegraph, damage rule or leash number changed: the test `DEFS and RESIST are unchanged` compares them with a snapshot taken before P13.

## 5. Fixtures

### 5.1 Node fixtures (`tests/enemies.test.ts`: the real `EnemyManager`, synthetic colliders, 1/30 s ticks)

Each is run with navigation off (the source) and on. A grind is a whole second in which the enemy asked to move on every tick and moved under 5 cm net. A jump is a tick that moved further than the kind's speed allows (lunges and charges allowed for). Figures are from the final matrix log (`evidence/p13/matrix/enemies.log`).

| Fixture | Source: longest grind | Navigation: longest grind | Navigation: outcome |
| --- | --- | --- | --- |
| L-shaped wall, hound | 58 s, never reached | 0 s | reached, 33 bites |
| U-shaped pocket, raider | 59 s, never reached | 0 s | reached, 28 blows |
| 0.9 m gap, raider / boar | boar 59 s | 0 s / 0 s | the raider went through; the boar holds (`unreachable`) |
| Locked door, hound | 59 s | 0 s | held, then returned (`unreachable`) |
| Player on a 10 m roof, hound | 59 s | 0 s | held from 0.03 s, returned at 20.03 s |
| Toll tower (its real colliders), crossbowman 8.3 m away | 4 s, 0 shots | 0 s | 12 shots |
| Player beyond the window and the leash | identical traces | | the return lasts one tick, as the source |
| Open field, all 14 kinds | identical state sequences, positions and hits | | |
| Attack cadence (5 melee kinds) | wind-up, strike and recover within two ticks of DEFS; hits equal to the source | | |

- No navigation run had a jump or a tick inside a collider.
- The runtime collider test: the grids rebuild once when a gate shuts across the window.
- The queue test: a dead or removed enemy leaves nothing in it.
- The near-only test: a wanderer 200 m away moves exactly as the source and builds no grid.
- The build budget test: one grid a tick.

### 5.2 In-game fixtures (`playcanvas/tests/enemy-nav.cjs`, deterministic pages, normal speed)

**Setup.** Each fixture runs with navigation off (the source) and on, for 60 s of game time (the home refuge 90 s, the mill gate 40 s). Fixture setup uses labelled hooks only:
- the player is held in place, fed, and kept standing (wounds cleared each step);
- enemies are spawned with the tag `p13` (`gate` for the gate's attackers) and put in a chase;
- `enemyNav(kinds)` switches navigation.

No enemy is moved by a test after its spawn. Every run also checks that the player never collapsed and that the clock moved only by the run's own time.

**Which pairs.** The dungeon, coast and east pairs are found automatically: the first pair in a fixed scan whose straight line is blocked on the enemy's own grid, with a route 1.3 times the distance or longer. Figures are from the final matrix (`evidence/p13/matrix/enemy-nav/*.json`).

| Fixture | Source: longest grind | Navigation: longest grind | Navigation: outcome |
| --- | --- | --- | --- |
| Behind the smithy (hound) | 57 s | 0 s | reached |
| Home refuge (first gate wave: 4 hounds, 2 raiders, the player inside the barracks) | 84 s; 3 hounds inside the barracks for about 83 s each | 0 s | none inside; all waited outside (`unreachable`) |
| Gate wave (the largest: 3 raiders, 3 shades, 2 hounds) | 54 s; 4 of 8 reached | 0 s | 8 of 8 reached |
| Mill gate shut between a hound and the player | 38 s | 0 s | never crossed the gate line; the grids rebuilt when the gate opened |
| Mine (hollow; 8 m apart, 16.6 m route) | 51 s | 0 s | reached |
| Chapel (drowned; 8 m, 11 m route) | 59 s | 0 s | reached |
| Barrow (wight; 14 m, 20.2 m route) | 59 s | 0 s | reached |
| Cove (smuggler; 8 m, 10.8 m route) | 59 s | 0 s | reached |
| Cove (pistoleer, same pair) | 0 s (it shoots over the cover) | 0 s | reached |
| East fold (wolf; 14 m, 27.4 m route) | 60 s | 0 s | reached |
| East fold (boar; 14 m, 27.5 m route) | 60 s | 0 s | reached |
| Reload mid-chase (hound) | | 0 s after the reload | reached; the save's top-level keys unchanged, no navigation word in it, no p13 enemy came back |
| Spread (two wanderers at each of the 14 sites, the player in the square) | | | no grid built for them; 0.28–0.29 s of real time per 10 s of play |

No navigation run had a jump (a step longer than the kind's speed allows, lunges included) or a tick inside a collider. The chapel row uses the drowned with navigation on by the fixture's own switch, although the shipped list leaves them off (section 6).

## 6. Matched encounters, and which kinds navigate

### 6.1 Method (D13)

**The encounters.** For each kind (fixture `matched`, final matrix `evidence/p13/matrix/enemy-nav/matched.json`):
- **open ground:** a pair 12 m apart with 6 m of clear ground on each side;
- **behind cover:** a pair in the kind's own place with a box taller than eye height on the line between them.

**The runs.** Each encounter starts from the same save, so the gameplay random stream starts the same, and is run with navigation off and on:
- **passive:** the player never fires, for 60 s, so the run measures the enemy's whole threat;
- **fight:** the player fires on sight with the game's own aim hook and fire, for up to 120 s.

**What is counted.**
- Damage dealt is counted where the combat hook receives it, so the place's own hazards (the chapel's water, for example) do not count.
- Only the encounter's own enemy is kept. The chapel spawns its own enemies while the player is in it, and the fixture removes them.
- The scripted fight wins every encounter within 9 s, so the passive runs carry the comparison.

### 6.2 The rule (a ruling; the threshold is a choice, recorded in the ledger)

Navigation goes on for a kind when two things hold:
- **In open ground,** it changes nothing for the kinds that chase straight (identical runs). For the kinds that strafe or sidle (shade, imp, crab, bandit, pistoleer), it adds at most 1.25× the source's damage. They drift beside walls even in open ground, and there navigation acts.
- **Behind cover,** the kind never grinds over 30 s, and deals at most 1.25× what it deals in open ground over the same 60 s. Navigation may restore the designed threat, never add to it.

| Kind | Place | Open: damage dealt, off / on | Behind cover: dealt, off / on | Behind cover: longest grind, off / on | Behind cover, fight: time to kill (s), off / on |
| --- | --- | --- | --- | --- | --- |
| hound | town | 396 / 396 | 0 / 396 | 59 s / 0 s | none / 1.3 |
| raider | town | 522 / 522 | 0 / 522 | 59 s / 0 s | none / 2.1 |
| shade | town | 210 / 210 | 70 / 196 | 7 s / 0 s | 2 / 2 |
| drowned | chapel | 391 / 391 | 0 / 391 | 59 s / 0 s | none / 3.4 |
| imp | chapel | 180 / 207 | 198 / 207 | 0 s / 0 s | 4.2 / 1.4 |
| wolf | east fold | 390 / 390 | 0 / 380 | 59 s / 0 s | none / 2.3 |
| boar | east fold | 408 / 408 | 0 / 384 | 59 s / 0 s | none / 5 |
| bandit | toll tower | 195 / 195 | 0 / 60 | 4 s / 0 s | none / 1.8 |
| hollow | mine | 440 / 440 | 0 / 420 | 51 s / 0 s | none / 6 |
| wight | barrow | 462 / 462 | 0 / 440 | 59 s / 0 s | none / 8.8 |
| wisp | barrow | 16 / 16 | 0 / 16 | 0 s / 0 s | none / 3.4 |
| crab | tidal flats | 180 / 180 | 144 / 153 | 1 s / 1 s | 5.9 / 2.4 |
| smuggler | cove | 493 / 493 | 0 / 476 | 59 s / 0 s | none / 3.8 |
| pistoleer | cove | 198 / 198 | 162 / 162 | 0 s / 1 s | 4 / 3.6 |

"None" means the enemy never came into sight, so it was never killed: the source enemy ground on the cover. With navigation, every kind's threat behind cover is at or below its threat in open ground.

**Run-to-run variation.** The ranged kinds' damage behind cover varies between whole fixture runs. Each run starts in a different world state, and within a run the save restores the gameplay stream but not presentation randomness. The imp's source figure was 99, 180 and 198 across three runs. Every run met the rule.

### 6.3 The drowned stay as before

All 14 kinds meet the per-kind rule, and navigation was first switched on for all of them. The regression matrix then found the game's own chapel walkthrough failing:
- `scripts/smoke2.cjs`: "the Cinder Wraith wakes in the sanctum" and "Wraith defeated: flag, Censer" FAIL, then a page error. P12 passed 19/19.
- Traced: the chapel's drowned stood stuck among the pews before. With navigation they reach the player at the drain valves. Health fell to 16 during the valves, the player collapsed in the next 6 s, and woke at home outside the chapel.
- Bisected at runtime: navigation off for every kind, 19/19; off for the drowned alone, 19/19; off for the imps alone, still failing.

The walkthrough's assertions are not P13's to change. `ENEMY_NAV_KINDS` therefore lists every kind but the drowned, and smoke2 passes 19/19 on the final build. The drowned keep their grinding in the chapel and on the west marsh at night. Turning them on is the owner's call on the chapel's difficulty. The evidence of the failing run is kept in `evidence/p13/matrix-allkinds/suites.log`.

## 7. Route cost

**Method.** Timings are real milliseconds in the headless browser. The page's own clock is virtual, so the fixture wraps the route queue and the area maps itself. Headless timings vary between runs.

| | Final matrix | Earlier runs this phase |
| --- | --- | --- |
| Searches a tick | never more than 1 (`ENEMY_NAV_SEARCHES_PER_TICK`) | 2 at first |
| Slowest single search | 8.8 ms (gate wave, 5861 cells) | 23.4 ms for a 2029-cell gate search (about 11 µs a cell) |
| Other places | 0.2–1.3 ms | |
| Refused search, warm | 0.2 ms; no search runs when the goal lies in another component | 4.7 ms, before the end checks were limited to nearby boxes |
| Grid build, town window (thousands of colliders) | 13–14 ms | up to 17 ms |
| Grid build, dungeons, coast, mill | 3–10 ms | |

**The 23.4 ms search.** In node, warm, A* costs about 0.6 µs a cell (measured on the toll tower's real colliders). The 11 µs a cell seen in the browser is therefore most likely a pause in the browser, not the search itself.

**Earlier figures.**
- Before the components were labelled with the build, a cold first search cost 10–15 ms.
- `warmUp()` now runs the grid, labelling and search code once at load.

**Bounds now.**
- One search a tick.
- At most 12000 cells a search: about 7 ms warm. A route that needs more answers `search-cap`, and the enemy waits.
- At most one grid build a tick.
- Grids only for enemies within 64 m of the player.

**Not bounded.** A grid build is one piece of work of 3–14 ms. It happens once per window and radius until it is evicted, with eight grids kept.

## 8. Regression matrix (the final build)

**The build.** The final bundle is `port/baseline/p13-game.js`, sha256 `31dd5828068e4b19a5cad5cd421e29d0416f958f1fc795c9b7bb42a2cb8951fb`, from commit `34210cf`. The same build is served as `playcanvas/dist/game.js` for the tests that do not take a bundle. Logs and scripts are in `evidence/p13/matrix/` (`run-rest.sh`, `run-full.sh`).

| Check | P12 | P13 |
| --- | --- | --- |
| Rules (`tests/sim.test.ts`) | 111 | 111 |
| `test:routine` | 141 | 145 (nav 19 → 23) |
| `test:enemies` (new) | | 23 + 13 |
| Legal audit | passed | passed |
| `life`, `town-life`, `life-anim`, `town-week` | 11, 11, 19, 11 | 11, 11, 19, 11 |
| `enemy-nav` (new) | | 12/12 |
| P02 `fixtures`, `control`, `modes`, `planners` | 5, 11, 7, 9 | 5, 11, 7, 9 |
| The game's suites (`run-suites`) | 185/185 | 184/185: smoke7 check 5 failed (below) |
| Real time (`realtime.cjs`) | pass | pass |
| Story, seeds 101–104 (`RESEED=1`) | 4/4 true endings | 4/4 true endings |

### 8.1 The flaky smoke7 check

**The check.** smoke7 check 5 is "she sweeps, rears up and slams, and sprays brine". It needs the Wreck-Mother to rear at least once while the player stands 3.2 m in front of her. Her choice between a sweep and a rear is a coin flip from the gameplay stream (`render/seacave.ts`: `gameplayRng.next() < 0.5`).

**The runs** (`evidence/p13/smoke7-reruns.log`, `smoke7-reruns-p12.log`):
- On the P13 build it failed in the matrix and in one of three reruns; she swept every time. It passed in the other two reruns, so 3 passes in 5 runs.
- On the P12 bundle it passed in four reruns out of four.

**Cause, as far as traced.** The suites run on real time, so the stream that reaches her fight varies from run to run. Navigation changes the fights before it, and so the stream. Her own code is untouched by P13. I could not show why P13's runs fail more often than one in 32. The check stays **unverified** for P13, and the evidence is kept.

### 8.2 Story campaigns, matched seeds

| Seed | P12: day, collapses, crowns at the end | P13: day, collapses, crowns at the end | Fights (lines "Fighting …"), P12 → P13 |
| --- | --- | --- | --- |
| 101 | 8, 2, 129 | 9, 3, 72 | 95 → 177 |
| 102 | 8, 2, 103 | 10, 6, 452 | 96 → 194 |
| 103 | 7, 2, 173 | 20, 5, 136 | 94 → 378 |
| 104 | 46, 13, 151 | 48, 10, 110 | 513 → 418 |

All eight runs end with the debt paid and no missed payments. Every run has 0 page errors.

**What changed.** With navigation the bot fights about twice as many encounters early on, because enemies that used to stick on walls now reach it. It collapses more often in three seeds out of four (19 → 24 in all), and the campaigns take more days (69 → 87).

**Seed 103.**
- In P12, the bot went from lighting the chapel's waystone to deciding on the Censer in about 21 000 ticks.
- In P13 the same step took about 139 000 ticks: repeated tries at the Cinder Wraith, whose imps now find the bot.
- This is the difficulty the matched encounters predict, a whole campaign at a time. It is evidence for the owner, not a failure: every campaign still ends true.

An interim run with the drowned also navigating was stopped (section 6.3). A probe without trace capture gave seed 101 day 7 with 3 collapses.

## 9. Rulings, known issues and owner decisions

**Rulings.** They are in the ledger with what each costs if wrong. The main ones:
1. **The roster.** It is 14 kinds and 5 bosses, not 18.
2. **Where navigation acts.**
   - It acts only where the source walks toward a target, and never moves a boss.
   - A return is not navigated, because the source's return lasts one tick. The idle wander toward home is navigated instead.
3. **Enemy grids** use the body radius less half a cell.
4. **Enemies never enter homes.** Home doorways and privy doors block them, open or not.
5. **Bounds.** One search a tick, at most 12000 cells. At most one grid build a tick. Only enemies within 64 m of the player.
6. **Ranged kinds.** Out of sight, they follow the agent even inside their back-off distance (the toll tower).
7. **The D13 threshold** (section 6.2), and the drowned left off (section 6.3).

**Known issues.**
1. **Homes are a refuge.** During the gate defence a player inside a home is safe from every melee kind (fixture `homeRefuge`: 0 damage, where the source let three hounds in). Ranged kinds still shoot through a doorway they can see.
2. **Squeezing.** A kind with navigation no longer squeezes through gaps slightly narrower than its body, as the source's collide lets it (section 3.6).
3. **Grid builds** cost 3–14 ms in one tick, once per window and radius (section 7).
4. **Chases from far off.** An enemy chasing from beyond 64 m moves as the source until it is within 64 m.
5. **smoke7 check 5** is unverified (section 8.1).
6. **Campaign difficulty.** The Story campaigns are longer and collapse more often (section 8.2).

**Owner decisions.**
- **D-P13a:** whether the drowned should navigate. That means rebalancing the chapel, or changing the walkthrough's scenario.
- **D-P13b:** whether homes should stay a refuge from melee during raids.
- **D-P13c:** whether the source's one-tick return, with its heal of 20 at each leash, should become a real walk home (section 3.5).
- **D-P13d:** whether the harder campaign (section 8.2) is wanted, or the switch should be narrowed.
