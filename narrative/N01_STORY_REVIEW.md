# N01: Story and continuity review for "The Charter of the Living"

Phase N01. This compares the proposed expansion (`design/`) with the game's real text (`src/sim/story.ts`, `src/sim/dialogue.ts`, `src/render/npcs*.ts`). No game file is edited in this phase.

**Labels:**
- **BASE:** in the game now.
- **PROPOSED:** design input, not yet approved for the story.
- **APPROVED:** the owner said so.
- **IMPLEMENTED-VERIFIED:** built and checked by a test that ran.

The owner's instruction of 19 Dec 2026 ("continue … the N packs") approves building the track phase by phase. It does not approve individual story facts, so those stay PROPOSED until they are played.

## 1. Fact ledger

| # | Fact | Label | Source |
|---|---|---|---|
| F1 | The player inherits Aunt Ysolde's stone house with a 300-crown debt to Aldric Voss, the Town Mage; instalments are 60 a week; two missed instalments cost the house | BASE | `balance.ts INSTALMENT`, `ending()` "debt" |
| F2 | Ysolde is the player's late aunt. Aldric half-mentions her ("Ysolde would have… no.") | BASE | `aldricVerdict` hedge speech |
| F3 | Tolan is Aldric's clerk at the Counting House counter (`clerk`, 07:00–07:00 next day) | BASE | `npcs.ts` |
| F4 | Brannic keeps the town ledger at `ledger_desk` (08:00–17:00) | BASE | `npcs.ts` |
| F5 | The Red Ink audit: Tolan skimmed the aunt's repayments. Outcome 1: a bribe (Tolan stays). Outcome 2: the Watch takes Tolan in. Outcome 3: Aldric dismisses him and Lira keeps the book. Tolan is absent from the world when `audit >= 2` | BASE | `resolveAudit`, `tolanGone`, `presentNow` |
| F6 | Two ward-stones: the Patriarch's Ember (Old Mill) and the Acolyte's Censer (Sunken Chapel). Each goes to the Tower, to the Chapel or into the player's staff | BASE | `decideStone`, `STONE` |
| F7 | South Gate (mq4): Captain Ilsa Renn holds the gate. Aldric's verdict follows from the stones: `tower` (both to the Tower: the debt is torn out), `warden` (both to the Chapel: 100 relief), `hedge` (both kept: 0 relief), `mixed` (60 relief) | BASE | `aldricVerdict` |
| F8 | Regional stories: Eastern Reach eq1–eq6 (seam fate), Westmarch wq1–wq5 (Crown of Orm), coast sq1–sq5 | BASE | `QUESTS` |
| F9 | Renn is a woman ("Captain Ilsa Renn") | BASE | `npcs.ts` |
| F10 | Lira Voss and Aldric Voss share a surname; no kinship is stated | BASE | `npcs.ts` |
| F11 | A municipal ward protocol, the Quiet Auditor, resumes a reconciliation cycle after the wards settle | PROPOSED | bible §5 |
| F12 | Its data model counts wages, deliveries and signed work orders, but not care, shared meals, informal maintenance, disability, absence or refusal | PROPOSED | bible §5 |
| F13 | Ledger Echoes replay unresolved instructions; the Copper Counter is a damaged ward device; work tokens and a maintenance board are evidence and UI | PROPOSED | bible §5 |
| F14 | Ysolde annotated maintenance records. She is useful but incomplete, not the network's founder | PROPOSED, consistent with F2 | bible §5 |
| F15 | Four policies: Custodial Register, Household Consent, Separate Circuits, Living Charter | PROPOSED | bible §5 |
| F16 | Proceed with the N track, one phase at a time, pushed to GitHub, never published | APPROVED (owner, 19 Dec 2026) | owner message |

## 2. Causal outline (original; no reference-game plot)

