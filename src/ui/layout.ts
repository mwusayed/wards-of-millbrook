// Placement rules for the HUD and the map, kept free of the DOM so they can be tested at every window size.
export interface HudLayout { barLeft: number; vitalsLift: number; logLift: number }
const EDGE = 12, GAP = 10, VITALS_W = 310, LOG_W = 360;
/** The hotbar is centred when there is room; beside the vitals when there is not; and in a small window the vitals sit
 *  above it. The log sits above the hotbar whenever the hotbar reaches under it. `scale` is the HUD-size setting. */
export function hudLayout(width: number, scale: number, barW: number, barH: number): HudLayout {
  const beside = EDGE + VITALS_W * scale + GAP, centred = Math.max(0, (width - barW) / 2);
  let barLeft = centred, vitalsLift = 0;
  if (centred < beside) { if (beside + barW + EDGE <= width) barLeft = beside; else vitalsLift = barH + GAP; }
  barLeft = Math.round(barLeft);
  return { barLeft, vitalsLift, logLift: barLeft + barW + GAP > width - LOG_W - EDGE ? barH + GAP : 0 };
}
/** The spoken lines sit in the middle, between the needs and the quest box. When that gap is too narrow, or the window so low that
 *  narrow lines would grow down over the prompt, they go under the quest box instead, to the right of the prompt. */
export function feedPlace(width: number, height: number, scale: number, colBottom: number): { aside: boolean; left: number; top: number; width: number } {
  const gap = Math.round(width - 548 * scale); if (gap >= (height < 620 ? 400 : 240)) { const w = Math.min(560, gap); return { aside: false, left: Math.round((width - w) / 2), top: 168, width: w }; }
  const left = Math.round(Math.max(width / 2 + 130, width - EDGE - 400)); return { aside: true, left, top: Math.round(colBottom + 8), width: width - EDGE - left };
}
/** Where a marker is drawn on a W × H sheet: in place, or held `pad` inside the edge it lies beyond. */
export function edgeMark(x: number, y: number, W: number, H: number, pad: number): { x: number; y: number; off: boolean } {
  if (x >= 0 && x <= W && y >= 0 && y <= H) return { x, y, off: false };
  // along the line from the middle of the sheet, so it points the right way
  const cx = W / 2, cy = H / 2, k = Math.min((cx - pad) / Math.max(1e-6, Math.abs(x - cx)), (cy - pad) / Math.max(1e-6, Math.abs(y - cy)));
  return { x: Math.round(cx + (x - cx) * k), y: Math.round(cy + (y - cy) * k), off: true };
}
/** The sheet that shows where you are standing: the town, the Vale south of it, or the region beyond. */
export function sheetFor(x: number, z: number): 'town' | 'local' | 'reach' | 'west' | 'coast' {
  if (z > 136 && x >= -130 && x <= 190) return 'coast';
  if (Math.abs(x) <= 48 && z <= 38 && z >= -30) return 'town';
  if (z >= 14 && Math.abs(x) <= 64) return 'local';
  return x > -30 ? 'reach' : 'west';
}
/** Follow-the-cursor look (where the browser will not hand the mouse over): how hard the pointer pushes past an edge,
 *  -1 (left / top) to 1 (right / bottom), 0 in the middle. The band is 12% of the width and 7% of the height. */
export function edgePush(x: number, y: number, W: number, H: number): { x: number; y: number } {
  const one = (v: number, size: number, band: number) => v < band ? -Math.min(1, (band - v) / band) : v > size - band ? Math.min(1, (v - size + band) / band) : 0;
  return { x: one(x, W, W * 0.12), y: one(y, H, H * 0.07) };
}
