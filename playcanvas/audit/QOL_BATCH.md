# Quality-of-life batch (items 1, 2, 3, 6, 9)

Commit `5e4128e`. Evidence: `/home/claude/evidence/qol/`. Found in the owner's watched play session on the launch build (Day 2–3 of the owner's save).

| # | Problem seen | Change | Tests |
|---|---|---|---|
| 1 | The town well gave no prompt from its far side: its interaction point sits 0.6 m outside its 2 × 2 m rim, so the player stopped 2.95 m away with a 1.6 m radius. | `inReach` (`src/render/world.ts`): an interactable is also in reach when the player touches its own furniture (low pieces up to 1.5 m tall and 4 m across, or pillars up to 1 m across, within 1.2 m of the point) and nothing taller than 1.5 m stands between. Walls and fences are never furniture, so nothing is used through a wall. | `tests/qol.test.ts` (well from every walkable side; 10 kinds of furniture; privy, basin and shower never through a wall; plain distance unchanged). Browser `wellFarSide`: prompt at 2.95 m. |
| 2 | Collapses gave no reason ("You go down hard"). | `HitLedger` (`src/sim/recap.ts`): the last 64 hits; on a collapse, one log line naming the hits of the last 30 game minutes, e.g. "What brought you down: 3 hound bites (−36 health), 07:03, in the East Road." Not saved. A bug found by the browser check (the collapse moves the clock to dawn, so the last hit was filed at dawn and the others dropped) is fixed: hits are filed at the minute they land. | 4 headless tests; browser `collapseRecap` (3 bites seen at the damage hook, 3 named). |
| 3 | Attacks from out of view could not be placed. | Every enemy, projectile and boss passes where the hit came from; the HUD draws a red arc on that side for 0.45 s (`hitBearing`, `#hitarc`). | 3 headless tests; browser `hitFromRight`: 90°. |
| 6 | No discoverable keyboard look. | The source's arrow-key look is now four rebindable actions in Controls (turn left/right, look up/down), plus **auto-walk** on X (cancelled by forward/back, any menu, a collapse). The top hint shows the auto-walk key. | 2 headless tests (actions listed; no two share a key); browser `autoWalkAndLook`. |
| 9 | Up to five lines stacked over the crosshair. | At most two centre lines, newest brightest, gone after 20 game minutes (`feedVisible`). | 1 headless test; browser `twoCentreLines`. |

**Regressions on the QoL build:** headless suites (sim, enemies, routine, qol) all pass; the game's seven browser suites 185/185; four Story campaigns 4/4 true endings (days 25, 7, 53, 39). Not done: items 4 and 5 (they change how the game plays: owner's call), 7, 8 and 10.
