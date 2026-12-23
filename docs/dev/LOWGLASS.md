# The Weight of Rain (Lowglass): an unfinished chapter

Off in every ordinary build. `LOWGLASS=1 node playcanvas/build.mjs` (or `LOWGLASS=1 npx vite build`) switches it on for a preview.
With it off, no text, map or rule of the chapter is in the bundle; `playcanvas/tests/lowglass/absent.cjs` checks that.

**What can be played (23 Dec 2026).** The first two jobs. The morning after the Charter closes, a tin cup knocks in the kitchen.
*A Quarter Inch of Thursday* runs from the cup to the well rope, Lira or her labelled shelf, and three bars at the mill siding.
*Hands Off the Line* is under the mill in Chalk Landing: two survey marks with Veya, a hanging parcel, one Gauge Hound, and the
stair. It pays four crowns once and leaves two techniques, Sounding and Haul. The gates it opens lead to rooms not built yet, and
they say so.

| Part | Where |
|---|---|
| Rules, no engine | `src/sim/lowglass/`: progress, rooms, map, controller, travel, fork, combat, profiles, sockets, quests |
| Shapes | `src/render/lowglass/`: kit, z0, z1, room, gauge, effects, presentation |
| Screens | `src/ui/lowglass.ts`, and the panels in `src/lowglass_play.ts` |
| Glue | `src/lowglass.ts` (rooms, fork, saves), `src/lowglass_play.ts` (places, machines, people) |
| Hooks in the game | `lowglass?.` in `src/main.ts`; `registerQuests` in story.ts; `nameHits` in recap.ts |

**Saves.** The save version is unchanged. Progress is in story flags starting `lg:`; a visit in progress is `extra.lowglass`. An ordinary
build opens such a save outside the mill and first keeps a copy under `wards-of-millbrook-recovery-<slot>`.

**Module-level tables are marked `@__PURE__`.** Without the mark the bundler keeps them in ordinary builds.

**Tests.** `npm run test:lowglass` (no browser). In a page: `BUNDLE=<LOWGLASS build>/game.js node playcanvas/tests/lowglass/<name>.cjs <outdir>`
for lifecycle, travel, fork, landing, plate, hound, sockets and slice. `RENDERER=three` builds the same page on three.js's own renderer.

**Standing decisions.** The mill road's hound pack still lives about 15 m from the siding; the chapter adds no enemy above ground, and Lira
and the shelf card warn you. Auto Play leaves the chapter's jobs alone and hands you the controls at the arch.
