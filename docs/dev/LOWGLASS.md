# The Weight of Rain (Lowglass)

The chapter after the Charter: ten main jobs, eight side stories, two paid rounds, seven rooms under the Old Mill, six fork
techniques, twelve hand machines, eight kinds of old machinery. It is in every ordinary build from 0.10.0.
`LOWGLASS=0 node playcanvas/build.mjs` leaves it out, and then no text, map or rule of it is in the bundle
(`playcanvas/tests/lowglass/absent.cjs` checks that). How to play it: [walkthrough](../player/WALKTHROUGH.md#the-weight-of-rain-after-the-charter).
Each job's stages: [records](../reference/stories/weight-of-rain.md).

| Part | Where |
|---|---|
| Rules, no engine | `src/sim/lowglass/`: progress, quests, jobs, rounds, hints, rooms, map, works, controller, travel, weather, fork, combat, profiles, machines, crew, boss, sockets |
| Shapes | `src/render/lowglass/`: kit, z0 (kitchen and siding), z1 (the landing), halls (the other six rooms), gauge, crew (the machines), room, effects, presentation |
| Screens | `src/ui/lowglass.ts` (the fork's bank), and the panels in `src/lowglass_play.ts` and `src/lowglass_works.ts` |
| Glue | `src/lowglass.ts` (rooms, fork, saves), `src/lowglass_play.ts` (kitchen, siding, landing), `src/lowglass_works.ts` (rooms Z2 to Z7), `src/lowglass_foes.ts` (bodies of the machines) |
| Auto Play | `playcanvas/bridge/autoplay/works.ts` |
| Hooks in the game | `lowglass?.` in `src/main.ts`; `registerQuests` in story.ts; `nameHits` in recap.ts |

**Rooms.** One room stands at a time, in a staging space far from the town. A room is plain data (walls, doors, pads, places to press
E) in `src/sim/lowglass/works.ts` and `map.ts`; `faults` in `rooms.ts` refuses one that cannot be walked, and a refused room leaves you
where you were. A gate that starts shut names what it cuts off (`behind`).

**Every step has a way by hand.** No job needs mana, a technique, a fight or a shift worker. `tests/lowglass_story.test.ts` walks all 288
combinations of policy, M11 method, closing, account, outlet and heel order.

**Saves.** The save version is unchanged. Progress is in story flags starting `lg:`; a visit in progress is `extra.lowglass`. A build
without the chapter opens such a save outside the mill and first keeps a copy under `wards-of-millbrook-recovery-<slot>`.

**Two rules for code that must vanish with `LOWGLASS=0`.** Module-level tables are marked `@__PURE__`, and a caller outside the chapter tests
`__WARDS_LOWGLASS__` itself: a constant imported from another file is not enough for the bundler.

**Tests.** `npm run test:lowglass` (13 programs, no browser). In a page: `BUNDLE=<build>/game.js node playcanvas/tests/lowglass/<name>.cjs <outdir>`

| Name | What it does |
|---|---|
| `slice` | the kitchen to the landing and home, by key |
| `chapter` | the landing to the cup, three times: quiet (no blow, no mana), night (nobody on shift, reloads), fight (every machine broken) |
| `works` | falls, ice, cage, wind, Peal, both guards, side stories, rounds, calendar, hints, room sound, lost screen, no storage |
| `whole` | Auto Play goes on from a save `playtest/bot-run.cjs` left at the end of a played Charter, through the whole chapter |
| `autoplay` | Auto Play does the whole chapter by hand and stops at both permanent choices |
| `screen` | 800×600, 960×540 and 1366×768 with the largest HUD: every prompt and panel seen, reached with Tab, pressed, closed |
| `budget` | shapes per room, twenty round trips with nothing left behind, and random stumbling through every room |
| `lifecycle`, `travel`, `fork`, `landing`, `plate`, `hound`, `sockets` | one part each |

**A quick look.** `node playcanvas/lowglass-preview.mjs <out.html>` makes one file with a sample save on the morning the chapter opens. It keeps
its own saves and cannot touch yours.

**Standing decisions.** The mill road's hound pack still lives about 15 m from the siding; the chapter adds no enemy above ground, and Lira
and the shelf card warn you.
