# N07: The three regional dossiers

Built one region at a time. **All three are done: East, West and Coast (below).**

**Ordering ruling.** Every regional card requires `mbx_m04`, which N08 builds. So the chains are coded exactly as the cards
gate them: in a real game they open once M04 exists. Until N08 lands, the tests and the browser route mark M04 done as a
labelled FIXTURE. Nothing else is assumed from N08. M07 (N08) will read each region's dossier through `eastDossier(s)` and
its siblings, or fall back to a public-record inquiry.

## East: the Ashford leat (mbx_e01–mbx_e04)

Code: `src/sim/charter_east.ts`; tests `tests/charter_east.test.ts`; browser route E. The waterworks are fictional and
run on the game's own rules: a gauge, a painted flood line, a hand sluice, a culvert grating, a board. No swimming, boats,
fluid simulation, crafting or waiting on weather.

**Cast, bound to verified residents** (`npcs_east.ts`, with hours taken from their own source stops; none has a home
routine):

| Card role | Resident | Where, when |
|---|---|---|
| water-user spokesperson (downstream) | Greta Holm, bathhouse keeper | the bathhouse, 06:00–22:00 |
| upstream household | Old Harl, retired miner | his bench on the high street, 09:00–19:00 |
| gauge keeper, later reviewer | Corporal Edda Strand, bridge watch | the Wend bridge, 06:00–22:00 |
| waterworks role, allocation board | Reeve Hollis Garrow | the Reeve's Hall, 08:00–17:00 |
| maintenance worker, later keeper or backup | Tam Ferrow, miner without a mine | the quay, 08:00–20:00 |
| owner of the private work area | Corwin Hale, gunsmith | his shop, 08:00–18:00 |
| measurer (E01, E04) | Lira | the Spire steps in Millbrook, 07:00–20:00 |
| new household (E03) | **cast gap, not filled:** a letter on the board stands in for them; no new NPC was added | — |

**Anchors** (Ashford's floor, `east-ashford`; each standing spot is routed from the high street in the browser):

| Object | Where (x, z) |
|---|---|
| Old gauge mounting and flood line, east abutment of the Wend bridge (the scale itself is under water: a rubbing in the watch hut stands in) | (215.7, 7.2); stand (216.6, 7.0) |
| Leat-head gauge on its new post | (215.7, 0.5); stand (216.6, 0.5) |
| Leat sluice wheel (hand-turned; a tag hook) | (216.5, -2.5); stand (217.3, -2.5) |
| Culvert grating in the lane between the Reeve's Hall and the gunsmith's (public ground) | (276, -7.2); stand (276, -6.3) |
| Allocation board, Reeve's Hall front | (270, -1.72); stand (270, -1.15) |

| Quest | Cause, dispute, intervention | Decision (both legitimate; their upkeep) | Settled result |
|---|---|---|---|
| E01 The Upstream Mark | after the storm the gauge was refitted on a post a hand higher, so the same water reads lower. Greta blames Harl's allotment upstream. Lira: the readings don't compare | suspend the complaint until a joint measurement (no share changes), or a provisional bathhouse share reviewed in seven days. Neither is a finding of theft; no option offers one | the board says "uncertain, not guilty"; both sides heard |
| E02 A Channel for Two | a real shortage: the culvert under the lane is silted, because the mine crew that cleared it every spring is gone. The short way runs through Corwin's proving yard | the short crossing on Corwin's terms (Tuesday 09–11, range cold, his yard swept, repaid with a morning's carrying), or the longer public route from the lane hatch (two days, nobody's yard). The sluice is shut and tagged first | the same blockage cleared either way; the gauge reads high and clear |
| E03 The Share Nobody Drank | three shares still go to the dead ore-wash (Tam confirms; worded by whether eq2 is done), and the new household has none. Their letter states needs, not routines. A one-day trial follows | emergency share first, or every household's minimum first. Both read from `allocate()`, so the board shows what each does in a dry week | the north-lane household draws water; nobody went below a minimum in the trial |
| E04 When the Water Returns | the repair could hide the next obligation. A full cycle is read; Edda agrees to review, paid, and can say no to a week; Tam agrees to be second | a paid rotating inspection (Edda, then Tam), or Tam as paid keeper with published checks and Edda as backup and appeal. Both have a budget and a backup | posted with an appeal route. After M12 the later scene is a post-policy update, not a second hearing |

**Main-hearing contribution** (`eastDossier`): the shortfall was a moved gauge and an uncleared culvert, not theft; the
reallocation rule; the keeper and the appeal route. One disagreement is kept on the record: whether Greta's guess should
ever have been posted.

**Acceptance.**
- No private access is compulsory: Corwin's yard is optional and the lane route clears the same blockage (tested both
  ways).
