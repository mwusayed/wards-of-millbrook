// The five auto play modes: identity, colour (always shown with its name, never colour alone) and build status.
export type ModeId = 'story' | 'side' | 'fortune' | 'selfcare' | 'explore';
export interface ModeInfo {
  id: ModeId; name: string; color: string;
  /** what the toast says the mode is doing */
  blurb: string;
  /** false: the mode's own planner is not built yet; it keeps the player safe and says so instead (P04 placeholder) */
  built: boolean; phase: string;
}
export const MODES: ModeInfo[] = [
  { id: 'story', name: 'Story', color: '#e8be6e', blurb: 'following the quest chain to the ending', built: true, phase: 'P03' },
  { id: 'side', name: 'Side Stories', color: '#8ecbff', blurb: 'finishing side quests in the Vale and Millbrook', built: false, phase: 'P07' },
  { id: 'fortune', name: 'Fortune', color: '#7fdc8c', blurb: 'earning coin and stocking up', built: false, phase: 'P06' },
  { id: 'selfcare', name: 'Self-care', color: '#ff9fb6', blurb: 'keeping well: food, water, rest and wounds', built: false, phase: 'P05' },
  { id: 'explore', name: 'Explore', color: '#c7a6ff', blurb: 'seeing the Vale and the town', built: false, phase: 'P05' },
];
export const isMode = (x: unknown): x is ModeId => MODES.some(m => m.id === x);
export const modeInfo = (id: ModeId) => MODES.find(m => m.id === id) ?? MODES[0];
/** The mode `step` places along the cycle Story → Side Stories → Fortune → Self-care → Explore → Story. */
export const nextMode = (id: ModeId, step: 1 | -1): ModeId => { const i = MODES.findIndex(m => m.id === id); return MODES[(i + step + MODES.length) % MODES.length].id; };
