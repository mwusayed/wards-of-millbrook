# P09 — Deterministic routines and the pilot home (Bram's bakery)

Stage B, step 2. Built and tested locally on branch `playcanvas-port`.
- **Not deployed**, and the GitHub push is still not approved.
- Final bundle: `game.js` sha256 `96b83b2e7573be49…` (`game.js.gz` `27eb5762f5d62a21…`).

## 1. Acceptance

| P09 acceptance item | Result |
| --- | --- |
| Repeated same-seed days match | **Met.** The planner returns identical plans for the same seed and day; `life.cjs sameSeed` gives identical positions, blocks and phases over 40 game minutes on two pages. |
| Reload reconstructs the promised routine | **Met.** `life.cjs reload`: save and reload mid-supper, and at 23:59 then on across midnight. Same block, spot and position (within 0.15 m) after loading; no save field added. |
| Meals and private acts happen at valid spots | **Met.** `life.cjs fullDay`: 1,440 continuous game minutes. Bram reached 3 meals, 4 privy visits, 1 wash and 1 moment at their spots, missed nothing, and was never stuck. In the privy he is hidden behind a closed, blocking door. |
| Service access holds | **Met.** Within 1 m of his stall every minute 06:00–20:00, near and far. At 23:00, asleep, talking to him opens his menu with the `bakers` offer. Hidden only during short privy visits outside the stall window. The market counter still trades at any hour. |
| Pilot sleeps in its bed at 02:00 | **Met**, near and far (`bedAt0200`, `farMode`). |
| Representative visuals and regressions | **Met.** 15 rendered shots (8 in `audit/p09/shots/`); full regression matrix and Story runs in section 8. |

## 2. What was built

| File | Role |
| --- | --- |
| `src/sim/residents.ts` | Bram's routine template (pure data). Times are targets; work windows are fixed. |
| `src/sim/routine.ts` | The pure day planner: `planDay`, `blockAt`, `wakeAt`, `lifeRand`. No three.js, DOM or `Math.random`. |
| `src/sim/reserve.ts` | Spot reservations: one holder, an end time, released only by the holder. |
| `src/sim/balance.ts` | New `LIFE_*` tunables (jitter 30, durations, privy visits 2–4, night quiet 01:30–02:30, filler minimum 5). |
| `src/render/bakery.ts` | The bakery as plain data: shell, doorway, hub, outdoor route, furniture and activity spots. |
| `src/render/homes.ts` | Builds the bakery from that data, replacing the closed shell. Same footprint, roof name and lit window. Adds the privy door that shuts and blocks while in use. |
| `src/render/life.ts` | `LifeDriver`, the presentation adapter: travel through the existing walker with waypoints; wait, enter, loop, leave; rebuild after any clock jump. |
| `src/render/npcs.ts` | Three Townsfolk hooks: `lifeStop` (a dynamic stop), `pose` (exact pose at a spot), `hidden`. |
| `src/render/world.ts` | Calls `buildBakery`; keeps the privy door out of static mesh merging. |
| `src/main.ts` | Wiring:<br>• the driver ticks before the walkers<br>• day conditions come from verified daily weather and the gate-attack flags<br>• hidden residents are skipped by talking and map marks<br>• `__game.life` and `__game.reservations` hooks added<br>• `bench` includes the driver |

Tests:
- `tests/routine.test.ts` (15), `tests/homes.test.ts` (9) and `tests/reserve.test.ts` (6), run by `npm run test:routine`.
- `playcanvas/tests/life.cjs` (10 in-game fixtures) and `playcanvas/tests/life-shots.cjs`.
- `det.cjs` gained an opt-in `reseed`; `trace.cjs` gained `RESEED=1`.
- Tool: `playcanvas/audit/p09/tools/commute.cjs` computes the doorway-to-stall route.

Every behaviour was written test-first and watched failing for the expected reason.
- On RC1 the in-game fixtures failed: Bram outside at 02:00, still walking at 06:01, not in bed at 23:00.
- 12 of 13 planner tests failed against an empty planner.
- Mutation checks:
  - planner tests caught 8 of 8 mutations, after a dedicated test was added for the night-quiet window, which the first set missed;
  - layout tests caught 4 of 4.

