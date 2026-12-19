// N00 (narrative baseline): read the real game data and write narrative/N00_bindings.json, the machine-readable binding
// table for the Charter of the Living catalogue. Read-only: it imports the game modules and changes nothing.
// Run: npx tsx narrative/tools/n00_extract.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { QUESTS } from '../../src/sim/story';
import { newGame, SAVE_KEY } from '../../src/sim/state';
import { NPCS } from '../../src/render/npcs';
import { ROUTINES, EAST_ROUTINES, WEST_ROUTINES, SOUTH_ROUTINES } from '../../src/sim/residents';
import { World } from '../../src/render/world';

const root = new URL('../../', import.meta.url).pathname;
const read = (p: string) => readFileSync(root + p, 'utf8');
const s0 = newGame(1);
const val = (v: unknown) => { try { return typeof v === 'function' ? `fn: ${String((v as any)(s0)).slice(0, 140)}` : v; } catch { return 'fn (needs a later state)'; } };

// ---- base quests: ids, kinds, stages, who talks at each stage ----
const quests = QUESTS.map(q => ({
  id: q.id, name: q.name, kind: q.kind, auto: !!q.auto, offeredBy: q.offer?.npc ?? null, rewardText: q.rewardText ?? null,
  stages: q.stages.map((st, i) => ({ i, text: val(st.text), where: val(st.where) ?? null, hasDonePredicate: !!st.done,
    talks: (st.talks ?? []).map(t => ({ npc: t.npc, label: t.label, conditional: !!t.cond, sideEffect: !!t.then })) })),
}));

// ---- story flags written and read (by source text: a flag only appears here if the code names it literally) ----
const src = read('src/sim/story.ts') + read('src/main.ts') + read('src/sim/state.ts');
const written = [...new Set([...src.matchAll(/setFlag\(s, '([^']+)'/g)].map(m => m[1]))].sort();
const readF = [...new Set([...src.matchAll(/(?:\bF|S\.flag|flag)\(s, '([^']+)'\)/g)].map(m => m[1]))].sort();

// ---- people: registry, homes and work windows ----
const routines = { ...ROUTINES, ...EAST_ROUTINES, ...WEST_ROUTINES, ...SOUTH_ROUTINES } as Record<string, any>;
const npcs = NPCS.map(n => ({ id: n.id, name: n.name, home: routines[n.id]?.household ?? null,
  work: routines[n.id]?.work?.map((w: any) => `${String(Math.floor(w.from / 60)).padStart(2, '0')}:${String(w.from % 60).padStart(2, '0')}-${String(Math.floor(w.to / 60) % 24).padStart(2, '0')}:${String(w.to % 60).padStart(2, '0')} ${w.anchor}`) ?? null,
  sourceStops: n.stops.map(st => `${st.from}-${st.to}h (${st.x},${st.z}) ${st.clip}`) }));

// ---- places: the world's interactables (public unless inside a home) ----
const w = new World();
const homes = Object.keys(w.homes);
const interactables = w.interactables.map((i: any) => ({ id: i.id, x: +i.pos.x.toFixed(1), z: +i.pos.z.toFixed(1), label: i.label ?? i.name ?? null }));

// ---- the catalogue and its bindings ----
const cat = JSON.parse(read('narrative/design/Millbrook_Quest_Catalogue_v2.json'));
const CAST: Record<string, string | null> = {
  Tolan: 'tolan', Brannic: 'brannic', Dorran: 'dorran', Yara: 'yara', Lira: 'lira', Maren: 'maren', Renn: 'renn', Bram: 'bram',
  Sera: 'sera', Fenn: 'fenn', Tomlin: 'tomlin', 'Widow Cael': 'cael', 'Old Petch': 'petch', Pip: 'pip', Aldric: 'aldric', Vole: 'vole',
  'Captain Renn': 'renn', 'Aldric Voss': 'aldric', 'Sergeant Vole': 'vole', 'Lira Voss': 'lira', 'Maren Soloway': 'maren', 'Yara Fen': 'yara', 'Fenn Marlow': 'fenn', 'Tomlin Wren': 'tomlin', 'Bram Thatch': 'bram', 'Sera Vint': 'sera', 'Dorran Kade': 'dorran',
};
const bindCast = (c: string) => CAST[c] !== undefined ? { name: c, npc: CAST[c], status: 'bound' } : { name: c, npc: null, status: 'UNRESOLVED: a role label, not a registry id (N07 maps it to a verified resident)' };
const bindPre = (p: string) => {
  if (p === 'POST') return { pre: p, symbol: 's.story.wardsDone && s.story.debtCleared', status: 'bound' };
  if (/^mbx_/.test(p) || /^[a-z]+\d+$/.test(p)) return { pre: p, symbol: `mbx quest state (proposed, not yet in the save)`, status: 'proposed' };
  return { pre: p, symbol: null, status: 'UNRESOLVED' };
};
const cards = cat.quests.map((q: any) => ({
  id: q.id, title: q.title, kind: q.kind, region: q.region,
  prerequisites: q.prerequisites.map(bindPre), cast: q.cast.map(bindCast), objectives: q.objectives.map((o: any) => o.id),
  decision: q.decision, recovery: q.recovery, implementation: 'not started',
}));

const out = {
  generated: new Date().toISOString(), revision: execSync('git rev-parse HEAD', { cwd: root }).toString().trim(),
  build: 'node playcanvas/build.mjs (writes playcanvas/dist/game.js and game.js.gz)',
  save: { key: SAVE_KEY, version: s0.version, serializer: 'src/sim/state.ts serialize()/deserialize()', migrations: 'v1->v2->v3->v4->v5 in deserialize(); forward fill of missing fields from NEW_V4(), EMPTY_INV(), newStory()' },
  POST: { predicate: 's.story.wardsDone && s.story.debtCleared', wardsDone: 'set by mq4 stage 4 (Aldric, talk "Master Voss.") in src/sim/story.ts', debtCleared: 'set by G.debtCleared() in src/sim/state.ts (payDebt to zero, a stone or the verdict relief)', usedBy: 'src/main.ts: the win screen (gameover "won") when both hold' },
  quests, flags: { written, read: readF }, npcs, homes, interactables, cards,
};
writeFileSync(root + 'narrative/N00_bindings.json', JSON.stringify(out, null, 1));
console.log(`quests ${quests.length}, npcs ${npcs.length}, homes ${homes.length}, interactables ${interactables.length}, cards ${cards.length}, flags written ${written.length} read ${readF.length}`);
console.log('unresolved cast:', [...new Set(cards.flatMap((c: any) => c.cast.filter((x: any) => x.status !== 'bound').map((x: any) => x.name)))].join('; '));
