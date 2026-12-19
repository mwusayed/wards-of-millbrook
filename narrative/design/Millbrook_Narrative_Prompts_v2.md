# Wards of Millbrook: Narrative Development Prompts

Version 2.0, 3 December 2026. Use with the Story and Quest Bible, the 60-entry JSON catalogue, the supplied base-game documents and the actual current repository. These prompts create reviewable increments. They do not authorize publication.

## Common contract: paste with every phase

You are developing Wards of Millbrook for Mir Waiz Usayed. Preserve every project. Do not delete projects, remove old saves, silently change the save key or publish a build. The current task is the specific phase below. Read the relevant source before editing it. Distinguish existing behavior, document-reported requirements, approved proposals and your own assumptions.

Keep the existing mq0–mq4, regional quest IDs, eight named base side quests, Ember/Censer deliveries, debt rules and endings. The new expansion begins only after the verified base wards and debt conditions are complete. Use mbx_ IDs. Preserve wards-of-millbrook-save-v1 and all existing state through an audited, tested additive migration if new state is required.

The target architecture retains simulation rules, rendering, UI and bot logic in their proper layers. Do not rewrite the generic three.js-to-PlayCanvas bridge to implement a narrative rule. Do not claim the bridge, current engine version, source revision, room anchors or script API is available until you have inspected it.

Use the original Charter of the Living premise and the catalogue as design input. Reference-game summaries are research, not a script to rename and ship. Write original dialogue. No source-game dialogue, cast, proprietary quest text or assets. Do not invent canon family relationships, especially Pip’s unresolved household.

Make every objective actionable and observable. Separate facts, acquired evidence, witness claims, public testimony and player commitments. Previewing a choice has no stateful effect. Required evidence must have an affordable recovery path. Optional chains cannot silently become mandatory. No remote catastrophe advances merely because a journal entry exists. No real-world waiting or browser-tab deadline.

Show each irreversible accusation, disclosure, treatment, donation, policy or ending decision before commitment. A bot pauses there unless an explicit accepted policy covers the exact decision. Fair-play bot runs use legal player actions, while unit fixtures remain clearly labeled as fixtures.

Return concrete output: files or a proposed patch, actual tests run, a short manual verification route, unresolved dependencies and known limits. Do not say “tested” when you only read code. If a required interaction is absent, implement a bounded adapter within this phase or supply a practical alternative and mark the gap. Do not replace completed earlier work merely to follow a preferred style.

## N00: Establish the narrative baseline

Task: inspect the current repository, bridge source, supplied game documents and the new bible. Make no game edits yet. Identify the actual quest definitions, stage predicates, dialogue conditions/effects, save serializer, migrations, NPC registry, schedules, home geometry, inventory transactions, existing bot action interface and ending predicates.

Output a concise baseline report and a machine-readable binding table. For each proposed quest dependency, record the real symbol or an explicit unresolved binding. Include the revision, available build command, current smoke-check outcome and which attached documents describe planned rather than implemented behavior. List exact current IDs for base quests and delivery choices. Identify conflicts between the new proposal and current regional stories.

Acceptance: the report proves how POST is computed without introducing guessed flags. It lists every unavailable source needed for the bridge. It does not claim a published build was inspected unless it was actually opened and exercised. No project or save is deleted.

## N01: Review the original story and continuity

Task: compare the Charter of the Living with current dialogue and lore. Produce a fact ledger with BASE, PROPOSED, APPROVED and IMPLEMENTED-VERIFIED labels. Write a causal outline of the Auditor’s original mandate, incomplete data model, present activation, investigation and four possible governance outcomes.

For each of the 12 main quests, state what the player wants, what can be learned, what changes and how the main path continues without optional content. Check that Ysolde remains a plausible relative, not a retroactively invented founder of everything. Check Tower/Chapel delivery acknowledgment and all existing endings.

Output a revised outline, a contradiction register, a branch-budget table and any specific story questions that genuinely require the owner’s decision. Resolve routine wording and staging yourself. Do not begin a bulk implementation or copy plot chains from the reference games.

Acceptance: each policy has a distinct mechanism, cost, supporter, critic and visible aftermath. The shared charter has visible requirements and main-line fallback work. No policy is presented as the only morally legitimate ending.

## N02: Bind objectives, evidence and dialogue states

Task: design the smallest adapter needed to express the five-entry slice: mbx_m01, mbx_m02, mbx_t01, mbx_t02 and mbx_s01. Reuse the existing QUESTS/stage model where it can represent them. If a data-shape change is necessary, explain exactly why before implementing it within the authorized phase.

