# P15 calls and P16 fear and cover: wiring and matched run

**Scope.** Headless only: the real `EnemyManager` in three.js, seeded `Math.random`, 1/30 s ticks, 20 s per run, 5 seeds (11–15). Each switch (`opts.calls`, `opts.fear`, `opts.cover`) is set per variant; everything else is the same. The table is produced by `npx tsx tests/matched.ts`.

**Wired.**
- **Calls (P15).** An alerting hound, wolf, raider or bandit emits a call when its alert starts (after the tell begins). Calls are delivered in the sense pass: a listening enemy at rest (idle or returning, not fleeing) within 20 m in the same region goes to *investigate* at the call's target. A call never sets chase or attack. Calls are capped per encounter and expire after 2 s.
- **Fear (P16).** A listed kind (raider, bandit, smuggler, wolf, boar) at or below 20% health goes home and stays there: no attacks, and no healing once it has retreated. Undead never flee.
- **Cover (P16).** A bandit or pistoleer that would fire picks one of 8 hidden, collision-free points 3 m away, holds it for 2 s, then comes out to fire, with the normal windup tell. With no valid point it fires in the open.
- **Payout (P16).** Each kill is paid once per encounter and enemy (`RewardLedger`).

**Matched results (5 seeds, averages per run).**

variant | hurt/run | windup ticks/run | engaged/run | retreats/run | cover used/run | kills/run
none    |    40.60 |           671.00 |        4.00 |         0.00 |           0.00 |      0.00
calls   |    41.20 |           681.80 |        4.00 |         0.00 |           0.00 |      0.00
fear    |    32.20 |           523.00 |        4.00 |         1.00 |           0.00 |      0.00
cover   |    40.40 |           653.20 |        4.00 |         0.00 |           0.40 |      0.00
all     |    31.60 |           481.40 |        4.00 |         1.00 |           0.40 |      0.00

**Reading the table.**
- *Fear* lowers damage taken (40.6 → 32.2 hits) and windup ticks, because the low-health raider stops attacking. That is the intended effect, and it is also a real difficulty reduction on the player's side. It must be reviewed before any flag goes on.
- *Cover* is used in 0.4 runs per encounter. Most of the time there is no hidden point, so the bandit fires in the open. Cover cuts windups only slightly (671 → 653).
- *Calls* show no measurable effect here, because every hound sees the player itself. The call matters only when a listener is out of sight of the caller, and this scenario does not create that case. A scenario with an out-of-sight listener is still needed.
- *Engaged* is 4 in every variant: the same enemies reach chase/windup in each run.
- No kills were recorded, so the payout guard is tested in `tests/wiring.test.ts` only.

**Not done.**
- Route cost for cover is straight-line distance (`COVER_RING_M`); the nav grid is not used to validate the route.
- Relay of calls (hop 1) is not used; calls are heard only from the original caller.
- No browser run and no real-GPU timing. The game's browser suites (`playcanvas/tests/run-suites.cjs`) were not run in this session.
- Flags stay off in `src/sim/balance.ts` (`PACK_CALLS`, `FEAR_ENABLED`, `COVER_ENABLED`) until the browser checks and a readability review pass.
