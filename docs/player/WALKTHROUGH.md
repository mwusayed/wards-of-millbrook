# Walkthrough

> **Spoilers from "The main story" onward.** Steps use the journal's own wording, the map's labels and the people's
> names as the game shows them. Every quest's full record (all stages, choices, rewards): [quest lookup](../reference/stories/).

**Evidence levels** used below:
- **played (browser):** walked through in the browser build by a harness with real inputs.
- **routed (browser):** played in the browser by a test route that teleports between steps and advances the clock.
- **tested (node):** the rules played step by step in headless tests.
- **read:** checked by reading the quest data only.

**On a phone,** where this page says a key: E is **Use**, Q is More, then Eat, M is the map button, B is More, then Rain fork, and the number keys are the **Weapons**
ring. More: [Playing on a phone or tablet](MOBILE.md).

## A first session (about one game day)
1. **Wake at home.** Eat at the hearth and drink at the cistern; wash at the basin. *(mq0 stages 0–1)*
2. **Walk into the square.** The Counting House is on its south side, with the contract board and the market around it.
3. **Ask Tolan about the debt** at the Counting House counter. *(mq0 stage 2)*
4. **Earn something:** take a shift at Brannic's ledger desk (bookkeeping: debit or credit per document), or take a
   notice from the board (a sweep in the Vale, a courier letter, a recovery).
5. **Pay this week's instalment** (60 crowns) at the clerk's counter before day 7 ends. *(mq0 stage 4)*
6. In the evening, eat, wash, use the privy and sleep in your bed. Q eats a loaf on the move; the HUD shows which need
   is strained.

*Evidence: tested (node) in `tests/sim.test.ts`; the bot's Story mode plays this opening in `playcanvas/tests/story-runs.cjs`.*

