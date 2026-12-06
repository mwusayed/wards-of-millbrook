# P15: Help calls and pack roles (partial)

**Status.** The rules and their tests are in place. They are not yet connected to the live enemy AI. Both flags are off:
`PACK_CALLS = false` and `PACK_ROLES = false` in `src/sim/balance.ts`. Nothing in the game changes until those flags are turned on.

**What exists**
- `src/sim/calls.ts` (`CallBus`): a call reaches listeners within `CALL_RANGE_M` = 20 m in the same region. It lives `CALL_TTL_S` = 2 s. One encounter makes at most `CALL_MAX_PER_ENCOUNTER` = 3 calls. A relay is refused past `CALL_MAX_HOPS` = 1. Each listener hears each call once. The call carries the caller's known target only, never the player's hidden state.
- `src/sim/pack.ts` (`assignPack`): one pressure member, at most `PACK_FLANK_SLOTS` = 2 flank members on points `PACK_FLANK_M` = 3.5 m from the target, checked by a `walkable` predicate. A member with no valid point holds reserve. Roles hold for `PACK_COMMIT_S` = 1.5 s. A member is released when it is gone, separated beyond `PACK_SEPARATION_M` = 18 m from its nearest packmate, or when the target is lost.
- `tests/calls.test.ts`: 11 headless tests (range edges, region, TTL, duplicate suppression, encounter cap, hop bound, one pressure role, flank cap, fail-safe flank points, commitment, release rules). Run with `npm run test:enemies`.

**Not done (next work)**
- Wiring the call into `EnemyManager` alert handling, with the tell (`!`) shown before any helper acts.
- Pack role use in the hound/wolf state machine.
- Debug view or bounded semantic log of membership, roles, sound source and known target.
- Matched-encounter measurements (damage, overlapping attacks, resource use) with the flags on.
- Bot retreat compatibility. The flags stay off until these pass.

**Checks run:** `npm run test:enemies` (all suites green; calls suite 11/11), `npm run typecheck` clean.
