# P15 calls and P16 fear and cover: wiring, browser checks and matched runs

**Scope.** Branch `playcanvas-port`. Evidence is in `/home/claude/evidence/p15/`.

**Play-test build (commit 3ea5ad8, on the owner's instruction).** `PACK_CALLS`, `FEAR_ENABLED` and `COVER_ENABLED` are now **on**; `PACK_ROLES` stays **off**. With them on, the game's seven browser suites pass 185/185 (`evidence/p15/on/suites.log`). Candidate `game.js.gz` 422,978 B, sha256 `56c8e31b…a942b962`. The sections below were measured with the switches off unless they say otherwise. The labelled test hook `__game.enemyAI({calls, fear, cover})` turns them on for a fixture; `null` puts back the shipped flags.

## What is wired (`src/render/enemies.ts`)

- **Calls (P15).** An alerting hound, wolf, raider or bandit makes a call when its alert starts, so the `!` tell comes first. Calls are delivered in the existing 5 Hz sense pass.
  - A listener must be at rest (idle or returning, not fleeing), within 20 m, and in the **same region** as the caller. The game sets the region from `world.regionAt` (a dungeon is one region).
  - A listener goes to *investigate* the point where the caller saw the player. A call never starts a chase or an attack, and never gives a listener the player's live position.
  - At most 3 calls per encounter; a call lives 2 s; each listener hears each call once.
- **Fear (P16).** A raider, bandit, smuggler, wolf or boar at or below 20% health goes home and stays out of the fight. It doesn't attack, and once it has retreated it doesn't heal on reaching home. It leaves fear only at 35% or more and after 3 s. Undead never flee.
- **Cover (P16).** A bandit or pistoleer that would fire first takes a hidden point it can reach (8 points on a 3 m ring, collision-free, hidden from the player by a wall taller than 1.2 m) and holds it 2 s. Then it comes out to where it can see the player and fires with its normal windup. It alternates cover and one shot. With no valid point it fires in the open.
- **Single payout (P16).** A kill pays once per encounter and enemy, through any retreat or double hit.

## Bugs the browser fixtures found (fixed, each with a test that fails without the fix)

1. **A gunner in cover never fired.** Each time its hold ended it picked cover again. It now alternates (`fromCover`). Test: `tests/wiring.test.ts` "a bandit that took cover comes out and fires".
2. **A fleeing enemy showed as `idle` while running home.** The cause is in the original game: the `return` state tests `w.length() < 2` after `move()` has shrunk `w` in place, so every return ends after one tick. In the original game a returning enemy therefore turns `idle` on its next tick and heals 20 HP each time. **This original behaviour is kept** (faithful port). Only a fleeing enemy now uses the real distance, so it reads as `return` until it is home. Test: "a raider at 19% goes home…" (stays in `return`).

3. **Boss rewards were blocked (found by the game's own `smoke5`).** The first payout guard was keyed on encounter tag and enemy id. The three bosses are added straight to the list with id 0, and each boss is one object reused for every fight, so a second fight (or the hoard after King Orm) paid nothing. The guard is now keyed on the enemy object, and bosses (`external`) keep the source's own reward logic. Test: "bosses … pay on every fight".

## Browser checks (PlayCanvas build, deterministic pages)

- `playcanvas/tests/enemy-ai.cjs`: **5/5 pass**. Each switch is run off (control) and on:
  - `callOutOfSight`: a walled-off hound that never saw the player investigates the caller's sighting with calls on, and stays idle with them off.
  - `fearRetreat`: off, the raider fights; on, it goes `return` → home, never winds up, gains no health.
  - `undeadNoFear`: a wight at 5% does not flee.
  - `coverBandit`: off, no cover; on, it takes cover and fires 2 times, never starting a windup while hidden.
  - `killAfterRetreatPaysOnce`: one `killed` call.
- The game's own browser suites (`playcanvas/tests/run-suites.cjs`): **185/185 pass** (smoke 14, smoke2 19, smoke3 8, smoke4 34, smoke5 40, smoke6 22, smoke7 48). smoke5 and smoke7 were rerun on the final build after fix 3; the others ran on the build before it, which differed only in the payout guard.
- **The shipped game is unchanged with the switches off.**
  - P14 `enemy-sense.cjs`: 8/8 pass.
  - P13 `enemy-nav.cjs`: all pass.
  - P14's `matchedSense` run (14 kinds × 3 scenarios × senses off/on) gives **identical numbers in all 84 cells** on the P14 build (9f16c78) and on this build, with the fixture run alone on a fresh page. The P14 build gives the same numbers on two runs.
  - Note: a run with other fixtures before it on the same page differs, because page history moves the seeded stream. Compare like with like.

## Headless matched run (`npx tsx tests/matched.ts`)

5 seeds, 20 s each, navigation on. The pack is three hounds in sight of the player, plus one hound walled off from the player; a bandit; a raider at 18% health. The switches are the only difference.

```
variant | hidden hound engages at (s) | hurt/run | windup ticks/run | engaged/run | retreats/run | cover used/run
none    |                       5.87 |    47.20 |           772.20 |        4.00 |         0.00 |           0.00
calls   |                       1.59 |    49.80 |           804.20 |        4.00 |         0.00 |           0.00
fear    |                       3.46 |    41.00 |           641.00 |        4.00 |         1.00 |           0.00
cover   |                       7.46 |    46.00 |           752.00 |        4.00 |         0.00 |           0.40
all     |                       1.48 |    42.20 |           655.40 |        4.00 |         1.00 |           0.40
```

- **Calls:** the walled-off hound joins after 1.6 s instead of 5.9 s; hits taken rise about 5%.
- **Fear:** hits taken fall about 13%, because the low-health raider leaves. That is a real difficulty reduction.
- **Cover:** used in 2 of 5 runs; about the same hits taken. Most placements have no hidden point.
- The "hidden hound" times for fear and cover differ from *none* only because the switches change how many random draws happen; those two switches do not affect hounds.

## Story campaigns, play-test build (switches on)

Sped-up bot campaigns to the true ending (`playcanvas/tests/story-runs.cjs`; a replay is close to, not identical to, the original run). Logs and JSON: `evidence/p15/on/`.

| Seed | Switches on (day, collapses) | Switches off (day, collapses) |
|---|---|---|
| 101 | true ending d6, 3 | (P14: true ending) |
| 102 | **not finished** d36, 21 (2 missed payments); rerun: true ending d41, 11 | true ending d23, 6; rerun d23, 8 |
| 103 | true ending d13, 7 | (P14: true ending) |
| 104 | true ending d16, 5 | (P14: true ending) |
| 105 | true ending d27, 7 | true ending d32, 16 |
| 106 | true ending d9, 3 | true ending d26, 7 |
| 107 | true ending d22, 8 | true ending d14, 4 |
| 108 | true ending d25, 10 | true ending d54, 15 |

- 9 of 10 runs with the switches on reached the true ending. On seeds 105–108 the runs with switches on were faster on average (day 21 vs 32, 7 vs 10.5 collapses).
- Seed 102 with each switch alone: calls d11, cover d16, fear d37 (10 collapses); a second fear-only run with diagnostics finished on day 9 with 3 collapses. The spread on one seed (day 9 to 37 with the same switch) is as large as any difference between switches.
- **Ruling:** the seed-102 failure is treated as bot variance, not a switch defect. The evidence does not single out a switch, and the off build also varies widely (day 14–54). **Cost if wrong:** fear makes some campaigns harder for the bot (it was stuck on main quest 3, the Cinder Wraith, for 10+ days in the slow runs), and players may see the same. Recheck with more seeds before the public build.

## Pack roles (commit 34cc52f, switch `PACK_ROLES` off)

Hounds and wolves of one tag that are fighting form a pack (two or more). In the sense pass one member presses; up to two take flank points 3.5 m to either side of where a member saw the player in the last second (never the live position); a flank point inside a collider is refused and that member waits in reserve, just out of reach. Roles hold 1.5 s; a dead, separated or fleeing member, or a lost target, releases them. `__game.packLog()` shows membership and roles (at most 8 packs of 8). Tests: 4 in `tests/wiring.test.ts`.

Headless matched run with roles (`evidence/p15/matched-roles.txt`; "overlap ticks" = ticks with two or more enemies winding up or striking at once):

```
variant | overlap ticks | hurt/run | windup ticks/run
none    |        363.60 |    47.20 |           772.20
roles   |        334.80 |    40.60 |           673.60
shipped |        353.20 |    43.00 |           668.80   (calls + fear + cover: the play-test build)
all     |        265.80 |    32.20 |           510.80
```

Roles make fights about 14% easier here (the reserve waits), so they stay off until a design decision.

## Not done

- Cover route cost is straight-line distance, not the nav grid. A point behind a long wall may be a long walk.
- Calls are not relayed to a second hop (the bus supports one hop; nothing uses it).
- Bot retreat compatibility, a readability review by a person, and real-GPU timing.
- The original game's one-tick `return` (bug 2) is left as it was; changing it would change difficulty (returning enemies heal 20 HP).

**Recommendation.** Calls and cover can be turned on after a person has watched them in play. Fear lowers difficulty measurably and should be a design decision.
