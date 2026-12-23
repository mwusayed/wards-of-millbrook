import { defineConfig } from 'vite';
// The Weight of Rain (src/sim/lowglass): the unfinished chapter is in the build only with LOWGLASS=1, as in playcanvas/build.mjs
export default defineConfig({ base: './', define: { __WARDS_LOWGLASS__: process.env.LOWGLASS === '1' ? 'true' : 'false' }, build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 } });
