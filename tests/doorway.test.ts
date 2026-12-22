// Headless regression for residents sharing a home entrance (playtest pass, Dec 2026).
// A single doorway reservation controls passage; outside residents must have distinct, reachable waiting places.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGrid, clearLine, fits } from '../src/sim/nav';
import { Reservations, doorPassed, doorQueueStands, claimDoorWait } from '../src/sim/reserve';
import { HOMES, townColliders } from '../src/render/town-homes';
import { EAST_HOMES } from '../src/render/east-homes';
import { WEST_HOMES, SOUTH_HOMES } from '../src/render/region-homes';
import { homeWalls } from '../src/render/homekit';
import * as B from '../src/sim/balance';

import { NavWorld } from '../src/sim/nav';
import { ROUTINES } from '../src/sim/residents';
import { LifeDriver } from '../src/render/life';
import { NPCS, Townsfolk } from '../src/render/npcs';
import { Vector3 } from 'three';

let passed = 0;
const t = (name: string, fn: () => void) => {
  try { fn(); passed++; console.log('ok  ', name); }
  catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; }
};

const raw = JSON.parse(readFileSync('playcanvas/audit/p08/world.json', 'utf8'));
const boxes = townColliders(raw.colliders.map(([minX, maxX, minZ, maxZ, h]: number[]) => ({ minX, maxX, minZ, maxZ, h })));
const grid = buildGrid(boxes, B.TOWN_AREA, B.NAV_NPC_RADIUS);
const home = HOMES.hh_watch_barracks; // Renn and Vole share this home.
const door = home.door;

t('a crowded home entrance has distinct, standable waiting places outside the threshold', () => {
  const stands = doorQueueStands(grid, door.threshold, door.wait);
  assert.ok(stands.length >= home.residents.length + 1, `only ${stands.length} places for ${home.residents.length} residents`);
  assert.deepEqual(stands[0], door.wait, 'keep the authored first waiting place');
  for (let i = 0; i < stands.length; i++) {
    assert.ok(fits(grid, ...stands[i]), `place ${i} is not standable: ${stands[i]}`);
    if (i) assert.ok(clearLine(grid, door.wait, stands[i]), `place ${i} needs a detour from the waiting place`);
    for (let j = 0; j < i; j++) assert.ok(Math.hypot(stands[i][0] - stands[j][0], stands[i][1] - stands[j][1]) >= 2 * B.NAV_NPC_RADIUS, `places ${j} and ${i} overlap`);
  }
});

t('every shared home in Millbrook and the three regions can form a clear outside queue', () => {
  const shared = [...Object.values(HOMES), ...Object.values(EAST_HOMES), ...Object.values(WEST_HOMES), ...Object.values(SOUTH_HOMES)]
    .filter(h => h.residents.length > 1);
  assert.equal(shared.length, 7, 'the source has seven shared homes');
  for (const h of shared) {
    const area = { x0: h.shell.minX - 5, x1: h.shell.maxX + 5, z0: h.shell.minZ - 5, z1: h.shell.maxZ + 5 };
    const local = buildGrid([...homeWalls(h), ...h.furniture.filter(f => f.collide)], area, B.NAV_NPC_RADIUS);
    const places = doorQueueStands(local, h.door.threshold, h.door.wait);
    assert.ok(places.length >= h.residents.length + 1, `${h.id}: ${places.length} queue places for ${h.residents.length} residents`);
    for (let i = 0; i < places.length; i++) {
      assert.ok(fits(local, ...places[i]), `${h.id}: place ${i} is blocked`);
      if (i) assert.ok(clearLine(local, h.door.wait, places[i]), `${h.id}: place ${i} is not a straight wait`);
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(places[i][0] - places[j][0], places[i][1] - places[j][1]) >= 2 * B.NAV_NPC_RADIUS, `${h.id}: places ${j} and ${i} overlap`);
    }
  }
});

t('a queue stops at the edge of the walk grid', () => {
  const small = buildGrid([], { x0: 0, x1: 2, z0: 0, z1: 2 }, B.NAV_NPC_RADIUS);
  assert.deepEqual(doorQueueStands(small, [0.5, 1], [1.5, 1]), [[1.5, 1]]);
});

t('a queue position beyond the doorway zone is not mistaken for having passed the door', () => {
  assert.equal(doorPassed(false, true, 2.0, 1.4), false, 'waiting outside does not release a door claim');
  assert.equal(doorPassed(true, false, 2.0, 1.4), false, 'a queued resident must approach the threshold first');
  assert.equal(doorPassed(true, true, 1.5, 1.4), true, 'only a holder who reached the threshold and cleared the zone has passed');
});

