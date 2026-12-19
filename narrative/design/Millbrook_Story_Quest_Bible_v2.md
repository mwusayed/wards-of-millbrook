# Wards of Millbrook: Story and Quest Bible

## Research, original expansion stories and implementation prompts

Version 2.0. Prepared for Mir Waiz Usayed, 3 December 2026. Full spoilers for the reference games. Proposed expansion title: The Charter of the Living.

This document studies nine games: Hogwarts Legacy; The Witcher 1, 2 and 3; and Shin Megami Tensei I, II, III, IV and V. Each receives a concise main-story breakdown, an account of important branches, and selected side-story examples. The Millbrook material is newly written around Millbrook's own characters, survival systems, debt and wards. Reference plots are summarized for analysis; the expansion's characters, causes, conflicts and resolutions follow its own premise.

The coverage is broad, not an encyclopedic retelling of every quest in nine games. Optional examples are curated, with indexes for deeper reading. Early SMT games do not divide content into modern journal categories, so optional dungeons, interwoven local stories and route content are labeled separately. The 60 Millbrook quest cards are design proposals, not implemented game content or an audited account of the current build.

## 1. How to use this package

Read sections 2–4 for the existing-game constraints and comparative research. Sections 5–7 establish the original expansion, its choices and production rules. Section 8 contains all 60 quest cards. Section 9 supplies dialogue examples, data contracts, verification scenarios and a practical authoring workflow. The separate Narrative Prompts file contains staged, copyable instructions for a coding or writing agent.

The JSON catalogue is the structured source for the cards. The CSV is a planning view. Neither is a drop-in replacement for story.ts. The builder must first identify the actual quest API, save schema, NPC registry and event system. Existing game projects and earlier documents remain intact.

### Evidence and limits

The three supplied Millbrook documents establish the baseline: the PlayCanvas build brief, Living World/NPC/Enemy AI specification, and Auto Play Modes specification. They describe features and plans; this research pass did not run the game, inspect a current repository checkout or validate a published build. Statements about the baseline below are document-reported.

The bibliography distinguishes official material, developer interviews, community references and search extracts. GDC session abstracts were read; their videos were not watched. Several community pages were inaccessible beyond search extracts, which are labeled. Older walkthroughs can contain release-era platform restrictions and should not be used to infer current availability. The design recommendations, budgets and quest quality thresholds are this document's proposals, not experimental findings from those sources.

### Skills and workflow research