Provide explicit objective-completion events, evidence provenance, disclosure decisions, outcome exclusivity, reward receipts, scene reservations and recovery copies. Separate underlying facts from what the player knows. Support legitimate earlier inspections without granting knowledge from region entry alone. Include an old-save migration fixture that preserves debt, inventory, base quests, deliveries and endings.

Output a narrow patch, schema notes, a state-transition table and meaningful tests for duplicate events, interrupted commits, reload and old saves. No global engine rewrite, dependency switch or assumed ink installation.

Acceptance: opening or previewing dialogue is pure. Repeated submissions cannot duplicate rewards. Missing optional evidence defaults to unknown. The original save key remains unchanged.

## N03: Build and play the five-entry slice

Task: implement the five entries named in N02 at verified public anchors. Use modest original dialogue and placeholder props already supported by the renderer. Respect the actual work hours of Tolan, Brannic, Bram, Sera, Dorran and Yara. Use privacy-safe alternatives for M02.

Implement both custody variants in M01, both disclosure variants in M02, the correction choices in T01/T02 and the barter resolution in S01. Preserve the existing bakers quest. Add immediate acknowledgment and one later routine or object consequence per commitment. Price fees against an existing short job and disclose the comparison.

Play manually from a legitimate postgame save. Run the relevant structural tests and a legal bot route if the bot supports the interactions. Record failures and fix them before expanding. Provide a repeatable route to every choice and recovery path.

Acceptance: a zero-crown player can obtain every mandatory fact; an unavailable home interior does not block a quest; privacy refusal is valid; the old save remains readable; the build and smoke checks actually pass.

## N04: Complete Tolan, Lira and the learning structure

Task: implement or fully stage T03/T04 and L01–L04 after the slice is stable. Treat Tolan as the existing clerk, not a newly invented master mage. Lira’s mapping stories test access, uncertainty and privacy using real routes and safe observation controls.

Write each scene with an opening, relevant questions, a clear proposal, a delay option, a commitment preview and aftermath. Avoid lectures. Let the player supply evidence and challenge an assumption. Use existing spells only when the player has them and provide the listed hand-tool equivalent for mandatory demonstrations.

Output the patch, the NPC voice changes checked against current dialogue, route bindings, privacy-sensitive display rules and focused validation. Confirm accessible consent can record a refusal as successfully as agreement.

Acceptance: no quest requires deliberate exhaustion, a dangerous shortcut or public disclosure of a household schedule. Map corrections are dated and reward once.

## N05: Build the care and patrol stories

Task: implement MA01–MA04, YA01–YA04 and RE01–RE04 in separate reviewable batches. Do not expand the medical simulation or offer real-world treatment advice. These are fictional care, consent, privacy, workload and access stories using established game needs and service systems.

For care, support specific consent, anonymized evidence, accessible labels and the right to decline. For patrols, distinguish reserve names from completed shifts, preserve essential gate coverage and account for rest. Keep the existing South Gate main encounter untouched.

Output per-chain objectives, dialogue, schedule reservations, aftercare variants, state changes and actual tests. Include privacy refusal, absent witness, no money, low stamina and muted audio scenarios where relevant.

Acceptance: all three chains can finish without forced treatment, unauthorized disclosure, compulsory unpaid labor or an all-night appointment. A reduced patrol service is described honestly and leaves critical travel possible.

## N06: Build Fenn and the independent village stories

Task: implement FE01–FE04 and the remaining standalones S02–S08. Prioritize warmth and varied scale. A harmless memory, a useful gutter, a shared drying peg and a readable notice are valid outcomes; do not add a hidden murderer to make each story dramatic.

Keep existing coat, well, bakers and other side quests separate. Verify actual NPC homes before using interiors. Pip can contribute an observation at a public board, but no new parentage, adoption or home assignment is permitted. Fenn’s final support is a specific consenting task, not permanent party recruitment.

Output original dialogue, prop/staging changes, completion events, finite rewards and later ordinary-life consequences. Include a continuity matrix for both orders of completion with related base quests.

Acceptance: no quest consumes an unrelated coat, herb, food or base-quest item. Audio-only scenes have text alternatives. The player can decline combat and unnecessary private entry where the design permits it.

## N07: Build the three regional dossiers

Task: implement E01–E04, W01–W04 and CO01–CO04 only after reconciling them with the actual eq, wq and sq story lines. Bind the proposed role labels to verified regional residents; flag any genuine cast gap before adding a new NPC. Keep the total registry correct.

