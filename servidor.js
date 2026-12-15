// Servidor de Frente Norte: sirve el juego y conecta a 2 jugadores por internet.
// Uso: node servidor.js [puerto]      (por defecto 8080)
// No necesita instalar nada más que Node.js.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const PORT = +process.env.PORT || +process.argv[2] || 8080;
const DIR = __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
const FILES = new Set(['index.html', 'peerjs.min.js']);
const rooms = new Map(); // sala -> { host, guest }
const roomOf = n => { n = String(n || 'general').toLowerCase().replace(/[^a-z0-9ñ_-]/g, '').slice(0, 20) || 'general'; if (!rooms.has(n)) rooms.set(n, { host: null, guest: null }); return [n, rooms.get(n)]; };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/estado') {
    const [, slots] = roomOf(new URLSearchParams((req.url || '').split('?')[1] || '').get('sala'));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    return res.end(JSON.stringify({ servidor: true, anfitrion: !!slots.host, invitado: !!slots.guest }));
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
function wsSend(sock, text) {
  if (!sock || sock.destroyed) return;
  const payload = Buffer.from(text, 'utf8'), n = payload.length;
  let head;
  if (n < 126) head = Buffer.from([0x81, n]);
  else if (n < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 126; head.writeUInt16BE(n, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 127; head.writeBigUInt64BE(BigInt(n), 2); }
  sock.write(Buffer.concat([head, payload]));
}
function wsControl(sock, op, data = Buffer.alloc(0)) { if (!sock.destroyed) sock.write(Buffer.concat([Buffer.from([0x80 | op, data.length]), data])); }

server.on('upgrade', (req, sock) => {
  if (!req.url.startsWith('/ws') || req.headers.upgrade?.toLowerCase() !== 'websocket') return sock.destroy();
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  sock.setNoDelay(true);
  let buf = Buffer.alloc(0), frags = [], role = null, slots = null, rname = '';
  const who = req.socket.remoteAddress;

  const onText = text => {
    let msg; try { msg = JSON.parse(text); } catch { return; }
    if (msg.t === 'ping') return;
    if (msg.t === 'hello') {
      if (role && slots && slots[role] === sock) slots[role] = null;
      [rname, slots] = roomOf(msg.room);
      const want = msg.role === 'guest' ? 'guest' : 'host';
      if (slots[want] && slots[want] !== sock) { wsSend(sock, JSON.stringify({ t: 'srv', code: want === 'host' ? 'taken' : 'full', error: want === 'host' ? 'Ya existe una partida con ese código.' : 'Esa partida ya tiene un invitado.' })); return; }
      if (want === 'guest' && !slots.host && msg.room) { wsSend(sock, JSON.stringify({ t: 'srv', code: 'nohost', error: 'No existe una partida con ese código.' })); if (!slots.host && !slots.guest) rooms.delete(rname); slots = null; return; }
      role = want; slots[role] = sock;
      console.log(`[${new Date().toLocaleTimeString()}] Sala ${rname}: se conectó el ${role === 'host' ? 'anfitrión' : 'invitado'}`);
      wsSend(sock, JSON.stringify({ t: 'srv', ok: role }));
      if (slots.host && slots.guest) {
        console.log('Partida iniciada: ¡a jugar!');
        wsSend(slots.host, JSON.stringify({ t: 'srv', start: 1 })); wsSend(slots.guest, JSON.stringify({ t: 'srv', start: 1 }));
      }
      return;
    }
    // reenviar al otro jugador
    if (!slots) return;
    const other = role === 'host' ? slots.guest : role === 'guest' ? slots.host : null;
    if (other) wsSend(other, text);
  };

  sock.on('data', chunk => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const fin = buf[0] & 0x80, op = buf[0] & 0x0f, masked = buf[1] & 0x80;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) return;
      let data = buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) { const m = buf.subarray(off, off + 4); data = Buffer.from(data); for (let i = 0; i < data.length; i++) data[i] ^= m[i & 3]; }
      buf = buf.subarray(need);
      if (op === 0x8) { wsControl(sock, 0x8); sock.end(); return; }
      if (op === 0x9) { wsControl(sock, 0xA, data); continue; }
      if (op === 0xA) continue;
      if (op === 0x1 || op === 0x2 || op === 0x0) { frags.push(data); if (fin) { const t = Buffer.concat(frags).toString('utf8'); frags = []; onText(t); } }
    }
  });
  const bye = () => {
    if (role && slots && slots[role] === sock) {
      slots[role] = null;
      console.log(`[${new Date().toLocaleTimeString()}] Se desconectó el ${role === 'host' ? 'anfitrión' : 'invitado'}`);
      const other = role === 'host' ? slots.guest : slots.host;
      if (other) wsSend(other, JSON.stringify({ t: 'srv', left: role }));
      if (!slots.host && !slots.guest) rooms.delete(rname);
    }
  };
  sock.on('close', bye); sock.on('error', bye);
});

server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.log(`\nEl puerto ${PORT} ya está en uso. Cierra el otro programa o usa otro puerto: node servidor.js 8090\n`);
  else console.log('Error del servidor:', e.message);
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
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
