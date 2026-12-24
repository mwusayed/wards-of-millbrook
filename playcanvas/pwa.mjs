// The installable game: a folder to put on any https host. Opens in a phone's or a computer's browser, can be added to the Home
// Screen, and plays without a network after the first time.
//   node playcanvas/build.mjs && node playcanvas/pwa.mjs <outdir>        (BUNDLE=… for another game.js)
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { transformSync } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE), SRC = path.join(HERE, 'pwa'), OUT = path.resolve(process.argv[2] ?? path.join(HERE, 'dist', 'app')), sha = b => createHash('sha256').update(b).digest('hex');
mkdirSync(path.join(OUT, 'icons'), { recursive: true });
const engine = ['playcanvas.min.js', 'playcanvas.js'].map(f => path.join(ROOT, 'node_modules/playcanvas/build', f)).find(existsSync), files = {
  'engine.js': engine.endsWith('.min.js') ? readFileSync(engine) : Buffer.from(transformSync(readFileSync(engine, 'utf8'), { minify: true, target: 'es2020', legalComments: 'inline' }).code), 'game.js': readFileSync(process.env.BUNDLE ?? path.join(HERE, 'dist/game.js')), 'fonts.css': readFileSync(path.join(HERE, 'local/fonts.css')), 'index.html': readFileSync(path.join(SRC, 'index.html')) };
// icons: the game's own (desktop/icon.svg); full to the edges where the system cuts the shape itself
const svg = readFileSync(path.join(ROOT, 'desktop/icon.svg'), 'utf8'), full = svg.replace('<g clip-path="url(#tile)">', '<g>').replace(/<\/g>\s*<rect x="8" y="8"[\s\S]*$/, '</g></svg>'), png = (s, n) => execFileSync('rsvg-convert', ['-w', n, '-h', n], { input: s, maxBuffer: 1e8 });
if (!/<\/svg>$/.test(full.trim()) || full.length > svg.length) throw new Error('the icon drawing has changed: look at the full-bleed cut');
const kept = f => path.join(SRC, 'icons', f), make = (f, s, n) => { try { const b = png(s, n); mkdirSync(path.join(SRC, 'icons'), { recursive: true }); if (!existsSync(kept(f))) writeFileSync(kept(f), b); } catch (e) { if (!existsSync(kept(f))) throw e; } files['icons/' + f] = readFileSync(kept(f)); };
make('icon-192.png', svg, 192); make('icon-512.png', svg, 512); make('maskable-512.png', full, 512); make('apple-touch-icon.png', full, 180);
files['manifest.webmanifest'] = Buffer.from(JSON.stringify({
  id: './', name: 'Wards of Millbrook', short_name: 'Millbrook', description: 'A survival life-sim of debts, wards and gunpowder.', lang: 'en', dir: 'ltr', start_url: './index.html', scope: './',
  display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'any', background_color: '#14100b', theme_color: '#14100b', categories: ['games'],
  icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, null, 1));
const game = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version, boot0 = readFileSync(path.join(SRC, 'boot.js'), 'utf8').replace('__SIZES__', JSON.stringify({ 'engine.js': files['engine.js'].length, 'game.js': files['game.js'].length }));
// the version names the contents: the same files give the same version, any change a new one
const version = `${game}-${sha(Buffer.concat([...Object.keys(files).sort().map(k => files[k]), Buffer.from(boot0), readFileSync(path.join(SRC, 'sw.js'))])).slice(0, 10)}`;
files['boot.js'] = Buffer.from(boot0.replace('__VERSION__', version));
const sums = Object.fromEntries(Object.keys(files).sort().map(k => [k, sha(files[k])]));
files['sw.js'] = Buffer.from(readFileSync(path.join(SRC, 'sw.js'), 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(sums)));
for (const [f, b] of Object.entries(files)) writeFileSync(path.join(OUT, f), b); copyFileSync(path.join(SRC, 'READ-ME-FIRST.txt'), path.join(OUT, 'READ-ME-FIRST.txt'));
writeFileSync(path.join(OUT, 'version.json'), JSON.stringify({ version, game, built: new Date().toISOString(), files: sums }, null, 1));
console.log(`${version}: ${Object.keys(files).length} files, ${(Object.values(files).reduce((a, b) => a + b.length, 0) / 1e6).toFixed(2)} MB in ${OUT}`);
