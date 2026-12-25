// Arma la carpeta que se sube a Steam con el index.html que haya en el repositorio en ese momento.
//   npm install                       (una vez)
//   node armar.js                     carpeta para Windows en salida/contenido
//   node armar.js --app 480 --depot 481   además escribe los guiones de subida de SteamPipe
//   node armar.js --linux             solo para probar en Linux
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] || ''; };
const linux = process.argv.includes('--linux'), plataforma = linux ? 'linux' : 'win32';
const REPO = path.join(__dirname, '..'), SAL = path.join(__dirname, 'salida'), FUE = path.join(SAL, 'fuente');
const html = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
const ver = (/GAMEVER\s*=\s*'([\d.]+)'/.exec(html) || [])[1];
if (!ver) throw new Error('index.html no trae GAMEVER');
if (!html.includes('window.FN.steam')) throw new Error('index.html no reconoce la versión de Steam (falta window.FN.steam)');

(async () => {
  fs.rmSync(FUE, { recursive: true, force: true });
  fs.cpSync(path.join(__dirname, 'app'), FUE, { recursive: true });
  const pk = JSON.parse(fs.readFileSync(path.join(FUE, 'package.json'), 'utf8')); pk.version = ver;
  fs.writeFileSync(path.join(FUE, 'package.json'), JSON.stringify(pk, null, 2));
  fs.mkdirSync(path.join(FUE, 'juego'));
  for (const f of ['index.html', 'peerjs.min.js']) fs.copyFileSync(path.join(REPO, f), path.join(FUE, 'juego', f));
  execFileSync('npm', ['install', '--omit=dev', '--no-audit', '--no-fund', '--no-package-lock', '--os=' + plataforma, '--cpu=x64'], { cwd: FUE, stdio: 'inherit', shell: process.platform === 'win32' });

  const { packager } = await import('@electron/packager');
  const [dir] = await packager({
    dir: FUE, out: SAL, overwrite: true, platform: plataforma, arch: 'x64', name: 'Frente Norte', executableName: linux ? 'frente-norte' : 'FrenteNorte',
    appVersion: ver, electronVersion: require('./package.json').devDependencies.electron, icon: path.join(FUE, 'icono.ico'), prune: false,
    asar: { unpack: '**/*.node' }, appCopyright: 'Frente Norte',
    win32metadata: { CompanyName: 'Frente Norte', FileDescription: 'Frente Norte', ProductName: 'Frente Norte', OriginalFilename: 'FrenteNorte.exe', InternalName: 'FrenteNorte' }
  });
  const cont = path.join(SAL, linux ? 'contenido-linux' : 'contenido');
  fs.rmSync(cont, { recursive: true, force: true }); fs.renameSync(dir, cont);
  fs.copyFileSync(path.join(__dirname, 'LICENCIAS.txt'), path.join(cont, 'LICENCIAS.txt'));
  // Chromium trae 50 idiomas para sus propios menús; el juego no los usa
  for (const f of fs.readdirSync(path.join(cont, 'locales'))) if (!/^(es|es-419|en-US)\.pak$/.test(f)) fs.unlinkSync(path.join(cont, 'locales', f));
  if (arg('--app')) {
    const a = arg('--app'), d = arg('--depot') || String(+a + 1);
    if (!/^\d+$/.test(a) || !/^\d+$/.test(d)) throw new Error('AppID y DepotID son números');
    fs.writeFileSync(path.join(SAL, 'subir.vdf'), `"AppBuild"\n{\n\t"AppID" "${a}"\n\t"Desc" "Frente Norte ${ver}"\n\t"ContentRoot" "contenido"\n\t"BuildOutput" "registro"\n\t"Depots"\n\t{\n\t\t"${d}"\n\t\t{\n\t\t\t"FileMapping"\n\t\t\t{\n\t\t\t\t"LocalPath" "*"\n\t\t\t\t"DepotPath" "."\n\t\t\t\t"Recursive" "1"\n\t\t\t}\n\t\t}\n\t}\n}\n`);
  }
  console.log(`Frente Norte ${ver} (${plataforma}) en ${cont}`);
})().catch(e => { console.error(e); process.exit(1); });
