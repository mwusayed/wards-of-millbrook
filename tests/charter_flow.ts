// Shared flow for the N08/N09 tests: the main investigation played through the game's own calls (M03–M08).
import assert from 'node:assert/strict';
import type { GameState } from '../src/sim/state';
import * as C from '../src/sim/charter';
import { SLUICE_STEPS } from '../src/sim/charter_main';
import { freePlay, setHour, morning, st, choose, use, playM01, playM02 } from './charter_helpers';

export const toM03 = (ember?: string) => { const s = freePlay(); if (ember) s.story.ember = ember as any; playM01(s); playM02(s); morning(s, 10); return s; };

export function playM03(s: GameState, opt: 1 | 2 = 1) {
  choose(s, 'lira', 'replaying old orders'); use(s, 'mbx_m_stone'); assert.equal(st(s, 'mbx_m03'), 'active:1');
  choose(s, 'lira', 'safe service diagram'); use(s, 'mbx_m_switch'); assert.equal(st(s, 'mbx_m03'), 'active:3');
  choose(s, 'tolan', 'household was the mill-race order'); choose(s, 'tolan', opt === 1 ? 'Keep the Hale reference' : 'Cross-reference it'); assert.equal(st(s, 'mbx_m03'), 'done:5');
}

export function playM04(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 10); choose(s, 'renn', 'wrong at the East Gate'); use(s, 'mbx_m_divboard'); use(s, 'mbx_m_branches'); assert.equal(st(s, 'mbx_m04'), 'active:1');
  choose(s, 'hobb', 'Brookfield need'); choose(s, 'renn', 'patrol need'); assert.equal(st(s, 'mbx_m04'), 'active:2');
  choose(s, 'renn', opt === 1 ? 'Start upstream' : 'Start at the crossing'); assert.equal(st(s, 'mbx_m04'), 'done:3');
}

export function playM05(s: GameState, opt: 1 | 2 = 1) {
  morning(s, 10); choose(s, 'lira', 'help me measure'); use(s, C.decision(s, 'mbx_m04') === 1 ? 'mbx_m_upstream' : 'mbx_m_ford'); assert.equal(st(s, 'mbx_m05'), 'active:1');
  choose(s, 'tolan', 'last inspected'); for (let i = 0; i < SLUICE_STEPS.length; i++) use(s, 'mbx_m_sluice'); assert.equal(st(s, 'mbx_m05'), 'active:3');
  choose(s, 'lira', opt === 1 ? 'Open a manual bypass' : 'Keep the channel isolated'); assert.equal(st(s, 'mbx_m05'), 'done:4');
}

export function toM06(ember = 'tower', censer = 'chapel', m02: 'publish' | 'seal' = 'publish') {
  const s = freePlay(); s.story.ember = ember as any; s.story.censer = censer as any; playM01(s); playM02(s, 'yara', m02 === 'publish'); morning(s, 10);
  playM03(s); playM04(s, 1); playM05(s, 1); morning(s, 10); return s;
}

export function playM06(s: GameState, opt: 1 | 2 = 1) {
  choose(s, 'brannic', 'what the ward protocol is for'); use(s, 'mbx_m_archive'); choose(s, 'aldric', 'settling the wards change');
  choose(s, 'brannic', 'Can we show it that'); choose(s, 'brannic', opt === 1 ? 'A supervised one-hour read' : 'Keep it offline'); use(s, 'mbx_m_protocol');
  assert.equal(st(s, 'mbx_m06'), 'done:5');
}

export function toM08(firsthand: ('east' | 'west' | 'coast')[] = []) {
  const s = toM06(); playM06(s, 2); morning(s, 10);
  for (const k of firsthand) {   // FIXTURE: the named regional chains (N07) completed with their first options
    C.learn(s, `${k}Dossier`); for (const q of k === 'east' ? ['mbx_e03', 'mbx_e04'] : k === 'west' ? ['mbx_w04'] : ['mbx_co01', 'mbx_co02', 'mbx_co03']) s.story.flags['mbx:d:' + q] = 1;
  }
  choose(s, 'brannic', 'What else does the hearing need'); for (let i = 0; i < 3; i++) use(s, 'mbx_m_ledgers'); choose(s, 'brannic', 'people still argue about');
  assert.equal(st(s, 'mbx_m07'), 'done:2'); morning(s, 10); return s;
}

export function playM08(s: GameState, opt: 1 | 2 = 1) {
  choose(s, 'lira', 'test before it chooses'); choose(s, 'lira', opt === 1 ? 'Go with the central works crew' : 'Go with the east-row households');
  morning(s, 10); use(s, opt === 1 ? 'mbx_m_trialyard' : 'mbx_m_trialrow'); setHour(s, 17);
  use(s, opt === 1 ? 'mbx_m_trialrow' : 'mbx_m_trialyard'); morning(s, 10); choose(s, opt === 1 ? 'cael' : 'renn', opt === 1 ? 'drain job' : 'yard rail');
  choose(s, 'lira', 'what each trial was good at'); assert.equal(st(s, 'mbx_m08'), 'done:4');
}
