// Small things a player notices (23 Dec 2026).   Run: npx tsx tests/polish.test.ts
import assert from 'node:assert/strict';
import { freePlay } from './charter_helpers';   // first: it loads the quest list before the modules that list imports
import * as G from '../src/sim/state';
import * as B from '../src/sim/balance';
import { Feed } from '../src/sim/feed';
import { greet } from '../src/sim/dialogue';
import { chimneyLit } from '../src/sim/envlife';
import { hudLayout, feedPlace, edgeMark, sheetFor, edgePush } from '../src/ui/layout';
import * as W from '../src/sim/charter_work';
let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };

t('the instalment asked for is never more than the debt, and nothing once it is paid', () => {
  const s = G.newGame(1); assert.equal(G.instalmentLeft(s), B.INSTALMENT); s.paidThisCycle = 20; assert.equal(G.instalmentLeft(s), B.INSTALMENT - 20);
  s.paidThisCycle = 0; s.debt = 25; assert.equal(G.instalmentLeft(s), 25); s.debt = 0; assert.equal(G.instalmentLeft(s), 0);
});
t('nobody mentions the debt once it is cleared, even after a missed week', () => {
  const s = freePlay(); s.debt = 0; s.missed = 1; s.paidThisCycle = 0; s.nextDueDay = G.day(s);
  const f = new Feed(), said: string[] = []; for (let i = 0; i < 400; i++) { s.minutes += 7; const l = f.tick(s, { holstered: true, place: 'town' } as any); if (l) said.push(l.text); s.nextDueDay = G.day(s); }
  assert.deepEqual(said.filter(x => /debt|instalment/i.test(x)), []);
  for (const npc of ['tolan', 'mags', 'brannic', 'sera', 'bram']) for (let h = 6; h < 22; h++) { s.minutes = G.day(s) * 1440 + h * 60;
    const g = greet({ s, npc, faction: 'village', place: 'town', holstered: true, mem: { met: 3, mood: 0, tags: [] } } as any, ['-']); assert.ok(!/^debt/.test(g.reason), `${npc}: ${g.reason} ${g.text}`); }
});
t('chimneys: homes smoke while someone is up, trades in their hours, inns from morning to closing', () => {
  assert.equal(chimneyLit('home', 7, true), true); assert.equal(chimneyLit('home', 7, false), false);
  assert.equal(chimneyLit('bakery', 5, false), true); assert.equal(chimneyLit('bakery', 18, false), false);
  assert.equal(chimneyLit('smithy', 12, false), true); assert.equal(chimneyLit('smithy', 23, false), false);
  assert.equal(chimneyLit('inn', 21, false), true); assert.equal(chimneyLit('inn', 3, false), false);
});
t('work orders carry a number people could say, not an internal id; receipts stay unique', () => {
  const s = freePlay(); assert.match(W.orderNo(s, 1), /^W-\d+$/); assert.equal(new Set([1, 2, 3, 4].map(n => W.orderNo(s, n as any))).size, 4);
});
t('HUD: vitals, hotbar and log never cover each other, at any window width or HUD size', () => {
  for (let w = 640; w <= 2560; w += 20) for (const k of [0.85, 1, 1.15, 1.3]) {
    const L = hudLayout(w, k, 600, 58), vRight = 12 + 310 * k, barR = L.barLeft + 600;
    if (L.vitalsLift === 0) assert.ok(L.barLeft >= vRight, `vitals under the hotbar at ${w} × ${k}`); else assert.ok(L.vitalsLift >= 58 + 6);
    if (L.logLift === 0) assert.ok(barR <= w - 372, `log over the hotbar at ${w} × ${k}`); else assert.ok(L.logLift >= 58 + 6);
    assert.ok(L.barLeft >= 0 && barR <= w, `hotbar on screen at ${w} × ${k}`);
  }
  assert.equal(hudLayout(1920, 1, 600, 58).barLeft, 660, 'a wide window keeps it centred'); assert.equal(hudLayout(1920, 1, 600, 58).logLift, 0);
});
t('HUD: the message lines never run under the needs, the quest box or the prompt, at any window width or HUD size', () => {
  for (let w = 800; w <= 2560; w += 20) for (const h of [540, 600, 768, 1080]) for (const k of [0.85, 1, 1.15, 1.3]) {
    const needs = 12 + (w <= 900 ? 190 : 228) * k, col = w - 12 - 250 * k, bottom = 12 + 195 * k, F = feedPlace(w, h, k, bottom), at = `${w} × ${h} × ${k}: ${JSON.stringify(F)}`;
    assert.ok(F.width >= 240 && F.left >= 0 && F.left + F.width <= w, 'on the screen ' + at);
    if (F.aside) { assert.ok(F.top >= bottom, 'over the quest box ' + at); assert.ok(F.left >= w / 2 + 120, 'over the prompt ' + at); } else { assert.equal(F.top, 168); assert.ok(F.left >= needs && F.left + F.width <= col, 'under a side panel ' + at); assert.ok(h >= 620 || F.width >= 400, 'too narrow for the height: it would grow down over the prompt ' + at); }
  }
  const big = feedPlace(1920, 1080, 1, 200); assert.deepEqual(big, { aside: false, left: 680, top: 168, width: 560 }, 'a wide window is as it was');
});
t('map: a quest marker off the sheet is held at the edge, one on it stays put', () => {
  assert.deepEqual(edgeMark(50, 40, 400, 300, 14), { x: 50, y: 40, off: false });
  const e = edgeMark(900, 150, 400, 300, 14); assert.equal(e.x, 386); assert.equal(e.y, 150); assert.equal(e.off, true);
  const c = edgeMark(-500, 900, 400, 300, 14); assert.ok(c.x >= 14 && c.y <= 286 && c.off);
});
t('map: it opens on the sheet you are standing on', () => {
  assert.equal(sheetFor(0, 0), 'town'); assert.equal(sheetFor(0, 60), 'local'); assert.equal(sheetFor(46, 121), 'local'); assert.equal(sheetFor(56, 4), 'reach');
  assert.equal(sheetFor(266, -30), 'reach'); assert.equal(sheetFor(-270, 10), 'west'); assert.equal(sheetFor(74, 330), 'coast');
});
t('follow-the-cursor look: still in the middle, turning at the edges, full at the very edge', () => {
  assert.deepEqual(edgePush(500, 250, 1000, 500), { x: 0, y: 0 }); assert.deepEqual(edgePush(1000, 250, 1000, 500), { x: 1, y: 0 }); assert.deepEqual(edgePush(0, 0, 1000, 500), { x: -1, y: -1 });
  const p = edgePush(940, 250, 1000, 500); assert.ok(p.x > 0.4 && p.x < 0.6); assert.equal(edgePush(1400, 250, 1000, 500).x, 1);
});
console.log(`${passed} passed`);
