# N08: The central investigation, M03–M09, with fallbacks

Built in three batches; **all done** (M03–M09). M10–M12 are N09.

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

## Batch C: M08–M09

| Quest | Anchors | What happens | Decision | Branch-return state |
|---|---|---|---|---|
| M08 Borrowed Authority | the Watch repair yard east of the barracks (9.5, 19.2): a tool-rack rail; the east-row lane (33.5, -4.8): a drain cover across two yards, with a boundary shut-off | two trials run on the same day, 09:00–17:00. You go with one and put right its safety oversight: the crew's ladder footed on a drain grate, or an untagged boundary shut-off. The other trial runs on its own and is seen afterwards by its result and through someone who did it (Cael, or Renn). Lira publishes a comparison giving each trial's benefit and cost | go with the central works crew, or with the households | one reservation key (`trialDay`), moved to the next workday if missed and never doubled; one safety result, and a reload doesn't repeat it. Who speaks first at the hearing: Renn or Maren |
| M09 A Public Accounting | the evidence board in the square (4.5, 11.2), set up by M08 | the board; the three findings, presented with Brannic in the chair. Firsthand regions are named as such, record regions are read by the clerk. The supervised-only fact is used only after a supervised read. One objection, "who pays?": Aldric in person, or his written objection read by the chair; answered with the evidence, or by admitting what isn't known. Then the four policies, each with mechanism, cost, appeal, supporter and critic, and the shared floor. **If fewer than two regions are firsthand**, nobody stands ready for a Living Charter board, so the main-line planning task opens: three accountable roles and a budget from the public records ("accountable, not volunteered") | consenting firsthand witnesses named with private reasons kept private, or anonymised findings only | `fourPolicies`: M10 (N09) can begin |

## Dependency graph (M01–M09)

```
POST (free play after the true ending)
 └─ M01 ─ M02 ─ M03 ─ M04 ─┬─ M05 ─ M06 ─ M07 ─ M08 ─ M09 ─▶ M10 (N09)
                            ├─ E01 ─ E02 ─ E03 ─ E04 ──▶ eastDossier  ┐
                            ├─ W01 ─ W02 ─ W03 ─ W04 ──▶ westDossier  ├─ optional, read by M07 and M09
                            └─ CO01 ─ CO02 ─ CO03 ─ CO04 ▶ coastDossier┘
 └─ M01 also opens the N04–N06 side chains (Tolan, Lira, care, Yara, Renn, Fenn, village); none is required
```

## Branch returns and what survives reconvergence

| Choice | Converges at | Survives |
|---|---|---|
| M02 publish / seal | M06 | M06's care example is worded from the reason, or from the sealed fact without disclosure |
| M03 historical / cross-reference | M04 | the stone's notation (later maps); nothing else |
| M04 upstream / crossing | M05 stage 1 | M05's opening scene and M04's later line; the facts are identical (tested key by key) |
| M05 bypass / isolated | M06 | the diversion's later state |
| M06 supervised read / offline | M07 | what the protocol can be said to know: "41 open orders" exists only after the read (tested over every reachable text) |
| M07 firsthand / record, per region | M09 | who speaks for each region, and whether the planning task opens |
| M08 crew / households | M09 | who speaks first at the hearing; the trial scene the player saw |
| M09 named / anonymised | M10 | how later scenes refer to witnesses |

## Fallback routes (no optional content)

- **M03:** Lira's public diagram with the clerk.
- **M04:** a holding arrangement.
- **M05:** untimed hand controls.
- **M06:** the care example from M02, sealed or not.
- **M07:** three public ledgers, free.
- **M08:** a missed trial is moved.
- **M09:** the written objection and designated speakers, plus the planning task.

## Privacy rules (N08)

- The protocol is never given anyone's private life.
- Sealed reasons stay sealed.
- Care-book lines are used without names.
- Testimony is public only for consenting firsthand witnesses.
- Cael's hours are never given exactly (N04). This was caught again by the suite in M08's wording and fixed.

## N08 acceptance

| Requirement | Evidence |
|---|---|
| A legal run reaches M10 from POST with no optional quest | browser route Q, 76/76 on build `3ef58dc21b134f35`, from the real post-game save: M01–M09 with no optional quest started, `fourPolicies` set. Node: `M09 from POST with no optional quest` |
| Another run uses all three dossiers | node test `M09 with all three dossiers` (regional completions as labelled FIXTURES). Each regional chain is also played for real in the browser by routes E, X and K. There is no single browser run that plays all twelve regional quests and then the hearing |
| Coherent testimony, with no false claim of earned relationships | the record-only hearing never says "firsthand" (tested); Brannic's line in M07; the firsthand route names witnesses only with consent |
| Bosses and stone choices preserved | the Ember, Censer and Old Mill (`mq1`) state is compared before and after in route Q |
| M04 and M08 perspectives differ in scene and match in facts | tests listed above |
| M06 data-access limits | the offline leak test |

**Validation.**
- `tests/charter_main.test.ts`: 12 tests, passing. Two more guards were broken on purpose and caught: a second trial
  reservation, and the planning task skipped without support.
- Screenshots Q01–Q06 in `playcanvas/audit/n08`.