- No boat, drill or crossing can fail off-screen.
- Nothing costs the player a crown.
- The chain concludes after M12 as an update (tested with M12 marked done as a FIXTURE).

**Validation.**
- `tests/charter_east.test.ts`: 5 tests, passing. A rule that claims its minimum always holds was broken on purpose and
  caught. The allocation was checked with an extra, unrelated FIXTURE household under both rules.
- `tests/charter.test.ts`: the hours check now covers the East cast's source stops.
- Browser route E: 37/37 on build `76bbccdd89f6557f`, from the real post-game save, with M04 as a labelled FIXTURE. Over
  six game days no item or crown changed. The base game's own "The Road East" advanced one travel stage because the player
  was in Ashford; the route reports this. No base quest started, finished or failed. Screenshots E01–E03 in
  `playcanvas/audit/n07`.

## West: the Fernhollow road (mbx_w01–mbx_w04)

Code: `src/sim/charter_west.ts`; tests `tests/charter_west.test.ts`; browser route X. The roadworks are fictional and run
on the game's own rules: a culvert seen from behind a rail, a worn track, a held cart and its tracing, a branded pile and
a certificate, a board.

**Cast, bound to verified residents** (`npcs_west.ts`; hours from their own source stops):

| Card role | Resident | Where, when |
|---|---|---|
| road-worker role, later witness | Tobin Crake, Fernhollow's smith, paid from the road wage | his smithy, 07:00–18:00 |
| carrier role | Nettle Smeath, charcoal carter | the Smeaths' camp on the heath, 06:00–22:00 |
| wage area, road board | Orla Hesk, headwoman | the longhouse, 07:00–16:00 |
| the bridge's expert; owner of the shared cart | Marra Quill, boatwright | her boat shed, 07:00–18:00 |
| joint reader | Dorran, in Millbrook, from a tracing | the forge, 07:00–18:00 |
| patrol advice | Captain Renn, in Millbrook | the South Gate, 06:00–23:00 |

**Binding ruling for W03.** The West has no road bridge. The card's point is a sound crossing whose next inspection
nobody owns. Fernhollow's marsh boardwalk fits that exactly, so "the bridge" is the boardwalk and no new structure is
invented.

