// Legal-action audit of the bot's source (P03): the bot may play only through the player's controls, the camera
// and the real menu buttons. This scans playcanvas/bridge/autoplay/*.ts with the TypeScript parser and lists
//   WRITE      assignments into game objects (only the camera's yaw and pitch are allowed: that is mouse look)
//   CONTROL    calls to game hooks that stand in for one of the player's controls (allowed, listed)
//   READ       read-only queries of game data (allowed, counted)
//   FORBIDDEN  anything else called on the game (teleports, flag writes, quest edits, saves, stepping time …)
//   DOM        what the bot does to the page: key events, button clicks, a select's value (allowed, counted)
// Exit code 1 if any WRITE outside the camera or any FORBIDDEN call is found.
//   node playcanvas/tests/legal-audit.cjs [--json]
const ts = require(process.env.TS || require('path').join(__dirname, '..', '..', 'node_modules', 'typescript'));
const fs = require('fs'), path = require('path');
const DIR = process.env.AUDIT_DIR || path.join(__dirname, '..', 'bridge', 'autoplay');   // AUDIT_DIR: audit another copy (the self-test)

// the player's controls, as the game's own hooks: Use is a key tap; these run the same handlers as their keys
const CONTROL = { openPack: 'I (the pack)', slot: '1-6 (weapon/spell slot)', attack: 'mouse button (fire/cast)', melee: 'melee key', closeModal: 'Esc (close a menu)', toggleHolster: 'H (holster)' };
const READ_HOOKS = new Set(['text', 'where', 'cfg', 'holstered', 'modalOpen', 'hour', 'day', 'maxHp', 'priceOf', 'canStartShift', 'tally', 'contractReady', 'contractPay', 'questActive', 'flag', 'quest', 'talkChoices', 'hasBusiness', 'inArena', 'inChapelArena', 'center', 'distanceTo']);
const READ_METHODS = new Set(['filter', 'find', 'some', 'every', 'includes', 'map', 'slice', 'startsWith', 'endsWith', 'replace', 'split', 'trim', 'test', 'toFixed', 'entries', 'keys', 'values', 'has', 'get', 'indexOf', 'reduce', 'forEach', 'join', 'concat', 'at', 'findIndex', 'toLowerCase']);
const CAMERA = /^(P|g\.player)\.(yaw|pitch)$/;
const GAME_PARAMS = new Set(['g', 's', 'e', 'f', 'P', 'it', 'o']);   // parameters by convention in the bot: the game, its state, an enemy, a villager, the player, an objective

