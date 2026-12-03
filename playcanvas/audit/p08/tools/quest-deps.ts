// P08 audit tool: list every NPC that QUESTS depends on, straight from src/sim/story.ts.
// Read-only. Run: npx tsx playcanvas/audit/p08/tools/quest-deps.ts > playcanvas/audit/p08/quest-deps.json
import { QUESTS } from '../../../../src/sim/story';

type Src = string | ((...a: unknown[]) => unknown) | undefined;
const src = (v: Src) => (v === undefined ? '' : typeof v === 'function' ? v.toString() : String(v));
const npcRefs = (text: string) => [...new Set([...text.matchAll(/npc:([a-z_]+)/g)].map(m => m[1]))];
// Time rules a talk or stage can carry: the nightNow helper (20:00-04:00) or an explicit hour test.
const timeRules = (text: string) => {
  const out: string[] = [];
  if (/nightNow\(/.test(text)) out.push('nightNow: hour >= 20 || hour < 4');
  for (const m of text.matchAll(/hour\(s\)\s*[<>]=?\s*\d+/g)) out.push(m[0]);
  for (const m of text.matchAll(/isNightHour\([^)]*\)/g)) out.push(m[0]);
  return out;
};

interface Dep { quest: string; name: string; kind: string; stage: number | 'offer'; role: 'offer' | 'talk' | 'where'; npc: string; label?: string; time: string[]; stageText?: string }
const deps: Dep[] = [];
const quests = QUESTS.map(q => {
  const avail = src(q.available as Src);
  if (q.offer) {
    deps.push({ quest: q.id, name: q.name, kind: q.kind, stage: 'offer', role: 'offer', npc: q.offer.npc, label: q.offer.label, time: [...timeRules(src(q.offer.cond as Src)), ...timeRules(avail)] });
  }
  const stages = q.stages.map((st, i) => {
    const text = src(st.text as Src), where = src(st.where as Src), done = src(st.done as Src);
    for (const n of npcRefs(where)) deps.push({ quest: q.id, name: q.name, kind: q.kind, stage: i, role: 'where', npc: n, time: timeRules(where), stageText: text.slice(0, 160) });
    for (const t of st.talks ?? []) deps.push({ quest: q.id, name: q.name, kind: q.kind, stage: i, role: 'talk', npc: t.npc, label: t.label, time: timeRules(src(t.cond as Src)), stageText: text.slice(0, 160) });
    return { i, text: text.slice(0, 240), where: where.slice(0, 240), whereNpcs: npcRefs(where), talks: (st.talks ?? []).map(t => ({ npc: t.npc, label: t.label, cond: src(t.cond as Src).slice(0, 200) })), doneTime: timeRules(done) };
  });
  return { id: q.id, name: q.name, kind: q.kind, auto: !!q.auto, offer: q.offer ? { npc: q.offer.npc, label: q.offer.label } : null, available: avail.slice(0, 300), stages };
});
const byNpc: Record<string, { quests: string[]; offers: string[]; talks: number; wheres: number; timed: string[] }> = {};
for (const d of deps) {
  const r = (byNpc[d.npc] ??= { quests: [], offers: [], talks: 0, wheres: 0, timed: [] });
  if (!r.quests.includes(d.quest)) r.quests.push(d.quest);
  if (d.role === 'offer') r.offers.push(d.quest); else if (d.role === 'talk') r.talks++; else r.wheres++;
  for (const t of d.time) { const k = `${d.quest}:${d.stage}:${t}`; if (!r.timed.includes(k)) r.timed.push(k); }
}
process.stdout.write(JSON.stringify({ generatedFrom: 'src/sim/story.ts QUESTS', questCount: QUESTS.length, byNpc, deps, quests }, null, 1));
