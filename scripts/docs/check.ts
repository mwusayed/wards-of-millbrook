// Docs coverage and staleness check (playtest pass).   npx tsx scripts/docs/check.ts      exit 1 on any mismatch
// 1. Every quest in the game data (src/sim/story.ts QUESTS, Charter included) has a generated record with the same name,
//    and every record names a quest that still exists. Every catalogue entry (the narrative package's 60) is in the game.
// 2. Every path in backticks or a markdown link in the docs exists; every `file#symbol` names a symbol found in that file.
// 3. Every `npm run X` names a script in package.json.
// 4. The player guide's controls table names the default key of every bindable action (src/render/settings.ts).
// 5. Feature ids in docs/reference/FEATURES.md are unique and each row names a verification.
import fs from 'node:fs';
import path from 'node:path';
import * as S from '../../src/sim/story';
import * as C from '../../src/sim/charter';
import { LOWGLASS } from '../../src/sim/lowglass/switch';
import { LOWGLASS_QUESTS } from '../../src/sim/lowglass/quests';
import { jobs } from '../../src/sim/lowglass/jobs';
import { DEFAULT_BINDINGS, ACTIONS, keyName } from '../../src/render/settings';

const ROOT = path.resolve(import.meta.dirname, '../..');
C.CHARTER.enabled = true; LOWGLASS.enabled = true; S.registerQuests([...LOWGLASS_QUESTS, ...jobs()]);
const problems: string[] = [], counts: Record<string, number> = {};
const bump = (k: string, n = 1) => { counts[k] = (counts[k] ?? 0) + n; };

// 1. stories
const recs: any[] = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/reference/stories.json'), 'utf8'));
const byId = new Map(recs.map(r => [r.id, r]));
for (const q of S.QUESTS) { const r = byId.get(q.id); if (!r) problems.push(`no story record for ${q.id}`); else if (r.name !== q.name) problems.push(`stale record ${q.id}: "${r.name}" vs game "${q.name}" (run scripts/docs/gen-stories.ts)`); }
for (const r of recs) if (!S.QUESTS.some(q => q.id === r.id)) problems.push(`record for a quest that is gone: ${r.id}`);
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'narrative/design/Millbrook_Quest_Catalogue_v2.json'), 'utf8'));
const catIds: string[] = (Array.isArray(cat) ? cat : cat.quests).map((q: any) => q.id);
for (const id of catIds) if (!S.QUESTS.some(q => q.id === id)) problems.push(`catalogue entry not in the game: ${id}`);
bump('quests in the game', S.QUESTS.length); bump('Charter quests', S.QUESTS.filter(q => q.id.startsWith('mbx_')).length); bump('catalogue entries', catIds.length); bump('story records', recs.length);
for (const f of fs.readdirSync(path.join(ROOT, 'docs/reference/stories'))) { const t = fs.readFileSync(path.join(ROOT, 'docs/reference/stories', f), 'utf8'); for (const r of recs.filter(r => r.arc === f)) if (!t.includes(`<a id="${r.id.replace(/_/g, '-')}"></a>`)) problems.push(`${f}: no anchor for ${r.id}`); }

// 2–3. links, paths, symbols, npm scripts
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const docs: string[] = [];
const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.md')) docs.push(p); } };
walk(path.join(ROOT, 'docs')); docs.push(path.join(ROOT, 'README.md'), path.join(ROOT, '.claude/skills/millbrook-docs/SKILL.md'));
const CHECKED = /^(docs|src|playcanvas|tests|scripts|narrative|\.claude)\//;
for (const file of docs.filter(f => fs.existsSync(f))) {
  const rel = path.relative(ROOT, file), t = fs.readFileSync(file, 'utf8');
  const legacy = /docs\/(CHANGELOG|ROADMAP|STATUS|WORKFLOW|WORKFLOW-PROMPTS|TDD|ADR|DESIGN|ART_BIBLE|PROVENANCE|UX_ACCESSIBILITY|COAST-PREVIEW)\.md|docs\/gdd\/|docs\/qa\//.test(rel);   // older pages: links only
  for (const m of t.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
    const target = m[1]; if (/^(https?:|mailto:)/.test(target)) continue;
    const abs = path.resolve(path.dirname(file), target); bump('links');
    if (!fs.existsSync(abs)) problems.push(`${rel}: broken link ${target}`);
  }
  if (legacy) continue;
  for (const m of t.matchAll(/`([^`\s]+?)(#([A-Za-z_$][\w$]*))?`/g)) {
    const p = m[1]; if (!CHECKED.test(p) || /[*<>{}]/.test(p)) continue;
    bump('paths'); const abs = path.join(ROOT, p.replace(/\/$/, ''));
    if (!fs.existsSync(abs)) { problems.push(`${rel}: missing path ${p}`); continue; }
    if (m[3]) { bump('symbols'); const src = fs.statSync(abs).isFile() ? fs.readFileSync(abs, 'utf8') : ''; if (!new RegExp(`\\b${m[3].replace('$', '\\$')}\\b`).test(src)) problems.push(`${rel}: ${p} has no symbol ${m[3]}`); }
  }
  for (const m of t.matchAll(/npm run (?:-s )?([\w:]+)/g)) { bump('npm scripts'); if (!pkg.scripts?.[m[1]]) problems.push(`${rel}: no npm script ${m[1]}`); }
}

// 4. controls
const guide = fs.readFileSync(path.join(ROOT, 'docs/player/GUIDE.md'), 'utf8');
const table = guide.slice(guide.indexOf('## Controls'), guide.indexOf('## The screen'));
const shown = (k: string) => { const n = keyName(k); return new RegExp(`(^|[\\s|/·(])${n.replace(/\s/g, '\\s')}($|[\\s|/·),])`).test(table) || (/^Key[WASD]$/.test(k) && /W A S D/.test(table)) || (/^Arrow/.test(k) && /Arrow keys/.test(table)); };
for (const a of ACTIONS) { bump('bindable actions'); if (!shown(DEFAULT_BINDINGS[a.id])) problems.push(`GUIDE.md controls: ${a.label} (${keyName(DEFAULT_BINDINGS[a.id])}) not shown`); }

// 5. features
const feats = fs.readFileSync(path.join(ROOT, 'docs/reference/FEATURES.md'), 'utf8').split('\n').filter(l => /^\| F\d\d \|/.test(l));
const ids = feats.map(l => l.split('|')[1].trim());
for (const id of ids.filter((x, i) => ids.indexOf(x) !== i)) problems.push(`FEATURES.md: duplicate id ${id}`);
for (const l of feats) { const cols = l.split('|').map(c => c.trim()); if (!cols[7] || cols[7] === '—') problems.push(`FEATURES.md ${cols[1]}: no verification named`); }
bump('features', ids.length);

console.log(Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join('\n'));
if (problems.length) { console.log(`\n${problems.length} problem(s):\n- ` + problems.join('\n- ')); process.exitCode = 1; } else console.log('\nno problems');
