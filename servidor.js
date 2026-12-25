// Servidor de Frente Norte: sirve el juego, conecta a 2 o 4 jugadores por internet y entrega las actualizaciones del programa.
// Uso: node servidor.js [puerto]      (por defecto 8080)
// No necesita instalar nada más que Node.js.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const PORT = +process.env.PORT || +process.argv[2] || 8080;
const DIR = __dirname;
const GAMEDIR = () => DIR;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
const FILES = new Set(['index.html', 'peerjs.min.js']);
const zlib = require('zlib');
let CLA = null; // clasificación del desafío semanal (clasificacion.js)
try { CLA = require('./clasificacion.js').crear(__dirname); } catch (e) { console.log('Sin clasificación:', e.message); }
let BAT = null; // batallas calculadas por el servidor (batalla.js); null si están apagadas
const rooms = new Map(); // sala -> { host, guest }
const roomOf = n => { n = String(n || 'general').toLowerCase().replace(/[^a-z0-9ñ_-]/g, '').slice(0, 20) || 'general'; if (!rooms.has(n)) rooms.set(n, { host: null, guest: null, max: 2, g: {} }); return [n, rooms.get(n)]; };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/estado') {
    const [, slots] = roomOf(new URLSearchParams((req.url || '').split('?')[1] || '').get('sala'));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify({ servidor: true, anfitrion: !!slots.host, invitado: slots.max === 4 ? Object.keys(slots.g).length >= 3 : !!slots.guest, batalla: BAT ? BAT.estado() : null }));
  }
  if (url === '/clasificacion' && CLA) return CLA.atender(req, res);
  if (url === '/version') {
    return fs.readFile(path.join(GAMEDIR(), 'index.html'), 'utf8', (err, txt) => {
      const m = !err && /GAMEVER\s*=\s*'([\d.]+)'/.exec(txt || '');
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ version: m ? m[1] : null }));
    });
  }
  // descarga directa del instalador más reciente (une las partes de launcher/): https://frente-norte.onrender.com/descargar
  if (url === '/descargar' || url === '/descargar/FrenteNorte-Instalar.exe') {
    let inf = null; try { inf = JSON.parse(fs.readFileSync(path.join(DIR, 'launcher', 'version.json'), 'utf8')); } catch (e) {}
    const parts = inf && Array.isArray(inf.parts) ? inf.parts.filter(p => /^[\w.-]+$/.test(p)).map(p => path.join(DIR, 'launcher', p)) : [];
    if (!parts.length || !parts.every(f => fs.existsSync(f))) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('El instalador no está disponible en este servidor.'); }
    const size = parts.reduce((a, f) => a + fs.statSync(f).size, 0);
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': size, 'Content-Disposition': 'attachment; filename="FrenteNorte-Instalar.exe"', 'Cache-Control': 'no-store' });
    let i = 0; const next = () => { if (i >= parts.length) return res.end(); const rs = fs.createReadStream(parts[i++]); rs.on('error', () => res.destroy()); rs.on('end', next); rs.pipe(res, { end: false }); };
    return next();
  }
  // instalador del programa para las actualizaciones automáticas (carpeta launcher/)
  const lm = /^\/launcher\/([\w.-]+)$/.exec(url);
  if (lm) {
    const f = path.join(DIR, 'launcher', lm[1]);
    return fs.stat(f, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('No encontrado'); }
      res.writeHead(200, { 'Content-Type': /\.json$/.test(f) ? 'application/json' : 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
      fs.createReadStream(f).pipe(res);
    });
  }
  const name = url === '/' ? 'index.html' : url.replace(/^\/+/, '');
  if (!FILES.has(name)) { res.writeHead(404); return res.end('No encontrado'); }
  fs.readFile(path.join(DIR, name), (err, data) => {
    if (err) { res.writeHead(500); return res.end('Error al leer ' + name); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)] || 'application/octet-stream' });
    res.end(data);
  });
});

