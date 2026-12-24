// Opens the game: fetch the engine and the game with a bar that moves, try again when the network drops, say what is wrong in
// words, and start. Then see to the service worker (sw.js), which keeps this version for playing without a network.
(function () {
  var FILES = ['engine.js', 'game.js'], SIZE = __SIZES__, bar = document.getElementById('bar'), say = document.getElementById('say'), load = document.getElementById('load'), got = {}, total = FILES.reduce(function (a, f) { return a + SIZE[f]; }, 0);
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function show() { var n = 0; for (var k in got) n += got[k]; bar.value = Math.min(1, n / total); }
  /** A file in pieces, so the bar moves. A stall of 20 seconds counts as a drop. Four tries, a little further apart each time. */
  async function fetchText(f) {
    var last; for (var i = 0; i < 4; i++) { try {
      if (i) { say.textContent = 'The network dropped. Trying again (' + (i + 1) + ' of 4)…'; await wait(700 * i * i); }
      got[f] = 0; var stop = typeof AbortController === 'function' ? new AbortController() : null, t, arm = function () { clearTimeout(t); t = setTimeout(function () { if (stop) stop.abort(); }, 20000); }; arm();
      var r = await fetch(f, { signal: stop ? stop.signal : undefined }); if (!r.ok) throw new Error(f + ': the server answered ' + r.status);
      var parts = [], n = 0; if (r.body && r.body.getReader) { var rd = r.body.getReader(); for (;;) { var q = await rd.read(); if (q.done) break; parts.push(q.value); n += q.value.length; got[f] = n; arm(); show(); } } else { var b = await r.arrayBuffer(); parts = [b]; n = b.byteLength; }
      clearTimeout(t); if (n !== SIZE[f]) throw new Error(f + ' came through incomplete'); got[f] = n; show(); say.textContent = 'Opening the gate…'; return await new Blob(parts).text();
    } catch (e) { last = e; clearTimeout(t); } } throw last;
  }
  function run(code, name) { var s = document.createElement('script'); s.text = code + '\n//# sourceURL=' + name; document.body.appendChild(s); }
  function fail(text, more) { bar.style.display = 'none'; say.textContent = text; var b = document.createElement('button'); b.textContent = 'Try again'; b.onclick = function () { location.reload(); }; load.appendChild(b); if (more) { var p = document.createElement('p'); p.style.cssText = 'font-weight:400;font-size:13px;opacity:.75'; p.textContent = more; load.appendChild(p); } }
  function hasGL() { try { var c = document.createElement('canvas'), g = c.getContext('webgl2'); if (g) { var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } return !!g; } catch (e) { return false; } }
  async function start() {
    if (!hasGL()) return fail('This browser cannot draw the game (it has no WebGL 2). Update it, or try Chrome, Edge, Firefox or Safari 15 or newer.');
    var src; try { src = await Promise.all(FILES.map(fetchText)); } catch (e) { return fail(navigator.onLine === false ? 'There is no network, and this browser has not kept the game yet. Open it once with a network and it will be here after that.' : 'The game did not come through.', String(e && e.message || e)); }
    say.textContent = 'Lighting the lamps…'; await wait(30);
    try { run(src[0], 'engine.js'); if (!window.pc) throw new Error('the engine did not start');
      var canvas = document.getElementById('pc'), app = new pc.Application(canvas, { mouse: new pc.Mouse(canvas), keyboard: null }); app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW); app.setCanvasResolution(pc.RESOLUTION_AUTO); addEventListener('resize', function () { app.resizeCanvas(); }); app.start();
      run(src[1], 'game.js'); if (!window.__game) throw new Error('the game did not start'); load.remove();
    } catch (e) { fail('The game could not start on this device.', String(e && e.message || e)); }
  }
  // the version that is kept, and the next one: window.__wardsApp is what the game's own menus read
  var A = window.__wardsApp = { version: '__VERSION__', kept: false, next: null, why: '', use: null };
  function tell() { dispatchEvent(new Event('wardsapp')); }
  if (!('serviceWorker' in navigator)) A.why = 'This browser cannot keep the game for playing without a network.'; else if (location.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) A.why = 'The game can be kept for playing without a network only from an https address.';
  else keep(0);
  /** Keep this version. If the network drops while it is being kept, nothing half-kept stays, and it is tried again a little later. */
  function keep(n) { var again = function () { if (n < 5 && !A.kept) setTimeout(function () { keep(n + 1); }, 4000 * (n + 1)); }; navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
    var asked = false, was = navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', function () { if (asked) location.reload(); });
    function ready(w) { if (!was) { return; } A.next = w; A.use = function () { asked = true; w.postMessage('use-now'); }; tell(); }
    function watch(w) { if (!w) return; w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) ready(w); if (w.state === 'activated') { A.kept = true; was = was || w; tell(); } if (w.state === 'redundant' && !A.kept) { A.why = 'The network dropped while the game was being kept. It will try again.'; tell(); again(); } }); }
    if (reg.active) { A.kept = true; tell(); } if (reg.waiting) ready(reg.waiting); watch(reg.installing); reg.addEventListener('updatefound', function () { watch(reg.installing); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) reg.update().catch(function () { }); });
  }).catch(function (e) { A.why = 'The game could not be kept for playing without a network (' + (e && e.name || 'refused') + ').'; tell(); again(); }); }
  start();
})();
