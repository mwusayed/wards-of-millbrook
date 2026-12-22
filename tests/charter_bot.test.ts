// N03: the bot's commitment guard (playcanvas/bridge/autoplay/world.ts pressable): it never presses a preview, never a
// one-way choice the policy does not name, and still presses every ordinary conversation step. Run: npm run test:charter
import assert from 'node:assert/strict';
(globalThis as any).window = globalThis;   // the bot's modules read window when they load
const S = await import('../src/sim/story');
const { pressable, COMMIT_POLICY } = await import('../playcanvas/bridge/autoplay/world');

let passed = 0; const t = (name: string, fn: () => void) => { try { fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; } };
const g = { S };
const opts = () => S.QUESTS.flatMap(q => q.stages.flatMap((st, si) => (st.talks ?? []).map((tk, ti) => ({ q: q.id, key: `stage:${q.id}:${si}:${ti}`, tk }))));

t('no policy for the Charter has been accepted', () => { assert.deepEqual(Object.keys(COMMIT_POLICY), []); });

t('every Charter final choice and preview is refused; every other Charter step is allowed', () => {
  const mbx = opts().filter(o => o.q.startsWith('mbx_'));
  assert.ok(mbx.filter(o => o.tk.commit).length >= 10 && mbx.filter(o => o.tk.preview).length >= 10);
  for (const o of mbx) assert.equal(pressable(g, o.key, o.tk.label), !o.tk.commit && !o.tk.preview, o.key + ' ' + o.tk.label);
  for (const q of S.QUESTS.filter(q => q.id.startsWith('mbx_') && q.offer)) assert.equal(pressable(g, 'offer:' + q.id, q.offer!.label), true);
});

t('base quests are untouched by the guard (none of them is marked)', () => {
  for (const o of opts().filter(o => !o.q.startsWith('mbx_'))) assert.equal(pressable(g, o.key, o.tk.label), true, o.key);
});

t('an accepted policy entry would allow exactly the choice it names', () => {
  COMMIT_POLICY.mbx_s01 = /^Record the barter/;
  try {
    const s01 = opts().filter(o => o.q === 'mbx_s01' && o.tk.commit);
    assert.deepEqual(s01.map(o => pressable(g, o.key, '⚑ ' + o.tk.label)), s01.map(o => /^Record the barter/.test(o.tk.label)));
  } finally { delete COMMIT_POLICY.mbx_s01; }
});

// ── playtest pass: decision stages and the wait ──
const { bot } = await import('../playcanvas/bridge/autoplay/state');
const { decisionWaiting, productiveUse, clearSettledWait, charterOffer } = await import('../playcanvas/bridge/autoplay/story');
const C = await import('../src/sim/charter');
const { freePlay, setHour } = await import('./charter_helpers');
C.CHARTER.enabled = true;

t('a decision stage\'s other steps are pressed once each; ordinary stages repeat as before', () => {
  const m10 = S.quest('mbx_m10')!, st2 = m10.stages[2]; assert.equal(st2.decision, true);
  const i = st2.talks!.findIndex(x => /Change the draft/.test(x.label)), key = `stage:mbx_m10:2:${i}`;
  bot.pressed.clear(); assert.equal(pressable(g, key, st2.talks![i].label), true);
  bot.pressed.add(key); assert.equal(pressable(g, key, st2.talks![i].label), false, 'not again');
  const plain = opts().find(o => o.q === 'mbx_m02' && !o.tk.commit && !o.tk.preview && !S.quest('mbx_m02')!.stages[Number(o.key.split(':')[2])].decision)!;
  bot.pressed.add(plain.key); assert.equal(pressable(g, plain.key, plain.tk.label), true, 'a non-decision step is not limited');
  bot.pressed.clear();
});

t('decisionWaiting: M01\'s keep-or-custody choice is the player\'s, named with both options; M12\'s closing is a dialog at home', () => {
  const s = freePlay(); s.quests.mbx_m01 = { stage: 3, state: 'active', startDay: 1, doneDay: 0 }; setHour(s, 10);
  const w = decisionWaiting({ S, s }, { id: 'mbx_m01', stage: 3 });
  assert.ok(w && w.npc === C.clerk(s) && /Keep it at home/.test(w.label) && /public custody/.test(w.label), JSON.stringify(w));
  s.quests.mbx_m12 = { stage: 1, state: 'active', startDay: 1, doneDay: 0 };
  const h = decisionWaiting({ S, s }, { id: 'mbx_m12', stage: 1 });
  assert.ok(h && h.at === 'mbx_m_home', JSON.stringify(h));
  s.quests.mbx_m02 = { stage: 0, state: 'active', startDay: 1, doneDay: 0 };
  assert.equal(decisionWaiting({ S, s }, { id: 'mbx_m02', stage: 0 }), null, 'an ordinary stage is not a wait');
});

