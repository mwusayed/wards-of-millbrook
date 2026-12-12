# P23: Daily life on the southern coast

Branch `playcanvas-port`. Evidence: `/home/claude/evidence/p23/`. Built on P21's shared engine; nothing coast-specific was added to it.

## 1. Roster (source: `src/render/npcs_south.ts`)

12 residents, as documented: Bree, Jowan, Trewin, Marrow, Morwenna, Nan, Tegen, Elowen, Jago, Pasco, Lowdy, Treloar.

Coast quests and the residents they name (stage indices checked against `story.ts`): sq1 (dorran; bree stage 3), sq2 (trewin 0, bree 7), sq3 (jowan), sq4 (elowen), sq5 (trewin).

## 2. Where the source puts each resident at 02:00

| Resident | Source 02:00 stop | Building | Household |
|---|---|---|---|
| bree, lowdy | (61, 326.6), (59, 326.2) sit | Cottage 58…64 × 322…328 (inside) | **hh_calloway** (no relationship written) |
| jago | (71, 322.6) sit | Cottage 68…74 × 320…326 (inside) | **hh_vosper** |
| morwenna | (101, 325.6) sit | Cottage 98…104 × 322…328 (inside) | **hh_kitto** |
| marrow, pasco | (111, 327.6), (111, 328.2) sit | Cottage 108…114 × 324…330 (inside) | **hh_marrow** (no relationship written) |
| nan, tegen | (129, 331.6), (129, 331.2) sit | Cottage 126…132 × 328…334 (inside) | **hh_polgreen** (no relationship written) |
| trewin | (144, 377.8) sit | Keeper's cottage (inside) | owner decision D23-2 |
| jowan, treloar | inside The Anchor and Gull | the inn | owner decision D23-1 |
| elowen | (46.4, 331.4) kneel 16–30 | Sea chapel | owner decision D23-1 |

## 3. Owner decisions

- **D23-1:** Jowan (the keeper), Treloar and Sister Elowen are in public rooms at night: the inn and the sea chapel. This is the same question as D21-1 and D21-2. There is a rental bed at the Anchor and Gull too, so no permanent bed is put there.
- **D23-2:** the Keeper's cottage is already furnished by the source. The table Trewin sits at by night stands where the kit's bed goes.

The prompt also mentions a river-edge wash spot. None is used: every coast home washes at its own basin indoors.

## 4. What was built

Five existing cottages kept exactly as `south.ts` builds them and furnished. Three hold pairs who share them at night in the source. All are on one floor, `south-gullhaven` (x −24…156, z 300…392), which takes in Lowdy's mussel beds 70 m west of the quay and the lighthouse. Routines are in `SOUTH_ROUTINES`. The source keeps several of these residents out until 22:00–23:00, and Lowdy walks 50 minutes each way to the mussel beds, so their nights are short, as their source days are long.

## 5. Results

(filled in from the browser week below)

## 6. Coverage of the documented 67

The documented 67 are definitions (`NPCS` holds 67), by file: the town 17, the East 22, the West 16, the South 12.
- **Garth** is defined in the West's file but guards Millbrook's West Gate. P12 counts him among Millbrook's 18 walkers.
- **Gorse Smeath** has two definitions, before and after wq3.

That is **66 people**. With a home and a daily life now:

| Region | Residents | Who |
|---|---|---|
| Millbrook | 10 | P10–P12 |
| East | 8 | Hobb, Nell, Ulric, Garrow, Ilse, Corwin, Sela, Kit |
| West | 3 | Marra, Ebba, Tobin |
| South | 8 | Bree, Lowdy, Jago, Morwenna, Marrow, Pasco, Nan, Tegen |
| **Total** | **29** | |

The other 37 people keep their source schedules pending owner decisions O1–O3, D21-1…5, D22-1…4 and D23-1…2. Each of them is named in one of those decisions.
