// Frente Norte para Steam. Es el launcher de siempre sin actualizador, sin instalador y sin cambios al registro de Windows:
// Steam instala y actualiza el juego, y no admite programas que descarguen archivos por su cuenta.
const { app, BrowserWindow, Menu, shell, ipcMain, session } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs');
const JUEGO = path.join(__dirname, 'juego');
// el código del juego sale siempre de la instalación de Steam: nunca se baja de internet
const CODIGO_DE_FUERA = ['*://raw.githubusercontent.com/*', '*://unpkg.com/*'];

const start = require('./servidor-app.js');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// ===== tarjeta gráfica: se usa solo si el PC tiene una de verdad; si no, todo se dibuja con el procesador =====
const GPUF = () => path.join(app.getPath('userData'), 'gpu.json');
let GPU = { modo: '', n: 0 };
try { GPU = Object.assign(GPU, JSON.parse(fs.readFileSync(GPUF(), 'utf8'))); } catch (e) {}
if (GPU.modo === 'sw' && (++GPU.n >= 10 || !GPU.v216)) { GPU.modo = ''; GPU.n = 0; }
GPU.v216 = 1; // 2.16.0: revisar otra vez una vez (la revisión vieja marcaba sin tarjeta a PCs que sí tenían) // cada 10 aperturas se vuelve a revisar (por si instalaron una tarjeta o un driver)
if (GPU.modo === 'sw') app.disableHardwareAcceleration();
else {
  app.commandLine.appendSwitch('force_high_performance_gpu'); // en notebooks con dos gráficas usa la potente
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-zero-copy');
  // Windows: si la gráfica falló con DirectX 11, se prueba DirectX 9 (drivers viejos de Intel/AMD); si también falla, procesador
  if (process.platform === 'win32' && GPU.angle === 'd3d9') app.commandLine.appendSwitch('use-angle', 'd3d9');
}
// que Windows no frene el juego: ni por ventana "tapada" (falso positivo común en Windows), ni por estar en segundo plano
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion,HardwareMediaKeyHandling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
// si la gráfica se cae 2 veces en una sesión: siguiente modo (d3d11 -> d3d9 -> procesador) y reinicio
let gpuCaidas = 0;
app.on('child-process-gone', (e, d) => {
  if (!d || d.type !== 'GPU' || d.reason === 'clean-exit') return;
  anotar(`se cayó la gráfica: ${d.reason}`);
  if (++gpuCaidas < 2 || GPU.modo === 'sw') return;
  if (process.platform === 'win32' && GPU.angle !== 'd3d9') GPU.angle = 'd3d9'; else { GPU.modo = 'sw'; GPU.n = 0; }
  guardarGPU(); app.relaunch(); app.exit(0);
});
function guardarGPU() { try { fs.writeFileSync(GPUF(), JSON.stringify(GPU)); } catch (e) {} }
async function revisarGPU() {
  if (GPU.modo === 'sw') { guardarGPU(); return false; }
  let hw = false;
  try {
    const info = await app.getGPUInfo('basic');
    const devs = (info && info.gpuDevice) || [];
    // 0x1414 = adaptador básico de Microsoft (sin driver); 0 o SwiftShader = dibujo por software
    const real = devs.some(d => d && d.vendorId && d.vendorId !== 0x1414 && !/swiftshader|basic render|llvmpipe/i.test(String(d.driverVendor || '') + ' ' + String(d.deviceString || '')));
    const st = app.getGPUFeatureStatus() || {};
    // 2.16.0: antes también se exigía que el estado de compositing/2d_canvas dijera "enabled"; ese estado no es fiable al arrancar
    // y en PCs con NVIDIA dejaba el juego sin tarjeta para siempre. Si hay una tarjeta real se usa; si falla, el aviso de caídas baja a d3d9 y luego a procesador.
    GPU.diag = { devs: devs.map(d => [d.vendorId, d.deviceId, d.active, String(d.driverVendor || ''), String(d.deviceString || '')]), st: { gc: st.gpu_compositing, c2: st['2d_canvas'], gl: st.webgl } };
    hw = real;
  } catch (e) { hw = true; } // si no se puede revisar, se deja como está
  const antes = GPU.modo;
  GPU.modo = hw ? 'hw' : 'sw'; GPU.n = 0; guardarGPU();
  if (!hw && antes !== 'sw') return true; // reiniciar sin aceleración
  return false;
}

let win = null, PORT = 0, SRV = null;

