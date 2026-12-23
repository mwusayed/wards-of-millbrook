import { defineConfig } from 'vite';
// The Weight of Rain (src/sim/lowglass): the chapter is in the build unless LOWGLASS=0, as in playcanvas/build.mjs
export default defineConfig({ base: './', define: { __WARDS_LOWGLASS__: process.env.LOWGLASS === '0' ? 'false' : 'true' }, build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 } });
