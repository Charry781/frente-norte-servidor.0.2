// Batallas calculadas por el servidor. Cada batalla corre en su propio hilo: el mismo index.html se carga sin pantalla
// y simula la partida; los jugadores solo mandan órdenes y reciben el estado.
// Variables de entorno: BATALLA=1/0 (activa o no; en Render viene apagado), BATALLAS_MAX (batallas a la vez), TROPAS_MAX (soldados por bando).
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'), path = require('path'), os = require('os'), zlib = require('zlib'), crypto = require('crypto');
const EQUIPO = 8, VACIA = 120000, VIDA_SALA = 30 * 60000;

// ==================== hilo principal: salas y jugadores ====================
function crear(dir, wsSend, wsRaw) {
  const activa = process.env.BATALLA ? process.env.BATALLA === '1' : !process.env.RENDER;
  if (!activa) return null;
  const MAXB = Math.max(1, +process.env.BATALLAS_MAX || os.cpus().length - 1), TMAX = Math.max(50, +process.env.TROPAS_MAX || 500);
  const salas = new Map(), log = t => console.log(`[${new Date().toLocaleTimeString()}] ${t}`);
  let version = null, listo = null; // un hilo ya cargado, a la espera de la próxima batalla
  const verDe = () => { const m = /GAMEVER='([\d.]+)'/.exec(fs.readFileSync(path.join(dir, 'index.html'), 'utf8')); return m && m[1]; };
  const nuevoHilo = () => {
    const h = { w: new Worker(__filename, { workerData: { dir }, resourceLimits: { maxOldGenerationSizeMb: 1500 } }), ok: false, sala: null };
    h.w.on('message', m => {
      if (m.k === 'listo') { h.ok = true; log(`Hilo de batalla listo en ${(m.ms / 1000).toFixed(1)} s`); return; }
      const s = h.sala; if (!s) return;
      if (m.k === 'env') { enviar(s, m); return; }
      if (m.k === 'est') { s.est = m.e; return; }
      if (m.k === 'fin') { log(`Sala ${s.code}: terminó la batalla`); setTimeout(() => cerrar(s), 60000).unref(); }
    });
    h.w.on('error', e => { log('Error en una batalla: ' + (e && e.stack || e)); if (h === listo) listo = null; if (h.sala) cerrar(h.sala, 'La batalla se detuvo por un error del servidor.'); });
    h.w.on('exit', () => { if (h === listo) listo = null; });
    return h;
  };
  const enJuego = () => [...salas.values()].filter(s => s.hilo).length;
  const preparar = () => { try { version = verDe(); } catch (e) { version = null; } if (!listo && enJuego() < MAXB) listo = nuevoHilo(); };
  const lista = s => [...s.j.values()].map(p => ({ id: p.id, name: p.name, team: p.team, side: p.side, off: p.sock ? 0 : 1 }));
  const decir = (p, o) => { if (p.sock) wsSend(p.sock, JSON.stringify(o)); };
  const difundir = s => {
    const con = [...s.j.values()].filter(p => p.sock); if (!con.some(p => p.id === s.lider) && con.length) s.lider = con[0].id;
    for (const p of con) decir(p, { t: 'l4', P: lista(s), code: s.code, ded: 1, lider: s.lider, cap: EQUIPO, tam: s.tam, dif: s.dif, tmax: TMAX });
    if (s.hilo) s.hilo.w.postMessage({ k: 'jug', P: lista(s) });
  };
  const enviar = (s, m) => {
    let txt = null;
    for (const id of m.to) {
      const p = s.j.get(id); if (!p || !p.sock) continue;
      // conexión lenta: se dejan de mandar estados y, cuando se vacía la cola, se pide uno completo
      if (m.snap) { if (p.lento) { if (p.sock.writableLength > 65536) continue; p.lento = 0; s.hilo.w.postMessage({ k: 'todo', side: p.side }); continue; } if (p.sock.writableLength > 3e6) { p.lento = 1; continue; } }
      if (p.sock._pmd) wsRaw(p.sock, m.z, true);
      else { if (txt === null) txt = Buffer.concat([zlib.inflateRawSync(Buffer.concat([m.z, Buffer.from([0, 0, 255, 255])]), { finishFlush: zlib.constants.Z_SYNC_FLUSH })]); wsRaw(p.sock, txt, false); }
    }
  };
  function cerrar(s, error) {
    if (salas.get(s.code) !== s) return; salas.delete(s.code); clearTimeout(s.tv);
    for (const p of s.j.values()) if (p.sock) { if (error) decir(p, { t: 'srv', error, code: 'fin' }); decir(p, { t: 'srv', left: 'host' }); }
    if (s.hilo) { s.hilo.w.terminate(); s.hilo = null; }
    setTimeout(preparar, 500).unref();
  }
  function empezar(s, de) {
    if (s.hilo || de.id !== s.lider) return;
    const con = [...s.j.values()]; if (!con.length) return;
    if (enJuego() >= MAXB) return decir(de, { t: 'srv', aviso: 'El servidor ya tiene todas sus batallas ocupadas. Inténtalo en unos minutos.' });
    // el lado 1 es el que puede llevar la máquina, así que si hay un equipo vacío juega en ese lado
    const az = con.some(p => p.team === 'azul'), lado0 = az ? 'azul' : 'rojo';
    for (const p of con) p.side = p.team === lado0 ? 0 : 1;
    s.lado0 = lado0; const ia = !con.some(p => p.side === 1);
    s.hilo = listo || nuevoHilo(); listo = null; s.hilo.sala = s;
    s.hilo.w.postMessage({ k: 'ini', P: lista(s), tam: s.tam, ia, dif: s.dif });
    for (const p of con) decir(p, { t: 'go4', P: lista(s), ded: 1, ia });
    log(`Sala ${s.code}: empieza una batalla de ${s.tam} soldados por bando con ${con.length} jugadores${ia ? ' contra la IA' : ''}`);
    setTimeout(preparar, 20000).unref();
  }
  const limpio = n => String(n || 'Jugador').replace(/[<>&"]/g, '').slice(0, 16) || 'Jugador';
  const entrar = (s, sock, msg) => {
    let p = msg.key && [...s.j.values()].find(q => q.key === msg.key);
    if (p) { if (p.sock && p.sock !== sock) p.sock.end(); p.sock = sock; }
    else {
      const n = t => [...s.j.values()].filter(q => q.team === t).length, az = n('azul'), ro = n('rojo');
      if (az + ro >= EQUIPO * 2) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'full', error: 'Esa batalla ya está llena.' })); return null; }
      // con la batalla empezada contra la IA solo se puede entrar al bando de los jugadores
      const team = s.hilo && !s.hay1 ? s.lado0 : az <= ro ? 'azul' : 'rojo';
      if (s.hilo && n(team) >= EQUIPO) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'full', error: 'Esa batalla ya está llena.' })); return null; }
      p = { id: ++s.n, name: limpio(msg.name), team, side: team === s.lado0 ? 0 : 1, sock, key: crypto.randomBytes(12).toString('hex') };
      s.j.set(p.id, p);
    }
    p.lento = 0; clearTimeout(s.tv); s.tv = null;
    decir(p, { t: 'srv', ok: 'guest', id: p.id, max: EQUIPO * 2, ded: 1, key: p.key, code: s.code });
    difundir(s);
    if (s.hilo) { decir(p, { t: 'go4', P: lista(s), ded: 1, re: 1 }); s.hilo.w.postMessage({ k: 'todo', side: p.side }); }
    return p;
  };
  const conexion = (s, p, sock) => ({
    msg(m) {
      if (p.sock !== sock || !m || typeof m !== 'object') return;
      if (m.t === 'c') { if (s.hilo) { m._f = p.id; s.hilo.w.postMessage({ k: 'c', m }); } return; }
      if (s.hilo) return;
      if (m.t === 'l4t' && (m.team === 'azul' || m.team === 'rojo') && [...s.j.values()].filter(q => q.team === m.team).length < EQUIPO) { p.team = m.team; difundir(s); }
      else if (m.t === 'opc' && p.id === s.lider) { if (m.tam > 0) s.tam = Math.max(20, Math.min(TMAX, Math.round(+m.tam))); if ([0, 1, 2].includes(m.dif)) s.dif = m.dif; difundir(s); }
      else if (m.t === 'ini') { s.hay1 = new Set([...s.j.values()].map(q => q.team)).size > 1; empezar(s, p); }
    },
    fuera() {
      if (p.sock !== sock) return; p.sock = null;
      if (!s.hilo) s.j.delete(p.id);
      if (![...s.j.values()].some(q => q.sock)) { clearTimeout(s.tv); s.tv = setTimeout(() => cerrar(s), s.hilo ? VACIA : 1000); }
      difundir(s);
    }
  });
  preparar();
  return {
    estado: () => ({ max: TMAX, equipo: EQUIPO, libres: Math.max(0, MAXB - enJuego()), version, salas: [...salas.values()].filter(s => s.hilo).map(s => s.est).filter(Boolean) }),
    tiene: code => salas.has(code),
    // devuelve null si no es una sala de batalla; { msg, fuera } si entró; false si se rechazó
    hola(sock, msg, code) {
      const crea = msg.role === 'batalla'; if (!crea && !salas.has(code)) return null;
      if (version && msg.v !== version) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'ver', error: `El servidor usa la versión ${version} y tu juego la ${msg.v || 'anterior'}. Actualiza el juego para entrar.` })); return false; }
      if (crea && !salas.has(code)) {
        if (salas.size >= 40) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'full', error: 'El servidor tiene demasiadas salas abiertas.' })); return false; }
        const s = { code, j: new Map(), n: 0, lider: 1, tam: Math.min(TMAX, 150), dif: 1, hilo: null, lado0: 'azul', tv: null }; salas.set(code, s);
        setTimeout(() => { if (!s.hilo) cerrar(s, 'La sala se cerró por inactividad.'); }, VIDA_SALA).unref();
      }
      const s = salas.get(code), p = entrar(s, sock, msg); return p ? conexion(s, p, sock) : false;
    }
  };
}

