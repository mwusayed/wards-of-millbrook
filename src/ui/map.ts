// The map (M): sheets drawn from the same data the world is built from. "Millbrook" is the town inside its
// palisade, "The Vale" the country south of it, then one sheet for each region.
// Your position, quest and notice markers, and walking to places you have already found.
import { escapeHtml } from './hud';
import { edgeMark, sheetFor } from './layout';
import { bearingWord } from '../sim/urgency';

export interface MapMark { x: number; z: number; label: string; color: string; shape?: 'dot' | 'diamond' | 'square' | 'tri'; /** a goal: when it is off the sheet it is held at the edge */ goal?: boolean }
export interface MapTravel { id: string; label: string; minutes: number }
export interface MapFeatures { roads: [number, number][][]; trails: [number, number][][]; water: [number, number, number, number][]; forest: [number, number, number, number][]; fields: [number, number, number, number][]; walls: [number, number, number, number][]; hills: [number, number, number, number][] }
export interface MapData {
  buildings: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[];
  marks: MapMark[]; player: { x: number; z: number; yaw: number };
  travel: MapTravel[]; travelNote: string; header: string;
  features?: MapFeatures; view?: MapView; reachKnown?: boolean;
  /** v0.8: the Westmarch sheet. */
  west?: MapFeatures & { barrows: [number, number, number][] }; westKnown?: boolean; westGateOpen?: boolean;
  /** v0.9: the Saltway Coast sheet. */
  coast?: MapFeatures & { flats: [number, number, number, number] }; coastKnown?: boolean; gapOpen?: boolean; lowTideIn?: number;
}
export type MapView = 'town' | 'local' | 'reach' | 'west' | 'coast';
type Open = (html: string, mount?: (root: HTMLElement, close: () => void) => void, onClose?: () => void) => void;

const VIEWS = { town: { minX: -48, maxX: 48, minZ: -30, maxZ: 38 }, local: { minX: -86, maxX: 86, minZ: 14, maxZ: 140 }, reach: { minX: -70, maxX: 314, minZ: -132, maxZ: 154 }, west: { minX: -352, maxX: -30, minZ: -132, maxZ: 154 }, coast: { minX: -130, maxX: 190, minZ: 96, maxZ: 420 } };
const SHORT: [RegExp, string][] = [[/Chapel of the Quiet Flame/, 'Chapel'], [/The Gilded Tankard/, 'Tankard'], [/Dorran's smithy/, 'Smithy'], [/Widow Cael's house/, ''], [/Bram's bakery/, 'Bakery'], [/Sera's store/, 'Store'], [/^Ashford house$/, ''], [/Mother Ilse's apothecary/, 'Apothecary'], [/Tamsin Reed's curios/, 'Curios'], [/Hale & Daughter, gunsmiths/, 'Gunsmith'], [/The Drowned Lantern/, 'Inn'], [/Shrine of the Quiet Flame/, 'Shrine'], [/The Wardens' Lodge/, 'Lodge'], [/Ashford bathhouse/, 'Baths'], [/Varley farmhouse/, 'Farm'], [/Varley barn/, ''], [/Woodcutters' hut/, ''], [/Winding house/, '']];

const TOWN_NAMES: [RegExp, string][] = [[/Chapel of the Quiet Flame/, 'Chapel'], [/The Gilded Tankard/, 'Gilded Tankard'], [/Dorran's smithy/, 'Smithy'], [/Bram's bakery/, 'Bakery'], [/Sera's store/, 'Store'], [/Widow Cael's house/, "Cael's"], [/^Your house$/, ''], [/ herb cottage$/, ''], [/ cottage$/, '']];

