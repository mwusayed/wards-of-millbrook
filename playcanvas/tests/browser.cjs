// Shared browser launcher for the PlayCanvas-build harness. Override with PLAYWRIGHT_PATH / CHROME_PATH.
const pw = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const CHROME = process.env.CHROME_PATH;
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
exports.launch = () => pw.chromium.launch({ ...(CHROME ? { executablePath: CHROME } : {}), args: ARGS });
exports.URL = process.env.URL || 'http://localhost:5301/playcanvas/local/index.html';