t('bounded retries: two uses that change nothing at the Whisper Stones cairn move on to the offering stone, skipping the herb and moonpetal nearer to it; then a day\'s rest', () => {
  const v = (x: number, z: number) => ({ x, z, distanceTo(o: any) { return Math.hypot(o.x - x, o.z - z); } });
  // FIXTURE: the real positions (from the geometry dump) and a save in which the ring stage never moves
  const s = freePlay(); s.quests.ring = { stage: 0, state: 'active', startDay: 1, doneDay: 0 };
  const g = { s, world: { interactables: [{ id: 'cairn_whisper_stones', pos: v(5, 122.8) }, { id: 'herb_8', pos: v(7.5, 125.8) }, { id: 'moon_56', pos: v(9.4, 121.6) }, { id: 'offering', pos: v(7, 116.7) }] } };
  const use = (id: string) => { bot.lastUsed = id; bot.lastUsedAt = s.minutes; s.minutes += 2; };
  assert.equal(productiveUse(g, 'ring:0', 'cairn_whisper_stones'), 'cairn_whisper_stones');
  use('cairn_whisper_stones'); assert.equal(productiveUse(g, 'ring:0', 'cairn_whisper_stones'), 'cairn_whisper_stones', 'one miss: try again');
  s.inventory.herbs = (s.inventory.herbs ?? 0) + 1;                        // picking a herb on the way is not progress
  use('cairn_whisper_stones'); assert.equal(productiveUse(g, 'ring:0', 'cairn_whisper_stones'), 'offering', 'two misses: the offering stone, not the herb or moonpetal');
  use('offering'); use('offering'); productiveUse(g, 'ring:0', 'cairn_whisper_stones'); use('offering');
  assert.equal(productiveUse(g, 'ring:0', 'cairn_whisper_stones'), null, 'nothing nearby answers: rest');
  s.minutes += 1441; assert.equal(productiveUse(g, 'ring:0', 'cairn_whisper_stones'), 'cairn_whisper_stones', 'a day later it tries again');
});

t('once the player has chosen, the bot stops reporting that it is waiting (22 Dec: it kept saying so for good)', () => {
  const s = freePlay(); s.quests.mbx_m01 = { stage: 3, state: 'active', startDay: 1, doneDay: 0 }; setHour(s, 10);
  const g = { S, s }, open = [{ id: 'mbx_m01', stage: 3 }]; bot.waitWhy = decisionWaiting(g, open[0])!.label;
  clearSettledWait(g, open); assert.notEqual(bot.waitWhy, '', 'still undecided: still waiting');
  clearSettledWait(g, []); assert.equal(bot.waitWhy, '');
});

t('between main quests, the next one\'s offer is the next step: M03 from Lira once M02 is done, in her hours, once, and never before the ending', () => {
  const s = freePlay(); for (const q of ['mbx_m01', 'mbx_m02']) s.quests[q] = { stage: 4, state: 'done', startDay: 1, doneDay: 2 };
  const g = { S, s, folk: ['lira', 'renn', 'brannic'].map(id => ({ def: { id }, present: true, pos: { x: 0, z: 0 } })) };
  setHour(s, 10); const o = charterOffer(g); assert.equal(o?.id, 'mbx_m03'); assert.equal(o?.npc, 'lira');
  setHour(s, 23); assert.equal(charterOffer(g), null, 'she is off duty');
  setHour(s, 10); g.folk[0].present = false; assert.equal(charterOffer(g), null, 'she is not here'); g.folk[0].present = true;
  s.quests.mbx_m03 = { stage: 0, state: 'active', startDay: 3, doneDay: 0 }; assert.equal(charterOffer(g), null, 'a main quest is already under way');
  delete s.quests.mbx_m03; s.story.freePlay = false; assert.equal(charterOffer(g), null);
});

t('a main step that opens at set hours is met: tried at 17:30 the evening before (M08\'s trial, 09:00–17:00), the bot is back inside the window the next day', () => {
  const v = (x: number, z: number) => ({ x, z, distanceTo(o: any) { return Math.hypot(o.x - x, o.z - z); } });
  const s = freePlay(); s.quests.mbx_m08 = { stage: 1, state: 'active', startDay: 1, doneDay: 0 }; s.minutes = 21 * 1440 + 17.5 * 60;
  const g = { s, world: { interactables: [{ id: 'mbx_m_trialrow', pos: v(30, -3) }] } }; const hits: number[] = [];
  bot.lastUsed = ''; bot.lastUsedAt = -1;
  for (const end = s.minutes + 1440; s.minutes < end; s.minutes += 5) { const h = (s.minutes / 60) % 24; if (h < 7 || h >= 20) continue;
    if (productiveUse(g, 'mbx_m08:1', 'mbx_m_trialrow')) { bot.lastUsed = 'mbx_m_trialrow'; bot.lastUsedAt = s.minutes; hits.push(h); } }
  assert.ok(hits.some(h => h >= 9 && h < 17), hits.map(h => h.toFixed(1)).join(' '));
});

console.log(`${passed} passed`);