// ---------- Registro para la beta ----------
// Errores y cierres inesperados en registro.txt, junto a las partidas guardadas. No sale del PC: el jugador lo envía si quiere.
const REG = () => path.join(app.getPath('userData'), 'registro.txt');
const REG_MAX = 300; // líneas por sesión, por si un error se repite en cada cuadro
let regN = 0, regUlt = '';
function anotar(t) {
  t = String(t).slice(0, 600);
  if (t === regUlt || regN >= REG_MAX) return;
  regUlt = t; regN++;
  try { fs.appendFileSync(REG(), `${new Date().toISOString()} ${t}\n`); } catch (e) {}
}
function abrirRegistro() {
  try { if (fs.statSync(REG()).size > 500000) fs.renameSync(REG(), REG() + '.anterior'); } catch (e) {}
  anotar(`--- Frente Norte ${app.getVersion()} · ${os.type()} ${os.release()} · ${Math.round(os.totalmem() / 1073741824)} GB · ${(os.cpus()[0] || {}).model || '?'} · gráfica ${GPU.modo || '?'}${GPU.angle ? ' ' + GPU.angle : ''}`);
}
process.on('uncaughtException', e => anotar('programa: ' + (e && e.stack || e)));
process.on('unhandledRejection', e => anotar('programa: ' + (e && e.stack || e)));

// el juego siempre abre en pantalla completa; F11, la tecla F o el botón del juego la quitan y la ponen
ipcMain.handle('fn-fs', () => { if (win && !win.isDestroyed()) win.setFullScreen(!win.isFullScreen()); });
const mostrar = () => { win.maximize(); win.show(); win.setFullScreen(true); cerrarSplash(); };
ipcMain.handle('fn-lan', async () => {
  if (!SRV) return null;
  try {
    const port = await SRV.lan([8080, 8081, 8082, 8090]);
    const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
    return { port, ips };
  } catch (e) { return null; }
});

// ---------- Música del PC ----------
// Pulsa la tecla multimedia de Windows: la recibe el reproductor que esté sonando (Spotify, navegador, etc.), sin cuentas.
// (HardwareMediaKeyHandling va desactivado arriba para que el propio juego no se quede con la tecla.)
const TECLAS = { next: 0xB0, prev: 0xB1 };
let teclaWin = null;
ipcMain.handle('fn-media', (e, c) => {
  if (process.platform !== 'win32' || !Object.hasOwn(TECLAS, c)) return false;
  try {
    if (!teclaWin) teclaWin = require('koffi').load('user32.dll').func('void __stdcall keybd_event(uint8_t bVk, uint8_t bScan, uint32_t dwFlags, uintptr_t dwExtraInfo)');
    teclaWin(TECLAS[c], 0, 1, 0); // 1 = tecla extendida
    teclaWin(TECLAS[c], 0, 3, 0); // 3 = extendida + soltar
    return true;
  } catch (err) { return false; } // el juego avisa que no se pudo
});

let splash = null;
const spSt = (t, p) => { try { if (splash && !splash.isDestroyed()) splash.webContents.executeJavaScript(`window.fnSt&&fnSt(${JSON.stringify(t)},${p == null ? 'null' : p})`).catch(() => {}); } catch (e) {} };
function cerrarSplash() { try { if (splash && !splash.isDestroyed()) splash.close(); } catch (e) {} splash = null; }
async function crear() {
  Menu.setApplicationMenu(null);
  if (await revisarGPU()) { app.relaunch(); app.exit(0); return; }
  abrirRegistro();
  splash = new BrowserWindow({ width: 520, height: 320, frame: false, transparent: true, resizable: false, movable: true, alwaysOnTop: true, skipTaskbar: false, show: false, center: true, title: 'Frente Norte', icon: path.join(__dirname, 'icono.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
  splash.loadFile(path.join(__dirname, 'splash.html'), { query: { v: app.getVersion() } });
  splash.once('ready-to-show', () => { if (splash) splash.show(); });
  await new Promise(r => { splash.webContents.once('did-finish-load', r); setTimeout(r, 1500); });
  spSt('Iniciando servidor local…', .4);
  try { SRV = await start([JUEGO], [47810, 47811, 47812, 47813, 47814, 47815]); PORT = SRV.port; }
  catch (e) { PORT = 0; }
  spSt('Abriendo el juego…', .65);
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 1024, minHeight: 640, show: false,
    backgroundColor: '#0d140f', title: 'Frente Norte', icon: path.join(__dirname, 'icono.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false, additionalArguments: ['--fn-port=' + PORT] }
  });
  win.webContents.on('console-message', e => { if (e.level === 'error') anotar(`juego: ${e.message} (línea ${e.lineNumber})`); });
  win.webContents.on('render-process-gone', (e, d) => anotar(`se cerró el juego: ${d.reason}`));
  win.on('unresponsive', () => anotar('el juego dejó de responder'));
  win.once('ready-to-show', () => { spSt('Cargando el campo de batalla…', .9); });
  win.webContents.once('did-finish-load', () => { spSt('¡Listo!', 1); setTimeout(() => { mostrar(); }, 400); });
  setTimeout(() => { if (win && !win.isDestroyed() && !win.isVisible()) { mostrar(); } }, 20000);
  win.on('page-title-updated', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  session.defaultSession.webRequest.onBeforeRequest({ urls: CODIGO_DE_FUERA }, (d, cb) => cb({ cancel: true }));
  if (PORT) win.loadURL(`http://127.0.0.1:${PORT}/`);
  else win.loadFile(path.join(JUEGO, 'index.html'));
}

const unico = app.requestSingleInstanceLock();
if (!unico) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(crear);
}
app.on('window-all-closed', () => app.quit());
