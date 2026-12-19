# N04 — Tolan, Lira and the learning structure

Batch 1 (this file's first part): Tolan's last two corrections, `mbx_t03` and `mbx_t04`. Batch 2 (Lira's mapping
stories L01–L04) follows in its own commit. Nothing was published.

## Batch 1: Tolan

Code: `src/sim/charter_n04.ts` (quests, facts, objects' text, consequences), `src/sim/charter_kit.ts` (the shared
toolkit, split out of the slice so every later card uses the same objective events and stage rule),
`src/render/charter.ts` (two new objects and two later ones), `src/sim/balance.ts` (`MBX_FEE_T04`).

### Scenes

Each has an opening, a question the player can ask, a clear proposal, a way to put it off (`later`, which changes
nothing), a preview of each commitment and an aftermath.

**mbx_t03 A Signature Without a Hand** (Tolan, Old Petch, Yara). The work sheet calls Petch's silence a refusal; the
sheet's pen is chained at standing height and Petch works the day from his bench (he sits at his stop in the source
schedule; nothing else about him is invented). Tolan offers to sign for him.
1. The player asks Tolan what his signature would say; he sees it would be his view wearing Petch's name.
2. Petch says how he wants to answer: aloud before an honest witness, or on a board he can write on sitting down.
3. The player arranges one: Yara agrees to witness (her table, 12:00–18:00), or Tolan lends the counter's lap board.
4. Petch answers (previews show how each lands on the sheet; "Not now" waits). His answer is no, for now: the awning
   would come down for six days and take his dry seat with it. The player's commitment is the method; the answer is his.
5. The player reads the sheet: "DECLINED for now, by his own spoken statement, witnessed by Yara Fen" (or "in his own
   hand"), and "Signed for by another: no".

There is no button to sign for Petch. If Yara has gone home, the witnessed answer waits for her hours and nothing Petch
said is lost (tested across a reload). Later, the sheet gains a line offering all three ways to answer, the lap board
hangs beside it (if used), and Tolan asks before filing your papers.

**mbx_t04 What the Ledger Owes** (Tolan, Brannic). Brannic proposes a totals-only reconciliation; the three explained
corrections (the winch, Sera's credit, Petch) would read as plain numbers.
1. The player reads the three cases on a backlog board on the Counting House's front wall (public; a look before the
   quest counts when it begins).
2. With Tolan: shorter public summaries with the detail on request (ten a day), or fewer cases a day in full (four a
   day, the waiting list public). Both say the desk's capacity openly; "Let me think about it" waits.
3. From the next day the board shows the first day's result; it is readable whether or not Tolan is in. 33 crowns
   (three cases at the Counting House rate for one correct entry, `3 × PAY_PER_CORRECT`), paid once. Later a card on
   Tolan's counter states the routine.

If Tolan leaves (the audit resolved to 2 or 3) before a correction's decision, it closes with a line; after the
decision, what is left is public (the sheet, the board) and finishes without him. M01's clerk role still moves to Lira
or Brannic as before.

### Voice check against current dialogue

Tolan's existing lines are short, procedural and a little weary ("Sixty a week. The book does not care about your
week."; "He writes for a long time."; "closes the ledger very gently"). The new lines keep that: he states the rule,
then the human cost, and acts with small gestures (caps the pen, writes the card himself). He is never made wise or
powerful; he catches his own mistake when asked one question. Petch's existing lines are terse and folksy ("Some
doors are mercy."); his new lines are the same length and register and say what he wants without explaining himself.

### Route bindings and hours

| Scene | Person | Where, when |
|---|---|---|
| offers, challenge, lap board, routines | Tolan | Counting House counter, 07:00–19:00 |
| how to answer, the answer | Old Petch | his bench in the square (-3, 8.6), 08:00–18:00 (his protected work window is 06:00–18:00; his stop starts at 08:00) |
| witness | Yara | her market table, 12:00–18:00 |
| work sheet | object | contract board's west post (4.4, -4.0); stand at (3.3, -4.0) |
| backlog board | object | Counting House front wall (15.3, -4.8); stand at (15.3, -3.6) |

### Privacy and consent rules

- The record never carries a proxy signature; it states the method and that nobody signed for him.
- A refusal recorded through the accessible method completes the quest exactly as an agreement would (tested).
- The work sheet states Petch's answer and its reason in his words, nothing about him beyond that.

### Validation

- `tests/charter_n04.test.ts`: 11 tests (no proxy button; both methods; previews and delay pure; witness away across a
  reload; refusal valid; early sheet reading teaches nothing; T04 next-day result, paid once; reload between choice and
  result; early board reading counts; Tolan leaving before and after a decision; Petch's hours). Four guards were
  broken on purpose and each was caught.
- `tests/charter_bot.test.ts` covers the new final choices automatically (the bot cannot press them).
- `playcanvas/tests/charter.cjs`: **118/118**, both T03 methods and both T04 routines played through the real talk
  window and objects from the real post-game save, the zero-crown route included.
