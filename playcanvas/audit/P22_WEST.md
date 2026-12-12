# P22: Daily life in Westmarch

Branch `playcanvas-port`. Evidence: `/home/claude/evidence/p22/`. Built on P21's shared engine (`playcanvas/audit/P21_EAST.md` section 4); nothing west-specific was added to it.

## 1. Roster (source: `src/render/npcs_west.ts`)

16 entries, as documented: Hesk, Teague, Liss, Cadoc, Thrush, Marra, Osric, Ebba, Tobin, Wynn, Vane, Sully, Nettle, Gorse, Gorse (after the barrow: `gorse_lost`), Garth. Two entries are the same person (Gorse Smeath before and after wq3), and Garth guards Millbrook's West Gate (x −39.8, on the town's edge). So **14 distinct Westmarch people** plus Garth. P12 counts Garth among Millbrook's 18 walkers, and already lists him as owner decision O3.

West quests and the residents they name (stage indices checked against `story.ts` by `tests/routine.test.ts`): wq1 (renn; hesk stage 3), wq2 (cadoc 0, thrush 2, hesk 7), wq3 (nettle), wq4 (osric), wq5 (liss).

## 2. Where the source puts each resident at 02:00

| Resident | Source 02:00 stop | Building | Household |
|---|---|---|---|
| marra | (−293, 29) idle 22–31 | A cottage −296…−290 × 26…32 (inside) | **hh_quill** |
| ebba | (−293, 27.2) idle 23–30 | the same cottage (inside) | **hh_quill** (no relationship written) |
| tobin | (−248.5, 25) idle 23–31 | A cottage −252…−246 × 22…28 (inside), across the lane from Crake's smithy | **hh_crake** |
| thrush | (−260.4, 48.6) sit 20–31 | Gammer Thrush's cottage (inside) | owner decision D22-2 |
| hesk | (−274.5, −6.8) sit 21–31 | The longhouse (inside) | owner decision D22-1 |
| teague, liss, osric | inside The Heron and Reed at night | the inn | owner decision D22-1 |
| cadoc | (−240.5, −7.5) idle 20–30 | between a cottage (8.3 m) and the warden's hut (15 m) | owner decision D22-3 |
| wynn, vane, sully, nettle, gorse, gorse_lost | outdoors at night (the downs, the dig, the charcoal camp, the heath) | — | owner decision D22-4 |

## 3. Owner decisions

- **D22-1:** the longhouse (Hesk, the headwoman) and the Heron and Reed (the keeper Teague, Liss and old Osric) are public rooms at night. This is the same question as D21-1 and D21-2.
- **D22-2:** Gammer Thrush's cottage is already furnished by the source as her workroom: a 5 m bench along the back wall, and the chest she sits by at night. A bed means rearranging it. A kit layout in front of the bench still meets the chest.
- **D22-3:** Cadoc (barrow-warden) stands between a cottage and the warden's hut at night. Either could be his.
- **D22-4:** six people spend the night outdoors at camps the story uses (wq2's dig, wq3's charcoal camp). Housing them changes those places.

## 4. What was built

Two existing cottages kept exactly as `west.ts` builds them and furnished (`render/region-homes.ts`), on one floor `west-fernhollow` (x −305…−236, z −30…60). Routines in `src/sim/residents.ts` (`WEST_ROUTINES`). Tests: `tests/region-homes.test.ts` (all region checks) and `tests/routine.test.ts` (daily invariants over 5 seeds × 8 days, dry and wet).

## 5. Results

Browser week: seed 61, 7 days, the player in Fernhollow's green all week (`BUNDLE=<candidate> WEEK_REGION=west node playcanvas/tests/week.cjs 61 7 <trace>`). Analysed with `npx tsx tests/week/report.ts <trace> <md> <json>`. Evidence: `evidence/p22/week-west-61f.json` and `coverage-west-61f.md`/`.json`. Baseline: the same week on the QoL build before P21 (`*-61-base.*`).

- **The 3 residents with a home here (Marra, Ebba, Tobin), every day:**
  - 3 meals, 2–4 privy visits, a wash after waking and one moment;
  - in bed at 02:00, 7/7, with their own spots and privacy kept;
  - 0 activities missed, 0 minutes without access, 0 stalls.
- **All 29 residents with a home, in the same run** (Millbrook's 10 and the regions' 19): 3,782 activities, 0 missed.
- **Walkers on source schedules:** 299 failures, line for line the baseline's (0 new, 0 gone). The cause and a fix are follow-up F5 (`P25_MANUAL_PLAY.md`).
- Marra and Ebba share the Quill cottage (`shared`). With the household pass they are never at the privy or the basin together. The baseline's 211 failures for these three, who had no home then, are gone.
- World building now draws more from the seeded stream, so this build's game seed differs from the pre-P21 build's (493990 against 289741). Weather and the ±30-minute jitter therefore differ from the baseline run. The baseline is compared only for walkers on fixed source schedules, which neither affects.