1. **Mandate (long ago).** The valley's founders tied the wards to a reconciliation protocol. Its job was to notice repairs that were promised and never done, so the people who kept the wards were never left unpaid.
2. **Incomplete model.** It was taught to recognise work only in the forms the founders used: wage sheets, tool checkouts, signed orders. Care, shared meals, a neighbour holding a ladder and the right to refuse were never forms, so to the protocol they never happened.
3. **Dormancy.** While the wards were failing (the base game), the protocol could not complete a cycle. It ran in fragments: an old receipt here, a repeated bell there.
4. **Present activation.** The player settles the wards (mq4: the Ember and Censer delivered, the gate held) and the house debt is cleared. The protocol finds a balanced valley for the first time in decades and resumes its full cycle. It starts reconciling everything it can see. It cannot see most of what keeps Millbrook alive.
5. **Investigation.**
   - The first symptoms are harmless replays: a receipt by the hearth (M01), a repeated work bell (M02).
   - They lead to a service stone with obsolete household references (M03).
   - A water diversion follows an outdated priority list (M04–M05).
   - The protocol's mandate is found in the archive (M06).
   - Regional evidence shows three different ways people keep protection working (M07).
   - Two controlled trials test who should authorise repairs (M08).
   - A public hearing separates facts from private reasons (M09).
6. **Governance outcome.** The town chooses how future repairs are authorised (M10). The obsolete coercive instruction is isolated, by combat or by an ordered shutdown (M11). A week of ordinary life shows the costs and benefits (M12).

### The four outcomes

| Policy | Mechanism | Who gains authority | Labour cost | Appeal route | Supporter (why) | Critic (why) | Visible aftermath |
|---|---|---|---|---|---|---|---|
| **Custodial Register** | A technical office reviews and authorises every repair and publishes its decisions | A register keeper at the Counting House | One paid keeper; residents must file challenges | A written appeal to the keeper, answered within a week | **Aldric**: one accountable office, fast coordination | **Maren**: care that never reaches the office stays invisible | A register window at the Counting House, with dated decisions pinned beside it |
| **Household Consent** | Each household or block consents to ward work at its own door, under a shared safety floor | Households, within the floor | Meetings at every boundary; slow across them | A neighbour mediator, with the floor as backstop | **Maren**: privacy and local knowledge | **Renn**: a patrol crossing four boundaries waits on four answers | Consent cards on doors; repairs pause at block edges |
| **Separate Circuits** | Essential services are cut off from the Auditor and kept by hand on a posted schedule | The posted schedule and whoever signs it | Regular manual inspections; less convenience | A complaint to the schedule's signer | **Renn**: no automated order can coerce a person again | **Brannic**: the inspections cost more than the fault ever did | Hand-lit lamps; an inspection rota on the board; a manual valve wheel at the well |
| **Living Charter** | A rotating board combines technical review, consent and paid maintenance | A board of three, changed each season | The most meetings; can fail if nobody serves | A hearing at the next board night | **Brannic**: several kinds of evidence correct one another | **Aldric**: a committee is not a craft, and meetings eat repair days | A board roster on the notice board; meeting nights at the Tankard |

Every policy keeps a safety floor, a complaint channel and an accountable maintainer (M10). None is "the true ending":
- the confirmation screen lists a cost for each in the same form;
- the ending records costs as well as achievements;
- companion approval varies by concern, and nobody loses essential safety for disagreeing.

The expansion's title, *The Charter of the Living*, names the shared charter that every policy writes. It does not name the fourth policy's board. In UI text the fourth option is called "Living Charter board", so the title never reads as a vote for it (see C11).

**Shared charter requirements** (shown on the M09/M10 evidence board):
- a named maintainer;
- a complaint channel;
- a budget line;
- the safety floor, which keeps drinking water, gate crossings and the clinic always available.

If the player lacks support for the Living Charter board, M09 opens a **main-line planning task**: name three accountable roles and a budget from the public records. It is a short visible objective, not a completionist gate.

## 3. The twelve main quests

