# N02 — Objectives, evidence and dialogue states

The smallest adapter that expresses the five-entry slice (`mbx_m01`, `mbx_m02`, `mbx_t01`, `mbx_t02`, `mbx_s01`) in the
game's own quest model. No engine rewrite, no new dependency, no ink.

| File | What it is |
|---|---|
| `src/sim/charter.ts` | The adapter: free-play gate, objective events, evidence, knowledge, claims, commitments, receipts, consequences, the clerk role, scene hours |
| `src/sim/charter_quests.ts` | The slice: facts, the objective table, `settle()`, the five quests, world-object use, `charterTick()` |
| `src/sim/story.ts` | Two additive talk flags (`preview`, `commit`), the slice appended to `QUESTS`, `charterTick()` called at each quest update |
| `src/sim/balance.ts` | The two fees, priced against existing jobs |
| `tests/charter.test.ts` | 24 tests (`npm run test:charter`) |
| `tests/fixtures/charter-post-v5.json` | A real save from the shipped build (candidate 5) at the true ending, and after "continue" |
| `narrative/tools/capture_post_save.cjs` | How that fixture was made (seeded auto-play, legal actions only) |

**Switch.** `CHARTER.enabled` is **off** in this commit: the slice needs its world objects (the receipt by the hearth,
the old notice, the winch mark, the shelf), which N03 stages. With the switch off the expansion never starts and writes
nothing to a save (tested). The tests turn it on.

## 1. The one data-shape change, and why

The quest model already had everything except a way to show a choice without making it. `chooseTalk()` always runs the
option's `then` and always sets the stage flag `q:<quest>:<stage>` (base stages with their own `done` test read that
flag, so it cannot be dropped). A preview built on that would complete the stage it was meant to explain.

So `TalkOpt` gains two optional fields, and `TalkChoice` carries them to the UI and the bot:

- `preview?: true` — `chooseTalk()` returns the reply and stops: no `then`, no stage flag, no quest update.
- `commit?: true` — marks a one-way choice. The label ends in "(final)". The bot's guard reads this flag (N03).

Base quests set neither field, so their behaviour is unchanged (the 111 sim tests and every other suite pass).

## 2. Save schema

No version change, no migration. The save key stays `wards-of-millbrook-save-v1`, the version stays 5. Expansion state
is ordinary story flags (numbers) under `mbx:`, and quest progress is ordinary `s.quests[<mbx id>]`. `deserialize()`
already keeps unknown flags and quests; an old save has none, which reads as 0: not started, unknown, undecided.

| Key | Kind | Value | Written by |
|---|---|---|---|
| `mbx:fp` | free play noted | day (≥ 1) | `charterTick` the first time the gate is open |
| `mbx:o:<objective>` | objective event | day the quest counted it | `settle()`, once |
| `mbx:e:<id>` | evidence held | provenance code (below) | an action; the first provenance is kept |
| `mbx:k:<fact>` | knowledge | day learned | an action |
| `mbx:w:<claim>` | witness claim heard | day heard | an action |
| `mbx:d:<quest>` / `mbx:dd:<quest>` | commitment / its day | option (1, 2) / day | `commit()`, once, atomically |
| `mbx:p:<quest>` | reward receipt | day paid | `pay()`, before the reward |
| `mbx:c:<id>` | later consequence shown | day | `show()`, once |

Days are stored as `max(1, day)` so a day-0 event still reads as set.

**Provenance** (`PROV`): 1 original, 2 dated duplicate, 3 certified public copy, 4 written statement (no names),
5 gate log, 6 ledger entry, 7 mark seen in place, 8 posted by the player.

**Facts vs knowledge.** What is actually true lives in code (`FACTS`), never in the save. The save holds only what the
player has learned (`mbx:k`), what they hold (`mbx:e`) and what they were told (`mbx:w`). A claim is not a fact: Bram's
and Dorran's accounts of the loaf are claims, kept apart from the ledger entry and the mark on the bracket.

## 3. How a stage completes

1. **Actions** (a conversation choice, using a world object) only change what the player holds: evidence, knowledge,
   claims. Nothing is granted by walking into a place.
2. **`settle()`** records the objective events that now hold *for the stage each quest is on*, once each. It runs at
   every quest update and when a stage begins (`Stage.enter`).
3. A stage is **done** when all its objective events are recorded; a decision stage is done by its commitment.

Because `settle()` runs when a stage begins, something looked at earlier counts the moment the quest reaches it (the
notice seen before the receipt; the winch mark seen before Tolan asked), and the event is dated when it counted.

## 4. State transitions