const findings = [];
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.ts')).sort().map(f => path.join(DIR, f));
const program = ts.createProgram(files, { target: ts.ScriptTarget.ES2022, noResolve: false, allowJs: false, noEmit: true, skipLibCheck: true });
const checker = program.getTypeChecker();
for (const fullPath of files) {
  const file = path.basename(fullPath), sf = program.getSourceFile(fullPath);
  const root = n => { while (true) { if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isNonNullExpression(n) || ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSpreadElement(n)) n = n.expression; else if (ts.isCallExpression(n)) n = n.expression; else break; } return n; };
  const memo = new Map();
  // is this identifier (resolved to its declaration) the game, or something read out of it?
  const isGameId = id => {
    const sym = checker.getSymbolAtLocation(id), d = sym?.declarations?.[0]; if (!d) return false;
    if (memo.has(d)) return memo.get(d); memo.set(d, false);
    let r = false;
    if (ts.isVariableDeclaration(d)) {
      if (d.initializer) r = gameRooted(d.initializer);
      if (!r && ts.isForOfStatement(d.parent?.parent)) r = gameRooted(d.parent.parent.expression);
    } else if (ts.isBindingElement(d)) { let v = d.parent; while (v && !ts.isVariableDeclaration(v)) v = v.parent; r = !!v?.initializer && gameRooted(v.initializer); }
    else if (ts.isParameter(d)) {
      const fn = d.parent, call = fn.parent;
      if (call && ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression) && call.arguments.includes(fn)) r = gameRooted(call.expression.expression);   // a callback over game data
      else if (call && ts.isCallExpression(call) && ts.isIdentifier(call.expression) && call.expression.text === 'addEventListener') r = false;   // a DOM event
      else r = GAME_PARAMS.has(d.name.getText(sf));                                                   // by convention (g, s, e, f, P …)
    }
    memo.set(d, r); return r;
  };
  function gameRooted(n) { if (/^W\.__game\b/.test(n.getText(sf))) return true; const r = root(n); return ts.isIdentifier(r) && (r.text === 'g' ? isGameId(r) || true : isGameId(r)); }
  const isWGame = n => /^W\.__game\b/.test(n.getText(sf));
  const at = n => `${file}:${sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1}`;
  const visit = n => {
    const assignTo = t => {
      const txt = t.getText(sf);
      if (!(gameRooted(t) || isWGame(t))) { if (/\.value$/.test(txt)) findings.push({ kind: 'DOM', what: `${txt} = … (a menu's own select)`, at: at(t) }); return; }
      if (ts.isIdentifier(t)) return;                                                  // a local variable, not the game
      findings.push({ kind: CAMERA.test(txt) ? 'CAMERA' : 'WRITE', what: txt, at: at(t) });
    };
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) assignTo(n.left);
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(n.operator)) assignTo(n.operand);
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
      const recv = n.expression.expression, name = n.expression.name.text;
      if ((gameRooted(recv) || isWGame(recv)) && !['preventDefault', 'stopPropagation'].includes(name)) {
        const txt = n.expression.getText(sf);
        if (CONTROL[name] && /^g$/.test(recv.getText(sf))) findings.push({ kind: 'CONTROL', what: `g.${name}() — ${CONTROL[name]}`, at: at(n) });
        else if (READ_HOOKS.has(name) || READ_METHODS.has(name)) findings.push({ kind: 'READ', what: txt, at: at(n) });
        else if (name === 'sort' && ts.isCallExpression(recv)) findings.push({ kind: 'READ', what: txt + ' (on a copy)', at: at(n) });
        else findings.push({ kind: 'FORBIDDEN', what: txt + '()', at: at(n) });
      }
      if (['preventDefault', 'stopPropagation'].includes(name)) { /* a key event the bot handles ([ / ]) */ }
      if (name === 'click' && n.arguments.length === 0) findings.push({ kind: 'DOM', what: 'button.click()', at: at(n) });
    }
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'dispatchEvent') findings.push({ kind: 'DOM', what: 'dispatchEvent(KeyboardEvent)', at: at(n) });
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
const by = k => findings.filter(f => f.kind === k);
const bad = [...by('WRITE'), ...by('FORBIDDEN')];
if (process.argv.includes('--json')) console.log(JSON.stringify(findings, null, 2));
else {
  const uniq = k => [...new Map(by(k).map(f => [f.what, f])).values()];
  console.log(`CONTROL (allowed, the player's own controls through the game's hooks): ${by('CONTROL').length} call sites`);
  for (const f of uniq('CONTROL')) console.log(`  ${f.what}  e.g. ${f.at}`);
  console.log(`CAMERA (allowed, mouse look): ${by('CAMERA').length} writes (${[...new Set(by('CAMERA').map(f => f.what))].join(', ')})`);
  console.log(`READ (allowed): ${by('READ').length} reads; DOM (allowed): ${by('DOM').length} sites (${[...new Set(by('DOM').map(f => f.what))].join('; ')})`);
  console.log(`WRITE into game objects: ${by('WRITE').length}`); for (const f of by('WRITE')) console.log(`  ${f.what}  ${f.at}`);
  console.log(`FORBIDDEN calls: ${by('FORBIDDEN').length}`); for (const f of by('FORBIDDEN')) console.log(`  ${f.what}  ${f.at}`);
  console.log(bad.length ? 'AUDIT FAILED' : 'AUDIT PASSED');
}
process.exit(bad.length ? 1 : 0);
