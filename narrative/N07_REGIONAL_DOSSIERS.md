# N07: The three regional dossiers

Built one region at a time. **East is done (below). West and Coast are still to come.**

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
