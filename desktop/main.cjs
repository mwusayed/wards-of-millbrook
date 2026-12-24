// Wards of Millbrook on the desktop: one window round the released game. The page inside is the one-file build (playcanvas/standalone.mjs)
// and knows nothing of this; desktop/page.js adds a Quit button to it. No internet: every request that is not the game's own page is refused.
const { app, BrowserWindow, Menu, dialog, protocol, session, screen } = require('electron'); const fs = require('fs'), path = require('path');
app.setName('Wards of Millbrook'); if (process.env.MILLBROOK_DATA) { app.setPath('userData', process.env.MILLBROOK_DATA); app.setPath('downloads', path.join(process.env.MILLBROOK_DATA, 'Downloads')); }   // a test keeps its own saves and files
app.commandLine.appendSwitch('force_high_performance_gpu');   // on a laptop with two graphics chips, the stronger one
for (const q of ['disable-background-networking', 'disable-component-update', 'disable-domain-reliability', 'no-pings']) app.commandLine.appendSwitch(q);   // the browser inside has nothing to fetch either
protocol.registerSchemesAsPrivileged([{ scheme: 'millbrook', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);   // a home of its own, so saves stay when the folder is moved
const HOME = 'millbrook://game/', VIEW = () => path.join(app.getPath('userData'), 'window.json'); let win = null, leaving = false;
const readView = () => { try { return JSON.parse(fs.readFileSync(VIEW(), 'utf8')); } catch { return {}; } };
const keepView = () => { try { fs.writeFileSync(VIEW(), JSON.stringify({ full: win.isFullScreen(), max: win.isMaximized(), box: win.getNormalBounds() })); } catch { /* only the window's place is lost */ } };

if (!app.requestSingleInstanceLock()) app.quit();   // two windows would write over each other's saves
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);   // no menu, and no Ctrl+W or Ctrl+R under a player's fingers
    protocol.handle('millbrook', q => new URL(q.url).pathname === '/' ? new Response(fs.readFileSync(path.join(__dirname, 'game.html')), { headers: { 'content-type': 'text/html; charset=utf-8' } }) : new Response('', { status: 404 }));
    const ses = session.defaultSession; ses.setSpellCheckerLanguages([]); ses.setSpellCheckerEnabled(false);   // or it goes looking for a dictionary
    ses.webRequest.onBeforeRequest((d, go) => go({ cancel: !/^(millbrook|blob|data|devtools):/.test(d.url) }));
    ses.setPermissionRequestHandler((_w, what, go) => go(what === 'pointerLock' || what === 'fullscreen'));
    // "Save to a file" goes to Downloads, as the game says it does, and never over a file that is there
    ses.on('will-download', (_e, item) => { const dir = app.getPath('downloads'), f = path.parse(item.getFilename()); let to = path.join(dir, f.base); try { fs.mkdirSync(dir, { recursive: true }); } catch { /* it will say so itself */ } for (let n = 2; fs.existsSync(to); n++) to = path.join(dir, `${f.name} (${n})${f.ext}`); item.setSavePath(to); }); open();
  });
}
function open() {
  const v = readView(), seen = v.box && screen.getAllDisplays().some(d => v.box.x < d.bounds.x + d.bounds.width - 80 && v.box.x + v.box.width > d.bounds.x + 80 && v.box.y < d.bounds.y + d.bounds.height - 80 && v.box.y >= d.bounds.y - 20);
  win = new BrowserWindow({ width: 1280, height: 760, ...(seen ? v.box : {}), minWidth: 800, minHeight: 600, show: false, backgroundColor: '#000000', title: 'Wards of Millbrook', icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
  if (v.max !== false) win.maximize(); if (v.full) win.setFullScreen(true); const show = () => { if (win && !win.isDestroyed() && !win.isVisible()) win.show(); }; win.once('ready-to-show', show); setTimeout(show, 2500);   // on a slow start, a black window is better than none
  const w = win.webContents; w.setWindowOpenHandler(({ url }) => { if (url.startsWith('millbrook://quit')) quit(); return { action: 'deny' }; });   // the Quit buttons ask this way: a page that closes itself is gone before anybody can ask
  w.on('will-navigate', (e, url) => { if (url !== HOME) e.preventDefault(); });
  w.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.key === 'Enter' && k.alt))) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); } });
  w.on('render-process-gone', async (_e, d) => { if (leaving || d.reason === 'clean-exit') return; const { response } = await dialog.showMessageBox(win, { type: 'error', title: 'Wards of Millbrook', message: 'The game stopped.', detail: `Windows says: ${d.reason}. Your saves are safe; the last autosave is at most one game hour old.`, buttons: ['Start again', 'Quit'], defaultId: 0, cancelId: 1, noLink: true }); if (response === 0) w.reload(); else { leaving = true; win.destroy(); } });
  win.on('close', e => { if (leaving) return; e.preventDefault(); quit(); }); win.loadURL(HOME);
}
/** Closing the window in the middle of a day asks first. The game itself saves once every game hour, after a sleep or a shift, and when the window is minimised; not when it closes. */
let asking = false;
async function quit() {
  if (asking) return; asking = true;
  try {
    const at = await Promise.race([win.webContents.executeJavaScript(`(() => { const g = window.__game; return !g || document.body.classList.contains('titling') || g.s.gameover ? null : { day: g.GS.day(g.s), clock: g.GS.clock(g.s) }; })()`).catch(() => 'stuck'), new Promise(r => setTimeout(r, 3000, 'stuck'))]);
    if (at) {
      const known = typeof at === 'object', { response } = await dialog.showMessageBox(win, { type: 'question', title: 'Wards of Millbrook', message: known ? `Save before you go? It is day ${at.day}, ${at.clock}.` : 'The game is not answering. Quit anyway?', detail: known ? 'Saving writes the autosave, the one Continue opens. Your three slots are left alone.' : 'The last autosave is at most one game hour old.', buttons: known ? ['Save and quit', 'Quit without saving', 'Keep playing'] : ['Quit', 'Wait'], defaultId: 0, cancelId: known ? 2 : 1, noLink: true });
      if (response === (known ? 2 : 1)) return;
      if (known && response === 0 && !await win.webContents.executeJavaScript(`window.__game.saveTo('auto')`).catch(() => false)) { const r = await dialog.showMessageBox(win, { type: 'warning', title: 'Wards of Millbrook', message: 'It could not be saved.', detail: 'The disk may be full. You can go back and try a slot, or quit without it.', buttons: ['Go back', 'Quit without saving'], defaultId: 0, cancelId: 0, noLink: true }); if (r.response === 0) return; }
    }
    keepView(); session.defaultSession.flushStorageData(); await new Promise(r => setTimeout(r, 250)); leaving = true; win.destroy();
  } finally { asking = false; }
}