## 3. Bram's day

The template comes from the source schedule and Bram's existing lines ("Up before the bread!" 05:00–08:00; "Ovens are cold, come at dawn." 21:00–05:00). Wake, meals and bed move by at most 30 game minutes. Each decision has its own keyed draw from the save seed, day and resident (`life:seed:day:id:key`), so planning never touches the gameplay stream or `Math.random`.

Example, seed 2041 day 3 (dry):

| Time | Activity | Where |
| --- | --- | --- |
| 04:55 | privy | his privy |
| 05:03 | wash | basin |
| 05:11 | dough work | dough table |
| 05:20 | breakfast | his table |
| 05:41–05:55 | walk | doorway to stall (20.1 m measured, 14 min planned) |
| 05:55–20:00 | at the stall (protected 06:00–20:00) | snack at 11:48, drink at 15:12, in place |
| 20:00–20:14 | walk home | stall to doorway |
| 20:14 | privy | his privy |
| 20:22 | supper | his table |
| 20:42 | drink | his table |
| 20:47 | sweeping the doorstep | outside the door (dry days; his table when wet or sheltering) |
| 21:13 | privy | his privy |
| 21:21 | sleep | bed |
| 23:30 | night privy | his privy (seeded; never 01:30–02:30) |
| 23:38–04:48 | sleep | bed |

Guarantees, each checked by a test over many seeds and days:
- exactly 3 meal opportunities;
- 2–4 privy visits, all outside the stall window;
- one wash before work;
- a drink at work and one at home;
- one optional moment of at least 10 minutes;
- asleep at 02:00;
- no filler shorter than 5 minutes.

## 4. Protected windows and quest access

| Window | Class | What holds |
| --- | --- | --- |
| 06:00–20:00 | spot | Within 1 m of his source stop (the stall stop after `alignStops`). Under the source schedule he only *began* walking at 06:00 and was off the spot until about 06:13; now he arrives at 05:55. |
| 20:00–06:00 | available | Walking home, at home or in bed. Talking works anywhere, including in bed (he stays lying), because the doorway is always open and there are no locks. Hidden only during privy visits (8 minutes or less, D09). |

The `bakers` side quest has no place claim, so it needs no pin. Its offer and talks work at night (`talkAsleep`). In the Side Stories planner run the bot completes `bakers` with Bram living at home. The `market` counter that sells Bram's and Sera's goods is unchanged (D17 untouched).

## 5. Reload, clock jumps and what resets (guide D12)

No save field was added. On its first update, and whenever the clock moves more than 2 game minutes at once, the driver rebuilds Bram from the clock and seed alone. Clock jumps come from:
- loading, the player sleeping, the coach, waiting by the fire, a test fixture.

What the rebuild does:
- **In a spot:** he is placed in it (asleep, seated, washing, hidden in the privy).
- **Walking:** he is placed on his route at the planned distance (1.6 m per game minute) and walks on.

These **transient** things reset on reload:
- the event log of reached or missed activities;
- reservations (released, then re-claimed for the current spot);
- an entry or exit blend in progress;
- any pause from a conversation.

So an activity missed before saving (because a spot was held, or the resident was held up) is not remembered after loading; he continues with the plan.

## 6. Interruptions

| Situation | What happens |
| --- | --- |
| Talked to in a spot | He stays in the pose: lying asleep, seated, washing. |
| Talked to while walking | He keeps walking (unchanged walker behaviour). |
| Talked to in the privy | Not possible: hidden, skipped by the talk search and the map marks. |
| Spot held by someone else | He waits at its approach, visible (`privyOccupied`). If the block ends first, it is logged missed ("occupied"). |
| Plan changes mid-block (the town starts sheltering) | He goes to the new spot. Found and fixed in P09: the driver also treats a changed spot as a new block (`shelterMidMoment`). |
| Block ends before he arrives | Logged missed ("not reached"); the next block starts. |

## 7. Changes to existing behaviour (for review)

