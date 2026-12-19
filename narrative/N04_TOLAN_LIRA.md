# N04 — Tolan, Lira and the learning structure

Batch 1: Tolan's last two corrections, `mbx_t03` and `mbx_t04`. Batch 2: Lira's mapping stories, `mbx_l01`–`mbx_l04`.
Each batch was committed on its own. Nothing was published.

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


## Batch 2: Lira

Code: `src/sim/charter_lira.ts` (quests, facts, objects' text, the gauge watch, consequences, `routeHint`),
`src/render/charter.ts` (seven objects and their later changes), `src/main.ts` (the watch window).

**Where.** The cards put L01 and L02 at the Vale boundary. Before placing anything, a probe stood the player outside the
South Gate and by the Old Mill cairn on a free-play morning: two Vale enemies came within range at each and the player
took damage. So every route and observation in Lira's stories sits inside the palisade, along its south boundary, where
the town is safe. Spots were checked for colliders, for nearby objects E might pick instead, and for a walking route
from the South Gate with the town's own route finder.

| Object | Where (x, z) | Shown |
|---|---|---|
| The wet dip (a pool, a survey stake on its dry edge) | by the south palisade (-16, 26.5); stand at (-14.3, 26.5) | from free play on |
| The resting log | by the cart track on the street route (-10, 20); stand at (-10, 21.2) | from free play on |
| Dorran's ward gauge | on the palisade west of the South Gate (-8, 31.6); stand at (-8, 30.4) | from free play on |
| The bench under the wall | (-11.5, 31.0), a view of the gauge; stand at (-11.5, 29.8) | from free play on |
| Lira's map table | by the Spire steps (-28.5, 22.5); stand at (-27.1, 22.5) | from free play on |
| The east-row drain cover | (20.5, -0.5); stand at (20.5, 0.6) | from free play on |
| The town map board, its correction box | in the square (8.5, -0.6); stand at (8.5, 0.7) | once Lira has a map to put up (L03 done) |

### Scenes

**mbx_l01 Three Measures of a Field** (Lira, Fenn). Lira's map draws a straight line from the South Gate to the Spire;
Fenn says people walk up the street past a log where everyone sits a minute, because the line crosses a dip that floods.
The player notes the dip from its dry edge (no wading, no jump; works with no stamina left, tested) and the log, tells
Lira, and chooses: fastest route with a painted warning, or the street route as default with the shortcut optional and
warned. Later quest hints (`routeHint`, used in L02) follow the default and always keep the warning; a stake or a rest
sign appears; Lira starts writing how each line was measured.

**mbx_l02 The Patient Instrument** (Lira, Dorran). Dorran's gauge samples every 40 minutes, set for a rested watch;
a tired watchman saw a pulse it missed. Lira will not test it by making anyone tired. The player reads the three logged
samples, then at the bench chooses to watch one full cycle: a window states the 40 minutes and offers "Not now" (which
changes nothing); watching passes the time as rest and shows the missed pulse, rested or not (tested fully rested).
Dorran's diagram shows the pulse falls through the gap. Safeguard: sample every ten minutes (Dorran recuts the gear,
wound at each change of the watch), or a hand check at the real changes of the watch (06:00, 14:00, 17:30, from Renn's
and Vole's routines), put into the watch orders rather than added on top. Lira lends Dorran's calibration kit.

**mbx_l03 A Better Omission** (Lira, Maren, Widow Cael). The detailed repair layer has no names, and still says things
about houses. Maren is asked who could be hurt and names only whom to ask: "What they are is hers to tell, not mine."
Cael says what must stay off the map (when her lamp goes out, that she is on her own). With only "east row, by the
Counting House corner", the drain is found in a minute (a look at the drain before this stage does not count, tested).
Choice: coarse zones only (repairers ask at the Counting House for the last stretch), or the detailed layer locked
under written rules (signed out for a named repair, back the same day; someone has to keep the book and say no).

**mbx_l04 The Map with Room to Change** (Lira, Fenn, Captain Renn). The map goes on a board in the square with a
correction box. The player pins a correction (a dated stub: received); pinning it again is only acknowledged. Fenn
("I don't write much. Can I draw it?") or Renn tries the box. Choice: a public review every seventh day, or a standing
box with Lira named as weekly reviewer, both paid for openly. On the next workday the board shows "Revision 1, dated
day N", accepted at the review or by Lira; a route note by the South Gate carries the date and name.

### Voice check against current dialogue

Lira's existing voice (her note: "The Ember had an echo. Come to the Spire. — L. Voss"; Aldric's verdicts in the
base game) is brief, exact and a little impatient. The new lines keep her exact ("to a hand's width") and quick to
accept a correction once shown, without making her humble or warm overnight. Fenn stays the man at the Tankard with
a mug; Renn stays practical ("If nobody answers in a week, I'll stop."); Maren stays measured and discreet; Cael is
new to dialogue and is given few words, all her own.

### Privacy-sensitive display rules

- Cael's scenes show "by day", never her hours. No text names her household arrangements except her own words to the
  player, and nothing anywhere states when her lamp goes out.
- A test gathers every text the expansion can show after the coarse-zones choice (stage lines, every reply and prop
  text, the log: over 150 strings) and finds no time beside Cael or the east row, no "lives alone", no lamp time.
- Declining a detailed public map keeps every navigation hint: the drain is found from public landmarks.

### Hours used

| Person | Hours | Place (resident's protected work window) |
|---|---|---|
| Fenn | 09:00–23:00 | the Gilded Tankard |
| Maren | 06:00–22:00 | the chapel of the Quiet Flame |
| Widow Cael | 08:00–19:00 (shown as "by day") | her door on the east row |
| Captain Renn | 06:00–23:00 | the South Gate; the square 10:00–14:00 |
| Dorran, Lira | 07:00–18:00, 07:00–20:00 | the forge, the Spire steps |

### Validation (batch 2)

- `tests/charter_lira.test.ts`: 12 tests (safe route with no stamina; previews pure; signs and hints keep the warning;
  the watch only when due, exactly 40 minutes, "Not now" pure, rested works; both safeguards; Maren discloses nothing;
  an early drain look does not count; the text scan for household detail; the locked layer; one correction pinned
  twice gives one revision, one acknowledgment and no second reward; Renn as second user across a reload; the four
  new people's hours; the board appears only with a map). Six guards were broken on purpose; five were caught at once
  and the sixth (the early drain look) after the test that now covers it. One guard proved redundant (the watch's
  samples check, which its stage already implies).
- The hours test now also covers Fenn, Maren, Cael and Renn against their routines.
- `playcanvas/tests/charter.cjs` (all four routes, route L new): **151/151**, no page errors; the game's seven browser
  suites **185/185** on the same build (game.js sha256 6f6e650d…).

### N04 acceptance

| Requirement | Evidence |
|---|---|
| No quest requires deliberate exhaustion | L02's watch works fully rested (tested); T03/T04 ask for no effort beyond walking |
| No dangerous shortcut | L01's dip is measured from its dry edge with no stamina; all of Lira's routes are inside the palisade |
| No public disclosure of a household schedule | the L03 text scan; Cael shown "by day" only |
| Map corrections are dated and reward once | L04: dated stub, one revision, one acknowledgment, reward paid once |
| Accessible consent records a refusal as successfully as agreement | T03: Petch's refusal through either method completes the quest |
