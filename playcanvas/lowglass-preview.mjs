// The Weight of Rain as one HTML file to try: the chapter switched on, a save on the first morning it opens, and saves of its own.
//   node playcanvas/lowglass-preview.mjs [out.html]
// Every key this page keeps is stored under "weight-of-rain-preview/", so it can neither read nor change a real save, even when the
// page is opened from the same place as the game. The game's own code is not changed for this: only the page around it.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const out = path.resolve(process.argv[2] ?? 'Millbrook-Weight-of-Rain-preview.html'), tmp = mkdtempSync(path.join(tmpdir(), 'lowglass-preview-')), run = (f, args, env) => execFileSync(process.execPath, [f, ...args], { stdio: 'inherit', env: { ...process.env, ...env } });
run('playcanvas/build.mjs', [], { LOWGLASS: '1', OUT_DIR: tmp }); run('playcanvas/standalone.mjs', [out], { BUNDLE: path.join(tmp, 'game.js') });
const F = JSON.parse(readFileSync('tests/fixtures/lowglass-fixtures.json', 'utf8'));
// A SAMPLE, not a playthrough: the fixtures' post-ending saves, rested, fed and with a loaded revolver
const ready = o => { const c = JSON.parse(JSON.stringify(o)); Object.assign(c.s.needs, { calories: 2200, hydration: 2400, bladder: 60, bowel: 40, hygiene: 90, comfort: 70, fatigue: 10, stress: 15 }); c.s.ammo = { mag: 6, reserve: 24 }; return JSON.stringify(c); };
const seed = { 'wards-of-millbrook-save-v1': ready(F.after), 'wards-of-millbrook-slot-1': ready(F.after), 'wards-of-millbrook-slot-2': ready(F.landing) };
const shim = `(() => { const P = 'weight-of-rain-preview/', seed = ${JSON.stringify(seed).replace(/</g, '\\u003c')}; let own = null, kept = false;
  try { own = window.localStorage; own.setItem(P + 'probe', '1'); own.removeItem(P + 'probe'); kept = true; } catch { own = null; }
  if (own) { const S = Storage.prototype; for (const f of ['getItem', 'setItem', 'removeItem']) { const real = S[f]; S[f] = function (k, ...v) { return real.call(this, this === own ? P + k : k, ...v); }; } }
  else { const m = new Map(); own = { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; Object.defineProperty(window, 'localStorage', { value: own, configurable: true }); }
  for (const k of Object.keys(seed)) if (own.getItem(k) === null) own.setItem(k, seed[k]);
  addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.id = 'preview-note'; d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;padding:7px 14px;background:#1b1712;color:#f1e6cf;font:14px/1.4 system-ui,sans-serif;text-align:center;pointer-events:none';
    d.textContent = 'Preview of an unfinished chapter, The Weight of Rain. Press Continue. The save is a sample, kept apart from yours.' + (kept ? '' : ' This page cannot keep saves: they last until you close it.');
    document.body.appendChild(d); const t = setInterval(() => { if (window.__game && !document.querySelector('#intro')) { d.remove(); clearInterval(t); } }, 300); }); })();`;
let h = readFileSync(out, 'utf8'); const at = h.indexOf('<canvas id="pc">'); if (at < 0) throw new Error('the page has changed shape');
h = h.slice(0, at) + `<script>${shim}</script>` + h.slice(at); h = h.replace(/<title>[^<]*<\/title>/, '<title>Wards of Millbrook: The Weight of Rain (preview)</title>'); writeFileSync(out, h);
console.log(`${out} ${(h.length / 1e6).toFixed(1)} MB`);
