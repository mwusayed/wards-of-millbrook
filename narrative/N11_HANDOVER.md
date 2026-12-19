# N11 — Narrative audit and handover: The Charter of the Living

Branch `playcanvas-port`, revision after `d1587c7`.

- **Nothing here is published.** The public build is still 0.9.9 (build 804814), and it contains none of this content.
- **Preserved.** The save key `wards-of-millbrook-save-v1`, every earlier deliverable, and the base game: mq0–mq4, the 8 base side quests, the Ember and Censer deliveries, the debt, the endings.

## What is playable

All 60 catalogue entries are in the game from POST (the true ending, in free play).

- **Main line.** M01→M12 plays from POST with no optional quest. It ends in a permanent policy choice, a finale fight or an ordered shutdown, and a closing scene. Free play continues afterwards.
- **Side content.** Companion, care, patrol and village stories, three regional dossiers (Ashford, Fernhollow, Gullhaven) and four repeatable public-work templates.
- **Switch.** `CHARTER.enabled` turns the expansion on in this branch.

## Which tests ran (this revision)

| Check | Result |
|---|---|
| `npx tsc --noEmit`, `tsconfig.check.json` | clean |
| `npm run test:charter` (15 files) | 133 passed |
| `test:sim` | 111 passed |
| `test:routine` / `test:enemies` / `test:qol` / `test:regions` | 14 / 19 / 14 / 15 passed |
| `tests/urgency.test.ts`, `playcanvas/tests/loader.cjs` | passed, 6/6 |
| Browser routes A, B, C, L, M, Y, R, F, V, W, E, X, K | 481/481 |
| Browser route Q (POST → M12 → K01, K03, K04) | 128/128 |

**What did not run, or was only covered by fixtures:**

- **No single all-regions run.** No browser run plays every regional quest and then the hearing. The all-three-dossier hearing is covered by a node test using labelled fixtures.
- **K02 delivery** has node tests only, not a browser run.
- **Only one K03 variant was played in the browser.** The seed gave the broken tool; the wolf variant is covered in node tests.
- **N09's unavailable-witness case** uses the N08 fallback and was not re-run.
- **No fair-play bot run** was made over the charter content. The bot commitment guard (it never presses a `commit` option) is covered by `tests/charter_bot.test.ts`.
- **Blocked:** P19 (GPU timing) and the player study. Neither can run in this workspace.
- **Health top-ups in the browser.** Routes top up the tester's needs and health (labelled) so time-skips and the Vale's ordinary hounds don't end a run. This means combat survival without those top-ups is not tested.

## Completion matrix (60 entries)

"Browser" means the entry's id appears in a browser route in `playcanvas/tests/charter.cjs` and its node tests pass. The evidence for each entry is in its pack document (N03–N10) and the commits listed below.

