# Narrative package v2: intake digest (read this after any context reset)

Ingested 3 Dec 2026 (Dhaka) from Waiz's uploads. Status of everything below: PROPOSED design input. Nothing in the
game has been changed for it yet. Owner instruction: "keep this ingested and continue" (the Stage A bot work goes on;
the narrative track N00–N11 runs only when started, one phase at a time).

## Files

- Extracted package: `/home/claude/narr/pkg/` (all 10 files match `Package_Manifest_v2.json` sha256).
  - `Millbrook_Story_Quest_Bible_v2.md` (2,303 lines, ~23.6k words; .docx identical to the upload)
  - `Millbrook_Quest_Catalogue_v2.json` / `.csv`: 60 cards, 196 objectives (`schema: millbrook-narrative-proposal-2.0`, "design data, not a runtime schema")
  - `Millbrook_Narrative_Prompts_v2.md`: common contract plus N00–N11 (identical to the separate upload)
  - `validate_narrative_catalogue.py`: structure check only. Re-run 3 Dec: **passed** (60 quests, 196 objectives, 12/24/12/8/4)
  - Research CSVs (40 sources R01–R40, nine-title coverage). The reference games are research only: no source dialogue, cast or plot chains in the game.
- Uploads: `/mnt/user-data/uploads/df7f6835-…Prompts_v2.md`, `3eabd598-…Package_v2.zip`, `34816b0e-…Bible_v2.docx`

## Common contract (paste with every N-phase)

- Preserve every project. Never delete projects or old saves, change the save key silently, or publish. No publication under these prompts.
- Keep mq0–mq4, the regional ids (eq1–6, wq1–5, sq1–5), the 8 base side quests (redink, bakers, herbs, cart, lure, ring, well, coat), the Ember/Censer deliveries, debt rules and endings.
- New content uses `mbx_` ids and starts only at **POST** (wards settled AND debt cleared, from the real predicates).
- Keep save key `wards-of-millbrook-save-v1`. New state only through an audited, tested additive migration. Old saves load with the expansion unstarted; unknown facts default to unknown.
- Keep the layers: narrative rules in sim, staging in render, bot logic in the bot. Never put a narrative rule in the generic three→PlayCanvas bridge.
- Write original dialogue. Don't invent canon kinship. Pip's household stays unresolved: no parentage, adoption or home.
- Objectives must be actionable and observable. Keep facts, evidence, witness claims, public testimony and player commitments apart. Previews are pure. Required evidence needs an affordable recovery path. Optional content never silently becomes mandatory. Nothing advances off-screen because of a journal entry, and there are no real-world clocks.
- Show each irreversible accusation, disclosure, treatment, donation, policy or ending before commitment. **The bot pauses there unless an explicitly accepted policy covers that exact decision.** Fair-play runs use legal actions only; fixtures are labelled as fixtures.
- Deliver files or a patch, tests actually run, a manual route, unresolved dependencies and limits. Never say "tested" after only reading code.

## Expansion: "The Charter of the Living" (proposed)

The wards are settled and the debt is cleared. An old municipal ward protocol, the **Quiet Auditor**, resumes reconciling records. It counts wages, deliveries and signed orders. It misses care, shared meals, informal maintenance, disability, absence and the right to refuse.

- Ledger Echoes replay unresolved instructions. A Copper Counter is one optional combat archetype. Work tokens and a maintenance board use stable ids and add no new currency. The overflow archive is prototyped at a public desk.
- Ysolde left modest annotations. She is not the founder of everything, and the player is not destined.

Four viable policies are chosen only at M10. The choice is atomic and explicit, and the bot can never infer it:

| Policy | How it works | What it costs |
| --- | --- | --- |
| Custodial Register | A technical office decides and hears appeals | Authority can become remote |
| Household Consent | Local consent under a safety floor | Slow across boundaries |
| Separate Circuits | Manual upkeep, decoupled from the Auditor | More inspections, less convenience |
| Living Charter | A rotating board combines all three | Meetings; can fail if nobody does the work |

Each policy needs a supporter, a critic, a cost and a visible aftermath. None may be framed as the only moral ending.

Branch budget: two perspective sequences (M04, M08), one policy commitment (M10) and four endings. M11 is resolved by "protection" or "ordered shutdown", giving eight combinations. M12 shows a board change, a household or shop consequence, a regional update and a home closing scene.

## Gates and order

- **POST** applies to every card.
- After M01: the companion chains (t, l, ma, re, fe, ya) and the standalones s01–s08.
- After M04: the regional chains (e, w, co).
- K01 and K02 after M02, K03 after M03, K04 after M11.
- No optional card may hard-gate the main line. M07 accepts three dossiers or three public-record inquiries; M09 accepts testimony or a public-record hearing.
- **First slice (N02/N03):** mbx_m01, mbx_m02, mbx_t01, mbx_t02, mbx_s01, at existing public anchors.
  - Respect the real work hours of Tolan, Brannic, Bram, Sera, Dorran and Yara.
  - M02 needs a privacy-safe alternative; refusing disclosure opens a dated gate-entry source.
  - S01 stays separate from `bakers`.
  - A zero-crown player can obtain every mandatory fact.

## Auto Play policy in the bible (ties into Stage A, P04–P07)

- **Observe**: travel, inspect, survive, gather reversible evidence.
- **Human choice**: pause before an irreversible accusation, donation, treatment, allegiance, public disclosure or ending.
- A user-approved Story policy may automate specifically listed choices, with a visible record. Side Stories may not infer a civic policy from a low-stakes favour.
- All 60 cards say: "Observe; pause for the stated commitment unless an explicit accepted policy covers it."

