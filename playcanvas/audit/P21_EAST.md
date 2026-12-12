# P21: Daily life in the Eastern Reach

Branch `playcanvas-port`. Evidence: `/home/claude/evidence/p21/`. Section 5 holds the results of the browser week.

## 1. Roster (source: `src/render/npcs_east.ts`)

22 residents, as documented: Ashford 18 (Garrow, Wenna, Jory, Merrin, Dace, Ilse, Corwin, Tamsin, Oskar, Aldous, Greta, Joss, Tam, Sela, Harl, Kit, Edda, Pell), Brookfield farm 2 (Hobb, Nell), Thornwood 1 (Ulric), the road 1 (Mags).

East quests (`src/sim/story.ts`) and the residents they name:

| Quest | Stage that names a resident | Resident |
|---|---|---|
| eq1 The Road East | 1: give Vole's dispatch to Reeve Garrow | garrow |
| eq2 Copper and Silence | 0: ask Mother Ilse; 1: find Tam by the dock warehouses; 6: report to Garrow | ilse, tam, garrow |
| eq3 Brask's Last Page | 0: bring the journal to Sela ("the market square by day, her house by night") | sela |
| eq4 Wolves at the Fold | offer by Hobb; 1: tell Hobb | hobb |
| eq5 Bluebell | offer by Nell; 1: lead Bluebell back to Nell | nell |
| eq6 The Toll | offer by Dace; 2: show the ledger to Garrow (or Brannic) | dace, garrow |

## 2. Where the source puts each resident at 02:00 (`stopAt` at hour 26)

| Resident | Source 02:00 stop | Nearest building (distance) | Household |
|---|---|---|---|
| garrow | (285, −12.5) idle 20–32 | Ashford house 278–292 × −24…−14 (1.5 m) | **hh_garrow** |
| ilse | (234.5, −15) idle 19–31 | Ashford house 230–238 × −22…−10 (inside) | **hh_ilse** |
| corwin | (291, 9.6) idle 22–32 | Ashford house 288–296 × −2…7 (2.6 m), next to his gunsmithy | **hh_hale** |
| sela | (236, 34.6) idle 18–32 | Ashford house 232–240 × 36–44 (1.4 m); eq3: "her house by night" | **hh_brask** |
| kit | (236, 38.5) idle 21–31 | the same house (inside) | **hh_brask** (no relationship written) |
| hobb | (95, −16.5) idle 19–30 | Varley farmhouse (inside) | **hh_varley** |
| nell | (98, −15) idle 19–30 | Varley farmhouse (inside); she calls Hobb "Da" | **hh_varley** |
| ulric | (167.4, −55.5) sitGround 17–31 | Woodcutters' hut (5.5 m) | **hh_woodcutters** |
| wenna | (236, 23.1) idle 0–32 | The Drowned Lantern | owner decision D21-1 |
| jory, merrin, joss, harl, mags | inside the Drowned Lantern at night | The Drowned Lantern | owner decision D21-1 |
| dace | (283, 27.5) idle 23–31 | The Wardens' Lodge | owner decision D21-2 |
| aldous | (255.5, 26.1) idle 0–32 | Shrine of the Quiet Flame | owner decision D21-2 |
| tamsin | (251, −2) idle 21–33 | Tamsin Reed's curios (2 m) | owner decision D21-2 |
| greta | (290, 10.5) idle 22–30 | Ashford house 288–296 (3.5 m): Corwin's | owner decision D21-3 |
| oskar | (225, 33) idle 23–29 | The Drowned Lantern (7.6 m), outdoors | owner decision D21-3 |
| tam | (224.6, 45.2) sitGround 0–32 | outdoors by the dock warehouses, all day and night | owner decision D21-4 |
| edda, pell | on guard 0–32 (bridge, West Gate) | — | owner decision D21-5 |

## 3. Owner decisions (nothing invented in their place)