// ==================== hilo de batalla: carga el juego ====================
function hilo() {
  const vm = require('vm'), t0 = Date.now(), reloj = { st: setTimeout };
  const html = fs.readFileSync(path.join(workerData.dir, 'index.html'), 'utf8');
  let js = ''; for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) if (m[1].includes('function entPag()')) js = m[1];
  js = js.replace(/data:(?:image|audio|font)\/[\w+.-]+;base64,[A-Za-z0-9+\/=]+/g, '');
  const i = js.indexOf('function entPag()'), j = js.indexOf('\n// ----', i); if (i < 0 || j < 0) throw new Error('El index.html no trae la página simulada (entPag)');
  globalThis.self = globalThis; globalThis.location = { href: 'http://servidor/', protocol: 'http:', host: 'servidor', hostname: 'servidor', origin: 'http://servidor', pathname: '/', search: '', hash: '', reload() {} };
  const aviso = console.warn; let nav = 0; console.warn = (...a) => { if (nav++ < 40) aviso('[batalla]', ...a); };
  vm.runInThisContext(js.slice(i, j) + '\n;entPag();self.FNW=2;', { filename: 'pagina.js' });
  vm.runInThisContext(js, { filename: 'juego.js' });
  const enviar = (to, m, snap) => { delete m._to; const z = zlib.deflateRawSync(JSON.stringify(m), { level: 3, finishFlush: zlib.constants.Z_SYNC_FLUSH }); parentPort.postMessage({ k: 'env', to, snap, z: z.subarray(0, z.length - 4) }); return z.length; };
  const B = vm.runInThisContext('(' + partida + ')', { filename: 'batalla-juego.js' })({ enviar, st: reloj.st, post: m => parentPort.postMessage(m) });
  parentPort.on('message', m => { if (m.k === 'ini') B.ini(m); else if (m.k === 'c') B.orden(m.m); else if (m.k === 'jug') B.jug(m.P); else if (m.k === 'todo') B.todo(m.side); });
  parentPort.postMessage({ k: 'listo', ms: Date.now() - t0 });
}

