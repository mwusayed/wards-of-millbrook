// P20 loader tests: the gzip path, transport-decoded bodies, bad payloads, HTTP errors and single boot.
// Run: node playcanvas/tests/loader.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const file = path.join(__dirname, '..', 'wardsgame.js');
const ctx = { pc: { createScript: () => function () {} }, console, document: undefined, Response, Blob, DecompressionStream, setTimeout, clearTimeout, AbortController };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
const load = ctx.wardsFetchSource;
const deps = (fetch, extra = {}) => ({ fetch, Response, Blob, DecompressionStream, ...extra });
const resp = (body, init = {}) => new Response(body, { status: 200, ...init });
let passed = 0; const cases = [];
const t = (name, fn) => cases.push([name, fn]);
for (const body of [' ', '<html>unavailable']) {
  t('reject invalid decoded response: '+JSON.stringify(body), async () => {
    await assert.rejects(ctx.wardsLoad('u', deps(async () => resp(body, {headers:{'content-encoding':'gzip'}})), 500), /Invalid game download/);
  });
}
t('abort stalled body', async () => {
  let signal;
  const stalled = async (_, opts) => {
    signal = opts.signal;
    return {ok:true, headers:new Headers(), arrayBuffer:()=>new Promise(()=>{})};
  };
  await assert.rejects(ctx.wardsLoad('u', deps(stalled), 15), /timed out/);
  assert.equal(signal.aborted, true);
});
t('missing gzip decoder', async () => {
  await assert.rejects(ctx.wardsLoad('u', deps(async()=>resp(zlib.gzipSync('start()')), {DecompressionStream:null}),500), /cannot unpack/);
});
t('valid download clears deadline', async () => {
  assert.equal(await ctx.wardsLoad('u', deps(async()=>resp(zlib.gzipSync('start()'))),500), 'start()');
});

t('a raw gzip body is checked, decompressed and returned as the game source', async () => {
  const src = 'globalThis.__ran = 1;';
  const gz = zlib.gzipSync(src);
  const out = await load('u', deps(async () => resp(gz, { headers: { 'content-type': 'application/octet-stream' } })));
  assert.equal(out, src);
});

t('a transport-decoded body (Content-Encoding: gzip) is not decompressed a second time', async () => {
  const src = 'var x = 2;';
  const out = await load('u', deps(async () => resp(src, { headers: { 'content-encoding': 'gzip' } })));
  assert.equal(out, src);
});

t('a gzip file served with Content-Encoding: gzip (playcanv.as) is still decompressed once', async () => {
  const src = 'var y = 3;';
  // the published host gzips the .gz again and labels it; after the transport undoes its layer the body is our gzip
  const out = await load('u', deps(async () => resp(zlib.gzipSync(src), { headers: { 'content-encoding': 'gzip' } })));
  assert.equal(out, src);
});

t('a non-gzip payload is rejected with a clear error, not run', async () => {
  await assert.rejects(load('u', deps(async () => resp('<html>oops</html>'))), /not gzip/);
});

t('an HTTP error is rejected, never decoded', async () => {
  await assert.rejects(load('u', deps(async () => resp('nope', { status: 404 }))), /HTTP 404/);
});

t('one boot: a second initialize does not fetch again', async () => {
  let calls = 0;
  const WardsGame = ctx.WardsGame;
  const script = { app: { root: { findByName: () => null }, assets: { find: () => ({ getFileUrl: () => 'u' }) } } };
  ctx.fetch = async () => { calls++; return resp('', { status: 500 }); };
  WardsGame.prototype.initialize.call(script);
  WardsGame.prototype.initialize.call(script);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(calls, 1);
});

(async () => {
  for (const [name, fn] of cases) {
    try { await fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; }
  }
  console.log(`${passed}/${cases.length} passed`);
})();
