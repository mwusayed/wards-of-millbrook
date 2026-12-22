// Isolated movement regression for the nine regional walkers from the original browser trace.
// Read the same colliders, floor bounds and aligned stops from the running game. No saves are exported.
//   node --import tsx playcanvas/tests/playtest/route-sample.ts geometry.json
// The geometry is captured by capture-routes.cjs. This is an assisted measurement of fixed routes only.
import { readFileSync } from 'node:fs';
import { WEST_FLOORS } from '../../../src/render/region-homes';
import { Vector3 } from 'three';
import { Townsfolk, NPCS, type Stop } from '../../../src/render/npcs';
import { NavWorld, detourVia, type NavFloor, type NavBox } from '../../../src/sim/nav';
import { ROUTINES, EAST_ROUTINES, WEST_ROUTINES, SOUTH_ROUTINES } from '../../../src/sim/residents';

const capture = JSON.parse(readFileSync(process.argv[2], 'utf8')) as {
  floors: Pick<NavFloor, 'id' | 'area'>[]; boxes: NavBox[]; colliders: NavBox[];
  folk: { id: string; stops: Stop[] }[]; time: number;
};
// Reuse the captured obstacles, aligned seats and faces. For the local comparison, take
// the edited floor bounds and waypoints from source without changing any stop time.
const local = process.argv.includes('--local');
if (local) {
  for (const floor of capture.floors) if (floor.id === 'west-fernhollow') floor.area = WEST_FLOORS['west-fernhollow'];
  for (const { id, stops } of capture.folk) {
    const def = NPCS.find(n => n.id === id)!;
    for (const [i, stop] of stops.entries()) stop.via = def.stops[i]?.via;
  }
}
const nav = new NavWorld(capture.floors.map(f => ({ ...f, boxes: capture.boxes })), [], []);
const previous = JSON.parse(readFileSync('playcanvas/audit/playtest/npc-routes-baseline.json', 'utf8'));
const measured: Record<string, unknown> = {};
const drivers = { ...ROUTINES, ...EAST_ROUTINES, ...WEST_ROUTINES, ...SOUTH_ROUTINES };
Townsfolk.colliders = capture.colliders;
for (const place of ['ashford', 'fernhollow', 'gullhaven']) {
  const [x, z] = previous[place].observer;
  const ids = Object.keys(previous[place].ghosts);
  const eye = new Vector3(x, 0, z);
  const sample = (regional: boolean) => {
    Townsfolk.ghost = {};
    Townsfolk.router = (a, b) => {
      const f = capture.floors.find(({ area: r }) =>
        [a, b].every(([px, pz]) => px >= r.x0 && px < r.x1 && pz >= r.z0 && pz < r.z1));
      return f && (regional || f.id === 'town') ? detourVia(nav, f.id, a, b) : null;
    };
    const walkers = ids.map(id => {
      if (drivers[id]) throw new Error('Expected source schedule: ' + id);
      const def = NPCS.find(n => n.id === id)!;
      const t = new Townsfolk({ ...def, stops: capture.folk.find(f => f.id === id)!.stops });
      t.rebuildAt(capture.time);
      return t;
    });
    const reached = new Set<Stop>();
    for (let tick = 1; tick <= 1440 * 30; tick++) {
      const hour = ((capture.time + tick / 30) % 1440) / 60;
      for (const w of walkers) {
        w.update(1 / 30, hour, eye);
        const s = w.stopAt(hour);
        if (Math.hypot(w.pos.x - s.x, w.pos.z - s.z) < 0.35) reached.add(s);
      }
    }
    const missed = walkers.flatMap(w => w.def.stops.filter(s => !reached.has(s)).map(s => [w.def.id, s.from, s.to]));
    return { stopsReached: reached.size, missed, seconds: +Object.values(Townsfolk.ghost).reduce((n, r) => n + r.s, 0).toFixed(2), ghosts: Townsfolk.ghost };
  };
  const regional = sample(true);
  measured[place] = { observer: [x, z], ids, ...(local ? {} : { townOnly: sample(false) }), regional };
  if (local && regional.missed.length) { console.error(place, 'missed stops', regional.missed); process.exitCode = 1; }
  if (local && regional.seconds > 0) { console.error(place, 'wall crossings', Object.keys(regional.ghosts)); process.exitCode = 1; }
}
console.log(JSON.stringify({ local, fixture: 'Isolated source schedules, 24 hours at 30 Hz, fixed observer and geometry', measured }, null, 2));
