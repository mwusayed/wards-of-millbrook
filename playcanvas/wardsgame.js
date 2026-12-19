// Wards of Millbrook — PlayCanvas port.
// Loads the game (the original v0.9.4 TypeScript, compiled with a PlayCanvas renderer in place of three.js's WebGL
// renderer) and starts it inside this PlayCanvas application. All drawing is done by PlayCanvas.
// P20: the source is fetched once per boot. A body that starts with the gzip magic bytes is decompressed once, whatever
// the Content-Encoding says; a labelled body without them was already decoded by the transport; any failure shows a visible,
// recoverable message instead of failing silently.
function wardsFetchSource(url, deps) {
  return deps.fetch(url, { cache: 'no-store' }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var enc = (r.headers.get('content-encoding') || '').toLowerCase();
    return r.arrayBuffer().then(function (buf) {
      var b = new Uint8Array(buf);
      // the bytes decide, not the header: playcanv.as labels the file gzip and the body is still our gzip
      if (b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b)
        return new deps.Response(new deps.Blob([buf]).stream().pipeThrough(new deps.DecompressionStream('gzip'))).text();
      if (enc.indexOf('gzip') >= 0) return new deps.Response(buf).text();   // the transport already decoded it
      throw new Error('game.js.gz is not gzip');
    });
  });
}
var WardsGame = pc.createScript('wardsGame');
WardsGame.prototype.initialize = function () {
  var app = this.app;
  if (this.started) return;            // one boot: a second initialize never fetches or runs the game again
  this.started = true;
  // the editor's starter entities are not part of the game
  ['Camera', 'Light', 'Box', 'Plane'].forEach(function (n) { var e = app.root.findByName(n); if (e) e.enabled = false; });
  var a = app.assets.find('game.js.gz', 'binary');
  var fail = function (msg, e) {
    console.error('[wards] ' + msg, e || '');
    if (typeof document !== 'undefined') {
      var d = document.createElement('div');
      d.setAttribute('role', 'alert');
      d.style.cssText = 'position:fixed;left:16px;bottom:16px;max-width:420px;padding:12px 14px;background:#1d1a16;color:#f2e6c9;font:14px/1.4 sans-serif;border:1px solid #7a6a3a;z-index:9999';
      d.textContent = 'Wards of Millbrook could not start (' + msg + '). Reload the page to try again.';
      document.body.appendChild(d);
    }
  };
  if (!a) return fail('game.js.gz missing');
  wardsFetchSource(a.getFileUrl(), {
    fetch: function (u, o) { return fetch(u, o); },   // a wrapper: calling the browser fetch with another `this` throws
    Response: Response, Blob: Blob, DecompressionStream: DecompressionStream
  })
    .then(function (src) { (0, eval)(src); })
    .catch(function (e) { fail('failed to start', e); });
};
