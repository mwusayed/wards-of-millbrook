// A fresh copy of a labelled chapter fixture (tests/fixtures/make-lowglass-fixtures.ts), read the way the game reads a save.
import { readFileSync } from 'node:fs';
import * as G from '../src/sim/state';
const FIX = JSON.parse(readFileSync(new URL('./fixtures/lowglass-fixtures.json', import.meta.url), 'utf8'));
export const fixture = (name: string): G.GameState => { const o = G.deserialize(JSON.stringify(FIX[name])); if (!o) throw new Error('no fixture ' + name); return o.s; };
