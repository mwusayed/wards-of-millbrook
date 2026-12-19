# N09 — The finale (mbx_m10–mbx_m12)

Branch `playcanvas-port`. Nothing in this pack is published: the live build (0.9.9) has no charter content.

## Staging

| Quest | Offered by | Stages |
|---|---|---|
| mbx_m10 The Rules We Can Keep | Brannic, after M09 | 0 read the duties board · 1 draft a policy (free, reversible) · 2 read the public version, then activate it (final, permanent) |
| mbx_m11 A System Learns to Stop | Lira, a later day | 0 the isolation plan, and roles assigned at the counter · 1 three faults (sluice, service stone, protocol), fixed and staying fixed · 2 Renn: contain, or an ordered shutdown · 3 at the service junction (west of the square): three plain shades, or five shutdown steps; then essential service verified |
| mbx_m12 The Last Ordinary Morning | Tolan, a later day | 0 morning board, Sera's shop, the regional ledgers · 1 the home notice, then the closing dialog (tone only) |

## Transactions

- **Drafts** write only `mbx:v:draftPolicy`. Reading the board writes nothing. Before activation, the public version states who gains authority, the weekly work, the cost, the benefit, the safety floor, and that activation is permanent.
- **Activation** is one `C.commit(mbx_m10, n)`. A second confirm finds no button. A reload just before activation restores the draft and nothing else.
- **The projection** is a finite set of three `shade`s tagged `mbx_projection`, spawned only while the player is within 30 m of the junction. Going beyond 45 m, or falling, clears the remaining shades, and the checkpoint resets only `projDown`. The faults, the hearing, crowns and debt are untouched.
- **The closing** is one `C.commit(mbx_m12, i)` with `closing=i`; the public meal gives one bowl of stew. Side chains finished after M12 get one record entry each (`ack:<qid>`).
- No scene touches `s.debt`, `debtCleared`, the ending, Ember, Censer or free play.

## Ending record

`endingRecord(s)` gives the policy, its authority, benefit and cost, how the clause was isolated, how many regions have their own agreements, the safety floor (water, gate crossings and the clinic stayed open), and the closing tone.

## Results

- `tests/charter_finale.test.ts`: 5 tests, run.
  - Eight scenarios (4 policies × contain/shutdown): debt 0, the cleared flag, ending, Ember and Censer unchanged; free play on; a cost and a benefit recorded; the floor held.
  - Repeated confirm and a reload at the boundary.
  - Drafts reversible; inspecting the board commits nothing.
  - Retreat checkpoint keeps the faults and replays nothing.
  - M12 consequences: a region that never wrote is shown fairly; one closing only; the post-ending acknowledgment logged once.
  - Mutation checks: removing the closing guard, or charging crowns at the checkpoint, each fails a test.
- Browser route Q (`playcanvas/tests/charter.cjs`): 102/102 checks, from POST through M01–M12 with no optional quest.
  - A real fight: the three shades rise, one is killed, the player retreats into town (the shades settle and the faults hold), returns, kills all three, and the essential service is verified.
  - The closing dialog opens on E at the home notice.
  - Screenshots: `playcanvas/audit/n09/Q07–Q09`.
- The unavailable-witness case reuses the N08 fallbacks; this test does not re-run it.

## Known, not changed

- **HUD debt line.** After the debt is cleared, the HUD still reads "60 more due by end of day N". The original game on `main` shows the same line, so the faithful port keeps it. It is listed for the owner's decision.
