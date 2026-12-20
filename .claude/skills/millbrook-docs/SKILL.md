---
name: millbrook-docs
description: "Keep the Wards of Millbrook player guide, feature and quest references, build instructions, tests, and changelog current. Use for changes to gameplay, quests, dialogue, AI, navigation, maps, saves, build tools, or release records."
---

# Maintain Millbrook documentation

1. Open the project docs index, `docs/README.md`. Find the affected feature ids (`docs/reference/FEATURES.md`) and story
   ids (the quest's own id, e.g. `mbx_m04`, recorded in `docs/reference/stories/`), the build or save notes
   (`docs/dev/BUILD.md`, `docs/dev/VERSIONS.md`) and the relevant tests (`docs/dev/TESTS.md`).
2. Inspect the change through its actual game entry point: input or simulation → `src/sim/` rules → `src/render/` or
   `src/ui/` result (see the frame flow at the top of FEATURES.md). Use code, assets, content data, tests and git
   history (`git log -S'<symbol>'`, `git log --follow <file>`) to establish behaviour and design provenance. Where a
   reason cannot be found, say so and name the sources inspected.
3. Update the affected records:
   - after any quest or dialogue change, run `npx tsx scripts/docs/gen-stories.ts` (the generated records are never
     edited by hand);
   - edit FEATURES.md, WORLD.md or AUTOPLAY.md for system changes; the player guide or walkthrough for player-visible ones;
   - add a line under **Unreleased** in `docs/CHANGELOG.md`, and a decision record in `docs/ADR.md` for a
     consequential choice;
   - update VERSIONS.md for any build or release.
4. Check links and ids with `npx tsx scripts/docs/check.ts` (it must print "no problems"). Run the relevant existing
   tests:
   - `npm run test:sim`, `npm run test:charter`, `npm run test:routine`;
   - `npx tsc --noEmit` and `npx tsc -p playcanvas/tsconfig.check.json --noEmit`;
   - the browser suite or playtest segment named in TESTS.md, after `node playcanvas/build.mjs`; one browser at a time.

   Record what was verified, what changed and any remaining gaps.
5. Keep the docs in the same commit as the source and tests they describe. Leave a brief handoff with the affected ids
   and evidence paths (under playcanvas/audit/).
