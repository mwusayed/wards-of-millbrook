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
/** Where a marker is drawn on a W × H sheet: in place, or held `pad` inside the edge it lies beyond. */
export function edgeMark(x: number, y: number, W: number, H: number, pad: number): { x: number; y: number; off: boolean } {
  if (x >= 0 && x <= W && y >= 0 && y <= H) return { x, y, off: false };
  // along the line from the middle of the sheet, so it points the right way
  const cx = W / 2, cy = H / 2, k = Math.min((cx - pad) / Math.max(1e-6, Math.abs(x - cx)), (cy - pad) / Math.max(1e-6, Math.abs(y - cy)));
  return { x: Math.round(cx + (x - cx) * k), y: Math.round(cy + (y - cy) * k), off: true };
}
/** The sheet that shows where you are standing: the town, the Vale south of it, or the region beyond. */
export function sheetFor(x: number, z: number): 'town' | 'local' | 'reach' | 'west' | 'coast' {
  if (z > 136) return 'coast';
  if (Math.abs(x) <= 48 && z <= 38 && z >= -30) return 'town';
  if (z >= 14 && Math.abs(x) <= 64) return 'local';
  return x > 0 ? 'reach' : 'west';
}
