// Headless tests for help calls and pack roles (P15). Pure: no three, PlayCanvas or DOM.
// Run: npm run test:enemies
import assert from 'node:assert/strict';
import { CallBus } from '../src/sim/calls';
import { assignPack, type PackMember } from '../src/sim/pack';
import * as B from '../src/sim/balance';

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const M = (id: number, x: number, z = 0, region = 'moor') => ({ id, x, z, region });

t('P15 shipped flags: calls on (play-test build), pack roles off (not used by the AI yet)', () => {
  assert.equal(B.PACK_CALLS, true); assert.equal(B.PACK_ROLES, false);
});

t('a call reaches listeners at 19.9 m and not at 20.1 m', () => {
  const bus = new CallBus();
  bus.emit({ encounterId: 'e1', callerId: 0, region: 'moor', x: 0, z: 0, t: 0, target: { x: 5, z: 0 } });
  const got = bus.hear([M(1, 19.9), M(2, 20.1)], 0.1);
  assert.ok(got.has(1)); assert.ok(!got.has(2));
});

t('a call does not cross a region boundary', () => {
  const bus = new CallBus();
  bus.emit({ encounterId: 'e1', callerId: 0, region: 'moor', x: 0, z: 0, t: 0, target: { x: 0, z: 0 } });
  assert.equal(bus.hear([M(1, 5, 0, 'town')], 0.1).size, 0);
});

t('a call expires after CALL_TTL_S', () => {
  const bus = new CallBus();
  bus.emit({ encounterId: 'e1', callerId: 0, region: 'moor', x: 0, z: 0, t: 0, target: { x: 0, z: 0 } });
  assert.equal(bus.hear([M(1, 5)], B.CALL_TTL_S + 0.1).size, 0);
});

t('each listener hears a given call once (duplicate suppression)', () => {
  const bus = new CallBus();
  bus.emit({ encounterId: 'e1', callerId: 0, region: 'moor', x: 0, z: 0, t: 0, target: { x: 0, z: 0 } });
  assert.ok(bus.hear([M(1, 5)], 0.1).has(1));
  assert.equal(bus.hear([M(1, 5)], 0.2).size, 0);
});

t('one encounter makes at most CALL_MAX_PER_ENCOUNTER calls (no call storm)', () => {
  const bus = new CallBus();
  let made = 0;
  for (let i = 0; i < 10; i++) if (bus.emit({ encounterId: 'e1', callerId: i, region: 'moor', x: 0, z: 0, t: 0, target: { x: 0, z: 0 } })) made++;
  assert.equal(made, B.CALL_MAX_PER_ENCOUNTER);
});

t('a call re-broadcast is bounded: a relay past CALL_MAX_HOPS is refused', () => {
  const bus = new CallBus();
  bus.emit({ encounterId: 'e1', callerId: 0, region: 'moor', x: 0, z: 0, t: 0, target: { x: 0, z: 0 } });
  const first = bus.hear([M(1, 15), M(2, 30)], 0.1);
  assert.ok(first.has(1) && !first.has(2));
  const origin = first.get(1)!;
  // one relay (hop 1) from listener 1 is allowed; a relay past CALL_MAX_HOPS is refused, so the chain stops
  assert.ok(bus.relay(origin.encounterId, origin.seq, 1, { x: 15, z: 0, region: 'moor' }, 0.2) !== null);
  assert.equal(bus.relay(origin.encounterId, origin.seq, B.CALL_MAX_HOPS + 1, { x: 15, z: 0, region: 'moor' }, 0.2), null);
});

t('pack: exactly one pressure member; flank slots never exceed PACK_FLANK_SLOTS', () => {
  const members: PackMember[] = [1, 2, 3, 4, 5].map(id => ({ id, x: id, z: 0 }));
  const roles = assignPack({ packId: 'p1', members, target: { x: 0, z: 0 }, now: 0, walkable: () => true, prev: new Map() });
  const pressure = [...roles.values()].filter(r => r.role === 'pressure');
  const flank = [...roles.values()].filter(r => r.role === 'flank');
  assert.equal(pressure.length, 1);
  assert.ok(flank.length <= B.PACK_FLANK_SLOTS);
});

t('pack: an unreachable flank point fails safe (member holds reserve, not a bad point)', () => {
  const members: PackMember[] = [1, 2].map(id => ({ id, x: id, z: 0 }));
  const roles = assignPack({ packId: 'p2', members, target: { x: 0, z: 0 }, now: 0, walkable: () => false, prev: new Map() });
  for (const r of roles.values()) { assert.notEqual(r.role, 'flank'); assert.equal(r.point, null); }
});

t('pack: a role holds for PACK_COMMIT_S (no reassignment inside the interval)', () => {
  const members: PackMember[] = [1, 2, 3].map(id => ({ id, x: id, z: 0 }));
  const first = assignPack({ packId: 'p3', members, target: { x: 0, z: 0 }, now: 0, walkable: () => true, prev: new Map() });
  const second = assignPack({ packId: 'p3', members, target: { x: 0, z: 0 }, now: B.PACK_COMMIT_S / 2, walkable: () => true, prev: first });
  for (const [id, r] of first) assert.equal(second.get(id)!.role, r.role);
});

t('pack: a dead or separated member is released; a lost target releases everyone', () => {
  const members: PackMember[] = [1, 2, 3].map(id => ({ id, x: id, z: 0 }));
  const prev = assignPack({ packId: 'p4', members, target: { x: 0, z: 0 }, now: 0, walkable: () => true, prev: new Map() });
  const dead = assignPack({ packId: 'p4', members: members.filter(m => m.id !== 2), target: { x: 0, z: 0 }, now: B.PACK_COMMIT_S + 1, walkable: () => true, prev });
  assert.equal(dead.has(2), false);
  const far = assignPack({ packId: 'p4', members: [...members.slice(0, 2), { id: 3, x: 2 + B.PACK_SEPARATION_M + 1, z: 0 }], target: { x: 0, z: 0 }, now: B.PACK_COMMIT_S + 2, walkable: () => true, prev: dead });
  assert.equal(far.has(3), false);
  const lost = assignPack({ packId: 'p4', members: members.slice(0, 2), target: null, now: B.PACK_COMMIT_S + 3, walkable: () => true, prev: far });
  assert.equal(lost.size, 0);
});

console.log(`${passed} passed`);