**Anchors** (Fernhollow's floor, `west-fernhollow`; each standing spot is routed from the green in the browser):

| Object | Where (x, z) |
|---|---|
| The slumped culvert mouth, its rail and dated work marker, where the Heath Road comes in | (-240, 12.2); stand (-240, 14.0), beyond the rail |
| The worn detour; later a stake and sign | (-243.5, 17.95); stand (-243.5, 17.9) |
| Nettle's held cart beside the longhouse (gone once released) | (-283, 0.4); stand (-283, 1.7) |
| The boardwalk's first branded pile, beside the span | (-261.7, 58.9); stand (-261.7, 58.2) |
| The boardwalk certificate on its post | (-260.5, 56.43); stand (-260.5, 55.9) |
| Fernhollow's road board | (-251, 15.7); stand (-251, 15.1) |

| Quest | Cause, dispute, intervention | Decision (both legitimate; their upkeep) | Settled result |
|---|---|---|---|
| W01 A Road Worn Crooked | the culvert sagged; carts go round; the wage map pays for the straight road; carters were fined for the verge | mark the detour officially and move the wage to it while it is surveyed, or close the bad stretch and staff the detour on market days. Both state the 40 extra paces; the fines are repaid either way, as owed, not chosen | the road on the map is the road in use; the mismatch becomes evidence |
| W02 The Cart Left Standing | the held cart is evidence and Nettle's living. A tracing of both joints, read by Dorran: a sheared joint from a drop with a load, not neglect | a pegged wheel with half loads until a repair date, or release for mending and Marra's hand-cart on a written afternoon schedule (only once Marra agrees) | the cart goes home; the tracing stays in the road file and survives the cart leaving and a reload |
| W03 What Holds the Bridge | the boardwalk is sound, but its certificate's "next inspection" is blank. Marra's sandbag test; Renn's advice: walk it, don't fight on it, nobody is made to cross | a reduced-load permit with Marra named, or carts diverted by the lane until a contracted inspector comes. Never called condemned | the certificate's blanks are filled, or the diversion is posted |
| W04 The First Paid Crossing | the road must be paid for: Tobin's contract against Nettle's capped levy | a capped levy on loaded carts, with the contract as its automatic fallback, or a public contract with no toll. The free crossing is posted first either way | the first paid shift is ticked; a player with no crowns is asked for nothing (tested) |

**Main-hearing contribution** (`westDossier`): the wage paid for an unusable stretch; the evidence kept without
stranding the carrier; a named inspector; the budget, with Tobin Crake as a consenting witness; free passage. One dispute
is kept on the record: whether loads should pay at all.

**Acceptance.**
- No private access is needed at all.
- Essential crossing is free and was checked at zero crowns.
- No objective sits in the culvert, and none needs a jump or a fight; kills were checked unchanged.
- The chain concludes after M12 as an update (tested).

**Validation.**
- `tests/charter_west.test.ts`: 5 tests, passing. Marra's consent guard was broken on purpose and caught.
- Browser route X: 34/34 on build `b280d209f54fccef`, from the real post-game save, with M04 as a labelled FIXTURE.
- The first screenshots showed the boardwalk's pile drawn across the walkway and the culvert mouth sitting out on the
  grass. Both were moved and checked again. Screenshots X01–X04 in `playcanvas/audit/n07`.

## Coast: the Gullhaven warning (mbx_co01–mbx_co04)

Code: `src/sim/charter_coast.ts`; tests `tests/charter_coast.test.ts`; browser route K. Nothing here needs boats,
swimming, a storm or a weather wait. **Every sound has a sign:** the bell post carries a board that shows a ring for a
test or a black cross on white for a warning. These are shapes, not colours, and every cue is also written in the log.
Nothing has a timer that can cost anyone anything: a missed rehearsal is simply moved, and no boat is lost off-screen.

**Cast, bound to verified residents** (`npcs_south.ts`; hours from their own source stops):

| Card role | Resident | Where, when |
|---|---|---|
| fisher role, the boats' voice | Morwenna Kitto, who runs the fish auction | the auction, 06:00–18:00 |
| beacon keeper role | Amos Trewin, lighthouse keeper, also paid to mend lamps for the chandler | the lighthouse, 06:00–22:00 |
| departure board, drills | Bree Calloway, harbourmaster | the harbour or her office, 06:00–20:00 |
| inland traveler role | Old Treloar, salt carter | the Saltway, 07:00–19:00 |
| consenting backup; marker keeper; paid work for materials | Pasco Hendy, chandler | his chandlery, 07:00–19:00 |
| the learner in the drill | Lowdy Pengelly, mussel-picker | the quay, 10:00–18:00 |

**Anchors** (Gullhaven's floor, `south-gullhaven`; each standing spot is routed from the street in the browser):

| Object | Where (x, z) |
|---|---|
| The harbour bell post: bell, rope chart, the signal board | (49, 363.75); stand (49, 363.0) |
| Bree's departure board, on her office's east wall (later: the watch list) | (54.24, 357.5); stand (54.9, 357.5) |
| The lighthouse's backup signal locker, cottage east wall | (148.3, 378); stand (148.9, 378) |
| The quay end, the sea-facing viewpoint | (109, 364.7); stand (109, 364.4) |
| The Saltway rise, the inland viewpoint (later: the hooded marker lamp with a slatted cross, or the posted flash times) | (71.2, 311.7); lamp at (78.4, 318.3) |

| Quest | Cause, dispute, intervention | Decision (both legitimate; their upkeep) | Settled result |
|---|---|---|---|
| CO01 A Warning on a Clear Day | the bell follows the Register of the Pilchard Fleet, forty years dead, so boats ignore it. The board shows the real departures | bell rung by hand for real warnings only, or the hourly stroke kept with three strokes for a confirmed warning. The board shows the kind of ring either way; silencing is refused as an option | the bell means something, and it can be seen |
| CO02 The Keeper's Other Shift | the register says "always watched"; the keeper also works afternoons. Boats move only at dawn and dusk. The backup locker holds a hand lamp, a flag with a ring and a flag with a cross | a paid rotating dawn-and-dusk watch, or a contracted keeper with Pasco as backup, offered only once Pasco says yes himself. Then a 17:00 handover rehearsal, moved if missed | the keeper rests; the board names who is on |
| CO03 The Light Facing Inland | the new shutter sends all the light seaward, and the Saltway lost its marker. Both viewpoints are checked after dark | a hooded inland lamp with a slatted cross, kept by Pasco, or two long inland flashes on the hour with times posted. Either needs one flask of oil, from the pack or for an hour's work at the chandlery: no loot, no crafting | at the same dark hour the inland cue and the sea light are both as promised |
| CO04 When the Bell Is Answered | a drill, labelled first (board to the ring, read out at the auction). Harbour and inland responses are checked. Lowdy heard bells and ran: she is shown the board, not named | a monthly public drill, or appointment drills for newcomers. The next inspection is posted either way | repeating the drill after completion adds no flag, reward or event |

**Main-hearing contribution** (`coastDossier`): a dead register, not a useless bell; a watch at the hours that matter, by
people who agreed; an inland marker; one learner helped without blame. One dispute is kept on the record: whether the
hourly stroke should stay at all.

**Validation.**
- `tests/charter_coast.test.ts`: 5 tests, passing.
- Two guards were broken on purpose and both were caught once the tests were tightened: one viewpoint counting as both,
  and a hidden loss when the rehearsal is missed. Two tests had not caught them the first time; that is how they were
  tightened.
- The care suite's no-sound rule caught an objective worded "at the bell post", which was reworded.
- Browser route K: 44/44 on build `a1040646ec0c2be4`, from the real post-game save, with M04 as a labelled FIXTURE and
  audio muted. It includes a missed rehearsal after three days away, both viewpoints at the same dark hour, a repeated
  drill, and a reload. Screenshots K01–K04 in `playcanvas/audit/n07`.

## N07 acceptance

| Requirement | Evidence |
|---|---|
| No private access is compulsory | East: Corwin's yard is optional, and the lane route clears the same block (tested both ways). West and Coast need none |
| A missed drill does not sink boats off-screen | Coast: no timers with consequences; a missed rehearsal is moved and no non-charter flag changes (tested after three days away) |
| Essential crossings stay open to a penniless player | West: free crossing posted first, checked at zero crowns; nothing in East or Coast costs a crown |
| Each chain concludes after the expansion ending without reopening it | each regional finale shows a post-policy update when M12 is done (tested with M12 as a FIXTURE); none starts a hearing |
| Cast bound to verified residents; gaps flagged | three cast tables above; one gap (E03's new household) is left as a written letter, not a new NPC |
| Distinct cause, dispute, intervention and settled result per region; both choices with upkeep; hearing contribution | the three quest tables and `eastDossier`, `westDossier`, `coastDossier` |
| Non-audio signals, public routes, safe inspection anchors | the board shapes on the Coast; the rail at the West culvert; the rubbing for the East's drowned scale; every anchor routed in the browser |