| Quest | What the player wants | What can be learned | What changes | How the main path continues without optional content |
|---|---|---|---|---|
| M01 A Receipt for Warmth | To know why a receipt appeared by the cold hearth | It is a replay of an old instruction, not a new debt | The hearth warms. The receipt is kept at home with a copy submitted, or put in public custody | Tolan (or the clerk role, C1) issues a dated duplicate if the receipt is lost |
| M02 The Unpaid Hour | To stop the work bell repeating a "missing" hour | The hour was spent helping an injured worker | A correction is published or sealed; the bell stops | Refusing disclosure opens the dated gate-entry source (Vole at the South Gate) |
| M03 The Stone That Kept Receipts | To understand why a service stone assigns work to a vanished household | Billing units are out of date | The notation is kept or cross-referenced; the device reports errors instead of assigning them | If Lira is unavailable, her public diagram and the clerk give a slower demonstration |
| M04 Where the Water Waits | To end a water shortage fairly | Two real claims share one flow | A temporary allocation and the first perspective (upstream or crossing) | Declining leaves a marked holding arrangement; nobody dies off-screen |
| M05 The Measure of a Promise | To find the obstruction | A reassigned crew's missing inspection was read as a household default | A manual bypass, or isolation with a longer route | A non-timed accessible mode for the controls; a failed attempt resets at a checkpoint |
| M06 The Quiet Auditor | To learn what the protocol is | Its mandate and blind spots | A supervised public-data session, or offline transcription | The main line supplies a documented care-work example |
| M07 Three Kinds of Work | To gather evidence beyond the town | Three ways of keeping protection working | Three dossiers: regional testimony or a public-record inquiry | Each dossier has an explicit public-record inquiry objective |
| M08 Borrowed Authority | To see who should authorise repairs | Central speed against local context | Which perspective speaks first at the hearing | The unaccompanied trial stays legible; an interrupted one restarts next workday |
| M09 A Public Accounting | To bring the findings to the town | The difference between fact, private reason and policy | Which testimony is public; an anonymised finding is always possible | Designated speakers and public records if no companion attends |
| M10 The Rules We Can Keep | To choose how repairs are governed | Each policy's duties and budget | One policy id, recorded atomically | Revisable until confirmed; the planning task fills missing support |
| M11 A System Learns to Stop | To isolate the coercive instruction | That the threat is the bad rule, not a person | Service faults resolved per policy; the projection contained or shut down | Defeat or retreat returns to a service checkpoint; the hearing is not replayed |
| M12 The Last Ordinary Morning | To see what changed | Costs and benefits in daily life | The board, a household or shop, a regional follow-up, home | The letter version on the board if an anchor is unavailable |

### Base continuity checks

- **Ysolde (C9).** She stays the aunt with practical annotations in old maintenance records. One trace sits in her house (the M01 receipt shows her handwriting in a margin). She is not the network's founder and not a hidden cause.
- **Tower/Chapel delivery acknowledgment.** The expansion reads the real `s.story.ember`, `s.story.censer` and `aldricVerdict(s).id`:
  - **M06:** Aldric's account of "what the settlement changed technically" has four variants:
    - `tower`: both stones in the Spire vault;
    - `warden`: both in the Chapel brazier;
    - `hedge`: both in the player's staff, which the protocol logs as unregistered ward equipment, an observation that never becomes a penalty;
    - `mixed`.
  - **M09:** Maren acknowledges a Chapel delivery.
- **Existing endings.** All five base endings stay as they are:
  - `debt`, `house`, `tower`, `warden`, `hedge` and `mixed` (the ending ids);
  - their titles: The Tower's Hand, Warden of Millbrook, Hedge-Mage Ascendant, The Honest Ledger and Free and Clear.

  The expansion begins only in free play after the won screen (`s.story.freePlay`, POST). It never changes `ending()`. Its own conclusion is recorded separately as an `mbx` ending record (N09).
