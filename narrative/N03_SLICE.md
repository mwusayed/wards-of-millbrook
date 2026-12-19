# N03 — The five-entry slice, built and played

The slice from N02 (`mbx_m01`, `mbx_m02`, `mbx_t01`, `mbx_t02`, `mbx_s01`) now exists in the world and is switched on
(`CHARTER.enabled = true`). It starts only in free play after the true ending. Nothing was published.

## 1. What was added

**World objects** (`src/render/charter.ts`), made from the shapes the renderer already uses, none of them colliding:

| Object | Where (x, z) | Prompt | Shown |
|---|---|---|---|
| The folded receipt | floor beside the hearth, at home (-33.6, -7.45); stand at (-32.7, -7.5) | Pick up the folded receipt | while M01 waits for it |
| The old notice, with the Watch's claim | the contract board's east post (6.8, -4.0); stand at (7.9, -4.0) | Read the old notice on the post | from free play on |
| The carpenter's mark | the well's east post, under the bracket (1.0, 0); stand at (2.1, 0) | Look under the winch bracket | from free play on |
| Dorran's bracket and the bread shelf, two loaves | the east end of Bram's stall (-5.1, 5.35); stand at (-4.0, 5.35) | Look at the mended shelf | from free play on |

The notice, mark and shelf are there from the first day of free play, so a player can look at them early; that look
counts when a quest reaches it, and nothing counts from walking past. The receipt appears only for M01.

**Later object consequences.** Each commitment is acknowledged at once (the reply, and a line where the world changes:
the hearth catches, the forge bell stops). From 08:00 on a later day it also shows one consequence in the log and one
change in the world, which the object's own text then describes:

