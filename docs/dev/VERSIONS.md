# Versions

The game's own number (`package.json` `version`) stayed at 0.9.4 from the start of the PlayCanvas port until 0.9.11, so builds
0.9.5–0.9.10 call themselves 0.9.4 inside. From 0.9.11 the two agree. PlayCanvas publishes carry their own labels and build ids. Each bundle's manifest records the commit it was built
from and whether the tree was clean (`playcanvas/build.mjs`); `__autoplay.build` reports the same in a running game.
The title screen shows the version from 0.9.11 (before that it read "v0.9.3" whatever the build).

**Save compatibility:** one key, `wards-of-millbrook-save-v1`, and one format for every row below. The Charter keeps
its state in `story.flags` (`mbx:` keys), so older saves load in newer builds. A save from the original Three.js build
loads too (`playcanvas/tests/fixtures.cjs`).

| Build | Source | Date | Label | PlayCanvas | Published | Evidence |
|---|---|---|---|---|---|---|
| Original web build | `main` | Nov 2026 | 0.9.4 | — | — | `docs/qa/evidence/` |
| First PlayCanvas primary | `e6ca586` (its build is byte-identical to the deployed v0.9.5 bundle: `playcanvas/audit/P01_CONSOLIDATION.md`) | 2 Dec 2026 | 0.9.5 | build 799017 (that this id is the 0.9.5 bundle is likely, not recorded) | yes (former primary) | `playcanvas/audit/P24_RELEASE.md` §8 |
| Candidate 2 (F5) | `cc334b1` | 13 Dec | 0.9.6 | 802535 | yes | P24 §7 |
| Candidate 3 (P18 glow) | `9b235f4` (record `bd1a132`) | 13 Dec | 0.9.7 | 802536 | yes (primary, then replaced) | P24 §8 |
| Candidate 4 (P17) | record `e32de6c` | 13 Dec | 0.9.8 | 802542 | yes (primary until 19 Dec) | P24 §9, `evidence/rc4/` |
| Candidate 5 | bundle from `a81465b`; loader fix and publish record `a4fc6aa` | 19 Dec | 0.9.9 | 804814 (job #132888); 804813 broken, kept | public from 19 Dec until 23 Dec; the build to roll back to | P24 §10, `evidence/rc5/` (sha256 `3714c6b9…`) |
| N-pack (the Charter) | `819f80a` | 19–20 Dec | — | — | no (development branch) | `narrative/N11_HANDOVER.md` |
| Candidate 6 (the Charter) | `1da55cb`, built clean (`dirty: false`) | 20 Dec | 0.9.10 | 804921 (https://playcanv.as/b/c4e4ec3c), **not primary** | published, never public | `playcanvas/audit/evidence/rc6/` (sha256 `1a247b2f…`) |
| Candidate 7 | `85230c5`, built clean (`dirty: false`) | 22 Dec | 0.9.11 | not uploaded | **no** | `playcanvas/audit/evidence/rc7/` (game.js.gz 539,111 B, sha256 `ce18d2cb…`), [tests](TESTS.md#0911-candidate-22-december-2026) |
| Candidate 8 | `7768e38`, built clean | 23 Dec | 0.9.12 | approved as the public build by the owner on 23 Dec; not uploaded (Chrome was not reachable), replaced by candidate 9 | not yet | `playcanvas/audit/evidence/rc8/` (game.js.gz 539,143 B, sha256 `836141cb…`): candidate 7 plus the "Debt cleared" line. Rerun on it: 581 headless checks, loader, ui, waystone, control, fixtures, one full Charter run |
| Candidate 9 | `717ae6e`, built clean (`dirty: false`) | 23 Dec | 0.9.13 | not uploaded, replaced by candidate 10 | not yet | `playcanvas/audit/evidence/rc9/` (game.js.gz 542,763 B, sha256 `e21e39d9…`), [tests](TESTS.md#0913-candidate-23-december-2026) |
| Candidate 10 | `3ec525e`, built clean (`dirty: false`) | 23 Dec | 0.9.14 | job #135195, https://playcanv.as/b/1d8c6b94 | **yes: the public build** at https://playcanv.as/p/C17x3tGW/ since 23 Dec 2026 | `playcanvas/audit/evidence/rc10/` (game.js.gz 543,797 B, sha256 `6aa9b3b4…`), [tests](TESTS.md#0914-candidate-23-december-2026) |
| Candidate 11 (The Weight of Rain) | `9ac723b`, built clean (`dirty: false`) | 24 Dec | 0.10.0 | job #136158, https://playcanv.as/b/9239605c | published, **not primary** | `playcanvas/audit/evidence/rc11/` (game.js.gz 670,141 B, sha256 `b8e15549…`), [tests](TESTS.md#0100-candidate-24-december-2026) |
| Candidate 12 (0.10.0 with its title card) | `b8065d4`, built clean (`dirty: false`) | 24 Dec | 0.10.1 | job #136170, https://playcanv.as/b/8cfe3d82 | published, **not primary**; waits for the owner | `playcanvas/audit/evidence/rc12/` (game.js.gz 670,118 B, sha256 `4d3c7126…`), [tests](TESTS.md#0101-candidate-24-december-2026) |
| Candidate 13 (phones and tablets) | `c0789d6`, built clean (`dirty: false`) | 25 Dec | 0.11.0 | not uploaded | **no**; waits for the owner | `playcanvas/audit/evidence/rc13/` (game.js.gz 709,116 B, sha256 `4d0b0d4c…`), [tests](TESTS.md#0110-candidate-25-december-2026) |

**0.10.1 for Windows (24 Dec 2026).** The same bundle as candidate 12 in a program of its own: `Wards-of-Millbrook-0.10.1-Windows.zip`, 147,235,175 B, sha256
`8e745e3a…`. Too big for the repo; made by `desktop/build.mjs` ([build](BUILD.md)).

**Candidate 6 notes.** Asset 319178817's file was replaced in place with the 537,517 B bundle (served bytes checked against the
hash, gzip magic present), with the loader unchanged since `a4fc6aa`. Checked locally before upload: it boots to the title and starts a
new game with no page errors. Checked on the published build URL (https://playcanv.as/b/c4e4ec3c): it boots to the title, and the running game reports build `1da55cb849c4`, `dirty: false`.
**Don't make 804921 primary:** it has the M02 softlock (fixed in 0.9.11). The Editor's `main` branch now holds the 0.10.1 bundle: any new
publish from it ships that. To put 0.9.9 back in the Editor, rebuild it from `a81465b` in a clean checkout (`node playcanvas/build.mjs`), check sha256 `3714c6b9…` and 431,566 B, then upload it the same way (the `evidence/rc5/` folder is not in the repo).

**Unverified mappings.** Which PlayCanvas build id carried 0.9.5 is not recorded (799017 is the likely one); marked as
such rather than guessed. The candidate rows' bundle hashes are in
P24_RELEASE.md.