// ---------- WebSocket mínimo (RFC 6455) ----------
function wsRaw(sock, payload, comprimido) {
  if (!sock || sock.destroyed) return;
  const n = payload.length, b0 = comprimido ? 0xC1 : 0x81;
  let head;
  if (n < 126) head = Buffer.from([b0, n]);
  else if (n < 65536) { head = Buffer.alloc(4); head[0] = b0; head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head = Buffer.alloc(10); head[0] = b0; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  sock.write(head); sock.write(payload);
}
function wsSend(sock, text) { wsRaw(sock, Buffer.from(text, 'utf8'), false); }
const MSGMAX = 16e6; // tamaño máximo de un mensaje
function wsControl(sock, op, data = Buffer.alloc(0)) { if (!sock.destroyed) sock.write(Buffer.concat([Buffer.from([0x80 | op, data.length]), data])); }

server.on('upgrade', (req, sock) => {
  if (!req.url.startsWith('/ws') || req.headers.upgrade?.toLowerCase() !== 'websocket') return sock.destroy();
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  // con batallas del servidor los mensajes van comprimidos: pesan mucho menos
  const pmd = !!BAT && /permessage-deflate/.test(req.headers['sec-websocket-extensions'] || '');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n' + (pmd ? 'Sec-WebSocket-Extensions: permessage-deflate; server_no_context_takeover; client_no_context_takeover\r\n' : '') + '\r\n');
  sock._pmd = pmd; sock.setNoDelay(true);
  let buf = Buffer.alloc(0), frags = [], comp = false, bat = null, role = null, slots = null, rname = '';
  const who = req.socket.remoteAddress;

  let gid = 0;
  const onText = text => {
    let msg; try { msg = JSON.parse(text); } catch { return; }
    if (msg.t === 'ping') return;
    if (msg.t === 'hello') {
      if (bat) { bat.fuera(); bat = null; }
      if (role && slots) bye();
      if (msg.role === 'batalla' && !BAT) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'nobat', error: 'Este servidor no calcula batallas.' })); return; }
      if (BAT) {
        const code = String(msg.room || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
        if (msg.role === 'batalla' && (!code || rooms.has(code) && !BAT.tiene(code))) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'taken', error: 'Ya existe una partida con ese código.' })); return; }
        if (msg.role !== 'host' || BAT.tiene(code)) {
          if (msg.role === 'host') { wsSend(sock, JSON.stringify({ t: 'srv', code: 'taken', error: 'Ya existe una partida con ese código.' })); return; }
          const r = BAT.hola(sock, msg, code); if (r === false) return; if (r) { bat = r; return; }
        }
      }
      [rname, slots] = roomOf(msg.room);
      const want = msg.role === 'guest' ? 'guest' : 'host';
      if (want === 'host') {
        if (slots.host && slots.host !== sock) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'taken', error: 'Ya existe una partida con ese código.' })); slots = null; return; }
        slots.max = msg.max === 4 ? 4 : 2; slots.g = {}; slots.started = 0; slots.co = msg.co === 1; // cooperativo: se puede entrar con la partida empezada
        role = 'host'; slots.host = sock;
        console.log(`[${new Date().toLocaleTimeString()}] Sala ${rname}: se conectó el anfitrión (${slots.co ? 'cooperativo' : slots.max === 4 ? '2 contra 2' : '1 contra 1'})`);
        wsSend(sock, JSON.stringify({ t: 'srv', ok: 'host', max: slots.max }));
        if (slots.max === 2 && slots.guest) { wsSend(slots.host, JSON.stringify({ t: 'srv', start: 1 })); wsSend(slots.guest, JSON.stringify({ t: 'srv', start: 1 })); }
        return;
      }
      if (!slots.host && msg.room) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'nohost', error: 'No existe una partida con ese código.' })); if (!slots.host && !slots.guest) rooms.delete(rname); slots = null; return; }
      if (slots.max === 4) {
        let id = 0; for (let i = 1; i <= 3; i++) if (!slots.g[i]) { id = i; break; }
        if (!id || slots.started && !slots.co) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'full', error: slots.started && !slots.co ? 'Esa partida 2 contra 2 ya empezó.' : 'Esa sala ya tiene 4 jugadores.' })); slots = null; return; }
        role = 'guest'; gid = id; slots.g[id] = sock;
        console.log(`[${new Date().toLocaleTimeString()}] Sala ${rname}: entró el jugador ${id}`);
        wsSend(sock, JSON.stringify({ t: 'srv', ok: 'guest', id, max: 4 }));
        wsSend(slots.host, JSON.stringify({ t: 'srv', join: id, name: String(msg.name || '').slice(0, 16) }));
        return;
      }
      if (slots.guest && slots.guest !== sock) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'full', error: 'Esa partida ya tiene un invitado.' })); slots = null; return; }
      role = 'guest'; slots.guest = sock;
      console.log(`[${new Date().toLocaleTimeString()}] Sala ${rname}: se conectó el invitado`);
      wsSend(sock, JSON.stringify({ t: 'srv', ok: 'guest' }));
      if (slots.host && slots.guest) {
        console.log('Partida iniciada: ¡a jugar!');
        wsSend(slots.host, JSON.stringify({ t: 'srv', start: 1 })); wsSend(slots.guest, JSON.stringify({ t: 'srv', start: 1 }));
      }
      return;
    }
    if (bat) { bat.msg(msg); return; }
    if (!slots) return;
    if (slots.max === 4) {
      if (role === 'guest') { if (slots.host) { msg._f = gid; wsSend(slots.host, JSON.stringify(msg)); } }
      else if (role === 'host') {
        if (msg.t === 'go4') slots.started = 1;
        const to = msg._to;
        for (const id in slots.g) { const s2 = slots.g[id]; if (s2 && (to == null || (Array.isArray(to) ? to.includes(+id) : +to === +id))) wsSend(s2, text); }
      }
      return;
    }
    // reenviar al otro jugador
    const other = role === 'host' ? slots.guest : role === 'guest' ? slots.host : null;
    if (other) wsSend(other, text);
  };

  sock.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const fin = buf[0] & 0x80, rsv1 = buf[0] & 0x40, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > MSGMAX || frags.length > 4096) { sock.destroy(); return; }
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) return;
      let data = buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) { const m = buf.subarray(off, off + 4); data = Buffer.from(data); for (let i = 0; i < data.length; i++) data[i] ^= m[i & 3]; }
      buf = buf.subarray(need);
      if (op === 0x8) { wsControl(sock, 0x8); sock.end(); return; }
      if (op === 0x9) { wsControl(sock, 0xA, data); continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x2 || op === 0x0) { if (op) comp = !!rsv1; frags.push(data); if (fin) { let t = Buffer.concat(frags); frags = [];
        if (comp) { try { t = zlib.inflateRawSync(Buffer.concat([t, Buffer.from([0, 0, 255, 255])]), { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: MSGMAX }); } catch (e) { sock.destroy(); return; } }
        onText(t.toString('utf8')); } }
    }
  });
  const bye = () => {
    if (bat) { bat.fuera(); bat = null; return; }
    if (!role || !slots) return;
    if (slots.max === 4) {
      if (role === 'host' && slots.host === sock) {
        slots.host = null; for (const id in slots.g) wsSend(slots.g[id], JSON.stringify({ t: 'srv', left: 'host' }));
        console.log(`[${new Date().toLocaleTimeString()}] Sala ${rname}: se fue el anfitrión`); rooms.delete(rname);
      } else if (role === 'guest' && slots.g[gid] === sock) {
        delete slots.g[gid]; if (slots.host) wsSend(slots.host, JSON.stringify({ t: 'srv', left: 'guest', id: gid }));
        console.log(`[${new Date().toLocaleTimeString()}] Sala ${rname}: se fue el jugador ${gid}`);
      }
      role = null; return;
    }
    if (slots[role] === sock) {
      slots[role] = null;
      console.log(`[${new Date().toLocaleTimeString()}] Se desconectó el ${role === 'host' ? 'anfitrión' : 'invitado'}`);
      const other = role === 'host' ? slots.guest : slots.host;
      if (other) wsSend(other, JSON.stringify({ t: 'srv', left: role }));
      if (!slots.host && !slots.guest) rooms.delete(rname);
    }
    role = null;
  };
  sock.on('close', bye); sock.on('error', bye);
});

