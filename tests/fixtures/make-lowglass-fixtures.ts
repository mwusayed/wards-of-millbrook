// The Weight of Rain (Lowglass): FIXTURE saves around the Charter's last evening, labelled as fixtures wherever used.
//   npx tsx tests/fixtures/make-lowglass-fixtures.ts       → tests/fixtures/lowglass-fixtures.json
// Each starts from playtest-fixtures.json "m11" (the legitimate post-ending save with the Charter's rules played forward to
// the morning after M10) and plays M11 and M12 with the node tests' own helpers. Nothing in the body, purse or pack is
// changed from where the rules left it; the clock is moved between steps, as the node tests do.
//   before:  M12 on its last step: the notice is read, the closing not chosen. The Charter is not finished.
//   ending:  M12 finished today. The next chapter must not be offered on this day.
//   after:   one day later, 08:00, standing in the kitchen. The first day the next chapter may be offered.
//   landing: the same morning with the chapter's first two jobs done, through its own rules and quest engine (no page): the arch is
//            open, the hound shut in, the parcel docked, four crowns paid. Standing in the kitchen. This is a post-landing RECIPE,
//            not a playthrough; the playthrough is playcanvas/tests/lowglass/slice.cjs.
import fs from 'node:fs';
import path from 'node:path';
import { deserialize, serialize, day } from '../../src/sim/state';
import * as S from '../../src/sim/story';
import * as C from '../../src/sim/charter';
import { FAULTS, SHUTDOWN_STEPS, chooseClosing } from '../../src/sim/charter_finale';
import { morning, choose, use, st } from '../charter_helpers';
import { LOWGLASS } from '../../src/sim/lowglass/switch';
import * as P from '../../src/sim/lowglass/progress';
import { LOWGLASS_QUESTS } from '../../src/sim/lowglass/quests';

const DIR = path.dirname(new URL(import.meta.url).pathname);
const M11 = JSON.parse(fs.readFileSync(path.join(DIR, 'playtest-fixtures.json'), 'utf8')).m11;
C.CHARTER.enabled = true;
const KITCHEN: [number, number] = [-31, -7.5];
const out: Record<string, unknown> = {};
const must = (ok: unknown, what: string) => { if (!ok) throw new Error('fixture: ' + what); };

const r = deserialize(JSON.stringify(M11))!, s = r.s;
const pack = (pos = r.extra.pos) => JSON.parse(serialize(s, { ...r.extra, pos, where: 'Millbrook', savedAt: 0, p1: undefined, feed: undefined }));
S.updateQuests(s); morning(s, 10);
choose(s, 'lira', 'Something changed'); choose(s, 'lira', 'isolation plan'); choose(s, 'tolan', 'Assign the prepared');
for (const f of FAULTS) use(s, f);
choose(s, 'renn', 'The ordered shutdown'); for (let i = 0; i < SHUTDOWN_STEPS.length; i++) use(s, 'mbx_f_junction'); use(s, 'mbx_f_junction');
must(st(s, 'mbx_m11') === 'done:4', 'M11 ' + st(s, 'mbx_m11'));
morning(s, 10); choose(s, 'tolan', 'Is it over'); use(s, 'mbx_m_hearing'); choose(s, 'sera', 'How has the week gone'); use(s, 'mbx_m_ledgers');
must(st(s, 'mbx_m12') === 'active:1', 'M12 ' + st(s, 'mbx_m12'));
out.before = pack();
must(chooseClosing(s, 3), 'closing'); S.updateQuests(s); must(st(s, 'mbx_m12') === 'done:2', 'M12 done'); const endDay = day(s);
out.ending = pack();
morning(s, 8); must(day(s) === endDay + 1, 'one day later');
out.after = pack(KITCHEN);
LOWGLASS.enabled = true; S.registerQuests(LOWGLASS_QUESTS); const c0 = s.crowns, step = (id: string, k: number) => { must(P.step(s, id, k) === 'ok', id + ' step ' + k); S.updateQuests(s); };
S.startQuest(s, 'lg_lg01'); step('LG01', 0); step('LG01', 1); step('LG01', 2); P.setMechanism(s, 'PU01', 1); step('LG01', 3);
S.chooseTalk(s, S.talkChoices(s, 'veya')[0].key); P.mark(s, 'z1_old'); P.mark(s, 'z1_new'); S.updateQuests(s); S.chooseTalk(s, S.talkChoices(s, 'veya').find(k => /It moved/.test(k.label))!.key); S.updateQuests(s);
P.settle(s, 'Z1:H1', 2); P.setMechanism(s, 'PU02', 3); step('LG02', 1); step('LG02', 2); step('LG02', 3);
must(st(s, 'lg_lg02').startsWith('done') && s.crowns === c0 + 4 && !P.audit(s).length, 'the landing: ' + st(s, 'lg_lg02'));
out.landing = pack(KITCHEN);
fs.writeFileSync(path.join(DIR, 'lowglass-fixtures.json'), JSON.stringify({ _note: 'FIXTURES made by tests/fixtures/make-lowglass-fixtures.ts from playtest-fixtures.json m11; see that file', ...out }));
console.log('fixtures:', Object.keys(out).join(', '), `(ended day ${endDay})`);
