// Kolam Mancing LIVE — server: hosts the game, bridges TikTok LIVE events over WebSocket,
// runs a mock crowd in staging, and keeps the session (scores, collection) on disk.
//
//   npm run staging                      mock crowd, test panel, fast timers
//   npm run production -- @yourname      real TikTok LIVE, clean overlay
//
// Flags: --mode=staging|production  --user=@name  --port=8787  --mock / --no-mock  --reset
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');

/* ---------- settings: config file < .env < command line ---------- */
const args = {};
for (const a of process.argv.slice(2)) {
  if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); args[k] = v ?? true; }
  else if (a.startsWith('@') || !args.user) args.user = a;
}
const env = {};
try { for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n')) { const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, ''); } } catch { /* no .env */ }
const mode = String(args.mode || env.MODE || process.env.MODE || 'staging');
if (!['staging', 'production'].includes(mode)) { console.error(`Unknown mode "${mode}". Use staging or production.`); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'config', `${mode}.json`), 'utf8'));
const port = +(args.port || env.PORT || process.env.PORT || cfg.port || 8787);
const username = String(args.user && args.user !== true ? args.user : env.TIKTOK_USERNAME || process.env.TIKTOK_USERNAME || cfg.tiktokUsername || '').replace(/^@/, '').trim();
let mockOn = args['no-mock'] ? false : args.mock ? true : !!cfg.mock?.enabled;
let mockRate = cfg.mock?.rate || 1;
const clientCfg = { ...cfg.client, mode, bots: false };

const log = (...m) => console.log(new Date().toTimeString().slice(0, 8), ...m);

