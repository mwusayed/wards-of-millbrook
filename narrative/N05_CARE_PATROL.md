# N05 — The care and patrol stories

Three reviewable batches: A, Maren's care stories (`mbx_ma01`–`mbx_ma04`); B, Yara's (`mbx_ya01`–`mbx_ya04`);
C, Captain Renn's patrol stories (`mbx_re01`–`mbx_re04`). Each was committed on its own. Nothing was published.

The medical simulation is untouched. These are fictional care, consent, privacy, workload and access stories on top
of the chapel service the game already has: nobody is diagnosed, nothing is prescribed, no real treatment is
described, and every person may decline and leave without penalty. The chapel's own healing service is unchanged.

## Batch A: Maren

Code: `src/sim/charter_care.ts`; objects in `src/render/charter.ts`; tests `tests/charter_care.test.ts`; browser
route M in `playcanvas/tests/charter.cjs`.

| Object | Where (x, z) | Shown |
|---|---|---|
| The chapel board (terms, notes, signs, summary) | chapel south wall, east of the door (-12.6, -15.8); stand at (-12.6, -14.8) | from free play on |
| The quiet room's door | chapel north wall (-12.8, -22.2); stand at (-12.8, -23.2) | from free play on |
| The donation desk and box | inside, east of the door (-11.6, -16.6); stand at (-12.8, -16.6) | once MA03 begins |

All three were checked for colliders and neighbours (the Quiet Flame's kneeling spot is out of reach from the desk)
and walking routes from the square (24 m, 33 m and 28 m).

### Per-chain objectives and decisions

| Quest | Objectives | Decision | Later |
|---|---|---|---|
| MA01 The Quiet Room | read the bundled terms; ask the person at the door what help they want (they give no name, decline any blessing or draught); Maren separates quiet from care | a quiet-room visit they can leave any time, or a felt hood from Yara to take away | a thank-you note by the door, or the hood gone by noon; two signs on the board |
| MA02 The Bell and the Bed | the bell's users' notes on the board; the lodgers' notes through Tomlin (no room is entered); a knotted cord and a sand-glass tried | personal reminders on request (materials from the poor box), or staffed rounds to doors that ask (unpaid unless coin is found, said openly); the bell by day only either way | quiet nights; lodgers sleep; inn hours unchanged |
| MA03 A Gift with Conditions | the condition read in plain words; Sera's lawful supply (twelve a fortnight at cost); a reply asking for an audit with no names | the box under the donor's no-names audit (only once the donor has answered, by the next morning), or refuse and stage Sera's deliveries | a supply book by date and count, or the supply days on the board |
| MA04 The Door Left Open | the summary the resident agreed to share; a plain refusal drafted with Yara; a rehearsal where the player plays the resident | an independent reviewer on request (Yara), or a monthly public review of cases with no names | Yara's discreet word, or the first review on the board |

### Scenarios covered (tests and browser route)

- **Privacy refusal / anonymity.** The MA01 voice gives no name; no NPC name appears in its text; nothing asks for it.
- **Declining all care.** The MA01 person declines every blessing and draught; no option pushes care; the quest
  completes through an accepted comfort measure.
- **No money.** MA03 starts with no crowns, refuses public naming and reaches Sera's staged supply; nothing costs the
  player money.
- **Refusal as success.** In MA04's rehearsal, "No, thank you." completes it exactly as "Yes, please." does.
- **No retelling.** No option anywhere asks the resident to tell their story again; the agreed summary is enough.
- **Quiet policy.** After MA02, no stage text needs anyone to hear the bell.
- **Schedules.** Tomlin 08:00–23:00 at the Tankard (his own stops), Maren 06:00–22:00 at the chapel (her protected
  work window), Sera and Yara as before. The donor answers by the next morning; nothing needs an all-night wait.

### Validation (batch A)

- `tests/charter_care.test.ts`: 9 tests (anonymity and declining; the visit's note; both sides heard without entering
  rooms; staffed rounds' cost said openly; zero-crown supply; the donor's own answer by morning; refusal in rehearsal
  succeeds; no retelling; Tomlin's hours and the desk appearing only with the box).
- `playcanvas/tests/charter.cjs` route M: **40/40** from the real post-game save, E picking each chapel object, the
  real talk window, the donor's morning answer, the rehearsal declined, and a reload.

## Batch B: Yara

Code: `src/sim/charter_yara.ts`; objects in `src/render/charter.ts`; tests `tests/charter_yara.test.ts`; browser
route Y. Moonpetal is the game's own herb. No illness is named, no remedy is called a cure, and the person Yara helps
stays anonymous: they speak only through what they agreed Yara or Maren may share. The label's words are shown to
nobody, the player included.

**Yara's two places.** Her resident routine keeps two protected work windows: her herb beds by the chapel (06:00–12:00,
outdoors between the chapel and her cottage) and her market table (12:00–18:00). Her new scenes may happen at either
(`MORE_HOURS`, `dutyAny`); the scenes written earlier keep the market table only, unchanged (tested).

| Object | Where (x, z) | Shown |
|---|---|---|
| Yara's workbench, batch log, later her slate | against her cottage's south wall (-8.0, -17.05); stand at (-8.0, -16.2) | from free play on |
| The drying rack under sacking; later half the size under oilcloth | same wall, east of the door (-4.6, -17.05); stand at (-4.6, -16.2) | from free play on |

Both sit in the lane between the cottage and the house south of it, clear of both doors, out of reach when talking to
Yara at her beds, and 24 m and 26 m from the square by the town's route finder.

| Quest | Objectives | Decision | Later |
|---|---|---|---|
| YA01 A Remedy and a Rumor | a nameless timeline through Maren (asking for the name is refused, and changes nothing); the batch log; known sorted from guessed | a narrow warning on batch three's storage, or withdrawal with fresh moonpetal promised in a week | Yara tells the market only what is known |
| YA02 The Drying Rack | the rack (the log, not today's weather, shows the cause); Sera's shelf; an arrangement agreed by whoever it affects | Sera's shelf on a timed schedule (only with Sera's yes), or a smaller covered rack and a longer wait, said openly | the shared shelf, or the slate about the wait |
| YA03 The Name on the Label | the label seen privately, with its owner's leave; a letters-and-number code (not colours) readable by Yara and Maren | a code the owner holds, or a sealed slip; either way loss is replaced the same day and never blocks care | a remedy crosses the square saying nothing |
| YA04 What the Garden Cannot Give | their own goals, shared with leave; a fitted stick from Dorran; a monthly visit from Maren if wanted | comfort first (stick and a bench), or a longer change (benches, seated collection at stalls); both "to be changed when they say so" | the aid in use, and a limit still there; the approved notice on the chapel board |

**Scenarios.** Privacy refusal (YA01's name; YA03's label); no cure promised (no option mentions cure, healing, blessing
or spells in YA04, and its ending calls the plan a success); consent of the third party (Sera's shelf only with her
yes); accessibility (a code in letters, not colours); unrelated people never mention the label or the remedy.

**Validation.** `tests/charter_yara.test.ts`: 8 tests. Route Y: **35/35** from the real post-game save, E picking the
workbench and rack (not Yara), the refused name, the private label, the board notice, the halved rack the next day,
and a reload.
