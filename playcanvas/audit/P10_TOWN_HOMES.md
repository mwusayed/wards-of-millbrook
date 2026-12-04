# P10 — Town homes and reliable routes

Status: in progress. Sections are filled in as each part is verified.

## Bot pathfinder audit (guide section 7)

The bot's pathfinder is `playcanvas/bridge/autoplay/nav.ts` (Stage A). Read from the source on 2026-12-04:

| Property | Bot (bridge) | Game navigation (`src/sim/nav.ts`, P10) |
| --- | --- | --- |
| Cell | 0.25 m (`CS`) | 0.25 m (`NAV_CELL`) |
| Actor radius | 0.30 m (`R`), one class | per grid; 0.30 m for townsfolk (`NAV_NPC_RADIUS`), cached per radius |
| Inflation | cell centre inside the box grown by R on each axis (square corners) | whole cell at least the radius from every box (rounded corners), so any point in a free cell is clear |
| Colliders skipped | `h <= 0.62` m: the player steps up | `h <= 0.05` m: townsfolk cannot step up |
| Extra blocking | cells the bot got stuck in three times (saved in its memory), and short-lived cells around a stuck bot | none; locked doors only |
| Neighbours | 8, no squeezing past corners | 8, no squeezing past corners |
| Heuristic | octile × 1.2 (inconsistent: shorter routes can be missed) | octile, unweighted (consistent with costs 1 and √2); checked against a reference Dijkstra over 200 random fields |
| Costs | `Float32Array` | `Float64Array` (P08 found Float32 costs dropping nodes) |
| Start and goal | both moved to the nearest free cell up to 27 rings (6.75 m) away, silently | goal refused when the actor cannot stand there; a start or goal whose cell is not fully free joins the grid within 0.75 m along a line that crosses no box |
| Failure | `null` | a reason: `start-blocked`, `goal-blocked`, `no-route`, `out-of-region` |
| Smoothing | Bresenham line of sight; a diagonal step does not check its two side cells | cell traversal that needs both side cells free where the line passes a cell corner |
| Regions | vale 688 × 704 cells (484,352), mill 320 × 400, chapel 320 × 400 | town 376 × 272 cells (102,272); one grid per floor and radius, built when first needed |
| Memory | 17 bytes a cell (cells, costs, two stamps, parents): about 8.2 MB for the vale | the same layout without the learned cells: about 1.7 MB for the town |
| Doors and floors | none | open, closed (passable) and locked doors; floors joined by stair links |

Decision: the bot keeps its own pathfinder in Stage B (guide section 7: "Stage A can continue its existing private pathfinder
while the later service is validated"). Its higher step-up, learned cells and per-player snapping suit a player character, not
a townsperson. The game's simulation does not import it, and it does not import the game's service.