/* ---------- saved session ---------- */
const dataDir = path.join(root, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const stateFile = path.join(dataDir, `state-${mode}.json`);
let state = null;
if (args.reset) { try { fs.renameSync(stateFile, stateFile.replace('.json', `-${Date.now()}.bak.json`)); log('Session reset (old file kept as backup).'); } catch { /* nothing to reset */ } }
try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')); log(`Loaded saved session: ${state.players?.length || 0} players`); } catch { /* fresh session */ }
let writeTimer = null;
function persist() {
  clearTimeout(writeTimer);
  writeTimer = setTimeout(() => { try { fs.writeFileSync(stateFile + '.tmp', JSON.stringify(state)); fs.renameSync(stateFile + '.tmp', stateFile); } catch (e) { log('Could not save state:', e.message); } }, 500);
}

/* ---------- static files ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const stats = { events: 0, clients: 0, tiktok: 'off', since: Date.now() };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/config.json') { res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' }); return res.end(JSON.stringify(clientCfg)); }
  if (url.pathname === '/health') { res.writeHead(200, { 'content-type': MIME['.json'] }); return res.end(JSON.stringify({ ok: true, mode, ...stats, mock: mockOn, uptime: Math.round((Date.now() - stats.since) / 1000) })); }
  let file = path.normalize(path.join(pub, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (!file.startsWith(pub)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file);
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': mode === 'production' && /\.(png|svg|webp)$/.test(ext) ? 'max-age=86400' : 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
});

/* ---------- websocket to the game page(s) ---------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });
server.on('upgrade', (req, sock, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') return sock.destroy();
  wss.handleUpgrade(req, sock, head, ws => wss.emit('connection', ws));
});
let outbox = [];
const send = e => { stats.events++; outbox.push(e); if (outbox.length > 2000) outbox = outbox.slice(-2000); };
setInterval(() => { if (!outbox.length) return; const msg = JSON.stringify(outbox); outbox = []; for (const c of wss.clients) if (c.readyState === 1) c.send(msg); }, 80);
const broadcastCmd = c => { const msg = JSON.stringify({ type: 'cmd', ...c }); for (const x of wss.clients) if (x.readyState === 1) x.send(msg); };
wss.on('connection', ws => {
  stats.clients = wss.clients.size; log(`Game page connected (${stats.clients} open)`);
  if (state) ws.send(JSON.stringify({ type: 'restore', state }));
  ws.send(JSON.stringify({ type: 'cmd', cmd: 'mockState', on: mockOn, rate: mockRate }));
  ws.on('message', buf => {
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (m.type === 'save' && m.state && m.state.v === 2) { state = m.state; persist(); }
    if (m.type === 'mock' && mode === 'staging') { mockOn = !!m.on; mockRate = Math.max(.1, Math.min(5, +m.rate || 1)); broadcastCmd({ cmd: 'mockState', on: mockOn, rate: mockRate }); log(`Mock crowd ${mockOn ? 'on' : 'off'} ×${mockRate}`); }
  });
  ws.on('close', () => { stats.clients = wss.clients.size; log(`Game page disconnected (${stats.clients} open)`); });
});

server.listen(port, () => {
  log(`Kolam Mancing · ${mode.toUpperCase()}`);
  log(`Overlay:  http://localhost:${port}/`);
  log(`Health:   http://localhost:${port}/health`);
  if (mode === 'production') log('Add the overlay URL as a browser source (1080×1920) in OBS or TikTok LIVE Studio.');
  log('Console commands: golden · boss · rain · reset · lang id|en · mock on|off · status');
});

/* ---------- TikTok LIVE ---------- */
async function startTikTok() {
  if (!username) { log(mode === 'production' ? 'WARNING: no TikTok username. Pass @yourname or set TIKTOK_USERNAME in .env.' : 'No TikTok username: staging runs on the mock crowd only.'); return; }
  let lib; try { lib = await import('tiktok-live-connector'); } catch (e) { log('tiktok-live-connector is not installed: run npm install'); return; }
  const { TikTokLiveConnection, WebcastEvent } = lib;
  const conn = new TikTokLiveConnection(username, { enableExtendedGiftInfo: true });
  const who = d => {
    const u = d?.user || d || {};
    return { user: u.uniqueId || d?.uniqueId || u.userId || 'guest', nick: u.nickname || d?.nickname || u.uniqueId, avatar: u.profilePicture?.url?.[0] || u.profilePicture?.urls?.[0] || d?.profilePictureUrl || '' };
  };
  conn.on(WebcastEvent.CHAT, d => send({ type: 'comment', ...who(d), text: String(d.comment || '').slice(0, 200) }));
  conn.on(WebcastEvent.LIKE, d => send({ type: 'like', ...who(d), count: d.likeCount || d.count || 1 }));
  conn.on(WebcastEvent.FOLLOW, d => send({ type: 'follow', ...who(d) }));
  conn.on(WebcastEvent.SHARE, d => send({ type: 'share', ...who(d) }));
  conn.on(WebcastEvent.MEMBER, d => send({ type: 'join', ...who(d) }));
  conn.on(WebcastEvent.GIFT, d => {
    const gd = d.giftDetails || {}, giftType = gd.giftType ?? d.giftType;
    if (giftType === 1 && !d.repeatEnd) return; // streak still running: count it once at the end
    const each = +(gd.diamondCount ?? d.diamondCount ?? d.extendedGiftInfo?.diamond_count ?? 1) || 1;
    send({ type: 'gift', ...who(d), diamonds: Math.max(1, each * (d.repeatCount || 1)), giftName: gd.giftName || d.giftName || d.extendedGiftInfo?.name || 'gift' });
  });
  let retry = 0;
  const connect = () => conn.connect()
    .then(s => { retry = 0; stats.tiktok = 'live'; log(`Connected to @${username}'s LIVE (room ${s.roomId})`); })
    .catch(err => { stats.tiktok = 'waiting'; const wait = Math.min(60, 10 + retry++ * 5); log(`TikTok: ${err?.message || err}. Retrying in ${wait}s (are you live?)`); setTimeout(connect, wait * 1000); });
  conn.on(WebcastEvent.STREAM_END, () => { stats.tiktok = 'ended'; log('Stream ended. Waiting for the next LIVE…'); setTimeout(connect, 30000); });
  conn.on('disconnected', () => { if (stats.tiktok === 'live') { stats.tiktok = 'reconnecting'; log('Disconnected from TikTok, reconnecting…'); setTimeout(connect, 5000); } });
  connect();
}
startTikTok();

/* ---------- mock crowd (staging) ---------- */
const BOTS = ['Rizky', 'Dewi', 'Putri', 'Bagas', 'Sari', 'Andi', 'Wulan', 'Agus', 'Fajar', 'Nanda', 'Budi', 'Lucky', 'Siti', 'Dimas', 'Ayu', 'Rina', 'Joko', 'Bayu', 'Indah', 'Yoga', 'Tari', 'Eko', 'Fitri', 'Hendra', 'Mega', 'Reza', 'Nadia', 'Galih', 'Citra', 'Arif', 'Ucok', 'Tegar', 'Kevin', 'Salsa', 'Raka', 'Intan', 'Asep', 'Nisa', 'Gilang', 'Pak Bambang', 'kopi.pagi', 'mancing_mania', 'Bang Jago'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const bot = () => { const n = pick(BOTS); return { user: 'mock_' + n, nick: n, avatar: '' }; };
let tick = 0;
setInterval(() => {
  if (!mockOn || mode !== 'staging') return;
  tick++;
  if (Math.random() < .55 * mockRate) send({ type: 'comment', ...bot(), text: pick(['mancing', 'mancing', 'pancing', 'ikut mancing', 'tarik', 'tarik', 'trik', 'serang', 'wkwk', 'sentak', 'mantap', 'ikannya gede!']) });
  if (Math.random() < .5 * mockRate) send({ type: 'like', ...bot(), count: 1 + Math.floor(Math.random() * 20) });
  if (Math.random() < .03 * mockRate) { const r = Math.random(); send({ type: 'gift', ...bot(), diamonds: r < .6 ? 1 : r < .85 ? 5 : r < .97 ? 30 : 299, giftName: r < .6 ? 'Rose' : r < .85 ? 'Finger Heart' : r < .97 ? 'Doughnut' : 'Hat and Mustache' }); }
  if (Math.random() < .004 * mockRate) send({ type: Math.random() < .5 ? 'follow' : 'share', ...bot() });
}, 500);

/* ---------- operator console ---------- */
if (process.stdin.isTTY) {
  readline.createInterface({ input: process.stdin }).on('line', line => {
    const [c, a] = line.trim().split(/\s+/);
    if (['golden', 'boss', 'rain', 'reset'].includes(c)) { broadcastCmd({ cmd: c }); log(`Sent ${c}`); if (c === 'reset') { state = null; try { fs.unlinkSync(stateFile); } catch { } } }
    else if (c === 'lang' && a) { clientCfg.lang = a; broadcastCmd({ cmd: 'lang', lang: a }); log(`Language ${a}`); }
    else if (c === 'mock') { mockOn = a !== 'off'; broadcastCmd({ cmd: 'mockState', on: mockOn, rate: mockRate }); log(`Mock crowd ${mockOn ? 'on' : 'off'}`); }
    else if (c === 'status') log(JSON.stringify({ mode, ...stats, mock: mockOn, players: state?.players?.length || 0 }));
    else if (c) log('Commands: golden · boss · rain · reset · lang id|en · mock on|off · status');
  });
}
setInterval(() => log(`events/min ${stats.events} · pages ${wss.clients.size} · tiktok ${stats.tiktok}`, (stats.events = 0, '')), 60000);
const bye = () => { clearTimeout(writeTimer); if (state) try { fs.writeFileSync(stateFile, JSON.stringify(state)); } catch { } process.exit(0); };
process.on('SIGINT', bye); process.on('SIGTERM', bye);
