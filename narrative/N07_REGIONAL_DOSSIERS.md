# N07: The three regional dossiers

Built one region at a time. **East and West are done (below). Coast is still to come.**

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