| Commitment | Later, in the world |
|---|---|
| M01 kept at home | the copy lies on the kitchen counter; a Spire clerk came to see it |
| M01 public custody | a strongbox on the Counting House counter; a custody slip on the notice |
| M02 published | the correction pinned on the post, and under it a stranger's scrap about an uncounted hour |
| M02 sealed | only "three hours worked" pinned on the post; the forge bell quiet (or Yara's thanks, on her route) |
| T01 either | a fresh "checked" mark beside the carpenter's mark (with "and a witness" when co-signed) |
| T02 staged / transfer | a lamp-oil barrel by the market crates / and a second one at the South Gate |
| S01 barter / joint note | a second shelf on Dorran's bracket / the joint note pinned to the stall post |

**Talk window** (`src/main.ts openTalk`). Previews are marked `?`, change nothing and are not saved. A final choice is
marked `⚑` and ends in "(final)"; the first press only names it ("This cannot be undone: … Press it again to
confirm"), the second press commits, and pressing anything else in between drops the pending choice.

**Bot guard** (`playcanvas/bridge/autoplay/world.ts pressable`). The bot never presses a preview and never a final
choice unless `COMMIT_POLICY` names it. That table is empty: no policy for these decisions has been accepted, so the bot
leaves every one of them to the player. Base quests carry neither mark and are unaffected (tested).

**Fees, with the comparison shown to the player.** M02: "Brannic pays you 24 crowns for the day's questions: courier
rates (a town courier notice pays 22–31)." T01: "Tolan pays you 11 crowns: the Counting House rate for one correct
ledger entry." T02 and S01 pay in kind. Nothing in the slice costs money.

## 2. Routes to every choice and recovery path

All three run in `playcanvas/tests/charter.cjs` from the real post-game save (`tests/fixtures/charter-post-v5.json`,
candidate-5 build, seeded auto-play to the true ending), opened with the title screen's Continue button. Times are game
time; "+1" is the morning after free play began.

**Route A** (hearth original, kept, Yara, published, amended, staged, barter)
1. +1 07:00: M01 starts. At home, E by the hearth: the receipt. At the board's east post, E: the seal matches.
2. Tolan, 07:00–19:00: register; press both custody previews (nothing changes); "Keep it at home. File a copy." twice.
3. +2: M02 starts. Brannic (08:00–17:00): wage entry. Dorran (07:00–18:00): tool checkout.
4. 13:00, Yara (12:00–18:00): times without names. E at the post: pin the shift. Brannic: publish, twice. 24 crowns.
5. Tolan: The Correct Copy. Brannic: the original note. E at the well's east post: the mark. Tolan: compare; amend,
   twice. 11 crowns.
6. Tolan: An Error in Someone's Favor; reconcile. Sera (07:00–19:00): the lamp oil (the Watch claim on the notice was
   read in step 1, so it counts at once). Tolan: staged settlement, twice. A bandage.
7. Bram (06:00–20:00): The Six-Crown Loaf. Brannic: the bread entry. E at the stall's east end: the shelf. Bram, then
   Dorran: their accounts. Brannic: record the barter, twice. A loaf.
8. +3 09:00: four consequences and their objects. The game's own save is reloaded in a fresh page: all of it is back.

**Route B** (no crowns; public custody; privacy refusal; sealed; co-signed; transfer; joint note)
1. Crowns set to 0 (labelled). +1 09:00: without going home, ask Tolan for a filed copy: a dated duplicate (recovery;
   the hearth receipt is then no longer offered). Notice; register; public custody (press, preview, press shows a
   pending choice is dropped; then twice).
2. +2: wage, tools. 13:00, Yara: "I'd rather not ask about anyone's treatment at all" names the gate log. Vole is
   asleep at the barracks then (not offered); at 18:00, on his night watch, he reads it. Pin the shift.
3. +3 09:00: Brannic posts the hour and seals the note. T01 co-signed, T02 one approved transfer, S01 closed with a
   joint note.
4. All five done holding only the 35 crowns of fees. +4: the sealed hour (no scrap), the bell quiet, oil at the stall
   and the gate, the joint note.

**Route C** (Tolan gone): audit set to 3 (labelled), so Lira keeps the book. M01 registers and closes through Lira at the
Spire (07:00–20:00); nobody offers Tolan's corrections.

The node tests (`npm run test:charter`) cover the same choices without the renderer, plus Brannic as clerk (audit 2),
Tolan leaving mid-correction, an interrupted commitment, a reload between a commitment and its quest update, and the
old save at the won screen, after continue and as v4.

## 3. Acceptance

| Requirement | Evidence |
|---|---|
| A zero-crown player can obtain every mandatory fact | Route B and the node zero-crown test: all five done, ends holding only the fees |
| An unavailable home interior does not block a quest | Route B never enters the home: the clerk's dated duplicate carries M01 |
| Privacy refusal is valid | Route B: refusing to ask Yara opens the gate log and M02 completes |
| The old save remains readable | the real save loads as won, free play and v4 (node), and plays all routes (browser); same key, version 5 |
| Both M01 custody variants, both M02 disclosure variants, T01/T02 corrections, S01 barter | Routes A and B |
| The bakers quest is preserved | Route A compares `bakers` before and after S01: unchanged |
| Work hours respected | every scene is gated by `HOURS`, checked against each resident's protected work windows or each clerk's stops (node), and used at those hours (browser; Vole refused in the afternoon, met on the night watch) |
| Build and smoke checks actually pass | section 4 |

## 4. Verification (this commit)

- `npx tsc --noEmit` and `playcanvas/tsconfig.check.json`: clean.
- `npm run test:charter`: 24 + 4 passed. The other node suites (`test:sim` 111, `test:routine`, `test:enemies`,
  `test:qol`, `test:regions`, `urgency`): all passed.
- `node playcanvas/build.mjs`: built.
- `node playcanvas/tests/charter.cjs`: **89/89** checks, no page errors. Screenshots of every object are in the
  evidence folder (receipt by the hearth, notice and claim on the post, the kept copy, the mark, the shelf with
  loaves, the later notice, the second shelf, the strongbox, the joint note, the oil at the gate).
- `node playcanvas/tests/run-suites.cjs` (the game's own seven browser suites): **185/185** passed.

**Fixed while playing it.** The first browser run found the receipt drawn under the floorboards (the home's floor top
is 0.1 m), a mark and shelf too small to notice, and objects that updated only at the next story tick after a
conversation; all three were fixed and re-run. The fixture's own log reader also had to allow for the log's 120-line
cap. Reviewing the scene hours against the residents' daily lives then showed Vole's "any hour" was wrong: he works
the night watch (17:30 to 10:00) and sleeps at the barracks by day. His window, the M02 objective text, the tests and
route B were corrected.

## 5. Notes for the owner

- The HUD tracks the first active main quest in list order. A player with a regional chain still open (the real save
  has The Road East) sees that chain on the HUD; the slice's quests are announced in the log and listed in the journal,
  where they can be pinned. The base rule was left as it is.
- The bot does not take the slice's offers or its main quests (its story mode only follows `mq*` mains), and with the
  guard it cannot make any of the slice's decisions.
