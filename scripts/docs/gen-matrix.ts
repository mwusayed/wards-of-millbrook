// Writes docs/dev/REQUIREMENTS.md: one row per P, N and Charter id, with where it lives, what tests name it, and what
// was run on the audited build. Status words are kept apart on purpose: implemented, tested, accepted, published.
//   npx tsx scripts/docs/gen-matrix.ts
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { QUESTS } from '../../src/sim/story';
const read = (f: string) => readFileSync(f, 'utf8');
const simFiles = readdirSync('src/sim').filter(f => /^charter.*\.ts$/.test(f)).map(f => 'src/sim/' + f);
const testFiles = readdirSync('tests').filter(f => /^charter.*\.test\.ts$/.test(f) && f !== 'charter_order.test.ts');
const run = JSON.parse(read('docs/dev/audit-run.json')) as { commit: string; date: string; sha: string; routes: Record<string, string>; p: Record<string, string> };
const routesOf = (id: string) => Object.entries(ROUTE_IDS).filter(([, s]) => s.has(id)).map(([r]) => r);
const src = read('playcanvas/tests/charter.cjs');
const ROUTE_IDS: Record<string, Set<string>> = {};
{ // which route's code names which quest: the file is a list of `route('X', …)` / `async function routeX` blocks
  const marks = [...src.matchAll(/(?:async function route([A-Z])\b|(?:routes?|R)\.([A-Z]) = async|^\s*([A-Z]): async)/gm)].map(m => ({ r: m[1] ?? m[2] ?? m[3], i: m.index! }));
  marks.forEach((m, k) => { const body = src.slice(m.i, marks[k + 1]?.i ?? src.length); ROUTE_IDS[m.r] = new Set([...body.matchAll(/mbx_[a-z]+\d\d/g)].map(x => x[0])); });
}
const KIND: Record<string, string> = { m: 'Main', t: 'Tolan', l: 'Lira', ma: 'Maren', re: 'Renn', fe: 'Fenn', ya: 'Yara', e: 'Ashford (E)', w: 'Fernhollow (W)', co: 'Gullhaven (CO)', s: 'Village', k: 'Repeatable' };
const NOTE: Record<string, string> = {
  mbx_m02: 'Was a permanent softlock when the remedy story (ya01) came first; fixed 22 Dec 2026.', mbx_ya01: 'Its first step was skipped when M02 came first; fixed 22 Dec 2026.',
  mbx_m03: 'Unavailable-witness fallback: never needed in normal schedules (the clerk and Lira overlap all day).', mbx_e03: 'Owner decision: the new household is a letter on the board, not a person.',
  mbx_w03: 'Owner decision: the "bridge" is Fernhollow\'s marsh boardwalk.', mbx_k02: 'Owner decision: each road has one route, so no fast/safe route choice.', mbx_k03: 'Owner decision: the work yard is in hound country.',
};
const rows = QUESTS.filter(q => q.id.startsWith('mbx_')).map(q => {
  const file = simFiles.find(f => read(f).includes(`id: '${q.id}', name`))!, line = read(file).split('\n').findIndex(l => l.includes(`id: '${q.id}', name`)) + 1;
  const tests = testFiles.filter(f => read('tests/' + f).includes(q.id)).map(f => f.replace('.test.ts', '')), rs = routesOf(q.id), main = /^mbx_m\d/.test(q.id);
  const played = [main ? 'Auto Play M01–M12: 5 seeds on 0.9.13, 1 on 0.11.0' : '', /^mbx_(m0[1-9]|e|w|co)/.test(q.id) ? 'three-region run on 0.9.13' : '', q.id === 'mbx_k02' ? 'delivery, payout, double claim' : '', rs.length ? rs.map(r => `${r} ${run.routes[r] ?? 'not run'}`).join(', ') : ''].filter(Boolean).join('; ') || 'headless only';
  return `| ${q.id} | ${KIND[q.id.match(/mbx_([a-z]+)/)![1]]} | ${q.name} | \`${file.replace('src/sim/', '')}:${line}\` | ${tests.join(', ') || '—'}${/mbx_k0/.test(q.id) ? '' : ', any-order'} | ${played} | ${NOTE[q.id] ?? ''} |`;
});
const P: [string, string, string, string, string][] = [
  ['P00', 'Source and access inventory', '`playcanvas/audit/P00_AUDIT.md`', 'document', ''],
  ['P01', 'One source, one branch', '`playcanvas/build.mjs`', 'document', ''],
  ['P02', 'Baseline evidence', '`playcanvas/audit/P02_BASELINE.md`', 'document', ''],
  ['P03', 'Auto Play rebuilt: lifecycle, safe release', '`playcanvas/bridge/autoplay/`', 'control', ''],
  ['P04', 'Five modes and memory', '`autoplay/modes.ts`, `memory.ts`', 'modes', ''],
  ['P05', 'Self-care and Explore', '`autoplay/selfcare.ts`, `explore.ts`', 'planners', ''],
  ['P06', 'Fortune', '`autoplay/fortune.ts`', 'planners', ''],
  ['P07', 'Side Stories', '`autoplay/sidestories.ts`', 'planners', ''],
  ['P08', 'Residents and homes audit', '`playcanvas/audit/P08_AUDIT.md`', 'document', 'Owner choices O1–O3 (Pip, upper floors, Garth).'],
  ['P09', 'Routines and the pilot home', '`src/sim/routine.ts`, `src/render/life.ts`', 'life', ''],
  ['P10', 'Town homes and routes', '`src/sim/nav.ts`, `src/render/town-homes.ts`', 'life', 'Upstairs exists in tests only (no approved home has a second floor).'],
  ['P11', 'Activity animation, interruptions', '`src/render/acts.ts`, `cues.ts`', 'life', 'The sound cues have never been listened to by a person.'],
  ['P12', 'Seven days of town life', '`src/sim/routine.ts`', 'headless', 'Full browser week last run 5 Dec 2026, not on this build.'],
  ['P13', 'Enemy navigation', '`src/sim/enemynav.ts`', 'enemy-nav', 'The drowned stay on the old movement (owner decision).'],
  ['P14', 'Hearing and search', '`src/sim/senses.ts`', 'enemy-sense', 'Imps stay deaf (owner decision).'],
  ['P15', 'Help calls and pack roles', '`src/sim/calls.ts`', 'enemy-ai', 'On.'],
  ['P16', 'Cover and fear', '`src/sim/cover.ts`', 'enemy-ai', 'On.'],
  ['P17', 'Day and night habits', '`src/sim/habits.ts`, `src/render/enemies.ts`', 'habits', 'Wired since 0.9.8.'],
  ['P18', 'Household lights and smoke', '`src/sim/envlife.ts`, `src/render/smoke.ts`, `src/main.ts`', 'lights', 'Windows glow and chimneys smoke (smoke drawn since 0.9.13; `polish.cjs`).'],
  ['P19', 'Frame budgets on real hardware', '—', 'blocked', '**Not done:** needs a real GPU and a person at the machine.'],
  ['P20', 'Loader, lifecycle, saves', '`playcanvas/wardsgame.js`', 'loader', 'New loader (60 s limit, reload button) is not in any published build.'],
  ['P21', 'Life in the Eastern Reach', '`src/render/npcs_east.ts`', 'headless', 'Owner choices D21-1…5.'],
  ['P22', 'Life in Westmarch', '`src/render/npcs_west.ts`', 'headless', 'Owner choices D22-1…4.'],
  ['P23', 'Life on the coast', '`src/render/npcs_south.ts`', 'headless', 'Owner choices D23-1…2.'],
  ['P24', 'Release candidates', '`playcanvas/audit/P24_RELEASE.md`', 'document', '0.9.5–0.9.9 published.'],
  ['P25', 'Manual play and the newcomer study', '`playcanvas/audit/P25_MANUAL_PLAY.md`', 'blocked', '**Not done:** the five-person study needs people. Protocol is ready.'],
];
const N: [string, string, string][] = [
  ['N00', 'Baseline', 'N00_BASELINE.md'], ['N01', 'Story review', 'N01_STORY_REVIEW.md'], ['N02', 'Save adapter', 'N02_ADAPTER.md'], ['N03', 'First slice (M01, M02, T01, T02, S01)', 'N03_SLICE.md'],
  ['N04', 'Tolan and Lira', 'N04_TOLAN_LIRA.md'], ['N05', 'Maren, Yara, Renn', 'N05_CARE_PATROL.md'], ['N06', 'Fenn and the village', 'N06_FENN_AND_VILLAGE.md'], ['N07', 'Three regional dossiers (E, W, CO)', 'N07_REGIONAL_DOSSIERS.md'],
  ['N08', 'The investigation (M03–M09)', 'N08_INVESTIGATION.md'], ['N09', 'The finale (M10–M12)', 'N09_FINALE.md'], ['N10', 'Repeatable work (K01–K04)', 'N10_REPEATABLE_WORK.md'], ['N11', 'Audit and handover', 'N11_HANDOVER.md'],
];
const DOC = new Set(P.filter(r => r[3] === 'document').map(r => r[0]));
const pub = (id: string) => DOC.has(id) ? '—' : ['P19', 'P25'].includes(id) ? 'no' : id === 'P20' ? 'older loader' : 'yes';
const res = (k: string) => k === 'document' ? 'a document, nothing to run' : k === 'blocked' ? 'blocked' : k === 'headless' ? run.p.headless : run.p[k] ? `\`${k}\` ${run.p[k]}` : `\`${k}\` not run`;
writeFileSync('docs/dev/REQUIREMENTS.md', `# Requirement matrix

Generated by \`scripts/docs/gen-matrix.ts\`. Audited ${run.date} on commit \`${run.commit}\` (game.js.gz sha256 \`${run.sha}…\`).

The suites named below ran on the last 0.11.0 candidate or the one before it; which is which is in the [test records](TESTS.md).

Four words are kept apart. **Implemented**: the code is there. **Tested**: the named check ran. **Accepted**:
the owner has said yes; nobody but the owner can fill that in, and no row below claims it. **Published**: in a PlayCanvas build
(public = 0.9.14, since 23 December 2026).

## P pack

| Id | What | Where | Tested on this build | Public | Gaps and owner choices |
|---|---|---|---|---|---|
${P.map(([id, what, where, k, gap]) => `| ${id} | ${what} | ${where} | ${res(k)} | ${pub(id)} | ${gap} |`).join('\n')}

## N pack

All twelve are implemented. The Charter is in the public build, 0.9.14. Test results are in the entry table.

| Id | What | Record |
|---|---|---|
${N.map(([id, what, f]) => `| ${id} | ${what} | [\`narrative/${f}\`](../../narrative/${f}) |`).join('\n')}