| Id | Kind | Title | Status |
|---|---|---|---|
| mbx_m01 | Main | A Receipt for Warmth | verified (browser+node) |
| mbx_m02 | Main | The Unpaid Hour | verified (browser+node) |
| mbx_m03 | Main | The Stone That Kept Receipts | verified (browser+node) |
| mbx_m04 | Main | Where the Water Waits | verified (browser+node) |
| mbx_m05 | Main | The Measure of a Promise | verified (browser+node) |
| mbx_m06 | Main | The Quiet Auditor | verified (browser+node) |
| mbx_m07 | Main | Three Kinds of Work | verified (browser+node) |
| mbx_m08 | Main | Borrowed Authority | verified (browser+node) |
| mbx_m09 | Main | A Public Accounting | verified (browser+node) |
| mbx_m10 | Main | The Rules We Can Keep | verified (browser+node) |
| mbx_m11 | Main | A System Learns to Stop | verified (browser+node) |
| mbx_m12 | Main | The Last Ordinary Morning | verified (browser+node) |
| mbx_t01 | Companion | The Correct Copy | verified (browser+node) |
| mbx_t02 | Companion | An Error in Someone’s Favor | verified (browser+node) |
| mbx_t03 | Companion | A Signature Without a Hand | verified (browser+node) |
| mbx_t04 | Companion | What the Ledger Owes | verified (browser+node) |
| mbx_l01 | Companion | Three Measures of a Field | verified (browser+node) |
| mbx_l02 | Companion | The Patient Instrument | verified (browser+node) |
| mbx_l03 | Companion | A Better Omission | verified (browser+node) |
| mbx_l04 | Companion | The Map with Room to Change | verified (browser+node) |
| mbx_ma01 | Companion | The Quiet Room | verified (browser+node) |
| mbx_ma02 | Companion | The Bell and the Bed | verified (browser+node) |
| mbx_ma03 | Companion | A Gift with Conditions | verified (browser+node) |
| mbx_ma04 | Companion | The Door Left Open | verified (browser+node) |
| mbx_re01 | Companion | Names on the Roster | verified (browser+node) |
| mbx_re02 | Companion | The Empty Watch | verified (browser+node) |
| mbx_re03 | Companion | A Gate for Someone Else | verified (browser+node) |
| mbx_re04 | Companion | The Order to Rest | verified (browser+node) |
| mbx_fe01 | Companion | The Supper Nobody Counted | verified (browser+node) |
| mbx_fe02 | Companion | Tracks Around the Trap | verified (browser+node) |
| mbx_fe03 | Companion | A Favor with a Price | verified (browser+node) |
| mbx_fe04 | Companion | The Hunt He Declined | verified (browser+node) |
| mbx_ya01 | Companion | A Remedy and a Rumor | verified (browser+node) |
| mbx_ya02 | Companion | The Drying Rack | verified (browser+node) |
| mbx_ya03 | Companion | The Name on the Label | verified (browser+node) |
| mbx_ya04 | Companion | What the Garden Cannot Give | verified (browser+node) |
| mbx_e01 | Regional | The Upstream Mark | verified (browser+node) |
| mbx_e02 | Regional | A Channel for Two | verified (browser+node) |
| mbx_e03 | Regional | The Share Nobody Drank | verified (browser+node) |
| mbx_e04 | Regional | When the Water Returns | verified (browser+node) |
| mbx_w01 | Regional | A Road Worn Crooked | verified (browser+node) |
| mbx_w02 | Regional | The Cart Left Standing | verified (browser+node) |
| mbx_w03 | Regional | What Holds the Bridge | verified (browser+node) |
| mbx_w04 | Regional | The First Paid Crossing | verified (browser+node) |
| mbx_co01 | Regional | A Warning on a Clear Day | verified (browser+node) |
| mbx_co02 | Regional | The Keeper’s Other Shift | verified (browser+node) |
| mbx_co03 | Regional | The Light Facing Inland | verified (browser+node) |
| mbx_co04 | Regional | When the Bell Is Answered | verified (browser+node) |
| mbx_s01 | Standalone | The Six-Crown Loaf | verified (browser+node) |
| mbx_s02 | Standalone | The Chair at Supper | verified (browser+node) |
| mbx_s03 | Standalone | The Song with a Missing Verse | verified (browser+node) |
| mbx_s04 | Standalone | A Window for the Rain | verified (browser+node) |
| mbx_s05 | Standalone | The Parcel That Could Wait | verified (browser+node) |
| mbx_s06 | Standalone | The Well’s Second Bucket | verified (browser+node) |
| mbx_s07 | Standalone | The Coat on the Peg | verified (browser+node) |
| mbx_s08 | Standalone | A Place on the Noticeboard | verified (browser+node) |
| mbx_k01 | Repeatable template | A Work Order with a Witness | verified (browser+node) |
| mbx_k02 | Repeatable template | Carry What the Road Allows | verified (node) |
| mbx_k03 | Repeatable template | A Threat Worth Naming | verified (browser+node) |
| mbx_k04 | Repeatable template | The Next Inspection | verified (browser+node) |