## The main story (base game)
| Quest | What to do | Notes |
|---|---|---|
| **mq0 A Roof and a Debt** | The first session above | Teaches the loop |
| **mq1 The Wardbreak** | Speak with **Old Petch** in the square → find the **cellar hatch by the ruined mill** (south-west in the Vale) → go down, **light the waystone** → defeat the **Shade Patriarch** → decide who gets the **Ember**: Tolan (the Tower), Maren (the Chapel), or keep it | **Final choice.** Bring food, water and bandages; the waystone is your restart point below |
| **mq2 Ember and Echo** | Speak with **Lira Voss** at the foot of Aldric's Spire → attune at the **three waystone cairns** in the Vale → bring what they showed back to Lira | Lira later teaches **Spark** |
| **mq3 The Sunken Chapel** | Find the chapel **north-east of the Whisper Stones** → open **both sluice valves** to drain the nave → light the chapel waystone → defeat the **Cinder Wraith** (it learns: don't hit it the same way three times running) → decide who gets the **Censer** | **Final choice** |
| **mq4 Wardbreak Night** | Speak with **Captain Renn** at the South Gate → after **20:00**, tell him you're ready (water, food, bandages) and hold the gate → if it held without you, try again the next night → speak with **Aldric Voss** | The verdict follows |

**Endings** (`aldricVerdict` in `src/sim/story.ts`), decided by where the two stones went:
- **Both to the Tower:** Aldric tears your page out of the debt book himself.
- **Both to the Chapel:** with the town's collection, the debt is gone.
- **Both kept** (in your staff): no relief from the debt.
- **One each:** the last of the debt goes with a stroke of Aldric's pen.

The debt cleared and the wards done together make the true ending. Its screen offers **continue**, which starts free
play and, with it, the Charter. Two missed instalments before that end the game ("Debt called"). Paying the debt in
full also wins the house.

*Evidence: tested (node) in `tests/sim.test.ts`. The post-ending save used by the browser runs
(`tests/fixtures/charter-post-v5.json`) was produced by Auto Play finishing mq0–mq4 in the candidate-5 build
(`narrative/tools/capture_post_save.cjs`). It ended with both stones in the Tower's vault (`story.ember` and `story.censer` both `tower`), at day 49.*

## Side stories (base game)
Twenty-four side quests sit around the Vale, the East Road (Brookfield, Thornwood, Ashford, Copper Hollow), the West
Road (the Smeaths, the Barrow Downs, Fernhollow) and the Saltway coast (Gullhaven, the lighthouse). Each one's people,
steps and rewards are in the [side-story records](../reference/stories/base-side.md). **Gates:** the West Gate needs
Captain Renn's key (*The West Road*). The Saltway is closed by a rockfall in the **Salt Gap** until you set a blasting
charge bought from **Dorran** (25 crowns) and stand well clear.

## The Charter of the Living (after the ending)
It starts on its own in free play: **a receipt appears beside the cold stove** in your house. The main line runs M01 →
M12. The regional dossiers and the character and village stories open along the way. Every **final** choice is shown
in full before you make it, and asks twice.

1. **M01 A Receipt for Warmth:** read the receipt at the hearth → compare its seal with the old notice under the
   contract board → ask Tolan to register it → decide: keep it at home and file a copy, or place it in public custody.
2. **M02 The Unpaid Hour:** Brannic's wage entry, Dorran's tool checkout, Yara (from 13:00) on how long someone was
   working → read the notice → publish the correction, or keep it internal.
3. **M03–M05:** Lira and the service stone, the diversion board and the branches with Renn and Hobb, the ford, the sluice
   (three turns) → isolate the channel, or reopen it.
4. **The regions** (each opens after M04): **Ashford** (E01–E04, the leat and the allotment), **Fernhollow** (W01–W04, the
   road detour, the cart, the marsh boardwalk, the road's funding) and **Gullhaven** (CO01–CO04, the harbour bell, the
   light's backup, the inland marker, the drills). Each chain ends with that region's **dossier** for the hearing.
5. **M06–M08:** the archive and the quiet auditor (keep it offline), the three kinds of work, the trials (the east row
   at dusk, the yard at 17:00).
6. **M09 A Public Accounting:** the hearing. It acknowledges each dossier you earned (a region you never helped is
   recorded fairly, not as a friend).
7. **M10 The Rules We Can Keep:** draft any of the four policies as often as you like, read the public version, then
   **activate** one. This is permanent for the game.
8. **M11 A System Learns to Stop:** fix three faults, then contain the projection at the **service junction west of the
   square** (three shades; pulling back keeps every fix) or run the ordered shutdown.
9. **M12 The Last Ordinary Morning:** the morning board, Sera's shop, the regions' letters, then the notice at home and
   your closing.

After that, Brannic and Fenn offer **public work** (repairs, deliveries on open roads, hazard reports and inspections),
paid once each.

*Evidence:* **routed (browser)** for M01–M12 from the post-ending save (route Q, 128/128) and for each region on its
own (routes E, X, K, from a labelled M04-done fixture). **Tested (node)** for every quest (`npm run test:charter`).
The **played (browser)** continuous run (one save, every region and the hearing, no teleports) and the **Auto Play**
main-story run are recorded in [test records](../dev/TESTS.md#playtest-pass-december-2026) with the exact point each
reached.

## The Weight of Rain (after the Charter)
Close the Charter, sleep, and be at home between 06:00 and 20:00. **A tin cup knocks on the wall table in the kitchen.** Every step
below can be done by hand: no mana, no fight, and nobody needs to be on shift. **M** in a room shows its sketch and three free hints.

1. **A Quarter Inch of Thursday:** the cup → the spare well rope north-west of the well → the fork, from Lira or the shelf on the Spire's
   south wall → the three bars at the mill siding: **one, three, two**. Two hounds live near that road; go armed.
2. **Hands Off the Line:** both marks on the survey slab, then Veya. Hang the **3** shoe on the carrier, lower the parcel, send it along.
3. **A Shift of Stone:** Ors's tag to the west windlass. Stay out of the ox's track: catwalk, lane or cage. Wind each pawl's wheel from
   behind its shield. Rub the western heel.
4. **Pears Under Glass:** swing the gutter **right**, open the supply, wait for the float, crank out the plank. Rub the eastern heel.
5. **The Crooked Horizon:** seat both rubbings, turn the vane to **4**, mark it, ask Berrit. **Permanent:** name the office and seal the
   names, or file the names with their answers.
6. **The Day Missing from the Dial:** turn the wheel to **7**, pin it, draw the stop. Past the red line, wind the Rest Keeper's two releases
   or fight it. Read Tebb's plate.
7. **Leave the Stairs Standing:** the fourth rope to the jack first, then Bell west, Cobb middle, Reed east. Tell Ors.
8. **Two Places for a Storm:** drain the cold bed twice and clamp it; work the warm bellows twice and clamp it. Read the post.
9. **The Weight of Rain:** pull the chain. Stand behind the lit post, take its wheel and hold on: west, north, east. Then read the three costs.
   **Permanent:** *Orchard* (the lifts stay, the old trees go), *Rota* (the trees stay, no cage at night) or *Cut* (the fast freight line goes,
   and the town hears rain again). All three pay the same: nothing.
10. **The Sound of a Roof:** see what changed, collect the account from Veya, sleep, look at the cup.

**Side stories** open along the way: a brass shoe on the freight desk, the spare pull in the Brake Hall, Nessa's nursery (close **1 and 4**),
the mirror bench, Veya's mother's account, the practice hammer, the wax cylinder on your window sill, and the spare key.
**Afterwards** the landing's desk has a paid round (6 crowns) and Hanging Row a brake watch (5), once a day each.

*Evidence:* **played by key (browser)**: jobs 1 and 2 from the kitchen (`slice`), then 3 to 10 three times over (`chapter`), and once by Auto Play.
The starts are labelled fixtures. **Tested (node)** for all 288 combinations of earlier and later choices. By touch, in an
emulated phone, only the fork, its ring, a held Peal, a door, the sketch and the way in were tried (`playcanvas/tests/mobile/chapter.cjs`); the machines use the same Use button. Nobody has playtested it yet.

## Recovering from trouble
- **Collapsed:** you wake at home the next morning, poorer and more stressed. Eat and sleep before going out again.
- **Missed an instalment:** 15 is added; one more missed ends the game. Pay at the clerk's counter.
- **Died in a dungeon:** you restart at the last waystone you lit.
- **A Charter job's window passed:** Brannic renegotiates it with no charge. **A finale retreat:** the shades settle,
  and every fault you fixed stays fixed.
- **Auto Play stopped and is "waiting for you":** a final choice is yours. Talk to the person, choose, then press **]** or tap Carry on. From 0.11.0
  that includes who gets the Ember and the Censer.
- **Fell or were beaten under the mill:** you wake at home. The room keeps every lever you moved, and what you broke stays broken.