Water, road and coastal stories each need a distinct cause, practical dispute, intervention and settled local result. Define both legitimate choices, their upkeep costs and main-hearing contribution. Provide public routes, non-audio signals and safe inspection anchors. Keep real infrastructure details fictional and bound to the game’s rules.

Output one reviewable region at a time, with a map of actual anchors, dialogue variants, route recovery, a completed dossier and post-M12 dialogue. Do not require a fluid engine, boats, swimming, new crafting tree or permanent weather wait unless those systems actually exist and are separately in scope.

Acceptance: no private access is compulsory; a missed drill does not sink off-screen boats; essential crossings remain available to a penniless player; each regional chain can conclude after the expansion ending without reopening it.

## N08: Implement M03–M09 and optional-content fallbacks

Task: build the central investigation through the public hearing. Preserve existing dungeon bosses and stone choices. M04 and M08 each have two perspective sequences with different firsthand scenes and equivalent critical facts. M06 respects supervised-data versus offline-transcription limits.

M07 accepts a completed regional dossier or offers a visible public-record inquiry. M09 has a viable public-record hearing if every optional companion is unavailable. Missing support for the Living Charter opens a main-line planning task that identifies accountable roles and a budget, not a secret completionist requirement.

Output the patch, a dependency graph, all branch-return states, privacy rules, fallback routes and actual route checks. State precisely which optional consequences survive reconvergence.

Acceptance: one manual or legal bot run reaches M10 from POST with no optional quests completed. Another uses all three dossiers. Both have coherent testimony, with no false claim that the player earned relationships through the fallback.

## N09: Implement informed policy choice and the finale

Task: implement M10–M12. Display each policy’s mechanism, authority, labor cost, appeal route and limitation before commitment. Reviewing a policy is reversible. Activation is an atomic explicit choice that the bot cannot infer from unrelated favors.

Build M11’s finite service-fault sequence and two resolution methods under each policy. Use established combat controls and legal repair interactions. Avoid giving every enemy the base Cinder Wraith’s attack adaptation. Defeat, interruption and retreat return to a clearly explained checkpoint without replaying the hearing.

M12 must show a public board change, one ordinary household/shop consequence, a regional update and a home closing scene. Preserve unfinished optional content and free play. Show a cost as well as a benefit for every policy.

Output policy-specific staging, dialogue, state transactions, ending records and eight scenario results for four policies times two M11 methods. Include repeated confirm, save/reload at commitment, unavailable witness and post-ending side-chain checks.

Acceptance: all policies preserve essential services and base endings. No scene silently restores a cleared debt. No permanent choice is committed merely by inspecting the board.

## N10: Add the four repeatable templates safely

Task: implement K01–K04 through the current contract system where suitable. Each generated job has a stable accepted-instance ID, valid prerequisites, a reachable target, a disclosed fee, bounded materials, a named acknowledgment route and one reward receipt. The four catalogue templates are not 60 extra generated promises.

Separate contract payment from ordinary enemy loot and spawn rules. Do not pay a hazard fee solely for a kill when the supported cause was a broken tool. Do not regenerate identical repairs on the same object immediately. K04 reads the committed policy and cannot reopen the final choice.

Output generator constraints, seeded examples, cooldown and cancellation behavior, economy comparison and actual duplicate-payment checks. Use the existing economy and seed conventions; avoid introducing a new global currency or simulation scheduler without need.

Acceptance: reload, repeated completion, full inventory, closed route, missing reviewer and cancelled-before-material-use cases behave consistently. No unlimited reward loop or saleable evidence copy exists.

## N11: Audit the complete narrative build and hand it over

Task: review the implemented narrative against the approved bible, current source and actual play results. Run the appropriate existing build, save, quest, dialogue and navigation checks. Execute focused manual routes and fair-play bot runs; separate fixture coverage from played coverage.

Review all nine research lenses only as design references. Check source-game originality, base continuity, NPC roles, privacy/consent, visible consequences, old saves, bot commitment guards, post-ending content, accessibility cues and performance relative to the measured baseline. Do not claim every path was played if only representative paths were exercised.

Output a completion matrix for all 60 entries: not started, data only, staged, implemented or verified. For each verified entry, attach the revision and evidence. Provide known defects, unresolved bindings, reproduction steps, a concise player route and the next highest-value fix. Keep all projects and previous deliverables.

Acceptance: the handover clearly states what is playable, what is proposed, which tests ran and which did not. No publication occurs under this prompt. If a publish request comes later, prepare the exact build and reviewable result before requesting any final approval required for that separate action.
