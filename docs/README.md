# Wards of Millbrook — documentation index

This is the landing page for everything written about the game. It lives with the code: a change to gameplay, quests,
AI, navigation, saves or the build updates the pages it touches in the same commit (the procedure is
[`.claude/skills/millbrook-docs/SKILL.md`](../.claude/skills/millbrook-docs/SKILL.md)). Check coverage with
`npx tsx scripts/docs/check.ts`.

## For players
- [Player guide](player/GUIDE.md): what the game is, the controls (read from the game's own bindings), the interface,
  travel, the body, combat, work and money, saving, and Auto Play.
- [Playing on a phone or tablet](player/MOBILE.md): opening and installing it, the touch controls, Auto Play, game controllers, saves.
- [Walkthrough](player/WALKTHROUGH.md): a first session, the main story to each ending, the Charter of the Living and
  The Weight of Rain after it, with the level of evidence for each route. **Spoilers** are marked.
- [Quest lookup](reference/stories/): every quest, by arc (generated from the game data; **spoilers**).

## For developers
- [Build guide](dev/BUILD.md): from a fresh checkout to a playable browser build, the PlayCanvas side, releases and
  recovery, common errors.
- [The Weight of Rain](dev/LOWGLASS.md): the chapter after the Charter, where its code is, its tests, and how to leave it out
- [Architecture](TDD.md) (budgets and structure) and the [design](DESIGN.md) with its per-system modules in [`gdd/`](gdd/README.md).
- [Feature catalogue](reference/FEATURES.md): every system with its id, what the player sees, how it works from input to
  result, its save impact, its tests and its history.
- [Story catalogue](reference/STORIES.md): how the base game's story and the Charter were designed and built, with one
  generated record per quest in [`reference/stories/`](reference/stories/).
- [World and navigation](reference/WORLD.md): the map, regions, roads, gates and locked crossings, the walk grids, the
  townsfolk's routes, and the navmesh pilot.
- [Auto Play](reference/AUTOPLAY.md): the five modes, how a task is chosen and recovered, the reviewed legacy checks, and
  the test driver.
- [Test records](dev/TESTS.md): every suite and harness, how to run it, and the latest results.
- [Requirement matrix](dev/REQUIREMENTS.md): every P, N and Charter id, where it lives, what ran, and what is left.
- Mobile: [what was researched and why it is built this way](dev/MOBILE-RESEARCH.md), [compatibility](qa/MOBILE-COMPATIBILITY.md),
  [performance](qa/PERFORMANCE.md), and the [audit](qa/AUDIT-0.11.0.md) it started from.
- [Known issues and what is left](dev/KNOWN-ISSUES.md)
- [Versions](dev/VERSIONS.md): the public build, the development branch and each tested candidate.
- [Changelog](CHANGELOG.md) (newest first, with an Unreleased section) and [decision records](ADR.md).

## Older and supporting pages
[Status](STATUS.md) · [Roadmap](ROADMAP.md) · [Workflow](WORKFLOW.md) · [Art bible](ART_BIBLE.md) ·
[UX and accessibility](UX_ACCESSIBILITY.md) · [Provenance](PROVENANCE.md) · [QA evidence](qa/README.md) ·
PlayCanvas port: [`playcanvas/README.md`](../playcanvas/README.md), [`playcanvas/audit/`](../playcanvas/audit/) ·
Narrative packs: [`narrative/`](../narrative/) (N00–N11 and the [handover](../narrative/N11_HANDOVER.md)).
