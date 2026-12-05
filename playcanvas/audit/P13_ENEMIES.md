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
