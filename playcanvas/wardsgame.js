// Wards of Millbrook — PlayCanvas port.
// Loads the game (the original v0.9.4 TypeScript, compiled with a PlayCanvas renderer in place of three.js's WebGL
// renderer) and starts it inside this PlayCanvas application. All drawing is done by PlayCanvas.
var WardsGame = pc.createScript('wardsGame');
WardsGame.prototype.initialize = function () {
  var app = this.app;
  // the editor's starter entities are not part of the game
  ['Camera', 'Light', 'Box', 'Plane'].forEach(function (n) { var e = app.root.findByName(n); if (e) e.enabled = false; });
  var a = app.assets.find('game.js.gz', 'binary');
  if (!a) { console.error('[wards] game.js.gz missing'); return; }
  fetch(a.getFileUrl()).then(function (r) { return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text(); })
    .then(function (src) { (0, eval)(src); })
    .catch(function (e) { console.error('[wards] failed to start', e); });
};