| Quest | Start | Stage | Objective events (what makes each hold) | Decision |
|---|---|---|---|---|
| mbx_m01 A Receipt for Warmth | auto: open, the morning after free play began (06:00+) | 0 Read the receipt | `read`: receipt held (hearth original, or the clerk's dated duplicate) | |
| | | 1 Compare the seal | `seal`: receipt held and the notice's seal known | |
| | | 2 Register it with the clerk | `registered`: knows the receipt is a replay | |
| | | 3 Custody | | 1 keep at home, copy filed · 2 public custody |
| mbx_m02 The Unpaid Hour | auto: M01 done, from the next morning | 0 Wage and tools | `wage`: Brannic's entry · `tools`: Dorran's chit | |
| | | 1 The third hour | `hour`: Yara's statement (no names) or Vole's gate log | |
| | | 2 Timeline | `timeline`: the shift pinned on the notice | |
| | | 3 Publication | | 1 publish a general correction · 2 post the hour, seal the note |
| mbx_t01 The Correct Copy | Tolan offers (M01 done, Tolan in town) | 0 Original and mark | `orig`: the original note · `mark`: the winch mark | |
| | | 1 Back to Tolan | `return`: knows the margin names the worker | |
| | | 2 Correction | | 1 Tolan amends · 2 the player co-signs |
| mbx_t02 An Error in Someone's Favor | Tolan offers (T01 done) | 0 Reconcile | `rec`: knows the credit is duplicated | |
| | | 1 Both sides | `sera`: heard what she planned · `claim`: read the Watch's unpaid claim | |
| | | 2 Settlement | | 1 staged from her takings · 2 one approved transfer (neither costs the player) |
| mbx_s01 The Six-Crown Loaf | Bram offers (M01 done) | 0 Entry and shelf | `entry`: the ledger line · `shelf`: Dorran's mark | |
| | | 1 Both parties | `bram`, `dorran`: their claims heard | |
| | | 2 How it stands | | 1 barter recorded · 2 closed with a joint note |

Each commitment is acknowledged at once (the reply and a log line where the world changes) and shows **one later
consequence** from 08:00 on a later day, once (`charterTick`). If Tolan leaves (the audit resolved to 2 or 3) while
T01/T02 are open, they close as failed with a line; M01's clerk scenes move to Lira or Brannic.

**Gate.** `open(s)` = switch on, POST (`wardsDone && debtCleared`, the pair `main.ts` uses for the won screen),
`story.freePlay`, and no ending screen up (`!gameover`). The last clause matters: a player who paid the debt first gets
`freePlay` from the house ending, and the true ending screen is still showing when the wards complete (the real
fixture is exactly this case).

## 5. Scene reservations

Every scene's speaker has a window in `HOURS`; a scene is offered only inside it. For a resident with a daily life
(`ROUTINES` in `src/sim/residents.ts`: Bram, Sera, Dorran, Yara, Vole) the window must sit inside their protected work
windows; for Tolan, Brannic and Lira, inside their own schedule stops (`NPCS`). The test walks each window in 15-minute
steps against those and checks the place is the public one, and checks every talk option names someone with hours.
(N03 correction: the first version gave Vole "any hour" from his stops; his daily life puts him on the night watch,
17:30 to 10:00, asleep at the barracks in between. The test now reads the routines, which caught it.)

| Person | Hours | Place |
|---|---|---|
| Tolan | 07:00–19:00 | Counting House counter |
| Lira | 07:00–20:00 | Spire steps |
| Brannic | 08:00–17:00 | ledger desk |
| Bram | 06:00–20:00 | his market stall |
| Sera | 07:00–19:00 | her store, the square at midday |
| Dorran | 07:00–18:00 | the forge |
| Yara | 12:00–18:00 | her market table |
| Vole | 17:30–10:00 (night watch) | the South Gate |

## 6. Recovery and money

- The only single-copy evidence is the hearth receipt. The clerk issues a **dated duplicate** for free at the counter.
- M02's third hour has **two sources**: Yara's statement, or (if the player would rather not ask about anyone's
  treatment) Vole's gate log. Everything else sits in a ledger, at a forge or on a public wall, and stays there.
- The whole slice is finishable with **zero crowns** (tested). Fees: M02 pays 24 (a town courier notice pays 22–31);
  T01 pays 11 (`PAY_PER_CORRECT`, one correct ledger entry). T02 and S01 pay in kind (a bandage, a loaf).
- The expansion never touches the debt, the stones, the audit, reputation or `ending()` (tested). S01 deliberately
  gives no reputation: the ending's "Millbrook" slide reads town reputation.

## 7. Tests (24, all passing)

Gating: save key and version unchanged; switch off writes nothing; nothing before POST (debt first, wards with debt,
ending screen up, never continued); the first scene waits for the next morning; a pre-POST game never sees it.
Slice: zero-crown playthrough with every objective recorded; acknowledgment plus one later consequence, once; preview
purity; duplicate submissions; exclusivity; reverse-order evidence; earlier inspection counts, proximity does not;
recovery duplicate; clerk role by audit; Tolan leaving; working hours; hours against the real schedules.
Interruption and reload: a throwing commitment rolls back everything (a full log included) and the retry after reload
commits once; a commitment saved before the quest moved on finishes once after reload; a reload mid-quest keeps every
key. Old saves: the real candidate-5 save at the won screen, after continue, and downgraded to v4 loads with debt,
inventory, base quests, ember/censer and ending intact, and only `mbx:fp` is written; the slice played on it leaves
its own state as it was.

**Each guard was broken on purpose and a test caught it:** preview guard removed (purity fails); commitment not
once (duplicates, exclusivity); receipt ignored (duplicates); no rollback (interruption); ending screen ignored (gate,
won-screen save); no settle on stage entry (earlier inspection, reload); always on duty (hours); POST from debt alone
(gate); next-morning wait dropped (first scene).

## 8. Not in N02

World objects, the bot's commitment guard and any browser play are N03. Nothing was published.