**Commits:**

- `854b09c`, `f76824f`: N05 A and B
- `9bba404`: N05 C
- `84ed6fa`, `2bce7cc`, `9958282`: N06
- `906197f`, `5930ac8`, `e161697`: N07
- `c01323c`, `d1a9c02`, `55c76a7`: N08
- `d1587c7`: N09 and N10
- Earlier N00–N04 work is in the branch history and in `narrative/N00`–`N04`.

## Audit against the bible and the contract

- **Originality.** All dialogue is original. No source-game text or invented canon kinship is used. New ids are `mbx_` only.
- **Base continuity.**
  - Route Q checks that the Ember, Censer, mq1, the ending, debt 0 and `debtCleared` are unchanged.
  - The node tests check this for all eight policy and method pairs.
- **NPC roles.** Every speaking NPC has HOURS that match their source stops, enforced by `tests/charter.test.ts`. Cael's hours are never shown exactly.
- **Privacy and consent.**
  - The L03 zones are coarse. Anonymised findings are the default at the hearing.
  - No job asks for private data.
- **Visible consequences.** Each decision shows its later consequence once, from the next morning. M12 shows a board change, a shop, the regions, and home.
- **Old saves.** The same save key is used. A real post-game save (route A) opens with Continue. Reloads at every commit are tested.
- **Bot guards.** `commit` options are never pressed by autoplay. Previews are pure.
- **Accessibility cues.**
  - The no-sound rule: no objective relies on hearing.
  - Low stamina: the lookout and the wicket need no climb.
  - Every final choice is labelled "(final)" and shown before it is committed.
- **Post-ending content.** Side chains finished after M12 are acknowledged once. K01–K04 keep running in free play.
- **Performance.** No new per-frame systems beyond two small spawn ticks (the projection and K03), each a filter over the enemy list. Performance was not measured against the P-pack baseline in this pack.

## Known defects and unresolved bindings

1. **HUD debt line (owner decision).** After the debt is cleared, the HUD still reads "60 more due by end of day N". The original game on `main` does the same, so the port keeps it.
2. **K02 route choice.** The catalogue asks for a fast exposed route and a longer safe one. Each road has one route, so the choice is not offered.
3. **E03 household.** The new household exists as a letter on the board, not as a new NPC (a cast gap).
4. **W03 "bridge".** Bound to Fernhollow's marsh boardwalk. M05 has an untimed sluice only.
5. **North work yard.** It sits in hound country: a player taking K03 at low health can be killed by ordinary Vale spawns. This is intended as wilderness work, but should be reviewed for tone.
6. **Status heuristic.** The matrix's "browser" status comes from an id search, not a per-entry trace.

## Reproducing

```
node playcanvas/build.mjs
npm run test:charter
ROUTES=Q SHOTS=1 node playcanvas/tests/charter.cjs playcanvas/audit/n11   # POST → M12 → public work
ROUTES=A,B,C,L,M,Y,R,F,V,W,E,X,K SHOTS=0 node playcanvas/tests/charter.cjs /tmp/all
```

## A short player route

1. Load a post-ending save (free play), then read the folded receipt at home.
2. Talk to Tolan at the counter, then take the hour question to Brannic (M01–M02).
3. Follow the main line on the journal (M03–M09): the service stone, the sluice, the archive, the three dossiers, the hearing.
4. Choose and activate a policy with Brannic (M10).
5. Isolate the clause at the junction, west of the square (M11).
6. The next morning, see what changed; end the evening at home (M12).
7. Afterwards: Brannic and Fenn offer public work.

## Next highest-value fix

A single browser run that plays all three regional dossiers and then the hearing, with no fixtures, plus a fair-play bot pass over M01–M12. That would move the last fixture-only acceptance item to played coverage.

Publishing charter content is a separate decision. It would need the exact build prepared and reviewed first, and the owner's approval.
