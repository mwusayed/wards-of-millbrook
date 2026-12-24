// One HTML file with the engine, the game and the fonts inside: open it in a desktop browser, no server needed.
//   node playcanvas/build.mjs && node playcanvas/standalone.mjs [out.html]        (BUNDLE=… for another build)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const safe = s => s.replace(/<\/script/gi, '<\\/script');
const fonts = existsSync('playcanvas/local/fonts.css') ? readFileSync('playcanvas/local/fonts.css', 'utf8') : '';
const engine = existsSync('node_modules/playcanvas/build/playcanvas.min.js') ? 'playcanvas.min.js' : 'playcanvas.js';
const page = readFileSync('playcanvas/local/index.html', 'utf8');
const boot = page.match(/<script>\n(const canvas[\s\S]*?app\.start\(\);)/)[1], version = JSON.parse(readFileSync('package.json', 'utf8')).version;
writeFileSync(process.argv[2] ?? 'Millbrook.html', `<!doctype html><html lang="en"${fonts ? ' data-local-fonts="true"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Wards of Millbrook ${version}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}${fonts}</style></head><body><canvas id="pc"></canvas>
<script>${safe(readFileSync('node_modules/playcanvas/build/' + engine, 'utf8'))}</script>
<script>${boot}</script>
<script>${safe(readFileSync(process.env.BUNDLE ?? 'playcanvas/dist/game.js', 'utf8'))}</script></body></html>`);