t('door wait claims are exclusive, renewed in place and released for the next resident', () => {
  const reserve = new Reservations(), stands = doorQueueStands(grid, door.threshold, door.wait);
  const first = claimDoorWait(reserve, home.id, 'renn', 100, 102, stands);
  const second = claimDoorWait(reserve, home.id, 'vole', 100, 102, stands);
  assert.ok(first && second);
  assert.notEqual(first!.key, second!.key);
  assert.notDeepEqual(first!.at, second!.at);
  const renewed = claimDoorWait(reserve, home.id, 'renn', 101, 103, stands, first!.key);
  assert.deepEqual(renewed, first, 'the resident renews their existing place');
  const third = claimDoorWait(reserve, home.id, 'third', 100, 102, stands);
  assert.ok(third && third.key !== first!.key && third.key !== second!.key);
  reserve.release(second!.key, 'vole');
  const replacement = claimDoorWait(reserve, home.id, 'replacement', 101, 103, stands);
  assert.deepEqual(replacement, second, 'the freed place goes to the next resident');
  assert.equal(claimDoorWait(reserve, home.id, 'wrong-owner', 101, 103, []), null);
});

// Schedule two actual walkers on opposite sides of a 09:00 stop change, inside the barracks floor grid.
function crossing(locked: boolean, ids: string[], unlockAt = Infinity) {
  const walls = homeWalls(home);
  const gate = { minX: 3.65, maxX: 4.85, minZ: 23.19, maxZ: 23.51, h: 3 };
  const nav = new NavWorld([{ id: 'town', boxes: walls, area: { x0: 0, x1: 9, z0: 14, z1: 29 } }],
    [], [{ id: 'entrance', floor: 'town', box: gate, state: locked ? 'locked' : 'open' }]);
  const reserve = new Reservations(), key = 'door:' + home.id, claims = new Set<string>();
  const player = new Vector3(7, 0, 24), cond = () => ({ wet: false, shelter: false });
  const people = ids.map((id, i) => {
    const t = new Townsfolk({ ...NPCS.find(n => n.id === id)!, stops: [
      { from: 8, to: 9, x: 4.25, z: 25.5 + i * 0.7, clip: 'idle' },
      { from: 9, to: 10, x: 4.25, z: 20.5 + i, clip: 'idle' },
    ] });
    const life = new LifeDriver(t, ROUTINES[id], home, { nav, reserve, player: () => player, pinned: () => true });
    life.update(539.99, 1, cond, 0);
    return { t, life };
  });
  const old = Townsfolk.colliders;
  let waited = false;
  try {
    Townsfolk.colliders = locked ? [...walls, gate] : walls;
    for (let tick = 0; tick < 450; tick++) {
      const m = 540 + tick / 30;
      if (tick === unlockAt * 30) { nav.setDoor('entrance', 'open'); Townsfolk.colliders = walls; }
      for (const { t, life } of people) {
        life.update(m, 1, cond, 1 / 30);
        t.update(1 / 30, m / 60, player);
        if (t.holdAt) waited = true;
        if (locked && tick < unlockAt * 30) assert.ok(t.pos.z >= 24, 'crossed a locked door');
        if (Math.hypot(t.pos.x - door.threshold[0], t.pos.z - door.threshold[1]) < 0.6) {
          assert.equal(reserve.holder(key, m), t.def.id);
          claims.add(t.def.id);
        }
      }
    }
    assert.equal(reserve.holder(key, 555), null);
    for (let i = 0; i < B.LIFE_QUEUE_PLACES; i++) assert.equal(reserve.holder('door-wait:' + home.id + ':' + i, 555), null);
    return { people, waited, claims };
  } finally { Townsfolk.colliders = old; }
}

t('Renn and Vole queue and cross separately, then release all claims', () => {
  const { people, claims, waited } = crossing(false, ['renn', 'vole']);
  assert.ok(waited);
  assert.deepEqual([...claims], ['renn', 'vole']);
  assert.ok(people.every(p => p.life.phase === 'loop' && !p.t.holdAt && !p.life.navFails.length));
});
t('a refused walk resumes when the entrance opens before the retry', () => {
  const { people: [{ life }], claims } = crossing(true, ['renn'], 2);
  assert.equal(life.navFails[0]?.reason, 'no-route');
  assert.equal(life.phase, 'loop');
  assert.ok(claims.has('renn'));
});
t('a permanently locked entrance gets one retry and one stuck report', () => {
  const { people: [{ life }], claims } = crossing(true, ['renn']);
  assert.equal(life.navFails.length, 2);
  assert.equal(life.events.filter(e => e.why === 'stuck').length, 1);
  assert.equal(claims.size, 0);
});

console.log(`\ndoorway: ${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
