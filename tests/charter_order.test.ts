// The Charter's quests can be done in any order the player likes. Reproduced 22 Dec 2026 from a real Auto Play run:
// mbx_ya01 and mbx_m02 both kept their evidence as 'timeline', so whoever did the remedy story first could never pin
// up the shift: the main line stopped at M02 for good. Run: npm run test:charter
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as S from '../src/sim/story';
import * as C from '../src/sim/charter';
import { serialize, deserialize, hour, day } from '../src/sim/state';
import { charterProps, projectionDown, hazardWanted, hazardDown, closingOptions, chooseClosing, watchOffer, watchCycle } from '../src/sim/charter_quests';
import { PROJECTION_PARTS } from '../src/sim/charter_finale';
import { freePlay, setHour, morning, st, choose, use, playM01, playM02 } from './charter_helpers';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const remedyFirstStep = (s: ReturnType<typeof freePlay>) => { setHour(s, 13); choose(s, 'yara', 'talking about your moonpetal'); choose(s, 'maren', 'what they ate and drank'); };

t('the remedy story first, then the unpaid hour: the shift can still be pinned up', () => {
  const s = freePlay(); playM01(s); remedyFirstStep(s); assert.equal(st(s, 'mbx_ya01'), 'active:1'); playM02(s);
});
t('the unpaid hour first, then the remedy story: Maren is still asked', () => {
  const s = freePlay(); playM01(s); playM02(s); setHour(s, 13); choose(s, 'yara', 'talking about your moonpetal');
  assert.equal(st(s, 'mbx_ya01'), 'active:0', 'not skipped'); choose(s, 'maren', 'what they ate and drank'); assert.equal(st(s, 'mbx_ya01'), 'active:1');
});
t('a save already stuck (0.9.10 and earlier) loads and carries on; finished and half-finished old saves keep their place', () => {
  const stuck = freePlay(); playM01(stuck); morning(stuck); choose(stuck, 'brannic', 'wage entry'); choose(stuck, 'dorran', 'tool checkout'); setHour(stuck, 13); choose(stuck, 'yara', 'how long someone');
  stuck.story.flags['mbx:e:timeline'] = C.PROV.statement;                       // as the old build wrote it for the remedy story
  stuck.quests.mbx_ya01 = { stage: 0, state: 'active', startDay: day(stuck), doneDay: 0 };
  const s = deserialize(serialize(stuck, {} as any))!.s; S.updateQuests(s);
  assert.equal(st(s, 'mbx_ya01'), 'active:1', 'Maren\'s slip still counts'); assert.equal(st(s, 'mbx_m02'), 'active:2'); use(s, 'mbx_notice'); assert.equal(st(s, 'mbx_m02'), 'active:3');
  const old = freePlay(); playM01(old); morning(old); choose(old, 'brannic', 'wage entry'); choose(old, 'dorran', 'tool checkout'); setHour(old, 13); choose(old, 'yara', 'how long someone');
  old.story.flags['mbx:e:timeline'] = C.PROV.posted; S.updateQuests(old); assert.equal(st(old, 'mbx_m02'), 'active:3', 'a shift pinned up in an old build is still pinned up');
});
t('no two quests write the same evidence id', () => {
  const owner: Record<string, Set<string>> = {}; const PROP: Record<string, string> = { mbx_receipt: 'mbx_m01', mbx_notice: 'mbx_m02', mbx_m_upstream: 'mbx_m05', mbx_m_ford: 'mbx_m05' };
  for (const f of readdirSync('src/sim').filter(f => /^charter.*\.ts$/.test(f))) { let q = '?';
    for (const l of readFileSync('src/sim/' + f, 'utf8').split('\n')) {
      q = l.match(/id: '(mbx_\w+)', name/)?.[1] ?? l.match(/^\s*if \(id === '(mbx_\w+)'/)?.[1] ?? q;
      for (const m of l.matchAll(/C\.gain\(s, '(\w+)'/g)) (owner[m[1]] ??= new Set()).add(PROP[q] ?? q);
    } }
  assert.ok(Object.keys(owner).length > 30, 'the scan reads the sources');
  assert.deepEqual(Object.entries(owner).filter(([, v]) => v.size > 1).map(([k, v]) => `${k}: ${[...v].join(', ')}`), []);
});

// FIXTURE: a headless player who does whatever is on offer, in a random order. Every place is discovered; the two
// fights are won by calling the same hooks the renderer calls. Nothing else is set: no quest state, no evidence.
const NPCS = [...new Set(S.QUESTS.flatMap(q => [q.offer?.npc, ...q.stages.flatMap(x => (x.talks ?? []).map(k => k.npc))]).filter(Boolean))] as string[];
function wander(seed: number, days: number) {
  let a = seed >>> 0; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ (a >>> 15), a | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const s = freePlay(seed, 60); s.discovered.push(...['place:ashford', 'place:fernhollow', 'place:gullhaven', 'place:east_gate', 'place:bridge', 'place:brookfield'].filter(p => !s.discovered.includes(p)));
  for (let d = 0; d < days; d++) { morning(s, 6);
    for (let h = 6; h < 24; h++) { setHour(s, h);
      for (let k = 0; k < 10; k++) {
        if (rnd() < 0.6) { const n = NPCS[Math.floor(rnd() * NPCS.length)], cs = S.talkChoices(s, n).filter(c => !/Withdraw from this job/.test(c.label)); if (cs.length) S.chooseTalk(s, cs[Math.floor(rnd() * cs.length)].key); }
        else { const p = Object.entries(charterProps(s)).filter(([, v]) => v), id = p[Math.floor(rnd() * p.length)]?.[0]; if (id === 'mbx_m_home' && closingOptions(s).length) chooseClosing(s, 1); else if (id === 'mbx_shelterbench' && watchOffer(s).ok) { watchCycle(s); if (hour(s) < h) return s; } else if (id) use(s, id); }
        if (hazardWanted(s) > 0) hazardDown(s); for (let i = 0; i < PROJECTION_PARTS; i++) projectionDown(s);
        S.updateQuests(s);
      } } }
  return s;
}
const unfinished = (s: ReturnType<typeof freePlay>) => S.QUESTS.filter(q => q.id.startsWith('mbx_') && !/mbx_k0/.test(q.id) && s.quests[q.id]?.state !== 'done').map(q => `${q.id} (${st(s, q.id)})`);
t('any order: three random players each finish every one-time Charter quest within 200 days', () => {
  for (const seed of [1, 2, 3]) { const s = wander(seed, 200); assert.deepEqual(unfinished(s), [], 'seed ' + seed); assert.equal(s.debt, 0); }
});
t('no internal quest code is shown to the player', () => {
  const bad: string[] = [], s = freePlay();
  for (const q of S.QUESTS.filter(q => q.id.startsWith('mbx_'))) for (const x of [{ text: [q.name, q.blurb, q.startLog, (q as any).rewardText, q.offer?.label, q.offer?.reply].filter(v => typeof v === 'string').join(' ') } as any, ...q.stages]) for (const v of [x.text, ...(x.talks ?? []).flatMap((k: any) => [k.label, k.reply])]) { let r = ''; try { r = typeof v === 'function' ? (v as any)(s) : v ?? ''; } catch { /* needs its own quest state */ } if (/\b(M|YA|MA|RE|FE|CO|T|S|L)\d\d\b/.test(r)) bad.push(q.id + ': ' + r.slice(0, 80)); }
  assert.deepEqual(bad, []);
});
if (process.env.WANDER) for (let i = 1; i <= Number(process.env.WANDER); i++) console.log('seed', i, 'left', unfinished(wander(i, Number(process.env.DAYS ?? 200))).join(' ') || 'none');
console.log(`${passed} passed`);