// Corre dentro del contexto del juego: usa sus variables y funciones (U, step, hostCmd, mkSnap…).
function partida(X) {
  let vivo = 0, ult = 0, deuda = 0, fin = 0, bytes = 0, TOPE = 1200, ms = [], tEst = 0;
  const ids = sd => PLAYERS.filter(p => p.side === sd && !p.off).map(p => p.id);
  // reparto de un batallón de unos 100 soldados; se repite hasta llegar al tamaño pedido
  const LOTE = ['inf', 'inf', 'at', 'inf', 'mgt', 'inf', 'med', 'inf', 'inf', 'fra', 'at', 'inf', 'mgt', 'inf', 'inf', 'inf'];
  function despliega(s, tam) {
    const h = HQ[s], dx = s ? -1 : 1, L = []; let n = 0; for (let i = 0; n < tam && i < 400; i++) { const k = LOTE[i % LOTE.length]; L.push(k); n += SQ[k].m.length; }
    const fil = Math.max(6, Math.min(22, Math.ceil(Math.sqrt(L.length * 3))));
    L.forEach((k, i) => { const c = Math.floor(i / fil), r = i % fil; sqn++; spawnFront(s, SQ[k].m, sqn, k, { x: h.x + dx * (95 + c * 34), y: Math.max(60, Math.min(H - 60, h.y + (r - (fil - 1) / 2) * 34)) }); });
    const v = Math.min(8, 1 + Math.floor(tam / 70)); for (let i = 0; i < v; i++) { buyTruck(s, 1, 'hmv'); if (i < IFVMAX && i % 2 === 0) buyTruck(s, 1, 'ifv'); }
  }
  const avanza = () => {
    if (!vivo) return; const t = performance.now(), dt = Math.min(.25, (t - ult) / 1000); ult = t; deuda = Math.min(.1, deuda + dt);
    // 30 pasos por segundo; si el servidor no alcanza, pasos de 50 ms y, por último, la batalla va más lenta en vez de cortarse
    const lento = ms.length > 20 && ms.reduce((a, b) => a + b, 0) / ms.length > 26, paso = lento ? .05 : 1 / 30; let hecho = 0;
    if (deuda >= paso - .002 && !over) {
      deuda = Math.max(0, deuda - paso); GT += paso; const a = performance.now();
      try { dayTick(); } catch (e) { console.warn(e); } try { stepFX(paso); } catch (e) { console.warn(e); }
      try { step(paso); } catch (e) { console.warn(e); }
      ms.push(performance.now() - a); if (ms.length > 60) ms.shift(); hecho = paso;
    }
    if (hecho || over) { try { const antes = snapT; hostTick(hecho || .05); if (snapT > antes && U.length > 500) snapT = U.length > 1000 ? .25 : .18; } catch (e) { console.warn(e); } }
    if (over && !fin) { fin = 1; X.post({ k: 'fin', gana: WIN }); X.st(() => { vivo = 0; }, 20000); }
    if (t - tEst > 5000) { const o = ms.slice().sort((a, b) => a - b), m = o.reduce((a, b) => a + b, 0) / (o.length || 1); X.post({ k: 'est', e: { tropas: U.length, bandos: [0, 1].map(s => U.filter(u => u.s === s).length), pasoMs: +m.toFixed(1), peorMs: +(o[o.length - 1] || 0).toFixed(1), KBs: Math.round(bytes / 1024 / Math.max(1, (t - tEst) / 1000)), minutos: +(GT / 60).toFixed(1) } }); bytes = 0; tEst = t; }
    X.st(avanza, Math.max(1, (paso - deuda) * 1000 - 1));
  };
  const listaIds = a => Array.isArray(a) ? a.filter(n => typeof n === 'number').slice(0, 3000) : [];
  return {
    ini(m) {
      NETM = 'host'; TEAMM = 1; PID = 0; PLAYERS = m.P; SELS = {}; IAS = m.ia ? 1 : -1; DIF = m.dif; SNFI = 20000; ai = 15; TOPE = m.tam * 2 + 400;
      netSend = o => { const to = o._to == null ? PLAYERS.map(p => p.id) : [].concat(o._to); bytes += X.enviar(to, o, o.t === 's') * to.length; };
      U.length = 0; startGame('host'); for (const s of [0, 1]) despliega(s, m.tam); if (IAS >= 0) aiqLoad();
      sup = esup = Math.max(150, Math.min(1500, m.tam * 2)); vivo = 1; ult = tEst = performance.now(); avanza();
    },
    jug(P) { PLAYERS = P; },
    todo(sd) { if (SNDL[sd]) SNDL[sd] = {}; snapT = 0; },
    orden(c) {
      // la pausa la maneja cada jugador en su partida, no en una batalla de muchos; y solo se aceptan botones de órdenes
      if (!vivo || over || c.a === 'pause' || c.a === 'army' || !PLAYERS.some(p => p.id === c._f)) return;
      if (c.a === 'btn' && !/^o[A-Z]\w{1,7}$/.test(c.b)) return;
      if (c.a === 'rec' && (typeof c.k !== 'string' || !/^_?\w{2,5}$/.test(c.k) || U.length >= TOPE)) { if (U.length >= TOPE) netTo([c._f], { t: 'flash', text: 'El servidor llegó al máximo de tropas en esta batalla.' }); return; }
      c.ids = listaIds(c.ids); try { hostCmd(c); } catch (e) { console.warn(e); }
    }
  };
}

if (isMainThread) module.exports = { crear }; else hilo();