Plan: give the bot a generic **commitment guard** (a list of protected decision ids or patterns plus the accepted policy) during Stage A, so the mbx_ decisions plug into it later. Today the protected base choices are the Ember/Censer delivery and pay-all (D08).

## Bindings checked so far (3 Dec, by grep only)

- Every named cast member is in `src/render/npcs.ts`:
  - Tolan (Aldric's clerk), Brannic (keeper of the town ledger), Dorran Kade (blacksmith), Yara Fen (herbalist)
  - Lira Voss (scholar of the Spire), Maren Soloway (priestess of the Quiet Flame), Captain Ilsa Renn of the Watch
  - Bram Thatch (baker), Sera Vint (store owner), Fenn Marlow (hunter), Tomlin Wren (innkeeper of the Gilded Tankard)
  - Widow Cael, Sergeant Vole (South Gate), Old Petch, Pip, Aldric Voss (Town Mage)
- The bible says "six-shot revolver, staff". The game has both carbine and revolver (`balance.ts`), and the Stage A bot uses the carbine. Bind to the real FirearmId list.
- Regional "spokesperson/role" labels are unbound. N07 must map them to verified eq/wq/sq residents (22 East, 16 West, 12 South).
- Lira and Aldric share the surname Voss. Do not assert kinship (no canon invention).

## N-phase map (from the prompts file)

| Phase | Scope |
| --- | --- |
| N00 | Baseline report plus a machine-readable binding table: quests, stage predicates, dialogue conditions and effects, serializer and migrations, NPC registry, schedules, homes, inventory transactions, bot interface, ending predicates, how POST is computed. No edits. |
| N01 | Fact ledger (BASE / PROPOSED / APPROVED / IMPLEMENTED-VERIFIED), causal outline, contradiction register, branch budget, owner questions. |
| N02 | Smallest adapter for the five-entry slice. Pure previews, one reward receipt, unknown defaults, an old-save fixture, same save key. |
| N03 | Build and play the slice, with manual and legal bot routes. |
| N04 | Tolan t03–t04 and Lira l01–l04. |
| N05 | Maren, Yara and Renn chains, in batches. |
| N06 | Fenn and s02–s08. |
| N07 | Regional dossiers, one region at a time. |
| N08 | M03–M09 with fallbacks. |
| N09 | M10–M12: 4 policies × 2 methods = 8 scenarios. |
| N10 | K01–K04 templates. |
| N11 | Audit, a 60-entry completion matrix, handover. |

## Card index (id · prerequisites · cast)

| Group | Cards |
| --- | --- |
| Main | m01 POST · Tolan, Brannic / m02 m01 · Brannic, Dorran, Yara / m03 m02 · Lira, Tolan / m04 m03 · Maren, Renn, water spokesperson / m05 m04 · Lira / m06 m05 · Aldric, Brannic, Tolan / m07 m06 · Brannic, regional roles / m08 m07 · Renn, Maren, Lira / m09 m08 · Brannic, Aldric, Maren, Renn / m10 m09 · Aldric, Maren, Renn, Brannic / m11 m10 · Lira, Tolan, Renn / m12 m11 · Tolan, Bram, Sera |
| Tolan | t01 m01 · Brannic / t02 t01 · Sera / t03 · Yara / t04 · Brannic |
| Lira | l01 m01 · Fenn / l02 · Dorran / l03 · Maren / l04 · Fenn, Renn |
| Maren | ma01 m01 · Yara / ma02 · Tomlin / ma03 · Sera / ma04 · Yara |
| Renn | re01 m01 · Vole / re02 · Fenn / re03 · Maren / re04 · Vole |
| Fenn | fe01 m01 · Bram / fe02 / fe03 · Brannic / fe04 · Renn |
| Yara | ya01 m01 · Maren / ya02 · Sera / ya03 · Maren / ya04 · Maren |
| Regional (each after m04) | e01–e04 East water; w01–w04 West road; co01–co04 coast bell |
| Standalones (after m01) | s01 Bram, Brannic · s02 Widow Cael, Tomlin · s03 Tomlin, Old Petch · s04 Sera, Dorran · s05 Tolan · s06 Dorran, Yara · s07 Tomlin · s08 Old Petch, Pip, Tolan |
| Templates | k01 m02 · Brannic / k02 m02 / k03 m03 · Fenn / k04 m11 |

## Cross-checks found during P08 (Stage B audit, 4 Dec)
- Bible mbx_re04 calls Captain Renn "he"; the game source names her "Captain Ilsa Renn" and dialogue elsewhere treats Renn as a woman. Resolve before writing any Renn line (N-track pronoun check).
- Bible places that depend on Stage B geometry: "inn loft" (Tolan scene, recovery = public desk), "Barracks public desk" (mbx_re04), "public sleeping shelter" (mbx_ma02), "Bakery public counter" (Six-Crown Loaf; no such counter exists: Bram trades at the market stall `market`, and the bakery is a closed shell). The P08 data plan (playcanvas/audit/p08/data-plan.json) proposes the barracks and the Tankard rooms; the bible's own recovery notes say no narrative step may require the bakery interior.
- mbx_ma02 assumes "normal inn service hours"; in code every counter (bar, inn_bar, inn_bar_w, inn_bar_s) serves at any hour (guide D17 still open).
