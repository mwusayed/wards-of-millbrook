// The Weight of Rain: the one development switch. Off unless the build was made with LOWGLASS=1 (playcanvas/build.mjs), so
// an ordinary build has no new quest, action, room or save key. It is a build setting, never stored in a save.
declare const __WARDS_LOWGLASS__: boolean | undefined;
export const LOWGLASS = { enabled: typeof __WARDS_LOWGLASS__ !== 'undefined' && __WARDS_LOWGLASS__ === true };
