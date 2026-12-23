// The Weight of Rain: the one switch. A build made with LOWGLASS=0 (playcanvas/build.mjs) leaves the chapter out: it has
// no new quest, action, room or save key. Outside a build (the headless tests) it is off until a test turns it on. It is a build setting, never stored in a save.
declare const __WARDS_LOWGLASS__: boolean | undefined;
export const LOWGLASS = { enabled: typeof __WARDS_LOWGLASS__ !== 'undefined' && __WARDS_LOWGLASS__ === true };
