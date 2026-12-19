# N08: The central investigation, M03–M09, with fallbacks

Built in batches. **Batches A (M03–M05) and B (M06–M07) are done (below). M08–M09 are still to come.**

**Ordering ruling.** N07's regional chains are gated on `mbx_m04`, as their cards say. They used a labelled FIXTURE for
M04 until now. With M04 built, they open in a real game once it is done; their tests keep the fixture so that they still
test only their own region.

## Batch A: M03–M05 (`src/sim/charter_main.ts`)

**Dependency graph so far:** M01 → M02 → M03 → M04 → M05. M04 then opens E01, W01 and CO01 (N07), each in its own
region.

| Quest | Anchors | What the player learns | Decision | Branch-return state |
|---|---|---|---|---|
| M03 The Stone That Kept Receipts | the Old Mill's service stone and brass hand switch, outside on the east wall (-39.6, 62.0), read by day only | three impressions: two jobs in order, and the third the same job filed to the Hale household. Ysolde paid for it one winter and the clerks filed it as her chore; the household closed when she died. Isolated with the switch, the third shows an error instead of an order | keep the Hale reference marked historical, or cross-reference it to the present occupants ("questions to the living, chores to nobody"); the original is archived either way | the stone shows an amber error at dusk; `diagnosticAccess`, and Lira's test lamp on loan |
| M04 Where the Water Waits | the diversion board inside the East Gate (41.5, 10.0); the brook's two branches (45.2, -4.3) just outside | two real claims: Brookfield's supply (Hobb Varley) and the Watch's crossing at the East Road ford (Renn). The protocol stamps the Varleys "in default" on an inspection they never had | start upstream with the water users (the ford gets one low hour at dawn), or at the crossing with the patrol (Brookfield gets a water cart). Putting it off posts a holding arrangement; drinking water is never at stake | `inspectionPath` and the chosen perspective |
| M05 The Measure of a Promise | the brook head at Brookfield (90, -20.9) **or** the East Road ford (70, 8.9), by the M04 choice; the archive at the counter; the diversion sluice outside the gate (45.4, -1.15) | each perspective has its own firsthand scene (Hobb's plank in the spring pool; the dry overflow channel at the ford) and the same fact: a plank burned "BROOK CREW". The archive shows the Brook Crew was reassigned thirty-one years ago and the inspection never followed. The protocol reads the missing inspection as the nearest household's default | a manual bypass with a weekly signed inspection, or the channel kept isolated with Brookfield on the longer field ditch | `missingCrewFact`, required for the hearing; the stamped default is gone |

**Shared exit after M04/M05.** Both perspectives end with the same facts: `blockedChannel`, `crewReassigned`,
`unsafeIsolated` and `missingCrewFact`. The test compares them key by key.

**Fallbacks and recovery.**
- **M03, without Lira:** the clerk walks through her public diagram with you, which takes an hour. This route is always
  offered.
- **M04, putting it off:** the board shows "Holding arrangement: nothing changed. Drinking reserve untouched". Nothing
  fails while it waits (tested over three days).
- **M05, the sluice:** three hand steps in order, with no timer at all. That makes the card's "accessible non-timed
  mode" the only mode, so there is no failed attempt to reset. The step count survives a reload and days away. No spell
  or mana is used (checked on the pure path).

**Continuity.**
- The Ember delivery is read in M03's stone text (the Spire vault or the chapel brazier) and never changed.
- The base Old Mill quest and its boss are not touched or used as a gate; the stone is outside, by day.
- Ysolde stays the aunt who paid for a job (C9). She is not a cause.

**Privacy.**
- The Varleys' household is named only as the protocol's mistaken default, and that line is removed in M05.
- No routines or private details are collected.

**Validation.**
- `tests/charter_main.test.ts`: 4 tests, passing. The perspective gate was broken on purpose and caught.
- The suite also caught an objective worded "Hear", which the no-sound rule forbids; it was reworded.
- Browser route Q: 37/37 on build `b08c1fcbba7bca07`. It plays the real post-game save from M01 through M05 with no
  optional quest, and checks the Ember, Censer and Old Mill states unchanged.
- The first run's mana check was wrong: mana's cap follows thirst, so it moves without any spell. The node test keeps
  the mana check on the pure path; the browser now checks that nothing was fought and no spell was offered.
- Screenshots Q01–Q03 in `playcanvas/audit/n08`. The brook itself is not drawn (no fluid system). Posts, a knee mark and
  the sluice stand for it.

## Batch B: M06–M07

**Dependency graph so far:** M01 → M02 → M03 → M04 → M05 → M06 → M07. M04 also opens E01, W01 and CO01; the regional
chains feed M07 if they are done, and nothing waits on them.

| Quest | Anchors | What the player learns | Decision | Branch-return state |
|---|---|---|---|---|
| M06 The Quiet Auditor | in the Counting House: a locked drawer at the foot of the archive shelf (14.6, -13.22), and the protocol stone on the back wall (11.0, -13.8) | the mandate ("that no keeper of the wards be left unpaid…") and its one sixty-year-old correction (ferry wages paid in fish). Aldric's account follows the save's real deliveries in four variants: the vault, the brazier, the staff (logged as unregistered ward equipment, "an observation, not a charge"), or mixed. Then the two things it cannot classify: the missing crew (M05) and the unpaid hour (M02). If M02 sealed the reason, Brannic enters it without disclosing anything; if the care chain was played, he adds a nameless line from the chapel's care book | a supervised one-hour read of public maintenance data only, or offline: its questions transcribed by hand. Neither touches anyone's private life (stated in a preview) | `auditorSaw(s)` is `read` or `transcribed`. Only the read yields "41 open orders"; no later line states it after transcription (tested over every reachable text) |
| M07 Three Kinds of Work | the regional ledgers shelf in the Counting House corner (19.55, -12.6) | for each region, a completed N07 dossier (firsthand) or the public ledger (marked "from the public record only (no firsthand testimony)"). No fee. One disputed assumption per region | none needed: the route per region is the choice, and it is recorded as `firsthand` or `record` | `regionalEvidence(s)`, which M09 reads. Brannic says it plainly: "nobody will pretend you were there" |

**What survives reconvergence.**
- M04's perspective: the opening scene of M05 and its later line.
- M06's data access: what the protocol can be said to know.
- M07's per-region source: firsthand or record, which changes who can speak at the hearing (M09).
- Every other difference converges on the same facts.

**Privacy.**
- The protocol reads ledgers, orders, gauges and stones; it is never given anyone's private life.
- The sealed M02 reason stays sealed.
- The care chain's line is used only without names.

**Validation.**
- `tests/charter_main.test.ts`: now 9 tests, passing. They cover all four of Aldric's variants with the deliveries
  unchanged, the sealed M02 route, the offline leak check over every reachable text, M07 with zero optional quests
  (three public records, no regional quest started), all firsthand, and a mix. A leak of the supervised-only fact after
  transcription was injected on purpose and caught.
- Browser route Q: extended to M07, 56/56 on build `a273802f83dc0c66`, from POST with no optional quest. It plays M06
  offline and M07 from the three public ledgers.
- The first screenshot put the archive drawer inside the base game's bookshelf; it now sits at the shelf's foot.
  Screenshot Q04 in `playcanvas/audit/n08`.