export function openMap(openModal: Open, d: MapData, onTravel: (id: string) => void, onClose: () => void) {
  let view: MapView = d.view ?? 'town';
  const available = (v: MapView) => v === 'town' || v === 'local' || (v === 'west' ? d.westKnown : v === 'reach' ? d.reachKnown : d.coastKnown);
  const hereSheet = view;
  let cleanup = () => {};
  openModal('', (root, close) => {
    const draw = () => {
      const V = VIEWS[view];
      const goals = d.marks.filter(m => m.goal);
      const jump = (v: MapView, title: string, note: string) =>
        `<button class="btn" data-locate="${v}" aria-current="${view === v}">${escapeHtml(title)}<span>${escapeHtml(note)}</span></button>`;
      const shortcuts = goals.map(m => {
        const dist = Math.round(Math.hypot(m.x - d.player.x, m.z - d.player.z));
        const dir = bearingWord(d.player.x, d.player.z, m.x, m.z);
        const target = sheetFor(m.x, m.z);
        const note = dist < 2 ? 'Nearby' : `${dist} m ${dir} · straight line`;
        return available(target) ? jump(target, m.label, note) : `<p class="small">${escapeHtml(m.label)} · ${note}</p>`;
      }).join('');
      const tab = (v: MapView, name: string) => `<button class="btn ${view === v ? 'primary' : ''}" data-view="${v}">${name}</button>`;
      const tide = view === 'coast' && d.lowTideIn !== undefined ? ` · ${d.lowTideIn === 0 ? 'The tide is out: the flats and the wreck can be walked now.' : `Next low water in about ${d.lowTideIn >= 90 ? Math.round(d.lowTideIn / 6) / 10 + ' h' : d.lowTideIn + ' min'} (the spyglass and the tide board).`}` : '';
      root.innerHTML = `<div class="maphead"><h2>Map</h2><p class="sub">${escapeHtml(d.header)}${tide}</p>
        <div class="tabs">${tab('town', 'Millbrook')}${tab('local', 'The Vale')}${d.reachKnown ? tab('reach', 'The Eastern Reach') : ''}${d.westKnown ? tab('west', 'The Westmarch') : ''}${d.coastKnown ? tab('coast', 'The Saltway Coast') : ''}</div></div>
        <div class="mapwrap"><div class="mapleft"><canvas id="mapc"></canvas></div><div class="mapside">
        <div class="card"><div class="mapgoals"><h3>Find on map</h3>${jump(hereSheet, 'My position', 'Return to your current sheet')}${shortcuts}</div><h3>Walk to a place you know</h3><p class="small" style="color:var(--muted)">${escapeHtml(d.travelNote)}</p><p>${d.travel.map(t => `<button class="btn" data-go="${t.id}">${escapeHtml(t.label)} · ${t.minutes >= 90 ? Math.round(t.minutes / 6) / 10 + ' h' : t.minutes + ' min'}</button>`).join('') || '<span style="color:var(--muted)">Nowhere yet. Waystone cairns and places you reach on foot appear here.</span>'}</p></div>
        <button class="btn primary" data-close>Close</button></div></div>`;
      // the sheet is drawn at the size it is shown (and at the screen's own sharpness), so lettering stays readable
      const cv = root.querySelector('#mapc') as HTMLCanvasElement, side = root.querySelector('.mapside') as HTMLElement, head = root.querySelector('.maphead') as HTMLElement;
      const ratio = (V.maxZ - V.minZ) / (V.maxX - V.minX), roomW = (cv.parentElement as HTMLElement).clientWidth || 640, roomH = Math.max(230, innerHeight * 0.94 - head.offsetHeight - 40);
      const W = Math.round(Math.min(roomW, roomH / ratio)), H = Math.round(W * ratio), dpr = Math.min(3, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px'; side.style.height = Math.max(H, Math.min(roomH, 360)) + 'px';
      const sx = (x: number) => ((x - V.minX) / (V.maxX - V.minX)) * W, sz = (z: number) => ((z - V.minZ) / (V.maxZ - V.minZ)) * H;
      const taken: [number, number, number, number][] = [], large = new Set<string>();   // where lettering and markers already are; the large names on this sheet
      const c = cv.getContext('2d')!; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rect = (r: [number, number, number, number], fill: string) => { c.fillStyle = fill; c.fillRect(sx(r[0]), sz(r[1]), sx(r[2]) - sx(r[0]), sz(r[3]) - sz(r[1])); };
      const line = (pts: [number, number][], color: string, width: number, dash: number[] = []) => { c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash); c.beginPath(); pts.forEach(([x, z], i) => i ? c.lineTo(sx(x), sz(z)) : c.moveTo(sx(x), sz(z))); c.stroke(); c.setLineDash([]); };
      c.fillStyle = '#3d4a2c'; c.fillRect(0, 0, W, H);
      const f = view === 'west' ? d.west : view === 'coast' ? d.coast : d.features;
      if (view === 'west' && d.west) { for (const r of d.west.hills) rect(r, '#4f5a3a'); for (const r of d.west.forest) rect(r, '#2c3d22'); for (const r of d.west.fields) rect(r, '#6a6038'); c.fillStyle = 'rgba(110,60,100,.18)'; c.fillRect(sx(-238), sz(-14), sx(-64) - sx(-238), sz(150) - sz(-14)); }
      if (view === 'coast' && d.coast) { for (const r of d.coast.hills) rect(r, '#4f5a3a'); rect(d.coast.flats, '#a8966e'); }
      if (f && view === 'reach') {
        for (const r of f.hills) rect(r, '#5a5040');
        for (const r of f.forest) rect(r, '#2c3d22');
        for (const r of f.fields) rect(r, '#6a6038');
      }
      // Millbrook inside its palisade, with its two gates
      rect([-42, -26, 42, 32], '#56603a');
      c.strokeStyle = '#2a1f14'; c.lineWidth = view === 'reach' ? 2 : 3; c.strokeRect(sx(-42), sz(-26), sx(42) - sx(-42), sz(32) - sz(-26));
      c.strokeStyle = '#56603a'; c.lineWidth = 5; c.beginPath(); c.moveTo(sx(-3), sz(32)); c.lineTo(sx(3), sz(32)); c.moveTo(sx(42), sz(1.8)); c.lineTo(sx(42), sz(7.2)); if (d.westGateOpen) { c.moveTo(sx(-42), sz(1.8)); c.lineTo(sx(-42), sz(7.2)); } c.stroke();
      if (f) {
        for (const r of f.water) rect(r, '#35647f');
        for (const r of f.walls) { rect(r, '#6a6a4a'); c.strokeStyle = '#2a1f14'; c.lineWidth = 2; c.strokeRect(sx(r[0]), sz(r[1]), sx(r[2]) - sx(r[0]), sz(r[3]) - sz(r[1])); }
        for (const p of f.roads) line(p, '#8a7a5a', view === 'reach' ? 2.5 : 3);
        for (const p of f.trails) line(p, '#8a7a5a', 1.5, [4, 4]);
      }
      if (view === 'west' && d.west) for (const [x, z, r] of d.west.barrows) { c.fillStyle = '#6a7a48'; c.strokeStyle = '#2a2a1a'; c.lineWidth = 1; c.beginPath(); c.arc(sx(x), sz(z), Math.max(3, (sx(x + r) - sx(x)) * 0.8), 0, 6.3); c.fill(); c.stroke(); }
      // roads of Millbrook and the Vale
      line([[0, 0], [0, 33], [0, 60], [-28, 72]], '#8a7a5a', 3); line([[0, 60], [26, 84]], '#8a7a5a', 3); line([[0, 60], [0, 114]], '#8a7a5a', 3); line([[-20, -6], [0, 0], [12, -9]], '#8a7a5a', 3);
      line([[2, 116], [44, 121]], '#8a7a5a', 2, [4, 5]); line([[30, 88], [50, 93]], '#8a7a5a', 2, [4, 5]);
      // buildings
      c.textAlign = 'center';
      for (const b of d.buildings) { if (b.maxX < V.minX || b.minX > V.maxX || b.maxZ < V.minZ || b.minZ > V.maxZ) continue; c.fillStyle = '#b9ab8a'; c.fillRect(sx(b.minX), sz(b.minZ), Math.max(2, sx(b.maxX) - sx(b.minX)), Math.max(2, sz(b.maxZ) - sz(b.minZ))); c.strokeStyle = '#3a2f22'; c.lineWidth = 1; c.strokeRect(sx(b.minX), sz(b.minZ), sx(b.maxX) - sx(b.minX), sz(b.maxZ) - sz(b.minZ)); }
      // a building's name inside its walls, on as many lines as it needs; none where it would not fit
      const inside = (b: MapData['buildings'][number], name: string) => {
        const w = sx(b.maxX) - sx(b.minX), h = sz(b.maxZ) - sz(b.minZ), words = name.split(' ');
        for (const px of [13, 12, 11, 10]) {
          c.font = `600 ${px}px system-ui`; const lines: string[] = [];
          for (const word of words) { const last = lines[lines.length - 1]; if (last !== undefined && c.measureText(`${last} ${word}`).width <= w - 4) lines[lines.length - 1] = `${last} ${word}`; else lines.push(word); }
          if (lines.length * (px + 1) > h - 2 || lines.some(l => c.measureText(l).width > w - 2)) continue;
          c.fillStyle = '#1c1812'; lines.forEach((l, i) => c.fillText(l, sx((b.minX + b.maxX) / 2), sz((b.minZ + b.maxZ) / 2) + px * 0.36 + (i - (lines.length - 1) / 2) * (px + 1))); return;
        }
      };
      if (view === 'town' || view === 'local') for (const b of d.buildings) {
        if (b.minX > 90 || b.minX < -90 || b.minZ > 140) continue; let short = b.name; for (const [re, t] of view === 'town' ? TOWN_NAMES : SHORT) short = short.replace(re, t); if (short) inside(b, short);
      }
      if (view === 'local') { c.font = '700 14px Georgia,serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText('MILLBROOK', sx(0), sz(24)); c.fillStyle = '#f4ecd8'; c.fillText('MILLBROOK', sx(0), sz(24)); taken.push([sx(0) - 48, sz(24) - 12, sx(0) + 48, sz(24) + 4]); }
      else if (view === 'town') { /* named above */ }
      else {
        const big = (x: number, z: number, t: string) => { c.font = '700 13px Georgia,serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(t, sx(x), sz(z)); c.fillStyle = '#f4ecd8'; c.fillText(t, sx(x), sz(z)); const w = c.measureText(t).width; taken.push([sx(x) - w / 2, sz(z) - 12, sx(x) + w / 2, sz(z) + 4]); large.add(t.toLowerCase()); };
        if (view === 'coast') { big(0, 104, 'the Vale'); big(84, 330, 'GULLHAVEN'); big(-14, 380, 'the flats'); big(-96, 352, 'Wreckers\' Cove'); big(64, 236, 'Gull Tower'); big(30, 196, 'the Saltway'); big(150, 410, 'lighthouse'); big(2, 160, d.gapOpen ? 'Salt Gap' : 'Salt Gap (blocked)'); }
        else if (view === 'west') { big(0, -32, 'MILLBROOK'); big(-270, -26, 'FERNHOLLOW'); big(-326, 80, 'Lake Hallow'); big(-192, -118, 'the Barrow Downs'); big(-150, 64, 'the Heath'); big(-276, 136, 'reed marsh'); big(-104, -58, 'Smeaths\' clamp'); }
        else { big(0, -32, 'MILLBROOK'); big(0, 100, 'the Vale'); big(266, -38, 'ASHFORD'); big(168, -104, 'Thornwood'); big(108, 50, 'Brookfield'); big(209, 140, 'R. Wend'); big(262, -136 + 18, 'Copper Hollow'); }
      }
      // marks
      // markers first, then their names: a name moves above, below, right or left until it covers no other name or marker
      const ry = view === 'reach' ? H - 60 : 0; taken.push([W - 38, ry + 4, W - 6, ry + 58]);   // the compass rose
      const names: { x: number; y: number; label: string; must: boolean }[] = [];
      for (const m of [...d.marks].sort((a, b) => Number(!!a.goal) - Number(!!b.goal))) {
        const at = edgeMark(sx(m.x), sz(m.z), W, H, 14); if (at.off && !m.goal) continue;
        const { x, y } = at; c.fillStyle = m.color; c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath();
        if (m.shape === 'diamond') { c.moveTo(x, y - 8); c.lineTo(x + 7, y); c.lineTo(x, y + 8); c.lineTo(x - 7, y); c.closePath(); }
        else if (m.shape === 'square') c.rect(x - 5, y - 5, 10, 10);
        else if (m.shape === 'tri') { c.moveTo(x, y - 7); c.lineTo(x + 7, y + 6); c.lineTo(x - 7, y + 6); c.closePath(); }
        else c.arc(x, y, 4.5, 0, 6.3);
        c.fill(); c.stroke(); taken.push([x - 7, y - 7, x + 7, y + 7]);
        if (m.label && !large.has(m.label.toLowerCase())) names[m.goal ? 'unshift' : 'push']({ x, y, label: at.off ? `${m.label} (this way)` : m.label, must: !!m.goal || view === 'town' || view === 'local' });
      }
      for (const n of names) {
        c.font = '600 13px system-ui'; const w = c.measureText(n.label).width + 4, h = 15;
        const spots: [number, number][] = [[n.x - w / 2, n.y - 10 - h], [n.x - w / 2, n.y + 10], [n.x + 11, n.y - h / 2], [n.x - 11 - w, n.y - h / 2]];
        const free = ([l, t]: [number, number]) => l >= 2 && t >= 2 && l + w <= W - 2 && t + h <= H - 2 && !taken.some(b => l < b[2] && l + w > b[0] && t < b[3] && t + h > b[1]);
        const [l0, t0] = spots.find(free) ?? (n.must ? spots[0] : [NaN, 0]); if (Number.isNaN(l0)) continue;   // on a crowded wide sheet the marker alone is enough
        const l = Math.min(W - w - 2, Math.max(2, l0)), t = Math.min(H - h - 2, Math.max(2, t0)); taken.push([l, t, l + w, t + h]);
        c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(n.label, l + w / 2, t + 12); c.fillStyle = '#f4ecd8'; c.fillText(n.label, l + w / 2, t + 12);
      }
      // you
      const px = sx(d.player.x), py = sz(d.player.z), here = px >= 0 && px <= W && py >= 0 && py <= H, fx = -Math.sin(d.player.yaw), fz = -Math.cos(d.player.yaw);
      c.fillStyle = '#ffffff'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(px + fx * 11, py + fz * 11); c.lineTo(px - fz * 6 - fx * 5, py + fx * 6 - fz * 5); c.lineTo(px + fz * 6 - fx * 5, py - fx * 6 - fz * 5); c.closePath(); if (here) { c.fill(); c.stroke(); }
      // compass rose
      c.fillStyle = '#f4ecd8'; c.font = '700 13px Georgia,serif'; c.fillText('N', W - 22, ry + 20); c.fillText('S', W - 22, ry + 52); c.beginPath(); c.moveTo(W - 22, ry + 24); c.lineTo(W - 22, ry + 40); c.strokeStyle = '#f4ecd8'; c.lineWidth = 1.5; c.stroke();
      root.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { close(); onTravel((b as HTMLElement).dataset.go!); }));
      root.querySelectorAll<HTMLElement>('[data-locate]').forEach(b => b.addEventListener('click', () => {
        view = b.dataset.locate as MapView;
        draw();
      }));
      root.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { view = (b as HTMLElement).dataset.view as MapView; draw(); }));
      root.querySelector('[data-close]')!.addEventListener('click', () => close());
    };
    draw();
    // Refit the canvas without losing the player's current sheet or scroll position.
    let frame = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!root.isConnected) return;
        const top = root.querySelector('.mapside .card')?.scrollTop ?? 0;
        const focus = document.activeElement;
        const index = Array.from(root.querySelectorAll('button')).findIndex(b => b === focus);
        draw();
        const side = root.querySelector('.mapside .card');
        if (side) side.scrollTop = top;
        if (index >= 0) root.querySelectorAll('button')[index]?.focus({ preventScroll: true });
      });
    };
    window.addEventListener('resize', resize);
    cleanup = () => { window.removeEventListener('resize', resize); cancelAnimationFrame(frame); };
  }, () => { cleanup(); onClose(); });
}