The available skill and plugin catalogues were searched for game narrative, quests and interactive storytelling. No dedicated enabled quest-design package was found. A public community narrative workflow was consulted for world-bible structure, seed banks and canon labels [[R05](https://github.com/Farm-Grind/claude-skills/blob/main/skills/utility-extended-narrative-designer/SKILL.md)]. Its general method informs the authoring checklist here; it was not installed, security-reviewed or validated as a production tool. The package includes a self-contained narrative workflow, so no third-party installation is required.

For implementation concepts, ink's own documentation demonstrates conditional choices, variables and conditional text [[R04](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md)]. Those concepts are useful even if Millbrook retains its existing TypeScript dialogue system. Introducing ink is an optional architectural decision after an adapter spike, not a requirement for this expansion.

## 2. Millbrook facts to preserve

The player inherits Aunt Ysolde's house and a 300-crown debt to Aldric Voss. Installments are 60 crowns weekly; two missed installments can cost the house. Food, water, fatigue, hygiene, comfort, stress, wounds and toileting give daily life mechanical weight. Spell use and recovery interact with bodily resources. A six-shot revolver, staff, spells and dodge already establish a combat vocabulary. New stories should make these systems matter without forcing a combat-system replacement.

The baseline main line is mq0–mq4. Home care, Tolan, income and the first installment lead into the Old Mill, the Ember decision, Lira's Vale cairns, the Sunken Chapel, the Censer decision and Renn's South Gate defense. The Ember can be delivered through the Tower or Chapel; the Censer has a similar commitment. Debt clearance can occur before the ward story ends. The documented true ending requires settled wards and cleared debt. Delivering both stones to the Tower can void the remainder. These outcomes remain recognized history.

| Existing content | Integration rule |
| --- | --- |
| mq0–mq4, Ember, Censer and existing endings | Preserve IDs and all completed outcomes. New dialogue acknowledges the actual deliveries. |
| redink, bakers, herbs, cart, lure, ring, well, coat | Preserve these side-quest IDs. New cards use mbx_ names. |
| Eastern Reach eq1–eq6, Westmarch wq1–wq5, coast sq1–sq5 | New regional chains supplement those quests and must be checked against their real story text. |
| 67 named villagers in the supplied registry | Reuse verified residents. New role labels in this bible are proposed roles, not invented registry entries. |
| Pip's household unresolved in the earlier specification | Do not establish parentage, adoption or a permanent home through incidental quest writing. |
| Save key wards-of-millbrook-save-v1 | Retain the key. Agree and test any additive state migration against the actual serializer. |
| Separate simulation, rendering and bot layers | Narrative rules belong with simulation; visual staging belongs with rendering. Keep the generic renderer generic. |
| Five Auto Play modes | Preserve their priorities. New irreversible choices wait for a human or an explicitly accepted choice policy. |

The expansion's main story begins after the base ward story and debt are complete. This avoids invalidating the house deadline or replacing the first ending. Some independent village stories could later be introduced during mq0–mq4, but only after auditing resource rewards, service availability and conflict with base events. All cards default to the postgame gate in this edition.

## 3. Nine reference-game breakdowns

### 3.1 Hogwarts Legacy

Main story, summarized: a late-starting fifth-year student can perceive ancient magic. Professor Fig helps investigate that ability. Four Keepers test the student while memories reveal Isidora's attempt to remove suffering through magic and its dangerous consequences. Ranrok's rebellion and his dealings with Rookwood converge on a hidden store of power. The student defeats Rookwood and confronts Ranrok after he absorbs the repository's magic and takes a dragon-like form. The repository decision concerns keeping the power contained or claiming it. Fig dies; school life and the House Cup provide a concluding frame. The large external conflict is mostly fixed, while relationships and selected responses provide more local variation [[R07](https://en.wikipedia.org/wiki/Hogwarts_Legacy)].

The dramatic movement is discovery, supervised training, doubt about the old custodians, exposure of a forbidden solution, then a confrontation over power. Its teaching structure is especially relevant to a player who learns Millbrook through tasks: introduce a tool, use it in a low-risk context, combine it with another tool, then test judgment under pressure. The official premise connects study with spells, plants, potions, creatures and exploration [[R06](https://www.hogwartslegacy.com/en-us/faq)].

Important side and relationship stories:

- Sebastian's chain turns concern for his cursed sister into increasingly dangerous methods. The catacomb climax brings his uncle into conflict with him; forbidden spell instruction and the later question of accountability connect friendship with complicity. These are interwoven relationship missions, not an entirely isolated optional campaign [[R09](https://www.powerpyx.com/hogwarts-legacy-in-the-shadow-of-the-relic-walkthrough/); [R08](https://www.powerpyx.com/hogwarts-legacy-all-side-quests-guide/)].
- Poppy's rescue story ends with a sanctuary search, environmental puzzles and a confrontation with poachers. The protected creatures make the destination more than a treasure room [[R10](https://www.powerpyx.com/hogwarts-legacy-a-bird-in-the-hand-walkthrough/)].
- Natty's pursuit of Harlow culminates in a joint confrontation and a recovery conversation afterward. The follow-up gives the relationship space after the action [[R11](https://www.powerpyx.com/hogwarts-legacy-harlows-last-stand-walkthrough/)].
- Assignments, relationship quests and general side quests serve different functions in the quest structure. The index is useful for studying those labels, but journal category does not by itself measure narrative importance [[R08](https://www.powerpyx.com/hogwarts-legacy-all-side-quests-guide/)].

Objective design to study: an assignment proves a skill; a companion mission gives the skill emotional context; a puzzle asks the player to combine learned actions. For Millbrook, Tolan can teach observation and safe ward maintenance through an actual damaged device. The final test should ask whether a safe device is also being used fairly.

Production lesson: avoid making a mentor an exposition dispenser. Let the learner notice an error the mentor has overlooked. Distinguish the player's decision about a companion from routine access to a basic ability; otherwise players may select a morally uncomfortable answer merely to avoid losing a useful control.

Original applications: Tolan's four-card chain and the Stone That Kept Receipts main quest. They share a learning structure, while telling a civic maintenance story with its own conflict.

### 3.2 The Witcher

Main story, summarized: an amnesiac Geralt survives a raid on Kaer Morhen and pursues stolen witcher secrets. The Salamandra investigation takes him through Vizima, its outskirts and surrounding settlements. Local prejudice and factional violence entangle the inquiry. Alvin, a magically gifted child, connects Geralt's personal responsibilities to the wider crisis. Order, Scoia'tael and neutral commitments shape the later conflict. Azar Javed's operation leads toward Jacques de Aldersberg, whose visions of a freezing future are used to justify coercion and mass violence. A final encounter and a familiar amulet strongly imply that Jacques is Alvin displaced through time. Geralt defeats the conspiracy, but an attempt on the king's life points toward a new problem of political assassination [[R12](https://en.wikipedia.org/wiki/The_Witcher_(video_game))].

The useful structure is a mystery repeatedly reframed by the community. An employer may be mistaken, dishonest or narrowly truthful. An earlier decision can acquire a different meaning once more evidence appears. In Millbrook, a household's apparent arrears should initially look like a bookkeeping dispute, then reveal that unpaid care work was never recorded as a contribution.

Selected side stories:

- Beauty and the Beast follows Carmen's attempts to help Vincent with lycanthropy. Remedies and the question of the person beneath the condition complicate a straightforward monster hunt [[R13](https://www.gamebanshee.com/thewitcher/walkthrough/beautyandthebeast.php)].
- Blue Eyes begins as a brother's account of a missing sister. Her own account and the people around her challenge the presumed rescue narrative. Its dated adult framing should be studied critically; the transferable question is whose testimony and agency the quest respects [[R14](https://www.gamebanshee.com/thewitcher/walkthrough/blueeyes.php)].
- Triss, Shani and Alvin tie private care to the main investigation. A player's declared neutrality cannot remove the need to make practical decisions for people nearby [[R12](https://en.wikipedia.org/wiki/The_Witcher_(video_game))].

Objective design to study: interview independently, examine a claim, test an explanation, then choose a remedy. Do not equate an unusual body, species or occupation with guilt. A hostile-looking actor can still have relevant testimony, and an apparently respectable patron can still be responsible for harm.

Millbrook adaptation: household schedules, clinic needs, maintenance evidence and actual water access can contradict official claims. The Six-Crown Loaf and Names on the Roster provide local outcomes before the expansion asks for a town-wide policy.

Risk to avoid: an opaque surprise that simply punishes the player for insufficient clairvoyance. Put contradictory evidence where a curious player can find it; make the journal distinguish what is known from what a witness merely alleges. The resulting uncertainty becomes a decision rather than a guessing game.

### 3.3 The Witcher 2: Assassins of Kings

Main story, summarized: Geralt is blamed after King Foltest is murdered. Roche helps him escape and pursue Letho. In Flotsam, the search becomes entangled with Iorveth and the kidnapping of Triss. Choosing Roche or Iorveth changes the perspective and much of the second act: royal military politics on one side, Vergen and Saskia's resistance on the other. A cursed battlefield binds both perspectives to an earlier atrocity. The routes reconverge at Loc Muinne, where competing rescue priorities expose political manipulation. Saskia's dragon identity and magical control complicate the final rescue choices. Letho explains that Nilfgaard used the assassinations to destabilize the Northern Kingdoms. Geralt may kill or spare him; clearing the central mystery does not undo the political damage [[R15](https://en.wikipedia.org/wiki/The_Witcher_2:_Assassins_of_Kings)].

This is the strongest large-branch model in the selection. A loyalty choice changes who explains the world, which streets feel safe and which information arrives first. The GDC abstract on nonlinear narrative explicitly foregrounds the implementation and production problems of such structures [[R02](https://gdcvault.com/play/1018150/Schrodinger-s-Cat-in-a)]. Millbrook should learn from that cost as well as the dramatic effect.

Selected side stories, summarized from the official quest handbook:

- In the Claws of Madness uses a ruined hospital, missing explorers and a tortured soldier's ghost to uncover a history that the living have reasons to conceal.
- Little Sisters, on Roche's path, makes testimony about a haunting something to test against other evidence.
- With Flickering Heart, on Iorveth's path, asks whether the apparent supernatural suspect explains the deaths or conceals another person's involvement.
- Returning memories and Wild Hunt material form a continuing personal thread across the political chapters [[R16](https://dlc-patcher.thewitcher.com/Bonus/Quest_Handbooks/The_Witcher_2_English_Quest_Handbook/The_Witcher_2_-_Guide_-_134x190.pdf)].

Objective design to study: two paths can share a crisis while changing evidence, allies and obligations. A branch need not duplicate every location. The player should still receive enough information to understand the side they did not accompany, without receiving the same intimate account.

Millbrook adaptation: Where the Water Waits changes the next investigation's entry point and local cooperation. Both routes return to the same ward problem. Two bespoke encounters and several dialogue variants can create a meaningful perspective shift without producing two separate games.

Risk to avoid: locking a player out before the stakes are understandable. Label a departure as a commitment and explain its practical effect. Delayed revelation is useful; a misleading interface is not.

### 3.4 The Witcher 3: Wild Hunt

Main story, summarized: Geralt searches for Ciri through Velen, Novigrad and Skellige. Each region supplies part of her trail while involving him in its own conflicts. Family Matters and the Baron/Crones material belong to this main search, even though their local drama can feel like a separate story. Discovering Uma's identity as Avallac'h leads toward Ciri's recovery on the Isle of Mists. The defense of Kaer Morhen costs Vesemir his life. Geralt and his allies defeat the Wild Hunt, while Ciri faces the White Frost. Earlier relational choices help determine whether she returns. Her possible futures include life as a witcher or an imperial role, while a tragic outcome leaves her presumed lost. The imperial result also depends on political conditions; it is not controlled by one conversation alone [[R17](https://en.wikipedia.org/wiki/The_Witcher_3:_Wild_Hunt)].

The useful unit is a regional story with its own question, cast, climax and aftermath, which also contributes to the central search. A region is not merely a place to retrieve the next clue. Millbrook's Westmarch chain can resolve a road dispute even if the player has temporarily put the main expansion aside.

Selected side stories:

- A Towerful of Mice turns a request to carry a ghost's remains into a question of trust. Accepting the request releases a plague spirit; pursuing the alternative contains it, though the lover's death keeps the resolution tragic [[R18](https://www.witcher.tools/quests/a-towerful-of-mice)].
- Carnal Sins can end with the player punishing a convincing suspect while the real murderer remains free. Asking further questions and following evidence changes that result [[R19](https://www.witcher.tools/quests/carnal-sins)].
- Hearts of Stone builds a separate contract-and-deceit arc around the Man of Glass. Blood and Wine introduces Toussaint and a darker secret beneath its courtly surface. These expansions are distinct stories; they are not merged into the base-game synopsis here [[R20](https://www.thewitcher.com/us/en/news/991/hearts-of-stone-blood-and-wine-two-massive-expansions-for-the-witcher-3-wild-hunt)].

The developer interview emphasizes memorable characters and meaningful context despite a limited action vocabulary [[R03](https://press-start.com.au/features/2015/11/05/the-indefinite-quest-interview-with-the-witcher-3s-mateusz-tomaszkiewicz/)]. The design inference for Millbrook is that its existing interaction, trade, travel, combat and spell actions can support rich quests when their objects and consequences differ. More verbs can help, but a new mechanic is not necessary for every new story.

Original applications: Widow Cael's The Chair at Supper is a small mystery with a domestic consequence; A Public Accounting is a regional-to-main convergence; The Last Ordinary Morning pays off changes through the town's normal routines.

Risk to avoid: making every kindness conceal a monster. Some people should tell the truth. Some repairs should work. The tone needs relief and earned trust, otherwise investigation becomes habitual suspicion rather than judgment.

### 3.5 Shin Megami Tensei I

Main story, summarized: a young man in Tokyo receives a demon-summoning program as a conflict involving Gotou, Thorman and supernatural factions escalates. A missile attack destroys the ordinary city. The heroine's intervention lets the protagonist and companions survive into a world thirty years later. Messian and Gaean powers compete over the future while human survivors live among demons. The protagonist's companions increasingly embody rival visions of Law and Chaos rather than simply remaining a stable party. The growing Cathedral and another catastrophe bring those visions into direct conflict. The player may support a divine order, favor a world of freedom and struggle, or oppose both through a neutral path. The ending concerns the society that can follow the destruction, not restoration of an untouched starting neighborhood [[R21](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_(video_game))].

This is a movement from neighborhood danger to institutional replacement of society. Its moral pressure comes from seeing what rival promises do to real populations. The original Millbrook proposal deliberately keeps the stakes at a town-and-region scale: who gets heat, safety, water and a voice in the ward rules?

Interwoven and optional material:

- The Cerberus/Pascal connection can make a later encounter feel personal. The Golden Apple interacts with Cerberus and, where the earlier fusion condition applies, the player's former dog [[R22](https://megamitensei.fandom.com/wiki/List_of_Shin_Megami_Tensei_Items)].
- The Gate Orb opens Four Heavenly Kings content and access to Masakado armor is route-dependent. These are examples of alignment and optional exploration interacting with equipment [[R22](https://megamitensei.fandom.com/wiki/List_of_Shin_Megami_Tensei_Items)].
- Companion transformations are part of the main ideological conflict, not separate modern loyalty missions. Do not present every local event as a tracked side quest [[R21](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_(video_game))].

Objective design to study: recruitment, negotiation, travel and combat express relationships to the world. The player's allegiance has practical consequences beyond a final dialogue label. Millbrook can use negotiated repairs and shared supplies for this purpose without importing demon recruitment or turn-based combat.

Original application: the regional water dispute demonstrates the cost of a centralized allocation rule before the finale asks whether the town should adopt one. Give each advocate a successful local example and a visible failure. No numerical good/evil meter is proposed.

Risk to avoid: a neutral route that means having no commitments. In Millbrook, shared governance requires published duties, a repair budget and someone to answer when a promise fails. Refusing a powerful patron still creates work.

### 3.6 Shin Megami Tensei II

Main story, summarized: the fighter Hawk becomes known as Aleph in Tokyo Millennium, a stratified society promising salvation. His supposed messianic role is revealed as manufactured by the Center. Beth, Daleth, Gimmel and Zayin connect that experiment to competing intended roles, while Hiroko ties Aleph's identity to a human history beyond his assigned title. The destruction of Valhalla exposes the expendability of people outside the favored center. The apparent holy order conceals exploitation and a plan to preserve selected lives while destroying others. Zayin's connection to Satan complicates simple loyalty to the institution. The Law path participates in an ark-centered salvation at Earth's expense before confronting divine authority; other routes oppose the destructive program. Law, Chaos and Neutral paths differ over the future, yet all ultimately confront YHVH. Law therefore does not mean unquestioning obedience to the final divine authority [[R23](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_II)].

The strongest lesson is to question the procedure that certifies someone as worthy. A forged title alone is less interesting than an institution whose daily allocations depend on that title. For Millbrook, the Quiet Auditor's original records are incomplete because they record some kinds of contribution and omit others. That design failure explains its harm; a hidden evil bloodline does not.

Local stories and optional content:

- Masakado's restoration sends the player to recover six bodily parts and assemble them before restoring him. This guide treats it as an interwoven restoration sequence; it is not labeled an optional side quest here.
- The Sealed Cave following that restoration is explicitly optional in the walkthrough and offers additional divine encounters and fusion possibilities [[R24](https://gamefaqs.gamespot.com/snes/581299-shin-megami-tensei-ii/faqs/53082)].
- Aleph's manufactured identity and the social divisions of Millennium are continuing main-story threads. They should not be flattened into collectibles or detached errands [[R23](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_II)].

Objective design to study: distributed recovery can expose several communities' relationships to one history. Each stop should add a new understanding or action, not just another identical piece. A restoration should change a place and its people, not merely award a powerful item.

Original application: the three regional dossiers in Millbrook document different obligations: water allocation, road maintenance and coastal warning labor. Their evidence combines in a hearing. No dismembered guardian, engineered messiah, holy ark or world-destroying deity is used.

Risk to avoid: announcing that every institution is secretly identical. Let the Tower, Chapel, households and patrols have distinct expertise, internal disagreement and material limitations.

### 3.7 Shin Megami Tensei III: Nocturne

Main story, summarized: a hospital visit ends with the Conception, which destroys the familiar Tokyo and leaves the Vortex World. The transformed Demi-fiend searches among surviving acquaintances and competing powers. Hikawa's Shijima pursues stillness and conformity; Isamu's Musubi pursues independent, isolated existence; Chiaki's Yosuga privileges strength. Their Reasons compete to shape a new world through Kagutsuchi. Takao's disillusionment and Futomimi's hopes for the Manikins expose people and aspirations excluded by the strongest contenders. Supporting a Reason produces a world according to that philosophy. Following the restoration path returns the former world; rejecting creation without restoration can leave a barren demon world. The expanded True Demon route instead challenges the cycle itself and prepares the Demi-fiend for a further cosmic conflict [[R25](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_III:_Nocturne); [R26](https://samurai-gamers.com/shin-megami-tensei-iii-nocturne-hd-remaster/labyrinth-of-amala-walkthrough-and-guide/)].

Nocturne is not a simple Law/Chaos/Neutral reskin. Its particular philosophies matter. The design lesson is to make a position describable through ordinary life: who shares a home, who can refuse another person, who protects someone too weak to bargain?

Version-specific and optional stories:

- The Labyrinth of Amala was added in expanded versions. Its five Kalpas and Fiend-related progression can lead to the True Demon route and another final confrontation. Committing far enough has ending consequences; it is not just a bonus loot cave [[R26](https://samurai-gamers.com/shin-megami-tensei-iii-nocturne-hd-remaster/labyrinth-of-amala-walkthrough-and-guide/)].
- Puzzle Boy in Asakusa is a contrasting, optional puzzle activity with a Geis reward. It changes the rhythm without pretending to be a full companion drama [[R27](https://samurai-gamers.com/shin-megami-tensei-iii-nocturne-hd-remaster/puzzle-boy-guide/); [R40](https://www.neoseeker.com/shin-megami-tensei-iii-nocturne-hd-remaster/Asakusa)].
- Futomimi and the Manikins form an interwoven account of aspiration and vulnerability, rather than a conventional optional loyalty chain [[R25](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_III:_Nocturne)].

Original application: Millbrook's finale offers three concrete ward-governance methods and one demanding shared charter. These positions concern repair authority, consent and allocation. They are not equivalent names for Shijima, Musubi or Yosuga.

Risk to avoid: granting a philosophy an ending without asking the player to live through its implications. Each Millbrook policy receives a trial scene, a supporter, a critic and a later ordinary-life consequence. A route warning must appear before an irreversible commitment; completionists should not accidentally select an ending by exploring a dungeon.

### 3.8 Shin Megami Tensei IV

Main story, summarized: Flynn becomes a Samurai in the Eastern Kingdom of Mikado. The Black Samurai's books disturb its controlled society, and his friend Issachar's fate makes that disturbance personal. An expedition reveals Tokyo below the kingdom, where humans survive amid demons and competing organizations. Jonathan and Walter move toward Law and Chaos, while Isabeau resists the loss of human relationships. The Ashura-kai and Ring of Gaea expose different costs of survival. Reactor-related journeys through alternate Tokyos show the outcomes of extreme solutions. The route decision can preserve divine order by destroying Tokyo, overturn Mikado through conflict, seek a human-centered neutral future, or accept the White's annihilation proposal. Neutral progression requires rebuilding collective hope and confronting both dominant powers, with Masakado's intervention changing the relationship between Tokyo and the kingdom above [[R28](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_IV)].

The essential narrative device is the relationship between two apparently separate societies. Discovering the connection changes the meaning of the starting home. Millbrook can reveal that a warm house, a safe road and a working beacon all depend on labor elsewhere. That is enough to challenge the player's understanding without introducing a hidden copy of Tokyo.

Side and challenge stories:

- Main Quests and Challenge Quests are distinct systems, but some Challenge Quests are mandatory at particular stages and for Neutral progression. Category alone does not guarantee optionality [[R29](https://megatenwiki.com/wiki/Quests_in_Shin_Megami_Tensei_IV)].
- Nozomi begins through a film-related errand and develops through repeated cooperation, danger and a later role with the fairies. The recurring client becomes a person with responsibilities, rather than a fresh face for every contract [[R30](https://megatenwiki.com/wiki/Nozomi_(Shin_Megami_Tensei_IV)); [R39](https://megamitensei.fandom.com/wiki/Challenge_Quest/Champion)].
- Hunter competitions, deliveries and access-related tasks offer different scales of activity. Their placement and route requirements matter as much as their reward tables [[R29](https://megatenwiki.com/wiki/Quests_in_Shin_Megami_Tensei_IV)].

Original application: Fenn's repeated food-and-work encounters build trust before a difficult debate about unpaid service. Optional chains supply better evidence and help in the finale, but the critical path has slower fallback methods for every mandatory fact.

Risk to avoid: surprise mandatory completionism. Mark required dossiers explicitly and allow one alternative route to each. An unresolved relationship quest can affect testimony without making the main story impossible.

SMT IV: Apocalypse is a separate related game, not an alternate name for IV or its remaster. Its full plot is outside this nine-title scope.

### 3.9 Shin Megami Tensei V

Main story, summarized: a student joins with Aogami and becomes the Nahobino in Da'at. The familiar Tokyo proves dependent on divine preservation. Conflict at the school makes divine rivalry personal before Bethel's alliance fractures. In the original story, rival claimants seek creation's throne. Dazai and Abdiel favor a single divine order; Yuzuru and Koshimizu favor competing gods; Yakumo and Nuwa seek to destroy the throne. Optional conditions can open a human-only creation. Vengeance offers a separate canon: Yoko accompanies the journey and the Qadistu seek to awaken Tiamat. Their success destroys familiar alliances and forces new sacrifices. Tao offers restoration with a chance at happiness; Yoko seeks a more fundamental remaking free of the old ruling order. The final route follows one of those visions after confronting its remaining opposition [[R31](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_V); [R32](https://atlus.com/smt5v/)].

This is a study in promises attached to power. Which suffering does a proposal relieve, and what does it exclude? The original and Vengeance narratives must be tracked separately. Do not merge events into one contradictory quest bible.

Selected side material:

- The Spirit of Love and its opposing client create a mutually exclusive local patron choice. The player can hear the other party before committing; a quest giver's request does not settle the dispute.
- The Khonsu-linked sequence culminates in The Succession of Ra in the Canon of Creation, with earlier decisions affecting availability. Vengeance has a different related quest, Rite of Resurrection.
- Additional Vengeance activities connect party members, field exploration and small character interactions; they should be tagged by version, not assumed present in the original release [[R33](https://www.rpgsite.net/feature/11920-shin-megami-tensei-v-vengeance-quest-guide-walkthrough-all-quests-how-to-complete-them-rewards); [R34](https://megatenwiki.com/wiki/Quests_in_Shin_Megami_Tensei_V)].

Objective design to study: an apparent side quest can rehearse a larger conflict at a scale where the player can observe the consequences. A local alliance may change a reward or future encounter without changing the whole ending. Label the scale of consequence honestly.

Original application: Maren's Quiet Room asks whose comfort a magical treatment serves. Her chain explores consent, privacy and the work of care. The expansion's civic policies emerge from such practical cases instead of being delivered as a single abstract philosophy speech.

Risk to avoid: a hidden ideal ending unlocked through unrelated checklists. The shared-charter route in Millbrook exposes its requirements in the journal and has equivalent fallback work. It is a demanding option, not an author-declared morally perfect answer.

## 4. What Millbrook should take from the research

The following is a design synthesis, not a claim that a source proves one universally best method. The GDC quest-design abstract identifies story structure, emotional effect, choices, novelty and production effectiveness as relevant concerns [[R01](https://gdcvault.com/play/1028897/10-Key-Quest-Design-Lessons)]. The recommendations below translate those concerns into Millbrook's constraints.

| Technique | Reference lens | Millbrook application |
| --- | --- | --- |
| Teach through a relationship | Hogwarts assignments and companions | A mentor and player diagnose a physical ward failure together. |
| Delay the consequence, expose the clue | Witcher 1 investigations | A household's labor record changes a later hearing and a shop conversation. |
| Let loyalty change perspective | Witcher 2 route split | Water-site entry and witness access change; the critical mystery reconverges. |
| Give a region a complete story | Witcher 3 regional arcs | The coast resolves warning rights and fishing access before the town hearing. |
| Show a doctrine's daily cost | SMT I and II institutions | Allocation rules alter whose home receives a repair first. |
| Give each position a precise claim | Nocturne's Reasons | Control, consent and local independence have distinct mechanisms and failures. |
| Build a recurring client | SMT IV's Nozomi | Four visits reveal Fenn's expertise, limits and eventual choice of role. |
| Hear the opposing client | SMT V patron disputes | The journal offers both accounts before a binding water agreement. |
| Let systems carry aftermath | Cross-game synthesis | Later meals, patrols, repair boards and testimony reflect settled choices. |

### Objective grammar

Use a concrete verb, a target and a completion rule. “Learn about the flood” is too vague. “Compare the upstream gauge with the chapel's two dated flood marks” is playable. A useful quest usually moves through observation, interpretation and intervention, but vary their order. A rescue may begin with urgent action and only later reveal why it happened.

| Objective type | Completion evidence | Design safeguard |
| --- | --- | --- |
| Examine | Stable evidence ID added once | Do not require pixel hunting or reading decorative text. |
| Compare | Two relevant records reconciled | Journal shows both facts without choosing a conclusion for the player. |
| Demonstrate | Existing action used on a training target | Offer a nonmagical equivalent where the main line would otherwise require unavailable magic. |
| Escort | Actor reaches a reachable safe anchor | Actor can wait, rest and resume; no teleporting through walls. |
| Negotiate | Explicit offer accepted by named parties | Costs and affected people appear before confirmation. |
| Protect | A finite encounter condition resolves | Show the actual target, retreat route and success condition. |
| Repair | Materials reserved and work completed | No duplicate consumption on reload or interrupted animation. |
| Testify | Evidence selection committed at a hearing | Keep testimony distinct from the underlying true facts. |
| Return | A later scene visibly reflects the choice | Aftermath is content, not just an invisible reputation number. |

### Meaningful choice test

A choice deserves a branch if the options differ in action, cost, relationship or future access. Cosmetic tone choices can exist, but the UI must not promise a world change they do not deliver. Every major decision needs an understandable present tradeoff and a later observable effect. The player does not need perfect foresight; they do need sufficient information to understand what they are agreeing to.

Use local branches freely and reserve broad divergence for a small number of moments. The proposed budget is two perspective sequences, one final policy commitment and four main endings. Side chains mostly return to a shared endpoint with distinct evidence and aftermath. This budget is a production target to validate in a slice, not a statement about current engine capacity.

No source dialogue, proprietary quest text or source-game plot is needed in the shipped expansion. Keep reference summaries in development documentation. Review proposed content for unusually close combinations of premise, sequence, character function and twist before approval.


## 5. Original expansion: The Charter of the Living

### Premise and dramatic question

The wards are settled. The house is safe. Then ordinary objects begin issuing receipts for work nobody remembers commissioning. A stove refuses to warm a room until someone acknowledges the hands that repaired it. A road repeats yesterday's footsteps. A coastal warning bell rings for boats that never left harbor.

An old municipal ward protocol has resumed its reconciliation cycle. It is called the Quiet Auditor because its creators intended it to notice obligations that people overlooked. Its records count wages, deliveries and signed work orders. They do not adequately count care, shared meals, informal maintenance, disability, absence or the right to refuse a task. It has mistaken an incomplete record for a complete account of a community.

The mystery is not whether kindness can be converted into money. It is whether a protective system can recognize that a person's right to safety is greater than the usefulness it can measure. The player must discover what was omitted, prevent immediate harm and help the town choose how future repairs will be authorized and paid for.

Ysolde once added practical annotations to maintenance records. They are useful but incomplete. She neither created the entire ward network nor secretly caused every earlier catastrophe. Her house contains one modest trace of work already done, not proof that the protagonist is a destined ruler. Aldric, Maren, Tolan, Renn, Lira and ordinary residents each know a different part of the system. None has all the answers.

### Tone and scope

The main line moves from a small domestic irregularity to a regional dispute and finally a public decision. Its largest promise is a safer, more accountable valley. The world does not need to end for that to matter. Warmth, dry socks, a meal after work and someone remembering your name are legitimate payoffs.

Use humor in paperwork, improvised solutions and familiar personalities. Avoid jokes during a person's account of injury or humiliation. Supernatural events have material rules: an echo can repeat an instruction, obscure a route or animate a neglected tool, but it cannot retroactively invent crimes or read private thoughts. Later facts may revise an interpretation, not change what physically happened.

No reference game's signature cast, mythology or plot chain is imported. The original conflict concerns a local administrative enchantment and the labor that sustains it. Religious and supernatural language should fit the established Millbrook text once the builder reads it; proposed terms here remain provisional.

### New entities and locations, all proposed

| Proposal | Function | Production limit |
| --- | --- | --- |
| Quiet Auditor | Distributed civic ward protocol, heard through records and devices | No constant companion AI or omniscient narrator. |
| Ledger Echo | A short replay of an unresolved work instruction | Reuse existing spectral visuals after checking enemy assets; never award unlimited loot. |
| Copper Counter | A damaged ward device that assigns a cost to an unsafe instruction | One optional combat archetype with clear wind-up and interruption. |
| Work tokens and maintenance board | Evidence objects and local UI | Stable IDs; no new global currency. |
| Overflow archive | Small service space near an existing public building | Prototype at a public desk until interiors and navigation are ready. |
| Regional spokesperson roles | Speakers for water users, road workers and fishers | Bind to verified regional NPCs after registry review; do not create duplicate residents automatically. |

### Four viable resolutions

The ending choice is explicit and informed by the trial scenes. An evidence threshold determines whether the player can propose a workable shared charter immediately, but missing evidence always has a slower main-line recovery route. Finishing every side quest is never required.

| Policy | Operating rule | Benefit | Cost and failure risk |
| --- | --- | --- | --- |
| Custodial Register | A technical office authorizes repairs, publishes decisions and accepts appeals | Fast coordination and clear responsibility | Residents must actively challenge bad records; authority can become remote. |
| Household Consent | Blocks and households consent to local ward work under a shared safety floor | Privacy and practical local knowledge | Coordination across boundaries takes longer; small groups may overlook outsiders. |
| Separate Circuits | Essential services are decoupled from the Auditor and maintained through manual schedules | Strong limits on automated coercion | More inspections, visible upkeep and less convenience. |
| Living Charter | A rotating public board combines technical review, consent and paid maintenance | Several kinds of evidence can correct one another | More meetings, sustained administration and disagreement; it can still fail if nobody does the work. |

These are governance mechanisms, not an alignment meter. A resident can favor one method for water and another for medical privacy. Optional chains change examples, witnesses and implementation help. They do not sort people into permanent moral teams.

### Original character development

Tolan's proposed arc concerns the difference between accurate transcription and truthful accounting. Lira learns that technically precise measurements can exclude the people a device is meant to serve. Maren examines consent in care. Renn confronts the labor cost of protecting every gate. Fenn recognizes the difference between expertise and being the person who is always expected to help. Yara works through uncertainty, medical privacy and the limits of a remedy.

These are proposed developments, not assertions about unprovided backstories. No romance, secret kinship or betrayal is presumed. The writer must compare them with current dialogue before approval. Companion here means a recurring narrative partner; permanent following, combat recruitment and party controls are not promised.

## 6. Play rhythm, resources and consequences

### A day in the expansion

A useful session starts at home, provides one clear lead, contains a choice of routes and ends with a visible change. Put a meal, wash point or rest opportunity near the middle of a longer journey. An afternoon interview can lead to a dusk observation, but the player can usually return the next evening. The story should support daily life rather than demand uninterrupted all-night dungeon runs.

The default postgame gate removes the outstanding house deadline, but bodily needs and trade still matter. Narrative scenes should not silently freeze the whole simulation. If a dialogue modal already pauses gameplay, retain that rule consistently. If it does not, choose short conversations and safe anchors; never require reading a long speech while hunger or enemies advance unnoticed.

### Time and failure rules

All appointment windows repeat unless a card explicitly identifies a finite event. A named appointment becomes binding only after the player accepts it. A missed appointment produces a message and a reschedule, not silent quest failure. Do not use real-world waiting, browser tab time or system-clock changes to progress narrative deadlines.

Regional crises begin when the player enters and accepts the staged intervention. A pending journal entry must not destroy a distant village while the player sleeps. The bounded slice can contain urgency, but the player must see its target, limits and retreat behavior. A failed staged defense causes damage that can be repaired and changes testimony; it never deletes the base ending.

### Reward and consequence rules

Quest cards specify the intended reward type. Final crown values remain unpriced until the current economy is measured. A baseline proposal is a modest fee comparable to a short existing contract, plus one meaningful service, tool permission, piece of evidence or relationship scene. Document exact values in balance data before implementation.

Service rewards cannot bypass survival permanently. A shared meal is a finite item; a clinic referral changes access rather than granting unlimited healing. Essential main-line facts never require buying an expensive object. Quest objects are weightless evidence references unless an existing inventory rule requires a physical item, in which case provide storage and loss recovery.

Record what happened, what was observed and what was publicly claimed separately. A resident can be mistaken without the game lying. A later rumor can reflect a false claim without rewriting the underlying event. Show at least one immediate acknowledgment and one later ordinary-life consequence for every important commitment.

### Combat and noncombat routes

Retain the revolver, staff, dodge and established spell costs. The Cinder Wraith's existing anti-repetition behavior remains its own encounter; do not give every expansion enemy the same trick. New threats should ask for positioning, target selection and a reason to stop fighting. A damaged device can be disabled through safe controls while an echo distracts the player, or approached through a negotiated maintenance window.

A noncombat path must contain decisions and spatial action, not a single persuasion button. Repair work can require identifying the safe circuit, isolating it, moving a tool and demonstrating the result. It must use reachable objects and existing lawful interactions. Optional challenge variants can make combat rewarding without making civilian testimony depend on killing.

## 7. Quest catalogue conventions and production order

The catalogue contains exactly 60 original entries: 12 main quests, 24 companion quests in six chains, 12 regional quests in three chains, eight standalones and four repeatable contract templates. Repeatable templates are counted once each, not once per generated job. Quest IDs and state names are proposed identifiers and must be adapted to the real project API.

Every card contains a story premise, entry conditions, observable objectives, a decision, consequence, reward intent, recovery behavior, bot policy and one distinctive verification case. The shared implementation contract applies to every card: idempotent completion; save and reload at each stage; no duplicate rewards; reachable anchors; no unavoidable deprivation during a mandatory scene; and accessible non-color cues.

### Entry gates

POST means the documented base wards are settled and the debt is cleared, checked through the actual existing predicates. M01 means mbx_m01 is completed, and similarly for other short IDs. Companion and regional chains can be completed after the main story; their later dialogue uses the selected policy. The main line does not require all 60 entries. Optional finale support checks have fallback work in M07–M09.

Town NPC working hours remain those of the actual registry. New scenes reserve a short public appointment or use a public notice fallback. Home interiors are optional staging until the relevant rooms and navigation are implemented. A marker on a closed private shell is not an acceptable quest objective.

### Auto Play policy

Observe means a bot may travel, inspect, perform ordinary survival actions and gather reversible evidence. Human choice means it pauses before an irreversible accusation, donation, treatment, allegiance, public disclosure or ending. A user-approved Story policy may automate specifically listed choices, with a visible record. Side Stories mode may not infer a major civic policy from a previous low-stakes favor.

Bots and verification fixtures must use the same completion rules as the player. A fixture may prepare a state for a unit check, but a fair-play acceptance run cannot grant evidence, move actors through walls or directly set a quest's completed flag. Keep those two kinds of test clearly labeled.

### Suggested first slice

Build M01, M02, Tolan's first two companion cards and The Six-Crown Loaf. These five entries test a domestic discovery, public evidence, a recurring relationship, a local choice and aftermath. Prototype with existing public anchors. Add the regional water sequence only after the slice survives manual play, save/reload and a legal bot traversal. The rest of the catalogue is a backlog, not one giant implementation instruction.

## 8. The 60 original quest cards

### 8.1 Main story

##### mbx_m01 — A Receipt for Warmth

**Entry:** POST. **Place:** Millbrook house and square. **People:** Tolan; Brannic.

After the base ending, a receipt appears beside a cold stove. It lists a repair performed years ago but names no worker. Tolan recognizes a municipal form that should no longer be issued. The player discovers that the stove is replaying an old instruction, not demanding repayment of the cleared house debt.

**Objectives**

1. Examine the stove receipt and its missing signature.

2. Compare its seal with the public maintenance notice.

3. Ask Tolan to register the anomaly at a safe public desk.

**Decision:** Keep the original at home and submit a copy, or place it in public custody. Both preserve the same evidence; custody changes who can inspect the physical sheet.

**Aftermath:** A later visitor asks to see the original or its certified copy. The stove warms normally after its harmless replay is acknowledged; no new house debt is created.

**Reward intent:** Evidence folder and access to municipal case notes; no large crown payment.

**Recovery:** If the receipt is lost or the house interior is unavailable, Tolan supplies a dated duplicate at his work anchor.

**Verify in game:** Load a base save with debt cleared before mq4, then after mq4; only the latter may begin the expansion.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R07, R03.

##### mbx_m02 — The Unpaid Hour

**Entry:** POST, mbx_m01. **Place:** Millbrook public work sites. **People:** Brannic; Dorran; Yara.

Three records disagree about a repair shift. A wage sheet records two hours, a tool checkout records three, and a clinic note shows why the final hour was spent helping an injured worker. The Auditor repeatedly orders the missing hour to be worked again.

**Objectives**

1. Obtain the wage entry and tool checkout.

2. Ask Yara for a consent-safe confirmation of time, without the patient name.

3. Reconstruct the shift on a public timeline.

4. Stop the replay by submitting a supported correction.

**Decision:** Publish the correction with a general explanation, or seal the sensitive supporting note. Both can establish the hour; publicity changes later trust.

**Aftermath:** The work site stops repeating its bell. Yara comments on whether privacy was respected. A public correction offers a lead about other omitted labor.

**Reward intent:** A modest investigation fee and a reliable chronology, priced after an economy audit.

**Recovery:** Refusing disclosure opens a second source: a dated gate entry. No private medical record is a mandatory collectible.

**Verify in game:** Complete the objective with the anonymized note, decline all named medical details, and verify the main story still advances.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R19, R04.

##### mbx_m03 — The Stone That Kept Receipts

**Entry:** POST, mbx_m02. **Place:** Old Mill exterior service area. **People:** Lira; Tolan.

A service stone repeats work orders issued under several incompatible conditions. Lira can read its measurements; Tolan can read its filing conventions. Neither alone sees that a completed job was entered under a household that no longer exists as a billing unit.

**Objectives**

1. Inspect three dated maintenance impressions.

2. Match the impressions to the safe service diagram.

3. Demonstrate an isolated test with an existing tool or equivalent hand-operated switch.

4. Record the obsolete household reference.

**Decision:** Retain the old reference for historical traceability, or replace it with a cross-reference to present occupants. The original evidence remains archived in either case.

**Aftermath:** Later maps display the chosen notation. The device now reports an error instead of silently assigning a task to the wrong household.

**Reward intent:** Diagnostic access and one practical tool loan, without a new spell requirement.

**Recovery:** If Lira is unavailable, her public diagram and Tolan provide a slower demonstration. Do not reuse the base Old Mill boss as an accidental gate.

**Verify in game:** Enter with Ember already delivered to either institution and verify the dialogue respects both histories.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R06, R04.

##### mbx_m04 — Where the Water Waits

**Entry:** POST, mbx_m03. **Place:** Millbrook boundary and Eastern Reach approach. **People:** Maren; Captain Renn; regional water-user spokesperson.

A ward-controlled diversion is following an old priority list during a temporary shortage. The patrol wants a safe crossing; households want their regular supply. Both claims are real, but the available flow cannot satisfy both at once until the obstruction is found.

**Objectives**

1. Read the two current claims at the diversion board.

2. Measure the visible flow at each branch.

3. Hear the household and patrol accounts.

4. Choose an inspection entry and post a temporary allocation.

**Decision:** Inspect upstream with water users while reserving a safe crossing interval, or begin at the crossing with the patrol while arranging a household delivery. Show the inconvenience each imposes.

**Aftermath:** The next quest begins from the selected perspective and a later resident remembers the temporary burden. Both paths preserve essential drinking-water access.

**Reward intent:** Travel support for the chosen inspection; no permanent faction allegiance.

**Recovery:** Declining to choose leaves a clearly marked holding arrangement and allows return. The shortage does not kill distant NPCs while the player is elsewhere.

**Verify in game:** Run both choices and verify distinct opening scenes, equivalent essential evidence and a shared exit state.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R15, R33.

##### mbx_m05 — The Measure of a Promise

**Entry:** POST, mbx_m04. **Place:** Eastern approach and public archive. **People:** Lira; regional water-user spokesperson.

Upstream marks show that the allocation rule assumes a maintenance crew has inspected a blocked channel. That crew was reassigned years ago. The Auditor interprets its missing inspection as a household default, revealing a failure in the model rather than a simple act of theft.

**Objectives**

1. Reach the selected inspection anchor from M04.

2. Compare the blocked channel with its last signed inspection.

3. Isolate the unsafe instruction through a reachable control.

4. Carry the discrepancy to the archive.

**Decision:** Open a temporary manual bypass with a posted inspection duty, or keep the channel isolated while using a longer supply route. Both resolve immediate danger at different upkeep costs.

**Aftermath:** Travel and work scenes show the selected arrangement. The missing-crew fact becomes mandatory evidence for the later hearing.

**Reward intent:** A regional evidence dossier and limited supplies actually consumed by the trip.

**Recovery:** A failed timed isolation resets safely at the checkpoint; an accessible non-timed mode can perform the same ordered controls.

**Verify in game:** Use no magic and confirm that the hand-control sequence supplies the same fact and does not consume spell resources.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R23, R19.

##### mbx_m06 — The Quiet Auditor

**Entry:** POST, mbx_m05. **Place:** Public overflow archive. **People:** Aldric Voss; Brannic; Tolan.

The archive identifies a protocol built to catch neglected obligations. Its founders assumed that recorded wages and signed orders represented all necessary work. The player can demonstrate an unrecorded act of care that prevented a repair failure, which the protocol cannot classify without help.

**Objectives**

1. Read the protocol mandate and one known correction.

2. Ask Aldric what the base ward settlement changed technically.

3. Present the missing-crew fact and one care-work counterexample.

4. Activate a limited diagnostic session.

**Decision:** Permit a supervised read of public maintenance data only, or keep the Auditor offline and transcribe its questions manually. Neither grants access to private memories or thoughts.

**Aftermath:** The Auditor’s later statements reflect its actual data access. Its limits become clear to the audience rather than hidden behind magical omniscience.

**Reward intent:** Access to the hearing preparation system and regional case leads.

**Recovery:** The main line supplies a documented care-work example if no companion chain has been played. No optional quest is required.

**Verify in game:** Choose offline transcription and verify every later scene avoids facts available only to the supervised data read.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R23, R04.

##### mbx_m07 — Three Kinds of Work

**Entry:** POST, mbx_m06. **Place:** Eastern Reach, Westmarch and coast. **People:** Brannic; regional spokesperson roles.

The town needs evidence beyond its own records. Water users, road workers and coastal crews each maintain a protection system differently. Their completed regional stories provide strong dossiers; players who have not helped them can conduct a shorter, less personal public inquiry.

**Objectives**

1. Collect or commission the water-allocation dossier.

2. Collect or commission the road-maintenance dossier.

3. Collect or commission the coastal-warning dossier.

4. Record one disputed assumption from each.

**Decision:** Use a completed regional agreement as testimony, or perform its public-record fallback. The fallback establishes the required fact but does not claim the relationship or local solution was earned.

**Aftermath:** At the hearing, firsthand witnesses differ from neutral clerks reading public records. All routes can reach the ending decision.

**Reward intent:** Three factual dossiers; completed side chains additionally contribute local implementation help.

**Recovery:** Fallback inquiries are explicit main-quest objectives with reachable records, no fee barrier and no requirement to finish twelve regional cards.

**Verify in game:** Reach M08 from a save with zero optional quests and verify all three dossier facts have legitimate acquisition paths.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R28, R29.

##### mbx_m08 — Borrowed Authority

**Entry:** POST, mbx_m07. **Place:** Millbrook repair yard and neighborhood. **People:** Captain Renn; Maren; Lira.

Before a permanent policy is selected, two small repairs test who can authorize work. A central crew can respond quickly but lacks local context. A household group understands the site but must coordinate across a boundary. The player observes the tradeoff under controlled conditions.

**Objectives**

1. Choose which repair trial to accompany directly.

2. Inspect the other trial through its physical result and participants.

3. Resolve one safety oversight in the chosen trial.

4. Publish a comparison that includes both benefit and cost.

**Decision:** Accompany the central crew or the local group. The unaccompanied trial remains fair and legible; it does not secretly fail to punish a preference.

**Aftermath:** Different people speak first at the hearing. The player gains comparable information, with a distinct personal experience and repair scene.

**Reward intent:** Policy trial notes and a repair service credit with a finite value.

**Recovery:** An interrupted trial can restart on the next workday. Underlying world objects do not remain permanently disabled.

**Verify in game:** Save during the accompanied trial, reload, and confirm that only one trial reservation and one safety result exist.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R15, R02.

##### mbx_m09 — A Public Accounting

**Entry:** POST, mbx_m08. **Place:** Millbrook square or accessible hall. **People:** Brannic; Aldric Voss; Maren; Captain Renn.

Residents challenge not only the Auditor but one another. Who pays for a service that everyone needs but some cannot maintain? The hearing lets the player distinguish a factual finding, a person’s private reason and the policy they want the town to adopt.

**Objectives**

1. Review a concise evidence board.

2. Present the three required findings.

3. Answer one objection with evidence or admit uncertainty.

4. Read the practical requirements for each policy.

**Decision:** Choose what supporting testimony to make public. Declining to expose a private story still permits an anonymized factual finding.

**Aftermath:** The audience reacts to the actual claims, not a hidden approval score. Missing charter support opens a short public planning task within this quest.

**Reward intent:** Four fully explained policy proposals, with a main-line route to meet their requirements.

**Recovery:** If no willing companion attends, public records and designated speakers provide the required hearing. Dissent does not block completion.

**Verify in game:** Remove every optional witness from the fixture and confirm that required findings, objections and policy explanations remain reachable.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R21, R04.

##### mbx_m10 — The Rules We Can Keep

**Entry:** POST, mbx_m09. **Place:** Public maintenance board. **People:** Aldric Voss; Maren; Captain Renn; Brannic.

The player proposes a repair-governance method, after seeing its labor needs and limits. Every proposal includes a safety floor, a complaint channel and an accountable maintainer. The town can argue about the choice without treating dissenters as enemies.

**Objectives**

1. Inspect the proposed budget and named duties.

2. Resolve any missing main-line support task.

3. Choose one policy with a clear commitment warning.

4. Confirm the public version before activation.

**Decision:** Select Custodial Register, Household Consent, Separate Circuits or Living Charter. The confirmation explains who gains authority and what ongoing work will be visible.

**Aftermath:** One policy ID is recorded. Companion approval varies by concern, and nobody loses essential safety solely for disagreeing.

**Reward intent:** A unique charter record and a policy-specific implementation plan; no universal best-ending trophy.

**Recovery:** The player may revise freely before activation. After activation, new saves retain the commitment; the UI must explain this before confirmation.

**Verify in game:** Attempt repeated confirm clicks and reload at the boundary; verify exactly one committed policy and no double deductions.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R25, R31.

##### mbx_m11 — A System Learns to Stop

**Entry:** POST, mbx_m10. **Place:** Ward service junction. **People:** Lira; Tolan; Captain Renn.

Activation exposes an obsolete instruction that treats a repair refusal as a dangerous imbalance. The player must isolate that instruction while the town follows its chosen plan. The final opposition is the protocol’s bad rule and its unstable projection, not a punished civilian.

**Objectives**

1. Inspect the policy-specific isolation plan.

2. Assign the prepared public maintenance roles.

3. Resolve three visible service faults by repair, protection or a negotiated shutdown.

4. Disable the coercive instruction and verify essential service.

**Decision:** Contain the projection through a finite combat encounter while others isolate it, or perform the longer ordered shutdown under safe cover. Both must respect the selected policy.

**Aftermath:** The policy changes who performs which task and the immediate cost. Damaged public fixtures become repairable aftermath rather than a new game-over condition.

**Reward intent:** Expansion completion milestone, a finite service benefit and the policy-specific final scene.

**Recovery:** Defeat or retreat returns to a safe service checkpoint with progress rules shown. No need to repeat the entire hearing or repay the cleared base debt.

**Verify in game:** Complete all four policy variants and both resolution methods; every combination must preserve base endings and essential shops.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R26, R01.

##### mbx_m12 — The Last Ordinary Morning

**Entry:** POST, mbx_m11. **Place:** Millbrook and chosen regional visit. **People:** Tolan; Bram; Sera; available companions.

A week of ordinary scenes shows what the decision actually changed. Someone has a paid shift, someone attends an unwelcome meeting, and a resident uses the complaint procedure. The player returns to the inherited house with a new maintenance notice, not another compulsory debt.

**Objectives**

1. Visit the public board on the next eligible morning.

2. See a household or shop consequence.

3. Read a regional follow-up based on completed local stories.

4. Return home and file the final record.

**Decision:** Choose a private closing conversation, a public meal or a quiet evening at home. This changes the final tone, not the recorded policy.

**Aftermath:** Free play continues. Unfinished companion and regional chains remain available with post-policy dialogue. The archive records costs as well as achievements.

**Reward intent:** A home keepsake and a readable ending record; optional finite celebration provisions.

**Recovery:** If a scene anchor is unavailable, the public board offers its letter version without inventing that an absent NPC attended.

**Verify in game:** Finish the expansion, then complete a previously untouched side chain and verify consistent post-ending acknowledgment.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R17, R03.

### 8.2 Six companion chains

#### Tolan: An Honest Record

##### mbx_t01 — The Correct Copy

**Entry:** POST, mbx_m01. **Place:** Inn public desk and counting house. **People:** Tolan; Brannic.

Tolan discovers that a neat copy of a maintenance note omits an untidy margin entry. He copied what looked official. The margin names the person who actually completed the job, and its absence has left that person repeatedly called back.

**Objectives**

1. Compare the copy with the surviving original.

2. Find the dated tool mark that supports the margin.

3. Return the two versions to Tolan.

**Decision:** Ask Tolan to amend his own record, or co-sign a correction beside him. Neither requires public humiliation.

**Aftermath:** His next work scene includes checking margins. Brannic later describes whether the player shared responsibility.

**Reward intent:** A small clerical fee and access to Tolan’s annotated-copy dialogue.

**Recovery:** Use a public desk if the inn loft is not implemented. The original is recoverable as a reference image.

**Verify in game:** Submit evidence in reverse order; the correction still requires both records and completes once.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R12, R05.

##### mbx_t02 — An Error in Someone’s Favor

**Entry:** POST, mbx_t01. **Place:** Counting house and market. **People:** Tolan; Sera.

A duplicated credit gives one shop an apparent surplus while another service looks unpaid. The beneficiary has already planned a needed purchase. Correcting the mistake is necessary, but the manner of correction determines whether anyone is left without a promised supply.

**Objectives**

1. Reconcile the duplicate entry.

2. Hear the intended purchase and the missing service claim.

3. Prepare a correction that preserves the true payment history.

**Decision:** Propose staged settlement through existing income, or arrange an equivalent approved supply transfer. The player may decline to fund either personally.

**Aftermath:** The next market visit shows a delayed purchase or a shared delivery. Tolan learns to document effects as well as totals.

**Reward intent:** A finite shop courtesy and a corrected public entry.

**Recovery:** No solution requires spending the player’s survival reserve. A supervised work repayment remains available.

**Verify in game:** Enter with zero crowns and verify both truth-finding and a viable non-donation resolution.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R13, R03.

##### mbx_t03 — A Signature Without a Hand

**Entry:** POST, mbx_t02. **Place:** Public work board. **People:** Tolan; Yara; adult resident role.

A resident unable to use the usual signing tool is treated as having refused maintenance. Tolan initially offers to sign for them, then realizes that convenience could erase the resident’s actual consent.

**Objectives**

1. Ask the resident which accessible confirmation they prefer.

2. Prepare a witnessed mark, spoken attestation or adapted tool.

3. Test that the record distinguishes consent from a proxy signature.

**Decision:** Record a witnessed statement or provide the adapted signing method. The resident can refuse the proposed work through either method.

**Aftermath:** The public service UI later offers the agreed confirmation method. Tolan asks permission instead of assuming it.

**Reward intent:** An accessible filing option and a support statement for the hearing.

**Recovery:** Do not use disability as a puzzle to cure. If the witness leaves, reschedule without cancelling the resident’s decision.

**Verify in game:** Choose refusal through the accessible method and confirm it is treated as valid, not as missing input.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R23, R04.

##### mbx_t04 — What the Ledger Owes

**Entry:** POST, mbx_t03. **Place:** Counting house public desk. **People:** Tolan; Brannic.

Tolan is offered a faster reconciliation procedure that drops all explanatory notes. He can keep the work manageable only by changing the process, reducing the workload or accepting that unresolved cases stay visible.

**Objectives**

1. Review three cases the shortcut would hide.

2. Choose a sustainable filing routine with Tolan.

3. Return after one workday to inspect its first result.

**Decision:** Support shorter public summaries with protected detail, or fewer cases per day with full explanations. Both require openly acknowledging capacity.

**Aftermath:** Tolan’s desk scene, backlog board and hearing testimony use the chosen procedure. He does not become an infallible clerk.

**Reward intent:** A recurring ally in record disputes and a finite paid shift opportunity.

**Recovery:** The result is readable at the public board if Tolan is asleep or absent. No mandatory all-night shift.

**Verify in game:** Reload between choosing the routine and its next-day result; the backlog and dialogue must agree.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R03, R05.

#### Lira: The Useful Map

##### mbx_l01 — Three Measures of a Field

**Entry:** POST, mbx_m01. **Place:** Vale boundary. **People:** Lira; Fenn.

Lira’s ward map is geometrically accurate but marks a wet shortcut as the normal walking route. Fenn’s practical route takes longer and passes a place where people can safely rest. Neither map alone describes the journey people actually make.

**Objectives**

1. Walk two short marked routes.

2. Record the flooded segment and safe rest anchor.

3. Compare travel conditions with Lira’s diagram.

**Decision:** Publish a fastest-route map with a visible warning, or a default safe route with the shortcut optional.

**Aftermath:** Future quest hints use the selected default and always retain the warning. Lira begins asking how measurements were collected.

**Reward intent:** A useful map annotation, not a player speed bonus.

**Recovery:** An accessible survey can inspect both route endpoints without requiring a hazardous jump.

**Verify in game:** Use the safe route with low stamina and verify that the objective does not demand the shortcut.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R06, R28.

##### mbx_l02 — The Patient Instrument

**Entry:** POST, mbx_l01. **Place:** Vale cairn service anchor. **People:** Lira; Dorran.

An instrument misses a ward fluctuation because its sample interval assumes a rested worker. A tired observer notices the fault during an unscheduled pause. Lira has to decide how to test the observation without making exhaustion part of the experiment.

**Objectives**

1. Read the instrument’s three logged samples.

2. Observe a full safe cycle from a sheltered anchor.

3. Compare the missed pulse with the service diagram.

**Decision:** Adjust the sampling interval, or add a manual cross-check at shift changes. Both must fit an actual work schedule.

**Aftermath:** Later inspections include the chosen safeguard. The player is not rewarded for deliberately becoming exhausted.

**Reward intent:** A finite calibration kit loan and a documented measurement correction.

**Recovery:** Allow waiting in a safe rest interaction, with a clear duration and cancel option.

**Verify in game:** Run the test while fully rested; the missed-pulse evidence must still be obtainable.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R25, R04.

##### mbx_l03 — A Better Omission

**Entry:** POST, mbx_l02. **Place:** Town map table. **People:** Lira; Maren; resident representative role.

A highly detailed map would make repairs easier but expose private household routines. Lira is willing to remove names; residents point out that the route and hours can identify them anyway.

**Objectives**

1. Review a public and a detailed map layer.

2. Ask the affected resident what must remain private.

3. Test a repair route using reduced information.

**Decision:** Publish coarse service zones, or hold a detailed map under explicit access rules. Explain the extra coordination each requires.

**Aftermath:** Map displays and later service requests obey the selected privacy rule. The hearing gains a concrete example of useful restraint.

**Reward intent:** A consent-respecting evidence summary and map access appropriate to the choice.

**Recovery:** Declining a public map does not remove mandatory navigation hints; use public landmarks instead.

**Verify in game:** Choose coarse zones and inspect later dialogue for accidental disclosure of the hidden household schedule.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R31, R04.

##### mbx_l04 — The Map with Room to Change

**Entry:** POST, mbx_l03. **Place:** Public map board. **People:** Lira; Fenn; Captain Renn.

Lira can present a clean final map or a revision system that openly shows uncertainty. She asks the player to test whether an ordinary resident can report a correction and see it acknowledged.

**Objectives**

1. Submit a test correction from a public landmark.

2. Check the review procedure with a second user.

3. Inspect the accepted revision on the next workday.

**Decision:** Create scheduled public map reviews, or a standing correction box with a named weekly reviewer. Both require somebody’s paid time.

**Aftermath:** A later route note carries a revision date and a named accountable role. Lira accepts an ongoing responsibility rather than claiming the map is finished forever.

**Reward intent:** A reliable correction channel and optional finale navigation support.

**Recovery:** The board accepts a written note if the reviewer is unavailable; the quest tracks pending review explicitly.

**Verify in game:** Submit the same correction twice and verify one revision, one acknowledgment and no duplicate reward.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R03, R05.

#### Maren: Care with Permission

##### mbx_ma01 — The Quiet Room

**Entry:** POST, mbx_m01. **Place:** Chapel public care area. **People:** Maren; Yara.

A patient wants relief from an intrusive ward sound but does not want their daily routine monitored. Maren proposes a quiet room; its old maintenance rule assumes anyone inside has consented to every available treatment.

**Objectives**

1. Inspect the room’s posted terms.

2. Ask for the patient’s preferred scope of help.

3. Separate the sound dampening from the treatment permission.

**Decision:** Offer a reversible quiet-room visit, or a portable mundane sound barrier with less comfort. Neither implies consent to further care.

**Aftermath:** The room displays separate permissions. The patient can thank the player, decline help or leave without penalty.

**Reward intent:** A finite care referral and evidence that consent can be specific.

**Recovery:** No private diagnosis is required. Use an anonymized adult patient role bound only after registry review.

**Verify in game:** Decline every magical treatment and still complete the quest through an accepted comfort measure.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R13, R33.

##### mbx_ma02 — The Bell and the Bed

**Entry:** POST, mbx_ma01. **Place:** Chapel and public sleeping shelter. **People:** Maren; Tomlin.

A reminder bell helps some residents keep a care routine and prevents others from sleeping. The conflict is not solved by declaring either group selfish. Maren needs a way to reach people without making every neighbor share the same schedule.

**Objectives**

1. Ask both groups about the bell’s effect.

2. Test two nonintrusive reminder methods.

3. Agree on the public bell’s limited hours.

**Decision:** Use opt-in personal reminders, or staffed rounds with consent. Show the extra material or labor cost.

**Aftermath:** Night ambience and the relevant reminder scene change. The normal inn service hours remain intact.

**Reward intent:** A finite rest voucher and a consent rule for later care scenes.

**Recovery:** If sleeping interiors are unavailable, collect accounts at the public shelter notice instead of entering private bedrooms.

**Verify in game:** Choose the quieter policy and verify no mandatory quest still relies on hearing that bell.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R11, R04.

##### mbx_ma03 — A Gift with Conditions

**Entry:** POST, mbx_ma02. **Place:** Chapel donation desk. **People:** Maren; Sera; donor role.

A donor offers useful bandages only if recipients are publicly named. Maren cannot replace the supply immediately. The player investigates whether the condition can be changed, the goods sourced differently or the shortage honestly scheduled.

**Objectives**

1. Read the donation condition aloud in plain language.

2. Compare available lawful supply alternatives.

3. Ask the donor to accept a non-identifying audit.

**Decision:** Accept an anonymized supply audit if the donor agrees, or refuse the condition and organize smaller staged deliveries. Do not publish patient names as an unnoticed default.

**Aftermath:** Clinic stock scenes show the chosen supply rhythm. The donor’s actual choice is recorded without making every donor a villain.

**Reward intent:** A finite care supply and privacy-support testimony.

**Recovery:** A non-donation work option prevents a zero-crown softlock. Essential baseline healing remains available.

**Verify in game:** Start with no money, refuse public naming, and reach a legitimate scheduled-supply resolution.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R23, R19.

##### mbx_ma04 — The Door Left Open

**Entry:** POST, mbx_ma03. **Place:** Chapel threshold and square. **People:** Maren; Yara.

Maren must establish a lasting complaints process after a resident says that declining care felt impossible. The player helps distinguish an open door from an invitation to enter every private life.

**Objectives**

1. Read the resident’s consented complaint summary.

2. Draft a clear refusal and appeal procedure.

3. Observe a staff rehearsal that accepts a refusal.

**Decision:** Use an independent reviewer on request, or scheduled public review of anonymized cases. Explain privacy and workload limits.

**Aftermath:** Later care dialogue offers a clear decline option and names the review route. Maren’s hearing statement reflects the chosen process.

**Reward intent:** A trusted care contact and optional finale shelter planning.

**Recovery:** No resident has to retell private harm for quest completion; the approved summary is sufficient.

**Verify in game:** Exercise the decline option during rehearsal and verify the objective succeeds rather than treating refusal as failure.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R03, R05.

#### Renn: The Cost of Safety

##### mbx_re01 — Names on the Roster

**Entry:** POST, mbx_m01. **Place:** South Gate public board. **People:** Captain Renn; Sergeant Vole.

An old roster counts reserve names as if they were rested people on duty. Renn wants reliable coverage but the numbers hide who is repeatedly asked to fill the gaps. The player checks the actual shifts without publicly exposing private absences.

**Objectives**

1. Compare the roster with three completed shift entries.

2. Identify the repeated uncovered interval.

3. Ask which duties can be safely combined or rescheduled.

**Decision:** Post actual coverage with a recruitment request, or reduce a nonessential patrol interval. Both preserve the essential gate watch.

**Aftermath:** The public board becomes more honest about capacity. Renn’s later orders acknowledge fatigue.

**Reward intent:** A modest audit fee and a coverage fact for the hearing.

**Recovery:** Use anonymized attendance totals; do not require the player to follow guards into private rest areas.

**Verify in game:** Read entries in any order and verify reserve names never count as completed labor without a shift event.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R23, R04.

##### mbx_re02 — The Empty Watch

**Entry:** POST, mbx_re01. **Place:** Town boundary patrol route. **People:** Captain Renn; Fenn.

A route looks secure because nobody has reported trouble, but people stopped using it after a lamp failed. Renn asks for evidence before committing a tired patrol to an unnecessary sweep.

**Objectives**

1. Inspect the broken lamp and unused path.

2. Ask two route users about their changed journeys.

3. Survey from safe cover without provoking a raid.

**Decision:** Restore the lamp and monitor use, or mark a safer temporary route and repair later. A combat patrol remains optional if real threats are found.

**Aftermath:** Pedestrian routes and one guard conversation reflect the result. An empty path is no longer misread as proof of safety.

**Reward intent:** A finite patrol supply kit and a safer route annotation.

**Recovery:** If enemies interrupt, retreat preserves gathered evidence; the quest never requires baiting civilians.

**Verify in game:** Complete the survey without firing a shot and verify the threat report is accepted.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R19, R28.

##### mbx_re03 — A Gate for Someone Else

**Entry:** POST, mbx_re02. **Place:** Secondary town approach. **People:** Captain Renn; Maren; traveler role.

A security shortcut would close a lesser-used entrance. Residents with limited mobility and travelers arriving after work rely on it. Renn needs a defensible access plan instead of treating low traffic as low importance.

**Objectives**

1. Trace the proposed closure route from both sides.

2. Identify the longer detour and its rest needs.

3. Test an alternative staffed access procedure.

**Decision:** Keep scheduled accessible entry periods, or maintain an escorted call-in route with a visible response commitment. Both need funded coverage.

**Aftermath:** The gate sign, patrol schedule and traveler’s later account agree. No main quest NPC becomes unreachable.

**Reward intent:** A practical access agreement and optional hearing witness.

**Recovery:** No real-time waiting for a guard. A posted request creates a bounded in-game appointment that can be rescheduled.

**Verify in game:** Approach outside the selected entry period and verify the alternative procedure works without teleporting through the gate.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R15, R02.

##### mbx_re04 — The Order to Rest

**Entry:** POST, mbx_re03. **Place:** Barracks public desk and South Gate. **People:** Captain Renn; Sergeant Vole.

Renn can cover a missing shift personally, but doing so would undermine the rest rule he has just agreed to enforce. The player helps plan a limited service day that admits the patrol’s real capacity.

**Objectives**

1. Review the next day’s essential duties.

2. Assign a lawful reserve or defer a nonessential task.

3. Observe the handover and Renn’s actual rest.

**Decision:** Fund a short reserve shift through approved work, or announce a temporary reduced service. No unpaid heroism is assumed from the player.

**Aftermath:** The duty board and evening scene show the plan. Renn’s finale help is more reliable because it has a defined shift.

**Reward intent:** A finite training session or supply credit and an accountable patrol plan.

**Recovery:** If the handover is missed, show the completed report and offer a repeat rehearsal; no forced sleepless night.

**Verify in game:** Let an in-game day pass off-site and verify the handover records once and does not require Renn to be visibly simulated all day.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R03, R05.

#### Fenn: Work Beyond the Hunt

##### mbx_fe01 — The Supper Nobody Counted

**Entry:** POST, mbx_m01. **Place:** West wall and public meal table. **People:** Fenn; Bram.

Fenn brought food to a repair crew but was credited only for the animal taken. The meal that let the crew finish safely vanished from the record. He is irritated less by the lost fee than by being asked to provide it again for free.

**Objectives**

1. Compare the delivery record with the crew’s meal account.

2. Check a finite food crate without consuming quest evidence.

3. Ask Fenn which part of the work he wants acknowledged.

**Decision:** Record preparation and delivery as paid labor, or credit the contribution with an agreed reciprocal service. Fenn chooses whether to accept the terms.

**Aftermath:** The next crew meal has a named provider and agreed cost. Fenn’s resentment can ease without becoming a permanent free-food perk.

**Reward intent:** One shared meal and a documented contribution.

**Recovery:** If the player has already eaten, the meal can be stored through existing food rules or replaced by the conversation reward.

**Verify in game:** Consume ordinary food before the quest and verify the evidence remains distinct from edible inventory.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R30, R03.

##### mbx_fe02 — Tracks Around the Trap

**Entry:** POST, mbx_fe01. **Place:** Whispering Vale trail. **People:** Fenn.

A supply loss is blamed on a predator. Fenn’s tracks suggest the animal avoided the broken crate and that the crate failed before anything fed on it. The investigation can prevent an unnecessary hunt.

**Objectives**

1. Examine the crate joint, drag marks and animal tracks.

2. Compare the timing with the delivery note.

3. Demonstrate the failed joint safely.

**Decision:** Repair the transport method and leave the animal alone, or add a nonlethal route deterrent if its presence still poses a real hazard.

**Aftermath:** Future deliveries use a repaired crate or changed route. The animal is not automatically hostile because a client named it.

**Reward intent:** A modest recovery fee and one practical trail lesson.

**Recovery:** If combat occurs, the cause can still be established; killing the animal does not count as proof that it broke the crate.

**Verify in game:** Kill the optional hostile encounter in a fixture and verify the failed-joint evidence is still required for the causal conclusion.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R13, R19.

##### mbx_fe03 — A Favor with a Price

**Entry:** POST, mbx_fe02. **Place:** Town board and west wall. **People:** Fenn; Brannic.

Several residents separately ask Fenn for small favors that together consume a whole day. He needs a boundary that preserves useful mutual help without converting friendship into an unlimited obligation.

**Objectives**

1. Collect three consented favor requests.

2. Estimate their travel and work time using existing clock data.

3. Help Fenn post a clear availability rule.

**Decision:** Set a paid half-day service window, or a limited reciprocal-help rota with an explicit right to decline. Neither allows the player to volunteer other people’s labor.

**Aftermath:** Fenn’s schedule reserves real time for his own work. Later requests use the new rule and an occasional polite refusal.

**Reward intent:** A defined service contact and supporting evidence about hidden work.

**Recovery:** Requests remain open for another workday. No failed friendship because the player needs sleep.

**Verify in game:** Accept no personal payment obligation and verify that a workable public availability rule remains possible.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R30, R28.

##### mbx_fe04 — The Hunt He Declined

**Entry:** POST, mbx_fe03. **Place:** Vale trailhead and public board. **People:** Fenn; Captain Renn.

A prestigious hunt conflicts with an inspection Fenn has already promised. He asks the player to help evaluate the jobs rather than praise whichever choice looks braver. The final decision belongs to him.

**Objectives**

1. Inspect the hunt’s actual risk report.

2. Check the inspection’s safety deadline and replacement options.

3. Present both plans to Fenn without assigning him.

**Decision:** Support a replacement inspector if one consents, or help postpone the hunt with clear notice. Fenn can refuse both and offer a documented alternative.

**Aftermath:** The later trail scene shows who did which work. Fenn’s finale support is a specific agreed task, not automatic lifelong loyalty.

**Reward intent:** A finite share of legitimately completed work and an honest closing scene.

**Recovery:** If no replacement is available, postponement is always viable. No mandatory civilian escort into danger.

**Verify in game:** Decline the hunt personally and verify Fenn’s chain can finish without forcing combat participation.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R03, R05.

#### Yara: What We Can Know

##### mbx_ya01 — A Remedy and a Rumor

**Entry:** POST, mbx_m01. **Place:** Chapel garden public workbench. **People:** Yara; Maren.

A rumor claims a common herb caused an illness. Yara has several plausible explanations but no reliable sequence of events. The player helps document what was consumed and when, with permission from the affected adult.

**Objectives**

1. Collect an anonymized timeline with consent.

2. Compare the herb batch and storage conditions.

3. Separate confirmed observations from witness guesses.

**Decision:** Post a narrow storage warning while investigating, or temporarily withdraw the identified batch with a clear replacement plan. Neither brands every herb unsafe.

**Aftermath:** The garden notice uses appropriately limited language. Later dialogue admits uncertainty instead of inventing a cure.

**Reward intent:** A finite safe supply and a clear evidence note.

**Recovery:** The story is fictional care, not real medical advice. A missing sample can be replaced through the batch log.

**Verify in game:** Refuse access to the patient’s name and verify the investigation and warning remain completable.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R19, R04.

##### mbx_ya02 — The Drying Rack

**Entry:** POST, mbx_ya01. **Place:** Herb garden and public store. **People:** Yara; Sera.

The batch problem comes from a damp storage interval, not a malicious gatherer. Fixing it requires space currently used for another resident’s work. Yara must negotiate the practical cost of a safer process.

**Objectives**

1. Inspect the drying rack and weather cover.

2. Compare the alternative storage site’s existing use.

3. Build or arrange a safe separation with consent.

**Decision:** Use a shared timed storage schedule, or a smaller covered rack with lower capacity. Both require respecting the other work already taking place.

**Aftermath:** The garden and store show the new arrangement. Supply volume and waiting time differ visibly.

**Reward intent:** A modest repair fee and a finite prepared-herb supply.

**Recovery:** No permanent weather dependency. A sheltered demonstration can complete the proof during clear weather.

**Verify in game:** Resolve the quest on a dry day and confirm that logged damp exposure, not current rain, establishes the cause.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R23, R03.

##### mbx_ya03 — The Name on the Label

**Entry:** POST, mbx_ya02. **Place:** Public care supply desk. **People:** Yara; Maren; adult recipient role.

A treatment label meant to prevent confusion exposes a private condition when carried through town. The recipient wants a safer label, but the staff must still distinguish the correct supply.

**Objectives**

1. Inspect the label in a private, consented interaction.

2. Test a non-identifying code with two authorized readers.

3. Agree a recovery method for a lost label.

**Decision:** Use a recipient-held code or a sealed named slip opened only by the recipient and authorized care staff. Include a safe replacement procedure.

**Aftermath:** Later supply objects display only the approved public text. Yara’s dialogue reflects who may see details.

**Reward intent:** A privacy-preserving label pattern and hearing support.

**Recovery:** A readable non-color code is mandatory. Losing a code does not remove access to essential care.

**Verify in game:** Inspect the item from an unrelated NPC’s dialogue and verify that private label text is absent.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R31, R04.

##### mbx_ya04 — What the Garden Cannot Give

**Entry:** POST, mbx_ya03. **Place:** Garden and town care board. **People:** Yara; Maren.

A resident asks Yara to promise a complete recovery she cannot guarantee. The final task is to offer a real care plan with limits, assistance and follow-up, rather than produce a magical cure as proof of friendship.

**Objectives**

1. Review the recipient’s stated goals with permission.

2. Arrange a practical aid and an agreed follow-up.

3. Publish only the service information the recipient approves.

**Decision:** Prioritize an immediate comfort measure or a longer-term access adjustment. The resident can revise the plan after trying it.

**Aftermath:** A later ordinary scene shows the aid in use and a continuing limitation. Yara becomes more candid, not less competent.

**Reward intent:** A finite care benefit and optional finale accessibility planning.

**Recovery:** No cure threshold, collectible grind or forced disclosure. The agreed follow-up can be read as a consented summary.

**Verify in game:** Choose a plan without a magical intervention and verify its ending text treats it as a valid success.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R13, R05.

### 8.3 Three regional stories

#### Eastern Reach: Water Has Neighbors

##### mbx_e01 — The Upstream Mark

**Entry:** POST, mbx_m04. **Place:** Eastern Reach public waterworks. **People:** regional water-user spokesperson; Lira.

An upstream household is accused of taking more than its share. A flood mark and a repaired gauge indicate that the measuring point moved after a storm. The player must establish whether the accusation compares equivalent measurements.

**Objectives**

1. Inspect the old gauge mounting.

2. Read the repaired gauge and dated flood mark.

3. Hear the upstream and downstream accounts.

**Decision:** Suspend the accusation pending a joint measurement, or issue a provisional allocation with an explicit review time. Neither is a finding of theft.

**Aftermath:** The notice names uncertainty instead of a culprit. Each side remembers whether its account was heard.

**Reward intent:** Waterworks access and a survey fee comparable to existing recovery work.

**Recovery:** A record rubbing can replace a hard-to-reach mark; no swimming mechanic is assumed.

**Verify in game:** Inspect only the new gauge and verify the journal does not permit a definitive theft accusation.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R19, R33.

##### mbx_e02 — A Channel for Two

**Entry:** POST, mbx_e01. **Place:** Eastern Reach diversion path. **People:** regional water users; regional maintenance worker role.

The corrected measure reveals a genuine shortage caused by neglected shared maintenance. The shortest repair route crosses a private work area. Water users must request access rather than treat need as permission to enter.

**Objectives**

1. Map the blocked section from public anchors.

2. Ask for a bounded maintenance access agreement.

3. Move tools and isolate the safe section.

**Decision:** Use a short scheduled crossing with compensation in agreed work, or take the longer public route. The owner may decline without becoming hostile.

**Aftermath:** Workers use the agreed path and later dialogue recognizes its limits. The water repair becomes a joint practical task.

**Reward intent:** A finite supply refill and a maintenance-access record.

**Recovery:** A public route always remains available. No required theft or forced entry.

**Verify in game:** Refuse private access and complete the longer route with the same essential repair fact.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R15, R03.

##### mbx_e03 — The Share Nobody Drank

**Entry:** POST, mbx_e02. **Place:** Eastern Reach allocation board. **People:** regional households; regional waterworks role.

The ledger allocates water to an abandoned industrial use while a new household receives none. Reassigning it is straightforward until people disagree over whether future claims should be automatic or publicly reviewed.

**Objectives**

1. Verify the old use is inactive.

2. Document current essential needs without collecting private routines.

3. Test a revised allocation for one safe work cycle.

**Decision:** Reserve a common emergency share before household distribution, or guarantee each present household a minimum before assigning surplus. Show the limits of both.

**Aftermath:** The allocation board and a later queue scene reflect the rule. Nobody is denied the essential minimum during the trial.

**Reward intent:** An allocation case study and finite travel provisions.

**Recovery:** Trial shortages are staged and reversible. The quest does not alter every NPC’s hydration simulation.

**Verify in game:** Add an unrelated household to a fixture and verify the rule’s stated minimum remains mathematically consistent.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R21, R23.

##### mbx_e04 — When the Water Returns

**Entry:** POST, mbx_e03. **Place:** Eastern Reach public gathering anchor. **People:** regional water users; Lira.

Repair restores the flow, but a permanent schedule still needs a reviewer and an appeal route. The player helps residents finish a practical agreement instead of letting the successful repair hide the next maintenance obligation.

**Objectives**

1. Observe one completed allocation cycle.

2. Name the consenting review role and backup.

3. Post a readable schedule and appeal procedure.

**Decision:** Use a rotating inspection duty with compensation, or a contracted keeper with published checks. Both need a real budget and a backup.

**Aftermath:** A later water scene and the main hearing acknowledge the complete agreement. The dossier records remaining disagreements honestly.

**Reward intent:** Completed water dossier and regional implementation support.

**Recovery:** If the preferred role declines, choose the backup procedure; never auto-enlist a resident.

**Verify in game:** Finish this after M12 and verify testimony is replaced by a post-policy update, not a second town hearing.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R17, R28.

#### Westmarch: The Road Is Work

##### mbx_w01 — A Road Worn Crooked

**Entry:** POST, mbx_m04. **Place:** Westmarch road approach. **People:** regional road-worker role; regional carrier role.

A caravan track has shifted around a weak culvert. The official map still counts the original route as usable, so maintenance wages are assigned to the wrong stretch and travelers are blamed for leaving the road.

**Objectives**

1. Walk the public detour.

2. Inspect the culvert and dated work marker.

3. Compare the wage area with the route people use.

**Decision:** Mark the detour officially while surveying, or close the short hazardous segment and provide a staffed alternative. Both must show the extra travel.

**Aftermath:** Quest markers and carrier dialogue use the legitimate route. The discrepancy becomes evidence, not an excuse to fine travelers.

**Reward intent:** A survey fee and safe road annotation.

**Recovery:** No required jump over the culvert. A visible barrier prevents an easy accidental fall.

**Verify in game:** Navigate the detour with a slow escort and verify no objective points through the closed culvert.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R19, R28.

##### mbx_w02 — The Cart Left Standing

**Entry:** POST, mbx_w01. **Place:** Westmarch roadside work anchor. **People:** regional carrier role; Dorran.

A damaged work cart is being held as evidence, leaving its owner unable to earn the money demanded for the repair. Dorran can identify the failure from an intact joint, allowing the physical cart to be released without discarding evidence.

**Objectives**

1. Inspect the intact and broken joints.

2. Record the failure with a durable evidence copy.

3. Negotiate a safe temporary repair and release.

**Decision:** Approve a limited load restriction with a repair date, or provide a pooled replacement cart with consent from its owner.

**Aftermath:** The carrier resumes a reduced route or a shared schedule. The preserved evidence remains available for the wage dispute.

**Reward intent:** A finite transport service and a documented repair claim.

**Recovery:** The player need not buy a cart. Public work credit offers a bounded alternative.

**Verify in game:** Release the cart before the wage hearing and verify the evidence reference remains valid after the object moves.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R13, R04.

##### mbx_w03 — What Holds the Bridge

**Entry:** POST, mbx_w02. **Place:** Westmarch public bridge service area. **People:** regional road workers; Captain Renn.

A bridge is physically sound but its inspection work is not. A rushed certificate would keep traffic moving while concealing that nobody has accepted the next inspection. The player helps expose the gap without declaring a safe structure condemned.

**Objectives**

1. Inspect the accessible structural markers.

2. Review the current certificate and missing next duty.

3. Arrange a safe finite inspection demonstration.

**Decision:** Use a temporary reduced-load permit with a named inspector, or divert heavy traffic until a contracted inspection is completed.

**Aftermath:** Load notices and patrol advice match the decision. Merchants experience the inconvenience rather than an invisible reputation change.

**Reward intent:** An inspection record and finite crossing support.

**Recovery:** No engineering expertise claim extends beyond the fictional game’s evidence rules. An NPC expert confirms the technical result.

**Verify in game:** Skip the optional fight near the bridge and verify a complete inspection remains possible through the public work site.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R15, R02.

##### mbx_w04 — The First Paid Crossing

**Entry:** POST, mbx_w03. **Place:** Westmarch road board. **People:** regional road workers; regional carrier role.

The road dispute ends with an actual paid maintenance shift. Residents disagree about tolls, contracts and contribution, but can agree that a signed promise must identify who does the work and how someone unable to pay still crosses safely.

**Objectives**

1. Compare two workable maintenance budgets.

2. Post an essential-access exemption.

3. Observe the first paid shift and one lawful crossing.

**Decision:** Fund maintenance through a capped commercial levy or a scheduled public contract. Both preserve essential access and expose their cost.

**Aftermath:** The road board shows the first completed payment. The main hearing receives a specific budget example and a consenting witness.

**Reward intent:** Completed road dossier and transport help for the finale.

**Recovery:** Failure to fund the first option opens the alternative contract, not an indefinite road closure.

**Verify in game:** Approach with zero crowns after completion and verify essential access is still available as promised.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R23, R28.

#### Southern Coast: A Bell for Everyone

##### mbx_co01 — A Warning on a Clear Day

**Entry:** POST, mbx_m04. **Place:** Southern coast harbor public anchors. **People:** regional fisher role; regional beacon keeper role.

The warning bell rings under clear skies because it follows an old departure register, not current boats. Fishers have started ignoring it. The player must distinguish a false scheduling signal from a device that has become useless.

**Objectives**

1. Compare the bell time with the departure board.

2. Ask a fisher and keeper what the warning means.

3. Inspect the obsolete register reference.

**Decision:** Temporarily announce manual warnings, or keep the automatic bell with a distinct confirmed-warning signal. Both need clear public instruction.

**Aftermath:** Harbor sounds and signs distinguish test, scheduled and confirmed warnings. The bell is not simply silenced for atmosphere.

**Reward intent:** A finite harbor service and the obsolete-register fact.

**Recovery:** Use captions and a visible signal for every sound cue. No real weather wait.

**Verify in game:** Mute game audio and complete the full signal-identification objective from non-audio cues.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R31, R04.

##### mbx_co02 — The Keeper’s Other Shift

**Entry:** POST, mbx_co01. **Place:** Coastal beacon service path. **People:** regional beacon keeper role; regional fisher role.

The keeper has been expected to watch the beacon while doing unrelated paid work. The register assumes permanent attendance because the post has a name. The player tests a shorter, realistic watch schedule and backup procedure.

**Objectives**

1. Review actual attendance and departure periods.

2. Inspect the reachable backup signal.

3. Run a safe scheduled handover.

**Decision:** Pay a rotating watch for known departures, or establish a contracted keeper with a consenting backup. Nobody is volunteered by rumor.

**Aftermath:** The keeper can rest. Harbor dialogue names the person currently on duty rather than assuming the post is always staffed.

**Reward intent:** A watch schedule and finite travel provisions.

**Recovery:** A missed rehearsal reschedules. The unplayed harbor does not lose boats because a quest is pending.

**Verify in game:** Leave the region for two in-game days and verify no unattended quest timer causes civilian loss.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R28, R30.

##### mbx_co03 — The Light Facing Inland

**Entry:** POST, mbx_co02. **Place:** Coastal ridge and harbor. **People:** regional inland traveler role; regional beacon keeper role.

A beacon improvement favors boats but removes the only visible route marker for people approaching inland. A second marker costs materials and maintenance, so the change requires a real agreement rather than a free upgrade.

**Objectives**

1. Observe the marker from sea-facing and inland public viewpoints.

2. Compare two feasible signal layouts.

3. Deliver or earn the agreed finite materials.

**Decision:** Install a small inland marker with a separate maintainer, or use timed directional signals with a published schedule. Both provide a non-color identifier.

**Aftermath:** The landscape and route notes reflect the choice. A traveler later demonstrates that the inland route remains usable.

**Reward intent:** A navigational service and evidence about overlooked users.

**Recovery:** Materials can be earned through a short existing job; do not require rare loot or a new crafting tree.

**Verify in game:** Test both viewpoints at the same eligible time and verify each promised route cue is actually visible.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R25, R03.

##### mbx_co04 — When the Bell Is Answered

**Entry:** POST, mbx_co03. **Place:** Harbor public work area. **People:** regional fishers; regional keeper role.

A controlled drill tests the complete warning arrangement. Its success is measured by who understands and can respond, including people outside the usual boat crews. The ending records both a functioning system and the work it will continue to need.

**Objectives**

1. Announce a clearly labeled drill.

2. Check the harbor and inland response anchors.

3. Repair one misunderstanding without punishing the learner.

4. Post the next inspection duty.

**Decision:** Keep a regular public drill or use smaller appointment drills for new users. Explain the disruption and staffing cost.

**Aftermath:** The main hearing gains the coastal dossier. Later ambient warnings use the agreed meaning and never confuse drill with real danger.

**Reward intent:** Completed coastal dossier and optional finale signaling help.

**Recovery:** The drill can be repeated without repeated payment. It never spawns an unavoidable real storm.

**Verify in game:** Repeat the drill after completion and verify no extra dossier, duplicate reward or false emergency spawns.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R17, R28.

### 8.4 Eight village stories

##### mbx_s01 — The Six-Crown Loaf

**Entry:** POST, mbx_m01. **Place:** Bakery public counter. **People:** Bram; Brannic.

An old bread account appears to show an unpaid loaf. Bram remembers a delivery, while the recipient remembers repairing his shelf in return. A flour handprint and a dated repair note support both memories without making either person a cheat.

**Objectives**

1. Read the bread entry.

2. Inspect the repaired shelf from a public anchor.

3. Ask both parties whether the exchange settled the price.

**Decision:** Record the agreed barter, or leave the old transaction closed with a joint explanatory note. Do not make the player buy peace by default.

**Aftermath:** A later bakery conversation mentions the shelf. Bram offers a finite shared loaf, and the ledger stops demanding a second payment.

**Reward intent:** One loaf and a small civic-work acknowledgment.

**Recovery:** Keep separate from the existing bakers quest. No required access behind the closed bakery shell.

**Verify in game:** Complete existing bakers before and after this proposal in fixtures; their flags and rewards remain independent.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R12, R03.

##### mbx_s02 — The Chair at Supper

**Entry:** POST, mbx_m01. **Place:** Widow Cael’s public threshold. **People:** Widow Cael; Tomlin.

A borrowed chair keeps appearing in the wrong supper arrangement. Its harmless echo follows an old seating instruction. Widow Cael wants the room usable, but does not want strangers turning a private memory into a town spectacle.

**Objectives**

1. Ask permission to examine the chair from an accessible scene.

2. Compare the old seating mark with the current table plan.

3. Move or relabel the chair according to Cael’s wishes.

**Decision:** Keep the chair for a new ordinary use, or return it to its owner after a private remembrance. Neither erases the memory or summons a dead spouse.

**Aftermath:** A later threshold scene shows the agreed arrangement. The mystery ends warmly rather than revealing another villain.

**Reward intent:** A modest home keepsake or invitation, with no compulsory romance or family claim.

**Recovery:** Use a public conversation and object preview if the home interior is unavailable. Permission may be withdrawn.

**Verify in game:** Decline interior entry and verify the complete private-resolution route remains available.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R18, R03.

##### mbx_s03 — The Song with a Missing Verse

**Entry:** POST, mbx_m01. **Place:** Gilded Tankard public room. **People:** Tomlin; Old Petch.

A work song repeats one line because its posted copy omits the verse naming the people who cleared the floor afterward. Petch remembers different words from Tomlin. Both versions are affectionate, incomplete records of the same evening.

**Objectives**

1. Hear both recollections without labeling either a lie.

2. Inspect the old public song sheet.

3. Choose a credited performance version.

**Decision:** Sing a short composite with permission, or keep both verses as alternatives. The player can listen without performing.

**Aftermath:** The tavern’s later music or text event uses the selected version and credits both sources. No faction score changes.

**Reward intent:** A finite tavern meal and a light social scene.

**Recovery:** Provide captions and a spoken or text-only rendition. No rhythm-game skill is required.

**Verify in game:** Complete with audio muted and no performance input; credits and selected verse must still persist.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R27, R03.

##### mbx_s04 — A Window for the Rain

**Entry:** POST, mbx_m01. **Place:** Sera’s public shopfront. **People:** Sera; Dorran.

A new awning keeps one doorway dry but sends runoff into a neighbor’s public work corner. Nobody intended the problem. A small repair becomes a negotiation over space and a chance for a cheerful shared project.

**Objectives**

1. Observe the runoff using a safe poured-water test.

2. Measure two gutter routes from reachable anchors.

3. Arrange the agreed materials and installation.

**Decision:** Share a gutter and its cleaning duty, or install two simpler diverters with separate upkeep. Both protect accessible entry.

**Aftermath:** The shopfront and rain behavior show the fix where supported. Otherwise a clear fixture change and dialogue convey it.

**Reward intent:** A finite shop discount or repair service, capped to one use.

**Recovery:** The poured-water test avoids waiting for weather. Do not claim a fluid-simulation system exists.

**Verify in game:** Resolve in clear weather and inspect both entry anchors for reachable, dry-route geometry.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R03, R04.

##### mbx_s05 — The Parcel That Could Wait

**Entry:** POST, mbx_m01. **Place:** Town board and counting-house desk. **People:** Tolan; adult recipient role.

A courier notice calls a parcel urgent, but its contents are a ceremonial duplicate. The actual recipient needs a different small delivery. The player can fulfill the useful request while correcting the priority label.

**Objectives**

1. Verify the parcel’s authorized contents.

2. Ask the recipient which delivery is genuinely time-sensitive.

3. Complete the agreed route and return the priority correction.

**Decision:** Carry the useful parcel now and schedule the duplicate, or ask a consenting carrier to swap routes. No secret contents are opened without permission.

**Aftermath:** The board distinguishes urgent safety work from ceremonial errands. The recipient reacts to the actual delivery.

**Reward intent:** A small lawful courier fee and a finite thank-you item.

**Recovery:** Declining a time window reschedules. A decorative duplicate cannot cause a main-quest failure.

**Verify in game:** Let the initial appointment lapse and verify a clearly offered reschedule without deleting the parcel.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R29, R03.

##### mbx_s06 — The Well’s Second Bucket

**Entry:** POST, mbx_m01. **Place:** Public well work area. **People:** Dorran; Yara.

A newly repaired well bucket is safe for some users and too heavy for others. The repair is not undone; a second smaller bucket and a reachable hook can make the same service usable by more people.

**Objectives**

1. Inspect the lift and reachable hook positions.

2. Ask two adult users to describe the barrier.

3. Install and test an agreed accessible option.

**Decision:** Add a small bucket with an extra hook, or a hand-operated assist with an inspection duty. Both maintain safe water handling.

**Aftermath:** The well displays the new option. Later interaction text names the lower-effort action without granting magical hydration.

**Reward intent:** Finite materials reimbursement and a practical public improvement.

**Recovery:** Keep separate from existing well quest flags and rewards. No user is required to fail a strength minigame.

**Verify in game:** Complete base well first and verify this improvement adds an option without resetting its original outcome.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R23, R04.

##### mbx_s07 — The Coat on the Peg

**Entry:** POST, mbx_m01. **Place:** Tavern public coat peg. **People:** Tomlin; adult owner role.

A work coat has become an unofficial claim on the best seat near the stove. Its owner has a legitimate drying need; other tired visitors need warmth too. The solution concerns room use, not stealing or destroying the coat.

**Objectives**

1. Ask who owns the coat and why it is drying.

2. Inspect the available safe drying and seating spaces.

3. Agree a shared arrangement with the owner.

**Decision:** Create a separate drying peg, or post a short seat rotation during drying. The owner may keep their property in either case.

**Aftermath:** The tavern staging and later greeting reflect the agreement. A small comfort dispute ends without a villain.

**Reward intent:** A finite hot drink and a useful common-room scene.

**Recovery:** Do not modify the existing coat quest. No theft interaction is required.

**Verify in game:** Carry a coat from an unrelated quest and verify it is never consumed or mistaken for this scene prop.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R14, R03.

##### mbx_s08 — A Place on the Noticeboard

**Entry:** POST, mbx_m01. **Place:** Millbrook public noticeboard. **People:** Old Petch; Pip; Tolan.

A town notice uses official terms that several residents cannot understand. Pip spots a confusing symbol, while Petch spots a missing landmark. The player helps make the notice usable without establishing anything about Pip’s unresolved household.

**Objectives**

1. Ask permission to test the public notice.

2. Match each instruction to a familiar landmark.

3. Post a readable text-and-symbol version.

**Decision:** Use a concise route card with optional detail, or a spoken notice at a scheduled public reading. Both retain a permanent readable copy.

**Aftermath:** Later quest hints use plain landmarks. Pip receives credit for an observation, with no new adoption, parentage or home assignment.

**Reward intent:** A community acknowledgment and clearer navigation hints.

**Recovery:** Pip is never sent into danger or made essential to a late-night appointment. An adult fallback reads the notice.

**Verify in game:** Inspect all resulting dialogue for household claims and verify no Pip home flag is created.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R05, R04.

### 8.5 Four repeatable templates

##### mbx_k01 — A Work Order with a Witness

**Entry:** POST, mbx_m02. **Place:** Town and cleared public routes. **People:** Brannic; consenting work client role.

A small maintenance job needs both completion and acknowledgment by the person affected. Variants include a lamp cover, a notice bracket or a public tool rack. Each instance explains why the work matters before offering a fee.

**Objectives**

1. Accept one priced, reachable work order.

2. Inspect the target and reserve the stated materials.

3. Perform the finite repair.

4. Obtain the named client’s acknowledgment or public fallback.

**Decision:** Choose an agreed appointment or a public completion record. The choice affects convenience, not hidden morality.

**Aftermath:** The target remains visibly repaired for its stated lifetime. The same object cannot immediately generate another identical paid job.

**Reward intent:** A modest fixed fee with costs disclosed before acceptance; no unlimited reward loop.

**Recovery:** Cancel before material use without penalty; after use, preserve progress and offer completion later.

**Verify in game:** Reload and re-open the same completion event repeatedly; one accepted instance yields exactly one fee.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R03, R04.

##### mbx_k02 — Carry What the Road Allows

**Entry:** POST, mbx_m02. **Place:** Cleared town-region routes. **People:** consenting carrier and recipient roles.

A courier job is generated from known open routes and a real service need. Fragile, heavy or ordinary variants change preparation and path choice without creating new inventory rules by implication.

**Objectives**

1. Review route, weight and delivery window.

2. Accept one lawful manifest.

3. Use an available route and deliver to a reachable anchor.

4. Return proof of receipt.

**Decision:** Take the faster exposed route or a longer safe route where both are actually implemented. A declared fee reflects the agreed job, not a surprise penalty.

**Aftermath:** The recipient acknowledges the specific cargo. Completed instances leave a short public delivery record.

**Reward intent:** Fee priced against existing courier contracts; finite cargo, no duplicate sale value.

**Recovery:** A missed window permits renegotiation. Essential main-line parcels never use punitive random expiry.

**Verify in game:** Generate jobs with a closed regional path and verify the generator excludes it or supplies a valid alternative.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R29, R28.

##### mbx_k03 — A Threat Worth Naming

**Entry:** POST, mbx_m03. **Place:** Cleared wilderness contract areas. **People:** Fenn; board client role.

A client reports a threat near a work site. Some variants involve an actual hostile creature; others involve damaged tools or mistaken tracks. The job pays for resolving the stated hazard, not simply producing a corpse.

**Objectives**

1. Read the client’s account as an allegation.

2. Inspect at least two independent clues.

3. Select a lawful remedy supported by the clues.

4. Demonstrate that the work route is usable.

**Decision:** Use combat where a genuine hostile threat exists, or repair, reroute or deter when the evidence supports it. The generator must not lie about completed causality.

**Aftermath:** The board records the cause and remedy. Enemy and loot populations follow existing spawn rules, separate from fee payment.

**Reward intent:** A bounded contract fee and ordinary encounter loot only where legitimately earned.

**Recovery:** Retreat preserves observations. Killing an unrelated enemy does not complete the hazard check.

**Verify in game:** Generate a broken-tool variant and verify the kill counter cannot satisfy its repair objective.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R13, R19.

##### mbx_k04 — The Next Inspection

**Entry:** POST, mbx_m11. **Place:** Public maintenance sites under chosen policy. **People:** current policy’s maintenance role.

After the ending, the town’s new method needs routine inspections. Each accepted job tests one installed safeguard and records a small correction. The purpose is to make governance visible in free play, not endlessly reopen the main crisis.

**Objectives**

1. Accept a finite inspection with a named target.

2. Perform its two or three observable checks.

3. File a pass, repair request or limited shutdown.

4. Confirm a safe follow-up arrangement.

**Decision:** Repair an affordable fault immediately or post a scheduled service restriction with a safe alternative. Policy-specific duties change who approves it.

**Aftermath:** The board records the inspection date and outcome. A repaired target has a cooldown before becoming eligible again.

**Reward intent:** A modest service fee and one visible maintenance update; no new main ending state.

**Recovery:** Absent reviewers use a pending public record. Jobs never demand hidden private data or require reopening M10.

**Verify in game:** Run after each of the four endings and verify generated authority, signs and approvals match the committed policy.

**Bot:** Observe; pause at the stated commitment. **Design lenses:** R03, R04.


## 9. Narrative authoring and integration toolkit

### 9.1 A workflow that produces buildable stories

Use this as a repeatable authoring procedure, whether a human writer, Claude or another coding agent does the work. It is tailored to Millbrook. It incorporates the researched ideas of a generative world bible and explicit canon status [[R05](https://github.com/Farm-Grind/claude-skills/blob/main/skills/utility-extended-narrative-designer/SKILL.md)], while retaining the project's own constraints.

1. Establish the evidence ledger. Separate current code, supplied specifications, proposed material and unresolved questions. A source-reported feature is not automatically implemented. Record the exact revision when code becomes available.
2. Write the dramatic question in ordinary terms. For this expansion: can a protective system recognize obligations without making safety conditional on a person's usefulness?
3. Define the playable pressure. Identify whose concrete need conflicts with another demand, what the player can inspect and what action can change the situation.
4. Draft a causal outline. Write what happened before the player arrived, what each participant knows, what each claims, and which evidence can distinguish those claims. Do not start with a surprise ending and invent impossible clues afterward.
5. Write objectives against actual verbs and anchors. If an interaction does not exist, propose a small adapter or an alternative. Never imply that a new swimming, crafting, persuasion or fluid system is already available.
6. Budget the branch. State which scene changes, which fact persists and where paths return together. Broad divergence needs its own production estimate and verification matrix.
7. Draft the dialogue around decisions. Characters can be warm, evasive, tired or wrong. They should still make clear offers and respond to the actual evidence.
8. Design aftermath before rewards. Show the outcome in a routine, sign, object, service or later conversation. Then price the fee against current income and survival costs.
9. Review continuity and originality. Compare with base quest outcomes, NPC roles and source-game signatures. Change the underlying cause and resolution if a proposal follows another game's recognizable plot sequence too closely.
10. Verify one vertical slice. Check choices, no-choice waits, interrupted scenes, save/reload, old saves, legal bot play and a manual run. Add more quests only after the slice works.

These steps are an authoring aid, not an installed autonomous skill. The community workflow consulted in research is an optional reading reference, not a dependency. The included prompts can execute this procedure with the project documents and repository supplied as context.

### 9.2 Canon and continuity ledger

Use four practical labels: BASE, PROPOSED, APPROVED and IMPLEMENTED-VERIFIED. APPROVED means the game owner accepted the story direction. IMPLEMENTED-VERIFIED requires a revision, a reproducible build and evidence from the actual game. None of the expansion's cards has that last status in this package.

For each fact, record its subject, value, source, revision or document section, status and conflicts. Keep an explicit unresolved list. Regional spokesperson names, exact room anchors, reward amounts, service windows and new enemy asset bindings are unresolved here. The bible provides decisions to make; it does not pretend those bindings are finished.

Before writing a scene, check whether the player has cleared the debt, delivered each stone to the Tower or Chapel, completed the base gate defense, selected a new policy, and resolved the relevant side story. Do not silently assume one canonical base-game ending. Avoid a combinatorial dialogue explosion by using short independent acknowledgment lines, then a shared scene body.

### 9.3 Voice guide for the proposed dialogue

These are writing directions to check against the actual dialogue, not newly discovered personality facts.

| Speaker | Proposed register | Distinctive behavior |
| --- | --- | --- |
| Tolan | Precise, courteous, occasionally over-careful | Revises a sentence when the evidence changes; asks before signing for someone. |
| Lira | Concrete, curious, technically confident | Names what she measured and what she did not; later asks who was missing from the sample. |
| Maren | Plain, patient, comfortable with silence | Offers a specific form of help and accepts a clear refusal. |
| Captain Renn | Direct, practical, sparing with explanation | Names a duty, a person and a limit; avoids speeches about abstract honor. |
| Fenn | Observant, dry, aware of practical effort | Notices broken joints and tired feet before official claims; sets a clear boundary. |
| Yara | Careful with uncertainty, materially grounded | Distinguishes a possible cause from an established one; explains limits without sounding helpless. |
| Aldric Voss | Informed and exacting | Explains a technical cost without claiming that knowledge grants unlimited authority. |
| Brannic | Transactional, attentive to records | Asks what actually changed hands; can accept an explanatory note instead of a false number. |
| Quiet Auditor | Literal, bounded by its inputs | Reports missing categories and contradictory instructions; never knows unobserved private facts. |

### 9.4 Original dialogue samples

The following scenes are newly written examples. They are not dialogue from the reference games and are not claims about existing Millbrook lines.

#### Tolan, after the first receipt

Tolan: “Your account is settled. I checked that before I came over.”

Player option, ask: “Then why is the stove sending me a bill?”

Tolan: “It isn't a bill. At least, it wasn't meant to be. This line says work completed. This one should say who did it.”

Player option, challenge: “An empty box shouldn't make a room cold.”

Tolan: “No. It shouldn't. I'd like to find out who taught it otherwise.”

Player option, delay: “I need to eat first.”

Tolan: “Then eat. I'll be at the public desk when you're ready. Bring a copy if you'd rather keep this one.”

Scene behavior: no consent or custody choice is committed by merely asking a question. Delay closes safely and retains the lead. The first line is conditional on the verified postgame gate; never display it in an outstanding-debt base save.

#### Fenn, before the favor agreement

Fenn: “A fence, a parcel, a look at some tracks. None of it takes long, they tell me.”

Player option, ask: “How long did it take?”

Fenn: “Most of yesterday.”

Player option, propose: “We could put the requests on one board.”

Fenn: “A board won't give me another day. Put a limit on it. And let me say no.”

Player option, offer labor: “I can take one of them.”

Fenn: “If you want the work. Ask what it pays before you promise.”

Scene behavior: the player's offer opens a priced job preview. It does not silently add an unpaid duty or assume another NPC has agreed to replace Fenn.

#### The hearing, before the final commitment

Auditor: “Instruction incomplete. Identify the person responsible for an unassigned repair.”

Maren: “There may be no one who can do it today.”

Auditor: “Then identify the person whose protection is to be withdrawn.”

Player option, reject premise: “Those aren't the same question.”

Brannic: “Then we'll need another column. A real one, this time. What remains undone, and what we're doing about it.”

Player option, ask about cost: “Who keeps that column up to date?”

Renn: “Someone with a shift. Someone who goes home when it ends.”

Scene behavior: the player can review every proposed policy before selecting one. Rejecting the Auditor's premise does not automatically select the shared charter or determine who must perform unpaid work.

### 9.5 Journal text and player clarity

Every journal entry has four layers: current action, known facts, unresolved claim and commitment warning where applicable. Show the next action at the top. Keep full notes available behind it. Do not replace an actionable instruction with a dramatic phrase such as “The truth draws near.”

For M02: “Compare the tool checkout with the wage sheet at Brannic's public desk.” Known: the two records show different durations. Unresolved: why the final hour was omitted. Optional lead: Yara may confirm the time without naming the patient. Commitment: publishing a private note requires explicit permission.

For M10: “Review a policy and confirm it at the public board.” Known: all four proposals retain essential protection. Unresolved: which maintenance burden the town should accept. Commitment: activation records the selected policy and leads into its implementation scene. Reviewing an option is reversible; confirming activation is not.

Map markers should point to public anchors or permitted appointments. If the actor is asleep, show their next verified service window and a safe waiting or alternate-record option. A marker must not reveal a private witness location that the player has not legitimately learned.

### 9.6 Quest-state design contract

The supplied build brief describes a QUESTS list with staged text, done predicates, locations and conditioned dialogue effects in sim/story.ts. Integrate with that system after reading the current implementation. The following is a conceptual data contract, not a claim about real runtime fields.

| Concept | Purpose | Required invariant |
| --- | --- | --- |
| Quest ID | Stable identity in saves, logs and dialogue | Unique mbx_ namespace; never reuse a base ID. |
| Stage ID | One observable step | A repeated event cannot advance unrelated steps. |
| Evidence fact | A legitimately acquired observation or record | Provenance and acquisition event persist. |
| Claim | What a witness or player says | Cannot overwrite the underlying event fact. |
| Decision | An explicit irreversible commitment | One atomic write; display its consequence before confirmation. |
| Outcome | Settled local result | Mutually exclusive results cannot coexist. |
| Reward receipt | Proof an accepted job paid out | One per quest or accepted repeatable instance. |
| Appointment | Temporary reservation of a reachable actor and place | Cancels or reschedules safely; never permanently seizes an NPC schedule. |
| Aftermath | A scene, object or service variant | Derived from settled facts and policy, with one clear precedence rule. |

Suggested example for one implementation discussion: quest mbx_m02 owns stages wage, tools, time and correction. Evidence IDs identify each acquired record. A disclosure decision stores general-public or protected-note. Completion is derived only after the chronology is supported and a correction is submitted. A reward receipt prevents payment on every subsequent conversation. Actual field names and serialization must follow the real engine once audited.

Separate observation from global truth. An object may exist before the player sees it; its evidence fact is acquired through an allowed inspection or testimony event. If the player inspected it before accepting the quest, an evidence registry can legitimately recognize that earlier observation. Do not infer inspection just because the player entered the region.

A dialogue option should carry its own precondition and effect. Preview text is pure: opening a dialogue or hovering a choice must not consume goods, set policy or pay rewards. Commit logic validates the same requirements again and records effects atomically. ink's official conditional-choice and variable examples are a useful conceptual reference for this separation [[R04](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md)].

### 9.7 Branch management and dependency safety

Main order: M01 through M12. M04 and M08 provide perspective branches that return to shared facts. M07 accepts three regional dossiers or three explicit main-line fallback inquiries. M09 accepts willing optional testimony or a public-record hearing. M10 is the only permanent governance commitment. M11 changes staging and responsibilities by policy; M12 reads settled outcomes.

Optional companion chains begin after M01. Regional chains begin after M04. Standalones begin after M01. Repeatable K01/K02 begin after M02, K03 after M03 and K04 after M11. Every card also requires POST in this edition. No optional quest silently becomes a prerequisite for the main path.

Write gates as queries over agreed facts. Avoid hardcoding a list of every possible completed-side-quest combination into one giant predicate. Define capabilities such as verified water dossier or accessible main-line water inquiry, with clear provenance. The final policy eligibility screen lists missing requirements and offers the relevant main-line task immediately.

When branches return together, retain what changed: who bore the temporary burden, which private facts stayed sealed, who agreed to help and which service remains scheduled. Rejoining the main path does not erase those consequences.

### 9.8 NPC schedules, homes and scenes

Reserve a public scene in a short verified window. Do not replace a villager's daily routine with a permanent quest pose. A scene reservation has start, cancellation and recovery behavior. When a player walks away, the NPC returns to normal work unless an accepted finite event says otherwise.

Private spaces require permission and working navigation. If the planned NPC homes are not yet complete, use the public alternatives written into the cards. Do not attach an objective to a wall and assume an interior exists behind it. Preserve the baseline NPC-count registry and the established quest people's findability.

Far-away simulation should record the same settled handover or completed shift without running a full visible animation sequence. When the player returns, render the result from state. An off-screen appointment cannot grant the player evidence they never collected, but it can produce a public record they can later inspect.

### 9.9 Save compatibility and recovery

Retain wards-of-millbrook-save-v1. Before adding anything, inspect the serializer and existing migration behavior. An additive nested narrative area may be appropriate, but that is a proposal to validate, not an assumption that arbitrary new fields survive. Preserve all old quest IDs, inventory, needs, debt, stone deliveries and ending flags.

Old saves should load with the expansion unstarted. Unknown future quest entries should not corrupt the rest of the save. A missing optional fact should default to unknown rather than inventing an event. Invalid mutually exclusive outcomes need a documented, logged repair rule based on valid receipts or a conservative unresolved state. Never solve a migration by deleting the player's old save or switching keys silently.

Each evidence item has a recovery route: a certified copy, a public note, a repeated demonstration or a consenting witness. A lost unique object cannot block a required conclusion forever. A recovery copy carries the same evidence identity and cannot be sold or repeatedly rewarded as a new acquisition.

### 9.10 QA matrix for the actual implementation

These are acceptance scenarios to run later. This documentation pass validated catalogue structure and document layout; it did not execute these in the game.

| Scenario | Expected result |
| --- | --- |
| Base save before and after full ending | Expansion stays gated until both wards and debt conditions are satisfied. |
| Tower/Chapel combinations for Ember and Censer | New acknowledgments respect the actual delivery facts and existing debt settlement. |
| No optional quests completed | M07 and M09 offer visible, affordable fallback routes to every mandatory fact. |
| Each M04 and M08 perspective | Different scene access, shared essential findings and retained local consequence. |
| Four policies and two M11 methods | Eight implementation combinations reach coherent aftermath and preserve essential services. |
| Privacy refusal at every care-related scene | Main progression remains available without unauthorized disclosure. |
| Repeated interaction and rapid double-confirm | One commitment and one reward receipt per eligible instance. |
| Save/reload after each objective and before commitment | No lost evidence, contradictory choice or repeated material consumption. |
| Actor asleep, absent, interrupted or path-blocked | A real service window, record fallback or reschedule is offered. |
| Zero crowns and low supplies | Required evidence remains accessible; survival preparation and lawful work remain available. |
| Muted audio and color-independent cues | Bells, pulses and labels remain understandable. |
| Long conversation or paused browser tab | Existing pause semantics apply consistently; no hidden real-world deadline. |
| Legal bot exploration | Bot uses player actions, pauses at uncovered commitments and records actual evidence. |
| Post-ending optional content | Dialogue reads the chosen policy without reopening or overwriting the ending. |

Verify logical state separately from a fair-play run. Unit fixtures can set initial conditions, but do not call them bot playtests. A bot trace should record accepted input, target, time, resource changes and observed result. Failed traversal is a failed run, even if a fixture can set the same completed flag.

No new narrative performance target is asserted here. Measure the real baseline first. Avoid per-frame scans of all quest dialogue or all NPC combinations. Reevaluate relevant predicates on events or bounded ticks, cache derived journal text where appropriate, and keep narrative rendering out of the generic bridge. Profile before and after the slice using the same device and scene.

### 9.11 Encounters, exploration and pacing

Do not stage sixty records conversations. The same story needs stretches of movement, uncertainty, danger, practical work and relief. These encounter proposals attach to existing cards; they add no extra catalogue entries. Build one prototype first, confirm it is enjoyable with the current controls, then estimate the rest. New visual props or enemy variants remain proposed production work.

| Quest | Playable scene | Distinct demand |
| --- | --- | --- |
| M03 | The Old Mill repeats an abandoned work shift through three service stations | Read a warning, isolate a device and cross a safe lane; a Ledger Echo pressures the route but can be contained without killing. |
| M05 | A blocked channel emits intermittent ward pulses near an accessible bypass | Choose cover and the correct isolation order; a manual sheltered route trades speed for safety. |
| L02 | Two instruments appear to agree until a full ward cycle reveals the missed sample | Observe, compare and reproduce a result; no damage or exhaustion is needed to obtain the clue. |
| RE02 | A failed route lamp leaves a patrol blind to a small real threat beyond the damaged section | Survey quietly or stage a limited clearance after confirming the danger; preserve the crate and lamp evidence independently of kills. |
| FE02/FE04 | Tracking distinguishes an innocent scavenger from a separate, genuinely dangerous hunt | Interpret tracks before choosing a target; the hunt is optional and does not prove the crate’s cause. |
| W03 | An optional hostile group uses the bridge detour while a worker needs a safe inspection window | Scout, negotiate passage where supported, take another public route or clear the finite encounter. No endless reinforcements. |
| CO03 | The player checks a beacon from two public viewpoints on a winding coastal path | Landmark navigation and a sight-line puzzle; no swimming, moving platforms or precision jumping is assumed. |
| M11 | The Auditor’s damaged projection tries to repeat an unsafe order while service faults are isolated | Identify the active fault, use safe cover and choose protection or ordered shutdown; the selected policy changes the maintenance roles. |

For the mill scene, use three plainly marked stations rather than a new conveyor physics system. One displays an obsolete work order, one demonstrates its present consequence, and one provides isolation. Existing interactions can animate a work replay around the player. A failed crossing returns the player to a safe reachable place under the game's existing damage rules; do not invent an untested teleport or immunity system.

The optional hunt needs its own small tactical identity. A proposed territorial beast protects an area, signals its charge and returns to that area rather than pursuing the player through town. Use a verified existing animal archetype first. A new antlered model or special attack is an asset/AI proposal, not a narrative prerequisite. Its availability comes from a confirmed hazard report, not from Fenn needing to prove loyalty through a kill.

### 9.12 Final confrontation: The Unfinished Measure

This is a proposed title for the damaged projection in M11, not a new permanent character. Its three phases dramatize three faulty rules. Phase one repeats an instruction after the job is already complete; the player identifies and disables the duplicate station. Phase two assigns work to an unavailable person; the player redirects it to the consenting prepared crew or isolates it. Phase three tries to withdraw protection from an unassigned household; the player activates the chosen policy's safety floor and ends that instruction.

In the protection method, an allied work action progresses while the player manages a bounded hostile projection. Give it a visible line attack, a short grounded sweep and a readable recovery interval. Damage and timing must be priced against actual player mobility, ammunition and spell costs. Avoid damage immunity that forces one specific spell. Hand-operated isolation remains available if mana or ammunition is exhausted.

In the shutdown method, the player moves through sheltered service anchors and performs the same three corrections in a longer ordered sequence. Threat comes from route timing and interruptions that can be safely reset; do not turn it into a single dialogue check. A timing-assist option can lengthen observation and input windows without changing which decisions were made. Record method and policy separately.

The projection's defeat does not erase the archive or solve unpaid maintenance forever. Its collapse should stop the coercive order, leave understandable physical changes and give the player time to visit the town before the closing scene. The final reward is recognition of a working arrangement, along with the ordinary benefits and costs of that arrangement.

For pacing, use two substantial investigation scenes at most before a change of activity. Follow a stressful encounter with a safe meal, a practical repair or a short personal conversation. This is a proposed editing target to test, not a universal rule. Optional side content lets players choose more or less danger without leaving the critical mystery unintelligible.

### 9.13 A practical quality scorecard

Score each category 0–2: absent, partial or clear. Categories are player motive, actionable objectives, evidence fairness, character agency, meaningful tradeoff, visible aftermath, continuity, recovery and production fit. This is an editorial rubric, not a validated psychometric instrument. Any zero in continuity, recovery or player clarity blocks implementation review, regardless of the total.

For The Six-Crown Loaf, the motive is to settle an apparently unpaid account; the evidence supports barter; both participants retain agency; the aftermath appears at the bakery; and the story can be staged at existing public anchors. The unverified items are the actual shelf prop, real dialogue API and reward amount. A good design score cannot substitute for those bindings.

Ask playtesters what they believed before the decision, what they expected each option to cost, and what they noticed afterward. If they cannot explain a choice, fix the information or interface before adding more lore. Ask whether the quieter scenes made the village more worth protecting; combat excitement alone cannot validate a life-sim narrative.

### 9.14 Scope for the next implementation pass

The next authorized build task should begin with a repository and bridge inventory, then implement the five-entry slice in section 7. Deliver the revision, actual files changed, a short manual route, structural test results and a legal bot trace where the bot exists. Report unsupported interactions and unresolved bindings plainly.

Do not ask one agent to implement all 60 entries in a single change. Use the staged prompts, preserve every project, and create reviewable increments. Publishing remains a separate explicit action. This package itself changes no game source, live PlayCanvas project or published build.

## 10. Copyable prompts and supporting files

The companion Narrative Prompts document contains N00–N11 and a common implementation contract. Use one phase at a time. The catalogue JSON stores all 60 cards with source lenses and acceptance scenarios. The CSV is easier for sorting, assigning production work and recording status. The included validator checks IDs, required fields, source references, dependency existence, cycles and the declared category counts; it does not prove story quality or runtime compatibility.

The separate research CSV contains the bibliography and evidence limits. Keep source IDs in authoring notes so another writer can check a claim without treating every web page as equally reliable. Search extracts are supplementary; read the underlying page before expanding their synopsis further.

## 11. Research bibliography and reading map

All web research was checked on 3 December 2026. URLs are navigation and attribution, not permission to reuse source dialogue or assets. The plot summaries in section 3 are concise paraphrases. The original catalogue and dialogue are new design proposals.

**R01.** CD Projekt RED / GDC. [10 Key Quest Design Lessons from The Witcher 3 and Cyberpunk 2077](https://gdcvault.com/play/1028897/10-Key-Quest-Design-Lessons). Primary, session abstract. Consulted: Abstract consulted; narrative brevity, consequence and production topics. Video not watched.

**R02.** CD Projekt RED / GDC. [Schrodinger's Cat in a Mercedes: Making Games with Nonlinear Narrative](https://gdcvault.com/play/1018150/Schrodinger-s-Cat-in-a). Primary, session abstract. Consulted: Abstract consulted; branching structure and production tradeoffs. Video not watched.

**R03.** Mateusz Tomaszkiewicz / Press Start. [The Indefinite Quest: developer interview](https://press-start.com.au/features/2015/11/05/the-indefinite-quest-interview-with-the-witcher-3s-mateusz-tomaszkiewicz/). Primary interview, press host. Consulted: Designer explains memorable optional characters and contextual variety.

**R04.** inkle. [Writing with ink](https://github.com/inkle/ink/blob/master/Documentation/WritingWithInk.md). Primary technical documentation. Consulted: Sections on conditional choices, variables and text consulted. No dependency installed.

**R05.** Farm-Grind community repository. [Narrative Designer workflow reference](https://github.com/Farm-Grind/claude-skills/blob/main/skills/utility-extended-narrative-designer/SKILL.md). Community workflow, unvalidated. Consulted: World bible, story seeds and canon tiers consulted; not installed or treated as authoritative.

**R06.** Warner Bros. Games. [Hogwarts Legacy FAQ](https://www.hogwartslegacy.com/en-us/faq). Official product documentation. Consulted: Setting and broad learning, exploration and combat premise.

**R07.** Wikipedia contributors. [Hogwarts Legacy](https://en.wikipedia.org/wiki/Hogwarts_Legacy). Secondary synopsis. Consulted: Core plot and ending overview; concise synopsis only.

**R08.** PowerPyx. [Hogwarts Legacy All Side Quests Guide](https://www.powerpyx.com/hogwarts-legacy-all-side-quests-guide/). Secondary walkthrough index. Consulted: Quest taxonomy and relationship-chain index. Historical exclusivity wording is not reused as current fact.

**R09.** PowerPyx. [In the Shadow of the Relic](https://www.powerpyx.com/hogwarts-legacy-in-the-shadow-of-the-relic-walkthrough/). Secondary walkthrough. Consulted: Companion climax, objective sequence and optional spell teaching.

**R10.** PowerPyx. [A Bird in the Hand](https://www.powerpyx.com/hogwarts-legacy-a-bird-in-the-hand-walkthrough/). Secondary walkthrough. Consulted: Poppy chain climax; puzzle, rescue and poacher confrontation.

**R11.** PowerPyx. [Harlow's Last Stand](https://www.powerpyx.com/hogwarts-legacy-harlows-last-stand-walkthrough/). Secondary walkthrough. Consulted: Natty chain combat climax and subsequent recovery follow-up link.

**R12.** Wikipedia contributors. [The Witcher (video game)](https://en.wikipedia.org/wiki/The_Witcher_(video_game)). Secondary synopsis. Consulted: Chapter-level plot, factions, Alvin and final conspiracy.

**R13.** GameBanshee. [Beauty and the Beast](https://www.gamebanshee.com/thewitcher/walkthrough/beautyandthebeast.php). Secondary walkthrough. Consulted: Carmen and Vincent's curse story.

**R14.** GameBanshee. [Blue Eyes](https://www.gamebanshee.com/thewitcher/walkthrough/blueeyes.php). Secondary walkthrough. Consulted: Conflicting accounts of rescue, family and consent; adult material summarized without detail.

**R15.** Wikipedia contributors. [The Witcher 2: Assassins of Kings](https://en.wikipedia.org/wiki/The_Witcher_2:_Assassins_of_Kings). Secondary synopsis. Consulted: Roche/Iorveth split and Loc Muinne convergence.

**R16.** CD Projekt RED. [The Witcher 2 English Quest Handbook](https://dlc-patcher.thewitcher.com/Bonus/Quest_Handbooks/The_Witcher_2_English_Quest_Handbook/The_Witcher_2_-_Guide_-_134x190.pdf). Primary official guide. Consulted: Selected quest sections: Claws of Madness, Little Sisters, With Flickering Heart and returning memories.

**R17.** Wikipedia contributors. [The Witcher 3: Wild Hunt](https://en.wikipedia.org/wiki/The_Witcher_3:_Wild_Hunt). Secondary synopsis. Consulted: Base-game main plot and ending categories; not a complete franchise/DLC inventory.

**R18.** Witcher.tools. [A Towerful of Mice](https://www.witcher.tools/quests/a-towerful-of-mice). Secondary walkthrough. Consulted: Misleading testimony and two tragic curse resolutions; not its evaluative ranking.

**R19.** Witcher.tools. [Carnal Sins](https://www.witcher.tools/quests/carnal-sins). Secondary walkthrough. Consulted: Investigation can stop at the wrong suspect or continue to the killer.

**R20.** CD Projekt RED. [Hearts of Stone and Blood and Wine announcement](https://www.thewitcher.com/us/en/news/991/hearts-of-stone-blood-and-wine-two-massive-expansions-for-the-witcher-3-wild-hunt). Official announcement. Consulted: Expansions are separate arcs; premise-level summary only, no historical marketing duration used as estimate.

**R21.** Wikipedia contributors. [Shin Megami Tensei (video game)](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_(video_game)). Secondary synopsis. Consulted: Tokyo crisis, time jump, Cathedral and Law/Chaos/Neutral outcomes.

**R22.** Megami Tensei Wiki contributors. [List of Shin Megami Tensei Items](https://megamitensei.fandom.com/wiki/List_of_Shin_Megami_Tensei_Items). Community reference, search extract. Consulted: Gate Orb, route-specific Masakado armor and Golden Apple/Cerberus. Search extract used; full page unavailable.

**R23.** Wikipedia contributors. [Shin Megami Tensei II](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_II). Secondary synopsis. Consulted: Manufactured messiah, Millennium hierarchy and route outcomes.

**R24.** Berserker_Blade / GameFAQs. [Shin Megami Tensei II Guide and Walkthrough](https://gamefaqs.gamespot.com/snes/581299-shin-megami-tensei-ii/faqs/53082). Community walkthrough. Consulted: Masakado restoration and explicitly optional Sealed Cave; restoration is not classified as optional here.

**R25.** Wikipedia contributors. [Shin Megami Tensei III: Nocturne](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_III:_Nocturne). Secondary synopsis. Consulted: Conception, Reasons, Manikins and ending families.

**R26.** Samurai Gamers. [Nocturne HD: Labyrinth of Amala guide](https://samurai-gamers.com/shin-megami-tensei-iii-nocturne-hd-remaster/labyrinth-of-amala-walkthrough-and-guide/). Secondary walkthrough. Consulted: Version-specific optional dungeon, Kalpas and True Demon route commitment.

**R27.** Samurai Gamers. [Nocturne HD: Puzzle Boy guide](https://samurai-gamers.com/shin-megami-tensei-iii-nocturne-hd-remaster/puzzle-boy-guide/). Secondary guide, search extract. Consulted: Asakusa minigame; corroborated with Neoseeker search extract.

**R28.** Wikipedia contributors. [Shin Megami Tensei IV](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_IV). Secondary synopsis. Consulted: Mikado/Tokyo reveal, factions, alternate worlds and endings.

**R29.** Megami Tensei Wiki contributors. [Quests in Shin Megami Tensei IV](https://megatenwiki.com/wiki/Quests_in_Shin_Megami_Tensei_IV). Community quest index. Consulted: Main/Challenge taxonomy and route-dependent mandatory challenge content.

**R30.** Megami Tensei Wiki contributors. [Nozomi (Shin Megami Tensei IV)](https://megatenwiki.com/wiki/Nozomi_(Shin_Megami_Tensei_IV)). Community character reference. Consulted: Film introduction, repeated cooperation and eventual fairy-community role; distinguish Apocalypse.

**R31.** Wikipedia contributors. [Shin Megami Tensei V](https://en.wikipedia.org/wiki/Shin_Megami_Tensei_V). Secondary synopsis. Consulted: Creation and Vengeance plots; concise combined synopsis.

**R32.** Atlus. [Shin Megami Tensei V: Vengeance official site](https://atlus.com/smt5v/). Official product documentation. Consulted: Two story canons and expanded exploration; premise and version distinction.

**R33.** RPG Site. [SMT V: Vengeance quest guide](https://www.rpgsite.net/feature/11920-shin-megami-tensei-v-vengeance-quest-guide-walkthrough-all-quests-how-to-complete-them-rewards). Secondary walkthrough and index. Consulted: Mutually exclusive clients, Khonsu chain, and Creation/Vengeance quest differences.

**R34.** Megami Tensei Wiki contributors. [Quests in Shin Megami Tensei V](https://megatenwiki.com/wiki/Quests_in_Shin_Megami_Tensei_V). Community index, search extracts. Consulted: Quest-name navigation; not an exhaustive plot reading.

**R35.** PowerPyx. [Hogwarts Legacy All Main Quests](https://www.powerpyx.com/hogwarts-legacy-all-main-quests-guide/). Secondary index. Consulted: Further-reading navigation for main quest order.

**R36.** Nightsolo. [The Witcher 1 Side Quests](https://www.nightsolo.net/games/witcher1/side.html). Community walkthrough, search extract. Consulted: Further-reading index and optional quest navigation.

**R37.** Nightsolo. [The Witcher 2 Checklist](https://www.nightsolo.net/games/witcher2/checklist.html). Community index, search extract. Consulted: Optional quest navigation; official handbook takes priority for plots.

**R38.** Witcher.tools. [Quest index](https://www.witcher.tools/quests). Secondary navigation. Consulted: Further-reading entry point for Witcher 3 quests; not every entry researched.

**R39.** Megami Tensei Wiki contributors. [Challenge Quest: Champion](https://megamitensei.fandom.com/wiki/Challenge_Quest/Champion). Community reference, search extract. Consulted: Nozomi-chain titles and Rebirth of the Lady prerequisites.

**R40.** Neoseeker. [Nocturne HD: Asakusa](https://www.neoseeker.com/shin-megami-tensei-iii-nocturne-hd-remaster/Asakusa). Secondary guide, search extract. Consulted: Puzzle Boy detour and Geis reward corroboration.

### Further reading by game

For Hogwarts Legacy, use R35 for main order and R08 for side/relationship categories. For The Witcher, use R36 and the individual quest references. For The Witcher 2, the official handbook R16 is the strongest quest-by-quest reading source here, with R37 as a checklist. For The Witcher 3, R38 is a navigation entry and R18/R19 are the two deeply examined cases in this package.

For SMT I, R21 and R22 establish the main/route context and selected item-linked activities; no complete optional-quest census is claimed. For SMT II, R24 provides a long walkthrough, including the explicitly optional cave. For Nocturne, read the version-specific R26 alongside R25, and use R27/R40 for the puzzle detour. For SMT IV, R29 is the Main/Challenge index and R30/R39 support the recurring-client example. For SMT V, use R33 and R34 while checking each entry's canon/version label against R32.

### Coverage statement

All nine requested titles have a main narrative synopsis, branch discussion, selected side or interwoven-story examples, objective-design analysis and original Millbrook applications. The package includes 60 proposed Millbrook quest entries. It does not claim every source-game side quest was read, every DLC plot was covered, any community skill was installed, or any quest was implemented or playtested in the current game.