- **Audit outcome.** All audit outcomes stay valid:
  - **audit 1:** Tolan stayed after the bribe. The expansion may let Tolan mention it, privately, never publicly.
  - **audits 2 and 3:** C1 applies.

## 4. Contradiction register

| # | Contradiction | Decision | By |
|---|---|---|---|
| C1 | Tolan is absent post-game after `audit` 2 or 3, but is cast in m01, m03, m06, m11, m12, t01–t04, s05 and s08 | Bind a **clerk role**. It is Tolan if present; otherwise Lira for audit 3 (she keeps the book) or Brannic for audit 2 (he keeps your papers). The four-card Tolan chain is Tolan's own story, so it is **unavailable** without him and is shown as "not offered" in the completion matrix. s05 and s08 bind to the clerk role. | Default applied; owner question O1 |
| C2 | "Quiet Auditor" against the base "audit" | UI text never calls the protocol "the audit" | Routine |
| C3 | The bible's re04 says "he" for Renn | She/her | Routine |
| C4 | The Voss surname | No kinship asserted anywhere | Routine |
| C5 | 25 regional role labels | N07 binds them to verified residents | N07 |
| C6 | No bakery public counter | The `market` stall, 06:00–20:00 | Routine |
| C7 | Inn counters serve at any hour | Scenes use Tomlin's own window, not the counter | Routine |
| C8 | The bible's weapon list | Bind to the real firearms (revolver and carbine) and the staff | Routine |
| C9 | Ysolde's role | A relative with notes, not the founder | Routine |
| C10 | The hedge verdict gives no relief | Not a conflict: POST still needs `debtCleared` | n/a |
| C11 | The expansion title echoes the fourth policy's name | The display name is "Living Charter board". The title refers to the charter every policy writes | Routine |
| C12 | M06's "what the base settlement changed" depends on the verdict | Four variants, keyed to `aldricVerdict(s).id` | Routine |
| C13 | Aldric is present only after `gateHeld` | Always true at POST (mq4 is done) | n/a |
| C14 | Post-game "won" screen | The expansion's first receipt appears only after the player chooses to continue (`freePlay`), on the next morning, so it never competes with the ending slides | Routine |

## 5. Branch budget

| Point | Branches | Kind | Reconverges at | What survives reconvergence |
|---|---|---|---|---|
| M04 | 2 perspectives (upstream with water users / at the crossing with the patrol) | Firsthand scenes | M06 | Who remembers the burden; first speaker in M05 |
| M08 | 2 trials (central crew / local group) | Firsthand scenes | M09 | First speaker at the hearing |
| M10 | 4 policies | One atomic commitment | Never (recorded) | Everything after: dialogue, the board, regional follow-ups |
| M11 | 2 methods (contain by combat / ordered shutdown) | Method | M12 | Damaged fixtures to repair (combat) or a longer service gap (shutdown) |
| Endings | 4 × 2 = **8** | Combinations | — | An ending record: policy, method, costs |
| M12 close | 3 tones (private talk / public meal / quiet evening) | Tone only | — | Final tone; the policy is untouched |
| Card decisions | 1 binary choice per companion, regional or standalone card | Local | The card's own aftermath | One later routine or object consequence each |

## 6. Questions for the owner (genuine)

- **O1: Who stands in for Tolan after the Red Ink audit removed him?**
  - **Applied default:** Lira (audit 3) or Brannic (audit 2) take his public desk duties. Tolan's own four-card chain is not offered.
  - **Alternative:** Tolan returns post-game as a private copyist at the inn, so his chain stays available in every save. That would be new canon about what happened after the Watch or the dismissal.
- **O2: Should the expansion start by itself?** The default is a receipt by the hearth on the first morning of free play after POST. The alternative is a letter on the notice board, which is less intrusive. (Routine, but the owner may prefer the board.)

Everything else above was routine and is resolved here. No bulk implementation was started in this phase.