server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.log(`\nEl puerto ${PORT} ya está en uso. Cierra el otro programa o usa otro puerto: node servidor.js 8090\n`);
  else console.log('Error del servidor:', e.message);
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  if (fs.existsSync(path.join(DIR, 'batalla.js'))) { try { BAT = require('./batalla.js').crear(DIR, wsSend, wsRaw); } catch (e) { console.log('Sin batallas del servidor:', e.message); } }
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log('\n=========================================');
  console.log('  FRENTE NORTE - servidor encendido');
  console.log('=========================================');
  console.log(`\n1) Tú: abre en tu navegador  http://localhost:${PORT}`);
  console.log('   y pulsa "Crear partida en línea": te dará un código para tu amigo.');
  console.log(`\n2) En tu router, redirige el puerto TCP ${PORT} a la IP de este PC:`);
  console.log('   ' + (ips.length ? ips.join('  /  ') : '(no se detectó la IP local)'));
  console.log('\n3) Busca tu IP pública (por ejemplo, en Google: "cuál es mi ip")');
  console.log(`   y envíale a tu amigo:  http://TU_IP_PUBLICA:${PORT}`);
  console.log('   Él abre ese enlace, escribe el código y pulsa "Unirse".');
  console.log('\nDeja esta ventana abierta mientras juegan. Para apagar el servidor: Ctrl + C.\n');
});
