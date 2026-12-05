# P14: Hearing and last-known-position search

**Scope.** Branch `playcanvas-port`, plan `docs/superpowers/plans/2026-12-05-p14-hearing-and-search.md`.

**Sources of the figures.** Every figure is taken from the logs:
- `/home/claude/evidence/p14/` (the matrix is in `matrix/`, the candidate's runs in `cand/`, the bisect in `bisect/`);
- the decision ledger, `ledger.md`.

## 1. What P14 adds

### Sounds (`src/sim/senses.ts`)

**What a sound is.** A sound is an event with:
- a stable id, an emitter, a kind and a place;
- a simulation time;
- a radius, from U2's proposed start values in `balance.ts`: gunshot 30 m, running 8 m, walking 3 m.

**Lifetime and limits.**
- A sound expires after 1 s.
- The bus holds at most 64.

**Who hears it.**
- Listeners are found through a 16 m spatial hash, so a pass never checks every listener against every sound.
- Each listener processes each event at most once.

**Walls.** There is one rule, and only one: a wall taller than 1.5 m on the straight line from the sound to the listener halves the radius.
- No other occlusion is modelled.
- Sounds have no echo and no path-length travel.

**Search points.** They come from a stream derived from the enemy's id and the tick its search began. They never draw from the combat stream or `Math.random`.

### The player's sounds (`src/main.ts`)

- Every shot (the revolver and the long guns, from `fire()`).
- A footstep every 0.5 s while moving: running if sprinting, walking otherwise.
- Spells, melee and doors are silent for now (ruling).

### Enemies (`src/render/enemies.ts`)

**One sense pass.** It runs five times a second for the whole list, never per enemy per frame. The 0.20–0.25 s line-of-sight cadence is unchanged.

**For a kind that senses:**
- **Sight from idle, investigate or search** gives `alert`. For 0.4 s the enemy faces the player, gives its existing cry (moved here from the chase start) and shows a `!` over its head. Only then does it chase.
- **In a chase:**
  - With sight, `lastSeen` is updated.
  - Out of sight, it walks (with the P13 navigation) to the last point it saw or heard the player, never to where the player is.
  - Melee kinds still strike a player within reach, as the source does.
- **Reaching that point** gives `search`, with a `?` over its head: three points within 4 m, for at most 8 s. Then it goes back to `idle` where it stands, with no heal; its idle wander takes it home.
- **A heard sound:**
  - Kinds that investigate go to the sound's point (`investigate`, `?`, a hiss).
  - The drowned, hollows and wights stand at their posts. They only turn to face it, keeping their source behaviour of standing still until something living comes near.
- **The 48 m leash** applies to `investigate` and `search` as it does to `chase`.

**Who keeps the source chase.** Gate attackers and bosses' summons, so that a wave or an arena cannot stall.

**Not saved.** Nothing here is saved. The save's top-level keys are unchanged (fixture `reloadMidSearch`).

**The switch.** `ENEMY_SENSE_KINDS` lists every kind but the imp (section 4).

## 2. Fixtures

### 2.1 Node (`tests/senses.test.ts`, `tests/enemies.test.ts`)

Final matrix log: `matrix/enemies.log`.

**Sound rules:**
- At and beyond each radius: a gunshot is heard at 29.9 m and not at 30.1 m; running at 7.9 m but not 8.1 m; walking at 2.9 m but not 3.1 m.
- The wall rule: a gunshot is heard at 14.9 m behind a wall, and not at 15.1 m.
- Many listeners: 5 in range and 2 outside.
- Duplicates are processed once, and the latest of two sounds wins.
- An expired sound is never heard, and the bus is capped.
- 200 listeners and 10 sounds check far fewer than 200 pairs (no all-pairs search).
- Search points are deterministic and use neither random stream.

**Enemy behaviour:**
- **A hidden player is not followed.** The source hound comes within 12 m of the player's new place. With senses, it never comes within 30 m: it searches where it last saw the player and goes back to idle with no heal.
- **The chase goal.** Out of sight, the chase goal is never the live player, checked on every tick it was unseen.
- **A shot 25 m away** sends an idle raider to the shot's point within one sense pass. A shot at 31 m does not.
- **The tell** lasts 0.4 s, with no wind-up in it.
- **A hollow** turns to a shot and stays where it is.
- **Gate attackers** still chase a hidden player.
- **With senses off,** enemies behave identically to P13 in the open and behind the L-shaped wall.
- **The sense pass** runs 10 times in 2 s.

### 2.2 In game (`playcanvas/tests/enemy-sense.cjs`, deterministic pages)

**Setup.** The player's sounds are the game's own: real shots and real footsteps from held keys. Labelled test setup only:
- placing the player;
- spawning enemies;
- the senses switch;
- a 1.45 m wall where one is needed (it hides the player from a hound and lets sound through);
- one teleport standing in for a hidden move.

| Fixture | Result |
| --- | --- |
| `shotHeard` | A raider 25 m off goes to the shot's exact point. |
| `footsteps` | Walking 5 m off, behind the wall, is not heard; running 6 m off is. |
| `behindCover` | The hound sees the player at the smithy's corner. The player is then gone into the alley. The hound searches the corner and goes back to idle; its closest approach is 24.1 m, and its goal never sits on the player. |
| `manyListeners` | One shot: 6 of 6 raiders at 25 m hear it; 0 of 2 at 32 m do. |
| `travelBlockedWhileSearched` | A searching enemy blocks fast travel ("Not with enemies on you"). |
| `reloadMidSearch` | The save's keys are the same, and no sense word appears in the save. |
| `costPerPass` | 40 sensing enemies, 25 passes: at most 0.1 ms a pass, 0.05 ms on average (real time, headless). |

On the P13 bundle the fixture file fails (the hooks do not exist), which is the RED evidence.

## 3. Matched encounters (D13)

**Setup.** The pairs are P13's (`tests/fixtures/p13-matched-pairs.json`). Each run starts from the same save, with navigation as shipped. The figure is the damage the enemy dealt in 60 s, counted at the combat hook, with senses off / on (`evidence/p14/matched-sense-t4.log`).

**The scripts:**
- **openSeen:** the enemy is idle 12 m off in open ground and sees the player, who never fires.
- **hideAfterContact:** as openSeen, but at 3 s the player is gone 25 m further off, out of reach of sight, and keeps still.
- **shotBehindCover:** the enemy is idle behind tall cover; the player fires once at 1 s, then keeps still.

| Kind | openSeen | hideAfterContact | shotBehindCover |
| --- | --- | --- | --- |
| hound | 396 / 396 | 372 / 12 | 384 / 384 |
| raider | 522 / 522 | 450 / 0 | 486 / 504 |
| shade | 210 / 210 | 28 / 0 | 154 / 182 |
| drowned | 391 / 391 | 323 / 0 | 0 / 0 |
| imp | 198 / 189 | 189 / 180 | 198 / 198 |
| wolf | 390 / 390 | 370 / 360 | 300 / 340 |
| boar | 408 / 408 | 384 / 24 | 192 / 336 |
| bandit | 195 / 165 | 180 / 150 | 90 / 150 |
| hollow | 440 / 420 | 340 / 0 | 0 / 0 |
| wight | 462 / 462 | 0 / 0 | 0 / 0 |
| wisp | 16 / 16 | 0 / 0 | 0 / 16 |
| crab | 153 / 180 | 36 / 0 | 0 / 144 |
| smuggler | 493 / 493 | 425 / 0 | 0 / 459 |
| pistoleer | 198 / 198 | 180 / 162 | 0 / 126 |

**What the table shows.**
- **The tell** costs the enemy little in open ground.
- **Breaking contact** works against most melee kinds: they no longer know where the player went.
- **Kinds with long sight** (wolf, imp, bandit, pistoleer, sight 26–30 m) find the player at 25 m anyway.
- **A shot behind cover** now brings the kinds that hear and walk: smuggler, crab, pistoleer and boar.

**The rule (ruling).** The spec asks that matched encounters and endings *expose* the difficulty change, not cap it. A kind's senses go on unless the game's own suites or a Story ending fail with them, the same gate P13 used.

## 4. The imp stays as before

**What happened.** With every kind sensing:
- the game's suites passed 185/185 and the P02 fixtures 5/5;
- Story seed 101 never reached the ending. It stopped at day 91, failing the Cinder Wraith for 80 days with 20 collapses (`evidence/p14/cand/full.log`).

**Bisect, seed 101 alone:**

| Senses left off for | Result |
| --- | --- |
| The drowned | Still bad: ending on day 50, 11 collapses |
| The imp | True ending on day 7, 2 collapses |

The chapel's imps hearing every shot in the sanctum join the Wraith's fight. `ENEMY_SENSE_KINDS` therefore lists every kind but the imp. Turning imps on is the owner's call on the chapel's difficulty.

## 5. Regression matrix (the final build)

**The build.** The final bundle is `port/baseline/p14-game.js`, sha256 `0e52d397d269e1a27b8ce8b05b389a42b65e3d3b8b1ae38a10a83e129691f3b3`, from commit `c1c8830`. Logs and scripts are in `evidence/p14/matrix/`.

| Check | P13 | P14 |
| --- | --- | --- |
| Rules | 111 | 111 |
| `test:routine` | 145 | 145 |
| `test:enemies` | 23 + 13 | 23 + 11 + 22 (the senses tests and the new fixtures) |
| Legal audit | passed | passed |
| `life`, `town-life`, `life-anim`, `town-week` | 11, 11, 19, 11 | 11, 11, 19, 11 |
| `enemy-nav` (P13; run with senses off, ruling) | 12/12 | 12/12 |
| `enemy-sense` (new) | | 8/8 |
| P02 `fixtures`, `control`, `modes`, `planners` | 5, 11, 7, 9 | 5, 11, 7, 9 |
| The game's suites | 184/185 (smoke7, flaky) | 166/185 in the matrix: smoke2 failed (5.1) |
| Real time | pass | pass |
| Story 101–104 (`RESEED=1`) | 4/4 true endings | 4/4 true endings |

### 5.1 smoke2 in the matrix

**What failed.** In the matrix run, smoke2's "Wraith defeated: flag, Censer" failed (Wraith hp −20, phase 3), followed by a page error.

**Reruns.** smoke2 alone passed 19/19 four times out of four on the same build (`evidence/p14/smoke2-reruns.log` and the session log). The suites run on real time.

**The candidate build.** The earlier candidate, with every kind sensing, passed it 19/19 in its run.

**Status.** Unverified, and not explained; the failing run's log is kept.

### 5.2 Story campaigns

| Seed | P13: day, collapses, fights | P14: day, collapses, fights |
| --- | --- | --- |
| 101 | 9, 3, 177 | 12, 7, 253 |
| 102 | 10, 6, 194 | 38, 7, 475 |
| 103 | 20, 5, 378 | 17, 9, 336 |
| 104 | 48, 10, 418 | 8, 2, 134 |

**Totals.** All eight runs reach the true ending with no missed payments and 0 page errors. Collapses go from 24 to 25 in all. Days go from 87 to 75.

**Seeds 102 and 104.**
- Seed 102 took 28 days longer: 475 fights, with enemies coming to the bot's shots and footsteps.
- Seed 104, P13's long campaign, finished on day 8.

The campaigns' length now depends more on where the bot is heard than on where enemies stick.

## 6. Rulings, known issues and owner decisions

**Rulings.** They are in the ledger with what each costs if wrong. The main ones:
1. **The player's sounds** are the spec's three. Spells, melee and doors are silent.
2. **The wall rule:** one wall taller than 1.5 m halves the radius. No other occlusion.
3. **Gate attackers and summons** keep the source's knowing chase.
4. **A search that finds nothing** ends in idle with no heal. The source's return would have healed 20.
5. **Unseen strikes.** Out of sight, a melee kind within reach still strikes, as the source does.
6. **Posts.** The drowned, hollows and wights turn to a sound and stay where they are.
7. **The D13 gate.** Senses go on unless the game's suites or an ending fail. The imp is left off (section 4).
8. **P13's navigation fixtures** run with senses off.
9. **Tell materials** are made on first use, so load draws, and with them the deterministic pages' seed mapping, are unchanged.
10. **The bot's wound shopping** keeps the week's instalment, as the planner check requires. A wounded bot that owes money waits for spare crowns.

**Known issues.**
1. **Two flaky checks.** smoke2's Wraith check failed once in five runs (5.1). smoke7 check 5 was flaky in P13 and passed in this matrix.
2. **Hiding works.** Breaking line of sight now shakes off most melee kinds. This is intended by the spec, but it is a large difficulty change (section 3).
3. **Shots bring enemies.** A shot brings every hearing kind within 30 m; smugglers, crabs, pistoleers and boars come from behind cover.
4. **Campaign length** varies more (5.2).

**Owner decisions.**
- **D-P14a:** whether imps should hear (the chapel's difficulty).
- **D-P14b:** whether spells, melee and doors should make sounds.
- **D-P14c:** whether gate attackers and summons should also lose a hidden player.
- **D-P14d:** whether the bot may spend the week's instalment on bandages when wounded. The planner check says no.
