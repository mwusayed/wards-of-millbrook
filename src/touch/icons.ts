// The signs on the touch buttons, drawn for this game: 24 × 24, one line weight, no outside art.
const P: Record<string, string> = {
  revolver: '<path d="M3 8h13l5 1v2h-7l-1 3H9l-2 6H3l2-7-2-2z"/><path d="M9 11v3"/>',
  staff: '<path d="M6 21 15 8"/><circle cx="17" cy="5" r="3"/><path d="M17 5v0"/>',
  draw: '<path d="M4 20V9l8-5 8 5v11"/><path d="M12 19v-9m-3 3 3-3 3 3"/>',
  use: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-1V4.5a1.5 1.5 0 0 1 3 0V11m0-4a1.5 1.5 0 0 1 3 0v7c0 4-2 7-6 7-3 0-4-1.500-5.500-4L4.500 13.500c-.8-1.600 1.200-2.600 2.200-1.300L8 14"/>',
  dodge: '<path d="M4 17c5 0 7-10 13-10"/><path d="m13 3 5 4-4 5"/><path d="M4 21h9"/>',
  jump: '<path d="M12 20V6m-5 5 5-6 5 6"/><path d="M5 21h14"/>',
  melee: '<path d="M5 19 18 6m0 0V3l3 0v3h-3zM8 13l3 3M4 20l2-2"/>',
  reload: '<path d="M19 12a7 7 0 1 1-2-5"/><path d="M18 3v4.500h-4.500"/><circle cx="12" cy="12" r="1.500"/>',
  heal: '<path d="M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z"/><path d="M12 10v5m-2.500-2.500h5"/>',
  lock: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  wheel: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="4" r="2"/><circle cx="19" cy="9" r="2"/><circle cx="16.500" cy="18" r="2"/><circle cx="7.500" cy="18" r="2"/><circle cx="5" cy="9" r="2"/>',
  firebolt: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z"/>',
  frost: '<path d="M12 3v18M4.500 7.500l15 9m0-9-15 9M12 6l-2-2m2 2 2-2M12 18l-2 2m2-2 2 2"/>',
  ward: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
  spark: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  fork: '<path d="M8 3v7a4 4 0 0 0 8 0V3"/><path d="M12 14v7"/>',
  sound: '<path d="M6 9v6M9 7v10"/><path d="M13 8a5 5 0 0 1 0 8M16 5a9 9 0 0 1 0 14"/>', haul: '<path d="M12 3v9a4 4 0 1 0 4 4"/><circle cx="12" cy="4" r="1.500"/>', wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>', bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1 1H5zM10 21h4"/>',
  menu: '<path d="M8 5v14M16 5v14"/>', more: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>',
  pack: '<path d="M6 9a6 6 0 0 1 12 0v11H6z"/><path d="M9 20v-5h6v5M9 9h6"/>', journal: '<path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M9 8h6M9 12h6"/>',
  map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14m6-12v14"/>', auto: '<path d="M7 5v14l11-7z"/>', stop: '<path d="M8 5v14M16 5v14"/>',
  eat: '<path d="M4 13c0-5 3-8 8-8s8 3 8 8v5H4z"/><path d="M9 8v3m4-3v3"/>', lantern: '<path d="M9 8h6l1 9H8z"/><path d="M12 8V5m-3 0h6M8 20h8"/><path d="M12 11v3"/>',
  holster: '<path d="M6 4h12v7l-4 9h-4l-4-9z"/><path d="M6 9h12"/>', view: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.500"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="m13 8-3 5 4 3v5M10 13l-3 7M13 8l4 3"/>', centre: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><circle cx="12" cy="12" r="2"/>',
  run: '<path d="m4 6 6 6-6 6M12 6l6 6-6 6"/>', arrange: '<path d="M12 3v18M3 12h18M12 3l-2.500 2.500M12 3l2.500 2.500M12 21l-2.500-2.500M12 21l2.500-2.500M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500"/>',
};
export const icon = (id: string, size = 26) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[id] ?? P.more}</svg>`;
export const hasIcon = (id: string) => id in P;
