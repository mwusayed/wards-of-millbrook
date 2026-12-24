# Performance and optimisation report, 0.11.0

**No frame rate has been measured on a phone, a tablet or a computer with a graphics card.** The machine used here has two processor cores and
draws in software, so its frame times say nothing about yours. The goals (30 frames a second on a low-end phone, 30–45 on an ordinary one, 60 on a fast
one and on a laptop) are therefore **not confirmed**. What follows is what can be counted. Requirement P19 stays open.

## Draw calls, counted

First person, by day, an emulated 844×390 phone at three dots a point (`playcanvas/tests/mobile/quality.cjs`, 24 December 2026).

| Quality | Square | East gate | Raider camp | Brookfield | Ashford | Fernhollow | Gullhaven | Canvas |
|---|---|---|---|---|---|---|---|---|
| Battery saver | 141 | 199 | 171 | 136 | 108 | 86 | 68 | 675×312 |
| Phone, light | 134 | 192 | 170 | 129 | 110 | 87 | 68 | 844×390 |
| Phone | 242 | 296 | 259 | 213 | 194 | 175 | 149 | 1266×585 |
| Phone, fast | 271 | 353 | 313 | 294 | 206 | 183 | 165 | 1688×780 |
| Laptop | 375 | 446 | 399 | 388 | 287 | 247 | 217 | 1266×585 |
| Graphics card | 375 | 451 | 397 | 393 | 287 | 247 | 249 | 1688×780 |

The engine's makers suggest 100–200 for low-end phones. *Phone, light* is inside that in all seven places; *Phone*, the first guess on a newer phone, is above it in four.

**The same picture, before and after** (shadows low, `playcanvas/tests/mobile/same.cjs`):

| Place | Before | After | | Place | Before | After |
|---|---|---|---|---|---|---|
| Square | 720 | 380 | | Raider camp | 754 | 398 |
| Home | 691 | 296 | | Ashford | 388 | 266 |
| East gate | 916 | 436 | | Brookfield | 726 | 376 |
| West gate | 851 | 434 | | Fernhollow | 460 | 227 |
| Vale road | 451 | 285 | | Gullhaven | 330 | 201 |

The most any picture changed was 0.26% of its dots.

## What was done

1. **Static things are merged by colour.** Plain-coloured walls, posts and roofs share one material with the colour painted on their corners.
2. **Things that move stay whole but become one piece:** gate leaves, bushes, the Charter's props.
3. **Far tree and grass sets are not drawn** past the view distance.
4. **One near shadow map** (34 m) in place of two for phones.
5. **The canvas** is capped in dots per point, by quality, and shrinks by steps while frames are slow. Text and buttons stay sharp: they are not in it.
6. **Six qualities.** A new phone starts on *Phone* or *Phone, light* by its memory and cores. If even the lowest resolution is slow, the game goes one lighter and says so.
7. **Behind an open panel** a phone draws eight times a second, and nothing at all while the page is hidden.
8. **The draw counter** (F3) reads each frame's own count. It could show none, or several frames together.

Never reduced at any quality: enemy warnings, quest objects and markers, the compass, prompts. `quality.cjs` checks this.

## Processor and memory

- One pass of the bridge that hands the scene to the engine: 0.72 ms on this machine, graphics excluded.
- The download is 5.4 MB for the installable game, once. The game's own code is 0.7 MB compressed.
- Merging keeps the original shapes for collisions, so memory use rises slightly. It was not measured on a phone.

## How to measure it on your own phone

1. Settings, Graphics, Performance overlay: On.
2. Stand in Millbrook's square at midday, then at the east gate, a minute each. Note *fps* and *1% low*.
3. Fight on the mill road, then play for fifteen minutes and note them again: a warm phone slows down.
4. Write down the phone, the browser, the quality and whether it was installed. Those numbers would close P19 for that phone.