1. Bram's nights are inside the bakery, not standing outside its south wall.
2. He is at the stall from 05:55; he used to arrive about 06:13.
3. The bakery is enterable, with a doorway where the closed door was drawn, furniture with colliders, two night-only light anchors and a privy door that blocks only while shut. The bot's walk grid now includes the room, a dead end with no through-route.
4. World building now makes 646 more cosmetic `Math.random` draws.
   - In the deterministic harness the campaign seed is drawn after world building, so the same harness seed now gives a different game (101 → 543102, was 905825).
   - Old traces are therefore not matched-seed comparable. `RESEED=1` restarts the stream just before the game starts, so later builds can be compared on equal campaigns (section 8).
   - Existing tests keep the old mapping (opt-in).
5. Two light anchors are added during world building, so the flicker phase of later lights shifts (cosmetic).

## 8. Regression evidence (final build)

Logs:
- final build: `/home/claude/evidence/p09/`;
- the same matrix on the build before the last three fixes: `/home/claude/evidence/p09/pre-fix/`, all green (suites 185/185).

| Check | RC1 | P09 final (`96b83b2e`) |
| --- | --- | --- |
| Rules tests | 111/111 | 111/111 |
| Day planner / pilot layout / reservations | — | 15 / 9 / 6 |
| Legal-action audit of the bot | pass | pass |
| Life fixtures (in game) | — | 10/10 |
| P02 scenario fixtures | 5/5 | 5/5 |
| Control fixtures | 11/11 | 11/11 |
| Mode fixtures | 7/7 | 7/7 |
| Mode planner runs | 9/9 | 9/9 |
| Game's browser suites | 185/185 | 184/185 in the matrix run (see the note) |
| Real-time check | pass | pass, 0 page errors |
| Story to the true ending, seeds 101–104 | 4/4 (days 16, 63, 69, 34) | 4/4 (days 9, 7, 14, 71), 0 missed instalments, 0 page errors |

Notes:
- **Side Stories run** (`side10`): the bot finished `bakers`, `ring`, `lure`, `coat`, `well` and `herbs` with Bram living at home. RC1 finished five, with `well` at stage 1.
- **Suite miss:** the one failure was the smoke check "dodge moves you and costs stamina" (1.88 m against more than 2 m). That dodge is taken in the Vale after a fight with unseeded enemies, far from the bakery. Re-run three times on the same build it passed 14/14 each time (`smoke-reruns.log`), so it is intermittent.
- **Story days differ from RC1:** the harness gave each build a different campaign (section 7, item 4), so these day counts are not comparable with RC1's. They show only that every campaign still reaches the true ending.

**Matched campaigns** (`RESEED=1`, 6 game days, RC1 bundle against the final bundle, same game seeds 184447, 183994, 495177, 905053):
- **Seeds 101 and 103:** identical to RC1 in every bot line, key event and state hash.
- **Seed 102:** first differs where the bot picks an idle stroll target ("board" in RC1, "home" now, `story.ts:165`).
- **Seed 104:** first differs as a 3-tick shift in a bot key release, before any line differs.
- **Cause:** the bot's random picks use `Math.random`, the same stream that NPC fidgets draw from in the harness. Bram no longer fidgets outside all night (he sleeps), so later draws shift.
- **What did not change:** game rules and the gameplay stream; no state differs before the bot acts differently.
- **Recommendation for P12:** give the bot its own seeded stream, so changes to NPC cosmetics stop perturbing bot traces. That is a bridge change, so it is listed rather than made here.

## 9. Known issues and limits

- The game's existing `sleep` pose leaves one forearm raised, and he lies on top of the blanket. This is the shared pose; P11 adds bed entry, exit, turnover and a modest blanket. Visible in `11-bed-closeup-lantern`.
- Seated meals reuse the seated sip loop (`drinkMug`); P11 adds a spoon loop.
- Talking to him asleep leaves him lying, with no sit-up. Sleepy trading stays an owner policy (D17).
- No resident need meters were added. The pilot is driven by schedule; none were required, and none affect play.
- The walker still pushes through walls after 3 s stuck; the reworked navigation belongs to P10. In all runs here his stuck time stayed 0.
- The pilot layout differs slightly from the P08 plan: the bed is 0.2 m wider and the sleep spot follows the player's bed (root 0.2 m up). The validator checks are re-expressed in `tests/homes.test.ts`.
- Visual shots came from the build before the anchor, reservation and filler fixes (`6d94e0e1…`). Those fixes don't change what the shots show.
