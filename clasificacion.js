// Clasificación y desafío semanal de Frente Norte.
// El servidor gratuito borra su disco y su memoria cada vez que se duerme o se reinicia. Por eso cada puntaje va firmado y cada
// jugador guarda una copia de la tabla: al volver a entrar, el juego devuelve los puntajes que falten y el servidor comprueba la firma.
// Para que las firmas sigan valiendo tras un reinicio, la clave tiene que ser fija: variable de entorno CLASIF_CLAVE.
// En un servidor propio (sin esa variable) la clave y los puntajes se guardan en clasificacion-datos.json.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SEMANAS = 12, TOPE = 500, VISTA = 50, GRACIA = 6 * 3600e3, CUERPO = 256e3;

// Las reglas (semana, desafío y puntaje) están una sola vez: en index.html, entre las marcas DESAFIO y FIN DESAFIO.
function reglas(dir) {
  const h = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), a = h.indexOf('/*DESAFIO*/'), b = h.indexOf('/*FIN DESAFIO*/');
  if (a < 0 || b < a) throw new Error('index.html no trae las reglas del desafío');
  return new Function(h.slice(a, b) + ';return{dsSem,dsDe,dsPts}')();
}

exports.crear = dir => {
  const R = reglas(dir), F = path.join(dir, 'clasificacion-datos.json'), log = t => console.log(`[${new Date().toLocaleTimeString()}] Clasificación: ${t}`);
  const T = new Map(); // semana -> Map(id -> puntaje)
  let clave = process.env.CLASIF_CLAVE || '', disco = null, espera = null;
  try { disco = JSON.parse(fs.readFileSync(F, 'utf8')); } catch (e) {}
  if (!clave) clave = disco && disco.clave || crypto.randomBytes(24).toString('hex');
  const guardar = () => { if (espera) return; espera = setTimeout(() => { espera = null; const r = []; for (const M of T.values()) r.push(...M.values());
    const d = { r }; if (!process.env.CLASIF_CLAVE) d.clave = clave;
    fs.writeFile(F + '.tmp', JSON.stringify(d), e => { if (e) return log('no se pudo guardar en disco: ' + e.message); fs.rename(F + '.tmp', F, () => {}); }); }, 1000); };

  const campos = r => [r.w, r.id, r.n, r.s, r.v, r.t, r.b, r.m, r.f];
  const firma = r => crypto.createHmac('sha256', clave).update(JSON.stringify(campos(r))).digest('hex').slice(0, 32);
  const nombre = n => String(n || '').replace(/[<>\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, 16) || 'Jugador';
  const idDe = p => crypto.createHash('sha256').update('fn:' + p).digest('hex').slice(0, 12);
  const mejor = (a, b) => b.s - a.s || a.f - b.f;
  // deja el mejor puntaje de cada jugador en cada semana; devuelve si cambió algo
  function poner(r) {
    const hoy = R.dsSem(Date.now()); if (r.w > hoy || r.w <= hoy - SEMANAS) return false;
    let M = T.get(r.w); if (!M) { T.set(r.w, M = new Map()); for (const w of T.keys()) if (w <= hoy - SEMANAS) T.delete(w); }
    const a = M.get(r.id); if (a && mejor(a, r) <= 0) return false;
    M.set(r.id, r); if (M.size > TOPE) M.delete([...M.values()].sort(mejor).pop().id);
    return M.get(r.id) === r;
  }
  // un puntaje que devuelve un jugador: solo vale si lo firmó este servidor
  function devuelto(x) {
    if (!x || typeof x !== 'object' || typeof x.id !== 'string' || typeof x.n !== 'string' || typeof x.g !== 'string') return null;
    const r = { w: x.w, id: x.id, n: x.n, s: x.s, v: x.v, t: x.t, b: x.b, m: x.m, f: x.f };
    for (const k of ['w', 's', 'v', 't', 'b', 'm', 'f']) if (!Number.isFinite(r[k])) return null;
    const g = firma(r); if (x.g.length !== g.length || !crypto.timingSafeEqual(Buffer.from(x.g.padEnd(32).slice(0, 32), 'latin1'), Buffer.from(g, 'latin1'))) return null;
    r.g = g; return r;
  }
  if (disco && Array.isArray(disco.r)) for (const x of disco.r) { const r = devuelto(x); if (r) poner(r); }

  function tabla(id) {
    const hoy = R.dsSem(Date.now()), semanas = {}, yo = {}, total = {}, G = new Map();
    for (const [w, M] of T) {
      if (w <= hoy - SEMANAS) continue;
      const L = [...M.values()].sort(mejor); semanas[w] = L.slice(0, VISTA); total[w] = L.length;
      const i = L.findIndex(r => r.id === id); if (i >= 0) yo[w] = Object.assign({ pos: i + 1 }, L[i]);
      for (const r of L) { const g = G.get(r.id) || { id: r.id, n: r.n, s: 0, k: 0, f: 0 }; g.s += r.s; g.k++; if (r.f > g.f) { g.f = r.f; g.n = r.n; } G.set(r.id, g); }
    }
    const L = [...G.values()].sort((a, b) => b.s - a.s || a.f - b.f), i = L.findIndex(r => r.id === id);
    return { ok: 1, sem: hoy, ahora: Date.now(), semanas, total, yo, gen: L.slice(0, VISTA), genN: L.length, genYo: i < 0 ? null : Object.assign({ pos: i + 1 }, L[i]) };
  }
  // resultado de una partida: el puntaje lo calcula el servidor, y lo que no puede haber pasado se rechaza
  function resultado(q) {
    if (typeof q.p !== 'string' || !/^[a-z0-9]{16,40}$/.test(q.p)) return { error: 'Falta el identificador del jugador.' };
    const hoy = R.dsSem(Date.now()), w = q.w | 0;
    if (w !== hoy && !(w === hoy - 1 && R.dsSem(Date.now() - GRACIA) === w)) return { error: 'Ese desafío ya terminó.', fuera: 1 };
    const d = R.dsDe(w), o = d.op, N = {}; for (const k of ['v', 'a', 't', 'b', 'm', 'h']) { N[k] = Number(q[k]); if (!Number.isFinite(N[k]) || N[k] < 0) return { error: 'Resultado incompleto.', fuera: 1 }; }
    const min = o.k === 'res' || o.k === 'hold' ? o.v - 5 : 45;
    if (N.v > 1 || N.a > 1 || N.h > 100 || N.t > d.lim + 10 || N.v && N.t < min || N.b > 60 + N.t) return { error: 'Ese resultado no es posible.', fuera: 1 };
    const id = idDe(q.p), r = { w, id, n: nombre(q.n), s: R.dsPts(d, N).s, v: N.v ? 1 : 0, t: Math.round(N.t), b: Math.round(N.b), m: Math.round(N.m), f: Date.now() };
    r.g = firma(r); const sube = poner(r); if (sube) guardar();
    return { id, s: r.s, mejor: sube ? 1 : 0 };
  }

  const visto = new Map(); setInterval(() => visto.clear(), 60000).unref();
  // GET /clasificacion?id=…   POST /clasificacion {r:{resultado}} o {d:[puntajes que faltan]}
  function atender(req, res) {
    const sale = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(o)); };
    if (req.method !== 'POST') { const id = new URLSearchParams((req.url || '').split('?')[1] || '').get('id'); return sale(200, tabla(id)); }
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim(), n = (visto.get(ip) || 0) + 1; visto.set(ip, n);
    if (n > 30) { req.resume(); return sale(429, { error: 'Demasiados envíos seguidos. Espera un minuto.' }); }
    const L = []; let tam = 0;
    req.on('data', c => { tam += c.length; if (tam > CUERPO) return req.destroy(); L.push(c); });
    req.on('end', () => {
      let q; try { q = JSON.parse(Buffer.concat(L).toString('utf8')); } catch (e) { return sale(400, { error: 'Envío ilegible.' }); }
      if (!q || typeof q !== 'object') return sale(400, { error: 'Envío ilegible.' });
      let rs = null, k = 0;
      if (Array.isArray(q.d)) { for (const x of q.d.slice(0, 700)) { const r = devuelto(x); if (r && poner(r)) k++; } if (k) { guardar(); log(`recuperó ${k} puntajes`); } }
      if (q.r && typeof q.r === 'object') rs = resultado(q.r);
      sale(200, Object.assign(tabla(rs && rs.id || String(q.id || '')), { res: rs, vueltos: k }));
    });
    req.on('error', () => {});
  }
  if (!process.env.CLASIF_CLAVE && process.env.RENDER) log('falta CLASIF_CLAVE: los puntajes se perderán al reiniciar');
  return { atender };
};