## The mobile cycle (0.11.0)

Emulated means Chromium set up as a phone. No real phone has run it ([compatibility](../qa/MOBILE-COMPATIBILITY.md)).

| Phase | What | Where | Tested | Gaps |
|---|---|---|---|---|
| 1 | Audit of the real state | [audit](../qa/AUDIT-0.11.0.md) | a document, nothing to run |  |
| 2 | Research with sources | [research](MOBILE-RESEARCH.md) | a document, nothing to run | Vendir, Pascal's Wager, Blades and heat figures not looked up |
| 3 | Touch controls, phone and tablet layout | \`src/touch/\`, \`src/ui/hud.ts\` | ${run.p.touch} | A real hand |
| 4 | Auto Play by hand | \`playcanvas/bridge/autoplay/hand.ts\`, \`sheet.ts\` | ${run.p.hand} | A real screen lock |
| 5 | Installable game, save files, graphics loss | \`playcanvas/pwa/\`, \`src/sim/savefile.ts\`, \`playcanvas/bridge/lost.ts\` | ${run.p.app} | Installing on a real Android phone and iPhone; it needs an https host |
| 6 | Gameplay still open | the P, N and Charter tables here | see those tables | P19, P25, owner choices |
| 7 | The Weight of Rain by touch and by Auto Play | \`playcanvas/tests/mobile/chapter.cjs\` | ${run.p.chapter} | The twelve machines by thumb |
| 8 | Lighter drawing, six qualities | \`src/render/pace.ts\`, \`src/render/world.ts\` | ${run.p.quality} | **Frame rates on real devices (P19)** |
| 9 | Regression | [test records](TESTS.md) | see there |  |
| 10 | Game controllers | \`src/input/pad.ts\` | ${run.p.pad} | A real controller |

## The ${rows.length} Charter entries

"E" ids are the Ashford dossier (E01–E04, part of N07); there is no separate E pack in any record. *Headless tests* are the
\`tests/*.test.ts\` files that name the entry; *any-order* is \`charter_order\`, where random players finish every one-time entry.
*Browser* gives the scripted route (\`playcanvas/tests/charter.cjs\`; routes use labelled fixtures and top-ups) and its result.

| Id | Line | Title | Where | Headless tests | Browser | Notes |
|---|---|---|---|---|---|---|
${rows.join('\n')}
`);
console.log('rows', rows.length, 'routes', Object.entries(ROUTE_IDS).map(([k, v]) => k + v.size).join(' '));
