// The Weight of Rain, D01: the fork's second bank, Sounding (MX01) and Haul (MX02), as rules. And the five original spells still
// cost exactly what they did, now that the arithmetic is shared.
import './lowglass_helpers';
import { fixture } from './lowglass_fix';
import assert from 'node:assert/strict';
import * as G from '../src/sim/state';
import * as B from '../src/sim/balance';
import * as P from '../src/sim/lowglass/progress';
import { Fork, known, loaned, techCost, refuse, sounding, pickRing, rayClear, SOUND, HAUL, type Aim, type Seam, type Ring, type Pipe } from '../src/sim/lowglass/fork';
import type { Box2 } from '../src/sim/lowglass/rooms';
let n = 0; const ok = (name: string, f: () => void) => { f(); n++; console.log('ok   ' + name); };
const after = () => fixture('after');
const learn = (s: G.GameState, ...ids: string[]) => { for (const id of ids) { const q = P.spec(id)!; s.story.flags['lg:fact:' + q.fact] = 67; s.story.flags['lg:paid:' + id] = 67; } };

ok('parity: every original spell costs, feeds, teaches and cools exactly as before, at several skill levels, with charm and sweet tooth', () => {
  // the arithmetic as it stood in 0.9.14 (state.ts), written out here on its own
  for (const xp of [0, 130, 900, 4000]) for (const charm of [null, 'charmCopper'] as const) for (const sweet of [false, true]) for (const id of ['firebolt', 'frost', 'ward', 'heal', 'spark'] as const) {
    const s = after(); s.story.sparkLearned = true; s.skills.spellcraft = xp; s.charm = charm as any; s.mana = 60; s.needs.calories = 1500; if (sweet) s.buffs.sweetTooth = s.minutes + 600; else delete (s.buffs as any).sweetTooth; s.spellReadyAt = {} as any;
    const lvl = G.level(s, 'spellcraft'), cost = Math.round(B.SPELLS[id].mana * (1 - 0.02 * lvl) * (id === 'spark' && charm === 'charmCopper' ? 0.75 : 1) * 10) / 10, kcal = B.SPELLS[id].kcal * (sweet ? 0.75 : 1), xp0 = s.skills.spellcraft, casts = G.tally(s, 'casts');
    assert.equal(G.buffActive(s, 'sweetTooth'), sweet); const r = G.castSpell(s, id); assert(r.ok, id); assert(Math.abs(s.mana - (60 - cost)) < 1e-9, `${id} mana ${s.mana}`); assert(Math.abs(s.needs.calories - (1500 - kcal)) < 1e-9); assert(s.skills.spellcraft > xp0); assert.equal(G.tally(s, 'casts'), casts + 1); assert.equal(s.spellReadyAt[id], s.rt + B.SPELLS[id].cooldown); assert.equal(s.recent.lastCastMin, s.minutes);
  }
});
ok('a technique is known only once its job is settled; the loan is for Sounding, at the siding, while the first job runs', () => {
  const s = after(); assert.equal(known(s, 'MX01'), false); assert.equal(loaned(s), false);
  s.quests.lg_lg01 = { stage: 3, state: 'active', startDay: 67, doneDay: 0 }; for (const i of [0, 1]) s.story.flags['lg:step:LG01:' + i] = 67; assert.equal(loaned(s), false); s.story.flags['lg:step:LG01:2'] = 67; assert(loaned(s));
  const f = new Fork(); assert.equal(f.why(s, 'MX01', { siding: true }), null); assert.match(f.why(s, 'MX01', { siding: false })!, /borrowed fork/); assert.match(f.why(s, 'MX02', { siding: true })!, /Hands Off the Line/);
  learn(s, 'LG01'); assert(known(s, 'MX01')); assert.equal(loaned(s), false); assert.equal(f.why(s, 'MX01', { siding: false }), null);
});
ok('costs: the table\'s mana with the spellcraft discount; refusals in one order; nothing is spent on any of them', () => {
  const s = after(); learn(s, 'LG01', 'LG02'); s.skills.spellcraft = 0; assert.equal(techCost(s, 'MX01'), 6); assert.equal(techCost(s, 'MX02'), 10);
  const before = JSON.stringify(s), at = (o: Partial<Parameters<typeof refuse>[2]>) => refuse(s, 'MX02', { owned: true, target: true, line: null, ready: 0, ...o });
  s.mana = 40; assert.equal(at({}), null); assert.equal(at({ owned: false, target: false, line: 'blocked', ready: 9 }), 'owned'); assert.equal(at({ target: false, line: 'blocked', ready: 9 }), 'target'); assert.equal(at({ line: 'blocked', ready: 9 }), 'blocked');
  s.mana = 9.9; s.needs.calories = 0; assert.equal(at({ ready: 9 }), 'mana'); s.mana = 40; assert.equal(at({ ready: 9 }), 'body'); s.needs.calories = JSON.parse(before).needs.calories; assert.equal(at({ ready: 9 }), 'cooldown'); s.mana = JSON.parse(before).mana; assert.equal(JSON.stringify(s), before);
});
const FLOOR: Aim = { eye: [0, 1.6, 0], dir: [0, 0, -1] };
const seam = (id: string, x: number, z: number, o: Partial<Seam> = {}): Seam => ({ id, at: [x, 1, z], text: id, ...o });
ok('sounding: a 12 m cone of 65 degrees, nearest first, ties by name; walls stop it; one pipe carries it through one fitting', () => {
  const half = 32.5 * Math.PI / 180, r = 8, on = (deg: number) => { const a = deg * Math.PI / 180; return seam('d' + deg, r * Math.sin(a), -r * Math.cos(a)); };
  assert.deepEqual(sounding(FLOOR, [on(32), on(33), on(-32), on(-33), seam('near', 0, -2), seam('far', 0, -11.9), seam('gone', 0, -12.1), seam('behind', 0, 3)], [], [], SOUND.range).map(q => q.id), ['near', 'd-32', 'd32', 'far']); assert(half > 0);
  const wall: Box2 = { minX: -4, maxX: 4, minZ: -5, maxZ: -4, h: 3 }; assert.deepEqual(sounding(FLOOR, [seam('hid', 0, -8), seam('seen', 0, -3)], [], [wall], 12).map(q => q.id), ['seen']);
  const pipe: Pipe = { id: 'p', mouth: [1, 1, -3] }; assert.deepEqual(sounding(FLOOR, [seam('hid', 0, -8, { pipe: 'p' }), seam('other', 1, -8, { pipe: 'q' })], [pipe], [wall], 12).map(q => q.id), ['hid']); assert.deepEqual(sounding(FLOOR, [seam('hid', 0, -8, { pipe: 'p' })], [{ id: 'p', mouth: [1, 1, -7] }], [wall], 12), []);
  assert.equal(sounding(FLOOR, [seam('far', 0, -14)], [], [], SOUND.range + SOUND.mastery).length, 1);
});
ok('a ray is stopped by a box it meets, not by one it passes over or beside', () => {
  const b: Box2 = { minX: -0.5, maxX: 0.5, minZ: -3, maxZ: -2, h: 1.2 }; assert.equal(rayClear([b], [0, 1, 0], [0, 1, -5]), false); assert.equal(rayClear([b], [0, 1.6, 0], [0, 1.6, -5]), true); assert.equal(rayClear([b], [0.8, 1, 0], [0.8, 1, -5]), true); assert.equal(rayClear([b], [0, 1, 0], [0, 1, -1.9]), true); assert.equal(rayClear([b], [0, 3, 0], [0, 0, -2.5]), false);
});
ok('haul: the nearest ring under the reticle within 10 m; a covered one says so; off the reticle is nothing', () => {
  const ring = (id: string, x: number, y: number, z: number): Ring => ({ id, at: [x, y, z], line: 'l', end: 'b' }), aim = (to: [number, number, number]): Aim => { const d = [to[0], to[1] - 1.6, to[2]], l = Math.hypot(...d); return { eye: [0, 1.6, 0], dir: [d[0] / l, d[1] / l, d[2] / l] }; };
  const a = ring('a', 0, 2.4, -7), b = ring('b', 0.1, 2.6, -9); assert.equal(pickRing(aim([0, 2.4, -7]), [b, a], [])?.ring.id, 'a'); assert.equal(pickRing(aim([0, 2.4, -7]), [ring('z', 0, 2.4, -10.2)], []), null); assert.equal(pickRing(aim([3, 2.4, -7]), [a], []), null);
  const c = pickRing(aim([0, 2.4, -7]), [a], [{ minX: -1, maxX: 1, minZ: -4, maxZ: -3.8, h: 3 }]); assert.equal(c?.ring.id, 'a'); assert.equal(c?.clear, false); assert.equal(HAUL.range, 10);
});
ok('the bank: open and shut give back exactly what was in hand; a number picks only what you know', () => {
  const s = after(), f = new Fork(); learn(s, 'LG01'); f.toggle({ slot: 'frost', holstered: true }); assert(f.open); assert.equal(f.tech, 'MX01'); assert.equal(f.pick(s, 2, { siding: false }), false); assert.equal(f.tech, 'MX01'); assert.deepEqual(f.toggle({ slot: 'carbine', holstered: false }), { slot: 'frost', holstered: true }); assert.equal(f.open, false);
  learn(s, 'LG02'); f.toggle({ slot: 'carbine', holstered: false }); assert(f.pick(s, 2, { siding: false })); assert.equal(f.tech, 'MX02'); assert.equal(f.pick(s, 7, { siding: false }), false); assert.equal(f.pick(s, 0, { siding: false }), false);
});
ok('a cast: the start-up runs its ticks, then lands once; letting go before then costs nothing; its cooldown and a 9-tick breath follow', () => {
  const f = new Fork(); assert(f.begin('MX01', 100)); assert.equal(f.begin('MX01', 101), false); const land: number[] = []; for (let t = 101; t < 120; t++) if (f.due(t)) land.push(t); assert.deepEqual(land, [105]);
  f.settled('MX01', 105); assert.equal(f.readyIn('MX01', 105), 45); assert.equal(f.readyIn('MX01', 150), 0); assert.equal(f.readyIn('MX02', 105), 9); assert.equal(f.readyIn('MX02', 114), 0);
  assert(f.begin('MX02', 200)); f.cancel(); for (let t = 201; t < 230; t++) assert.equal(f.due(t), false); assert.equal(f.readyIn('MX02', 201), 0); f.reset(); assert.equal(f.readyIn('MX01', 106), 0);
});
ok('paying: once, with sweet tooth and the clamp; three lessons at most and none for tapping what you already know', () => {
  const s = after(); learn(s, 'LG01'); s.mana = 40; s.needs.calories = 10; const f = new Fork(), xp = s.skills.spellcraft, c = G.tally(s, 'casts'); f.pay(s, 'MX01', false); assert.equal(s.mana, 40 - techCost(s, 'MX01')); assert.equal(s.needs.calories, 0); assert.equal(s.skills.spellcraft, xp); assert.equal(G.tally(s, 'casts'), c + 1);
  f.pay(s, 'MX01', true); const got = s.skills.spellcraft - xp; assert(got > 0 && got <= 3 * 1.5, 'xp ' + got);
});
ok('reach is measured from the hand, the angle from the eye: a camera behind you neither shortens nor lengthens it', () => {
  const at: [number, number, number] = [0, 1.4, -7.4], eye: [number, number, number] = [0.5, 2, 3], d = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]], r: Ring = { id: 'a', at, line: 'l', end: 'b' };
  assert.equal(pickRing({ eye, dir: d as any, hand: [0, 1.4, 0] }, [r], [])?.ring.id, 'a'); assert.equal(pickRing({ eye, dir: d as any, hand: [0, 1.4, 3] }, [r], []), null);
  assert.equal(pickRing({ eye, dir: d as any, hand: [0, 1.4, 0] }, [r], [{ minX: -1, maxX: 1, minZ: 1, maxZ: 1.5, h: 4 }])?.clear, true);
  assert.deepEqual(sounding({ eye, dir: [0, 0, -1], hand: [0, 1.4, 0] }, [seam('ahead', 0, -11.9), seam('beside', 2, -0.2)], [], [], 12).map(q => q.id), ['ahead']);
});
console.log(n + ' passed');