- **D21-1: the Drowned Lantern.** The keeper and five people spend the night inside. The player rents `inn_bed` there. Giving them beds needs rooms that are not the player's rental bed: an upstairs floor, or a decision that some of them sleep elsewhere. Mags (pedlar), Merrin (travelling bard) and Joss (coachman) may be lodgers; the source does not say.
- **D21-2: Dace, Aldous and Tamsin** stand inside public buildings at night: the Lodge hall, the shrine, the shop. A bed would take the public room. Options: a back room or annex (as Maren's cell in Millbrook), or another house.
- **D21-3: Greta and Oskar** have no house in the source. Greta stands outside the house now given to Corwin. Two Ashford houses are still free (262–270 × 36–44 and 288–298 × 36–46).
- **D21-4: Tam** sits outside day and night; eq2 finds him "by the dock warehouses". Housing him changes his story.
- **D21-5: Edda and Pell** guard around the clock. Night roles with relief shifts (as Vole in Millbrook) need a decision on who relieves them.

These 14 residents keep their source schedules. That is the P12 rule for Millbrook's undecided households.

## 4. What was built

- **Engine (shared, no Millbrook change).** A home names its navigation floor (`HomeLayout.floor`, default `'town'`). The life driver routes on its home's floor. The game's `NavWorld` gets three east floors beside the town's: `east-ashford`, `east-farm` and `east-thornwood` (`render/east-homes.ts`). No resident's day crosses floors. The east residents plan with their own `TownPlanner`. No Millbrook neighbour is near enough to chat, so there are no east chat pairs.
- **Homes.** Six existing east houses are kept exactly as east.ts builds them: footprint, doorway, roof, windows, floor. They are furnished with the shared home kit (new kind `kept`). In the big houses the kit is laid out within 7.7 m of the door wall (`span`), so bed, privy and basin stay within 8 m of each other. The Varleys' hearth, which is the player's `farm_hearth`, stays: their table moves beside it (`tableAt`).
- **Routines** (`src/sim/residents.ts`, `EAST_ROUTINES`). Work windows are each resident's own source stops minus the night stop. Walking minutes are measured on the floor at the resident's own speed, with 15% to spare. Pins are the quest stages in section 1.
- **Households (planner, shared with P22 and P23).** Housemates on similar hours (`shared`: the Varleys, Sela and Kit) never use the privy or the basin at once. `townPlans` puts one visit after the other: the later one waits in bed, at the table or at the door. A night visit is moved around a housemate's next morning, or skipped. In the regions' bigger houses (`roomy`), a gap of under 10 minutes after the privy or basin is spent there or at the door, not as a rest the walker cannot reach. A rest after the evening moment is 10 minutes or more, or the moment runs on. Millbrook's plans are unchanged: no Millbrook resident is `shared` or `roomy`, and Bram's recorded P09 plans still match.
- **Tests.**
  - `tests/region-homes.test.ts` (all three regions): footprints match the region's build; furnished; doorways; one bed each; bed-to-privy and privy-to-basin within 8 m; furniture inside, not overlapping each other or what the region placed; door walkable; spots, day stops and source stops reachable; walk minutes at each resident's own speed; the farm hearth; floors separate.
  - `tests/routine.test.ts`: the P10 daily invariants over 5 seeds × 8 days, dry and wet, for every region, on `planDay` and on the town plans; windows are source stops; housemates never at the privy or basin together, on the same day or across midnight; privy visits keep their length (nobody hidden past the limit); no unreachable short rests.
- **Week analyser** (`tests/week/coverage.ts`).
  - It measures east floors against the world as the game builds it.
  - A walker off every floor (Mags on the open road) is unverified, not lost.
  - Re-running it on the P12 Millbrook trace (`p12/final/week-61.json`) gives a byte-identical report.

## 5. Results

Browser week: seed 61, 7 days, the player in Ashford's market all week (`BUNDLE=<candidate> WEEK_REGION=east node playcanvas/tests/week.cjs 61 7 <trace>`). Analysed with `npx tsx tests/week/report.ts <trace> <md> <json>`. Evidence: `evidence/p21/week-east-61f.json` and `coverage-east-61f.md`/`.json`. Baseline: the same week on the QoL build before P21 (`*-61-base.*`).

- **The 8 residents with a home here (Hobb, Nell, Ulric, Garrow, Ilse, Corwin, Sela, Kit), every day:**
  - 3 meals, 2–4 privy visits, a wash after waking and one moment;
  - in bed at 02:00, 7/7, with their own spots and privacy kept;
  - 0 activities missed, 0 minutes without access, 0 stalls.
- **All 29 residents with a home, in the same run** (Millbrook's 10 and the regions' 19): 3,782 activities, 0 missed.
- **Walkers on source schedules:** 151 failures, line for line the baseline's (0 new, 0 gone). The cause and a fix are follow-up F5 (`P25_MANUAL_PLAY.md`).
- **How it got there (same seed, each round re-run):**
  - Garrow's and Ilse's privies were 11 m from their beds in the big houses: fixed with `span`.
  - The Varleys met at the privy: fixed with the household pass. An earlier fix, doubling housemates' privy time, kept them hidden 13 minutes (over the 12-minute limit) and was withdrawn.
  - A 5-minute rest after the privy was too short to reach the Varleys' table: fixed with the `roomy` rule.
  - The baseline had thousands of lost minutes for these 8, who had no home then.
- World building now draws more from the seeded stream, so this build's game seed differs from the pre-P21 build's (493990 against 289741). Weather and the ±30-minute jitter therefore differ from the baseline run. The baseline is compared only for walkers on fixed source schedules, which neither affects.
