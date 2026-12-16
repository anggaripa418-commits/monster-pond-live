// Kolam Mancing LIVE — server: hosts the game, bridges TikTok LIVE events over WebSocket,
// serves the host controller (/control), runs a mock crowd in staging, and keeps the session on disk.
//
//   npm run staging                      mock crowd, test panel, fast timers
//   npm run production -- @yourname      real TikTok LIVE, clean overlay
//
// Flags: --mode=staging|production  --user=@name  --port=8787  --mock / --no-mock  --reset
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { attachTikTok } from './tiktok-events.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');

/* ---------- settings: config file < .env < command line ---------- */
const args = {};
for (const a of process.argv.slice(2)) {
  if (a.startsWith('--')) { const [k, v] = a.slice(2).split('='); args[k] = v ?? true; }
  else if (a.startsWith('@') || !args.user) args.user = a;
}
const env = {};
try { for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split('\n')) { const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, ''); } } catch { /* no .env */ }
const setting = k => env[k] || process.env[k] || '';
const mode = String(args.mode || setting('MODE') || 'staging');
if (!['staging', 'production'].includes(mode)) { console.error(`Unknown mode "${mode}". Use staging or production.`); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'config', `${mode}.json`), 'utf8'));
const port = +(args.port || setting('PORT') || cfg.port || 8787);
let username = String(args.user && args.user !== true ? args.user : setting('TIKTOK_USERNAME') || cfg.tiktokUsername || '').replace(/^@/, '').trim();
const signApiKey = setting('SIGN_API_KEY');
// The controller PIN: set CONTROL_PIN in .env to keep it fixed; otherwise a new one is made each start.
const controlPin = String(setting('CONTROL_PIN') || cfg.controlPin || crypto.randomInt(100000, 1000000));
let mockOn = args['no-mock'] ? false : args.mock ? true : !!cfg.mock?.enabled;
let mockRate = cfg.mock?.rate || 1;
const clientCfg = { ...cfg.client, mode, bots: false };

const logLines = [];
const log = (...m) => { const line = `${new Date().toTimeString().slice(0, 8)} ${m.join(' ')}`; console.log(line); logLines.push(line); if (logLines.length > 60) logLines.shift(); };

/* ---------- saved session and ban list ---------- */
const dataDir = path.join(root, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const stateFile = path.join(dataDir, `state-${mode}.json`);
const banFile = path.join(dataDir, 'banned.json');
let state = null;
if (args.reset) { try { fs.renameSync(stateFile, stateFile.replace('.json', `-${Date.now()}.bak.json`)); log('Session reset (old file kept as backup).'); } catch { /* nothing to reset */ } }
try { state = JSON.parse(fs.readFileSync(stateFile, 'utf8')); log(`Loaded saved session: ${state.players?.length || 0} players`); } catch { /* fresh session */ }
let banned = new Map(); // user -> nick
try { banned = new Map(Object.entries(JSON.parse(fs.readFileSync(banFile, 'utf8')))); } catch { /* none yet */ }
const writeJSON = (file, data) => { try { fs.writeFileSync(file + '.tmp', JSON.stringify(data)); fs.renameSync(file + '.tmp', file); } catch (e) { log('Could not save', path.basename(file) + ':', e.message); } };
let writeTimer = null;
const persist = () => { clearTimeout(writeTimer); writeTimer = setTimeout(() => writeJSON(stateFile, state), 500); };
const saveBans = () => writeJSON(banFile, Object.fromEntries(banned));

/* ---------- live numbers for the controller ---------- */
const stats = { events: 0, since: Date.now(), tiktok: 'off', roomId: '', viewers: null, lastEventAt: 0, lastError: '', connectedAt: 0 };
// events in the last 60 seconds, kept as one bucket per second
const KINDS = ['comment', 'like', 'gift', 'follow', 'share', 'join'];
const zero = () => Object.fromEntries(KINDS.map(k => [k, 0]));
const buckets = Array.from({ length: 60 }, zero), totals = { ...zero(), coins: 0 };
let bucketAt = Math.floor(Date.now() / 1000);
const bucket = () => { const now = Math.floor(Date.now() / 1000); for (; bucketAt < now; bucketAt++) buckets[(bucketAt + 1) % 60] = zero(); return buckets[now % 60]; };
const perMinute = () => { bucket(); const sum = zero(); for (const b of buckets) for (const k of KINDS) sum[k] += b[k]; return sum; };
let gameStatus = null, gameStatusAt = 0;

/* ---------- static files ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/config.json') { res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' }); return res.end(JSON.stringify(clientCfg)); }
  if (url.pathname === '/health') { res.writeHead(200, { 'content-type': MIME['.json'], 'cache-control': 'no-store' }); return res.end(JSON.stringify({ ok: true, mode, tiktok: stats.tiktok, user: username, pages: gamePages().length, events: stats.events, mock: mockOn, uptime: Math.round((Date.now() - stats.since) / 1000) })); }
  const rel = url.pathname === '/' ? '/index.html' : url.pathname === '/control' ? '/control.html' : url.pathname;
  let file; try { file = path.normalize(path.join(pub, decodeURIComponent(rel))); } catch { res.writeHead(400); return res.end(); }
  if (!file.startsWith(pub + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file);
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': mode === 'production' && /\.(png|svg|webp)$/.test(ext) ? 'max-age=86400' : 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
});

/* ---------- websockets: game pages (/ws) and controllers (/ws?role=control&pin=…) ---------- */
const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });
const failedPins = new Map(); // ip -> [count, firstAt]
server.on('upgrade', (req, sock, head) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname !== '/ws') return sock.destroy();
  const role = url.searchParams.get('role') === 'control' ? 'control' : 'game';
  if (role === 'control') {
    const ip = req.socket.remoteAddress, f = failedPins.get(ip);
    if (f && f[0] >= 5 && Date.now() - f[1] < 60000) return sock.destroy(); // five wrong PINs: wait a minute
    const pin = url.searchParams.get('pin') || '';
    const ok = pin.length === controlPin.length && crypto.timingSafeEqual(Buffer.from(pin), Buffer.from(controlPin));
    if (!ok) {
      failedPins.set(ip, f && Date.now() - f[1] < 60000 ? [f[0] + 1, f[1]] : [1, Date.now()]);
      return wss.handleUpgrade(req, sock, head, ws => ws.close(4001, 'wrong pin'));
    }
    failedPins.delete(ip);
  }
  wss.handleUpgrade(req, sock, head, ws => { ws.role = role; wss.emit('connection', ws); });
});
const gamePages = () => [...wss.clients].filter(c => c.role === 'game' && c.readyState === 1);
const controllers = () => [...wss.clients].filter(c => c.role === 'control' && c.readyState === 1);
let outbox = [];
function send(e) {
  if (banned.has(e.user)) return;
  stats.events++; stats.lastEventAt = Date.now();
  if (KINDS.includes(e.type)) { bucket()[e.type]++; totals[e.type]++; }
  if (e.type === 'gift') totals.coins += e.diamonds || 0;
  outbox.push(e); if (outbox.length > 2000) outbox = outbox.slice(-2000);
}
setInterval(() => { if (!outbox.length) return; const msg = JSON.stringify(outbox); outbox = []; for (const c of gamePages()) c.send(msg); }, 80);
const broadcastCmd = c => { const msg = JSON.stringify({ type: 'cmd', ...c }); for (const x of gamePages()) x.send(msg); };

// Commands a controller may send. Game commands go to the overlay; the rest the server handles itself.
const GAME_CMDS = new Set(['golden', 'boss', 'endBoss', 'rain', 'rainStop', 'hour', 'lang', 'kick', 'sound']);
function controlCommand(m) {
  const c = String(m.cmd || '');
  if (GAME_CMDS.has(c)) {
    const out = { cmd: c };
    if (c === 'hour') out.h = Math.max(0, Math.min(23.9, +m.h || 0));
    if (c === 'lang') { out.lang = m.lang === 'en' ? 'en' : 'id'; clientCfg.lang = out.lang; }
    if (c === 'kick') out.uid = String(m.uid || '');
    if (c === 'sound') out.on = !!m.on;
    broadcastCmd(out); log(`Controller: ${c}${out.uid ? ' ' + out.uid : out.lang ? ' ' + out.lang : out.h !== undefined ? ' ' + out.h : ''}`);
  } else if (c === 'reset') { broadcastCmd({ cmd: 'reset' }); state = null; try { fs.unlinkSync(stateFile); } catch { } log('Controller: session reset'); }
  else if (c === 'ban' && m.uid) { const uid = String(m.uid).slice(0, 60); banned.set(uid, String(m.nick || uid).slice(0, 40)); saveBans(); broadcastCmd({ cmd: 'kick', uid }); log(`Controller: banned ${uid}`); }
  else if (c === 'unban' && m.uid) { banned.delete(String(m.uid)); saveBans(); log(`Controller: unbanned ${m.uid}`); }
  else if (c === 'reconnect') { log('Controller: reconnect TikTok'); tiktok?.reconnect(); }
  else if (c === 'mock' && mode === 'staging') { mockOn = !!m.on; broadcastCmd({ cmd: 'mockState', on: mockOn, rate: mockRate }); log(`Mock crowd ${mockOn ? 'on' : 'off'}`); }
  else if (c === 'test') { // rehearsal: a fake viewer the host can drive from the controller
    const who = { user: 'host_test', nick: 'Tes Host', avatar: '' }, k = m.kind;
    if (k === 'comment') send({ type: 'comment', ...who, text: String(m.text || cfg.client?.joinKeywords?.[0] || 'ikut').slice(0, 200) });
    else if (k === 'like') send({ type: 'like', ...who, count: 50 });
    else if (k === 'gift') send({ type: 'gift', ...who, diamonds: Math.max(1, Math.min(10000, +m.diamonds || 1)), giftName: 'Test' });
    else if (k === 'follow' || k === 'share') send({ type: k, ...who });
  }
}
function controlStatus() {
  return JSON.stringify({
    type: 'status', mode, user: username, tiktok: stats.tiktok, roomId: stats.roomId, viewers: stats.viewers, lastError: stats.lastError,
    connectedAt: stats.connectedAt, lastEventAt: stats.lastEventAt, now: Date.now(), uptime: Math.round((Date.now() - stats.since) / 1000),
    perMin: perMinute(), totals, pages: gamePages().length, mock: mockOn, game: Date.now() - gameStatusAt < 5000 ? gameStatus : null,
    banned: [...banned].map(([uid, nick]) => ({ uid, nick })), log: logLines.slice(-30)
  });
}
setInterval(() => { const list = controllers(); if (!list.length) return; const msg = controlStatus(); for (const c of list) c.send(msg); }, 1000);

wss.on('connection', ws => {
  if (ws.role === 'control') { log('Controller connected'); ws.send(controlStatus()); }
  else {
    log(`Game page connected (${gamePages().length} open)`);
    if (state) ws.send(JSON.stringify({ type: 'restore', state }));
    ws.send(JSON.stringify({ type: 'cmd', cmd: 'mockState', on: mockOn, rate: mockRate }));
  }
  ws.on('message', buf => {
    let m; try { m = JSON.parse(buf); } catch { return; }
    if (ws.role === 'control') { if (m.type === 'cmd') controlCommand(m); return; }
    if (m.type === 'save' && m.state && m.state.v === 2) { state = m.state; persist(); }
    if (m.type === 'status') { gameStatus = m; gameStatusAt = Date.now(); }
    if (m.type === 'mock' && mode === 'staging') { mockOn = !!m.on; mockRate = Math.max(.1, Math.min(5, +m.rate || 1)); broadcastCmd({ cmd: 'mockState', on: mockOn, rate: mockRate }); log(`Mock crowd ${mockOn ? 'on' : 'off'} ×${mockRate}`); }
  });
  ws.on('close', () => log(ws.role === 'control' ? 'Controller disconnected' : `Game page disconnected (${gamePages().length} open)`));
});

const lanUrls = () => Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${port}/control`);
server.listen(port, () => {
  log(`Kolam Mancing · ${mode.toUpperCase()}`);
  log(`Overlay:     http://localhost:${port}/`);
  log(`Controller:  http://localhost:${port}/control   PIN ${controlPin}`);
  for (const u of lanUrls()) log(`  on your phone (same Wi-Fi): ${u}`);
  log(`Health:      http://localhost:${port}/health`);
  if (mode === 'production') log('Add the overlay URL as a browser source (1080×1920) in OBS or TikTok LIVE Studio.');
  log('Console commands: golden · boss · rain · reset · lang id|en · mock on|off · reconnect · status');
});

/* ---------- TikTok LIVE ---------- */
let tiktok = null;
async function startTikTok() {
  if (!username) { log(mode === 'production' ? 'WARNING: no TikTok username. Pass @yourname or set TIKTOK_USERNAME in .env.' : 'No TikTok username: staging runs on the mock crowd only.'); return; }
  let lib; try { lib = await import('tiktok-live-connector'); } catch (e) { log('tiktok-live-connector is not installed: run npm install'); return; }
  const { TikTokLiveConnection, WebcastEvent, ControlEvent } = lib;
  const conn = new TikTokLiveConnection(username, { enableExtendedGiftInfo: true, ...(signApiKey ? { signApiKey } : {}) });
  attachTikTok(conn, { send, note: (kind, info) => { if (kind === 'viewers') stats.viewers = info; else if (kind === 'error') { stats.lastError = info; log('TikTok event error:', info); } } });
  let retry = 0, timer = null, stopping = false;
  const later = (fn, s) => { clearTimeout(timer); timer = setTimeout(fn, s * 1000); };
  const connect = () => {
    clearTimeout(timer); stats.tiktok = retry ? 'reconnecting' : 'connecting';
    conn.connect()
      .then(s => { retry = 0; stats.tiktok = 'live'; stats.roomId = String(s?.roomId || ''); stats.connectedAt = Date.now(); stats.lastError = ''; log(`Connected to @${username}'s LIVE (room ${stats.roomId})`); })
      .catch(err => {
        const msg = err?.message || String(err); if (/already/i.test(msg)) return;
        const offline = err?.name === 'UserOfflineError' || /offline|not live|isn't online/i.test(msg);
        stats.tiktok = offline ? 'offline' : 'error'; stats.lastError = msg.slice(0, 300);
        const wait = Math.min(60, 10 + retry++ * 5);
        log(`TikTok: ${offline ? `@${username} is not live yet` : msg}. Retrying in ${wait}s`); later(connect, wait);
      });
  };
  conn.on(ControlEvent.ERROR, e => { const msg = String(e?.exception?.message || e?.info || e).slice(0, 300); stats.lastError = msg; });
  conn.on(WebcastEvent.STREAM_END, () => { stats.tiktok = 'ended'; log('Stream ended. Waiting for the next LIVE…'); later(connect, 30); });
  conn.on(ControlEvent.DISCONNECTED, () => {
    if (stopping || stats.tiktok === 'ended') return;
    if (stats.tiktok === 'live') { stats.tiktok = 'reconnecting'; log('Disconnected from TikTok, reconnecting…'); later(connect, 5); }
  });
  tiktok = {
    async reconnect() { stopping = true; clearTimeout(timer); try { await conn.disconnect(); } catch { } stopping = false; retry = 0; connect(); }
  };
  connect();
}
startTikTok();

/* ---------- mock crowd (staging) ---------- */
const BOTS = ['Rizky', 'Dewi', 'Putri', 'Bagas', 'Sari', 'Andi', 'Wulan', 'Agus', 'Fajar', 'Nanda', 'Budi', 'Lucky', 'Siti', 'Dimas', 'Ayu', 'Rina', 'Joko', 'Bayu', 'Indah', 'Yoga', 'Tari', 'Eko', 'Fitri', 'Hendra', 'Mega', 'Reza', 'Nadia', 'Galih', 'Citra', 'Arif', 'Ucok', 'Tegar', 'Kevin', 'Salsa', 'Raka', 'Intan', 'Asep', 'Nisa', 'Gilang', 'Pak Bambang', 'kopi.pagi', 'mancing_mania', 'Bang Jago'];
const pick = a => a[Math.floor(Math.random() * a.length)];
const bot = () => { const n = pick(BOTS); return { user: 'mock_' + n, nick: n, avatar: '' }; };
setInterval(() => {
  if (!mockOn || mode !== 'staging') return;
  if (Math.random() < .55 * mockRate) send({ type: 'comment', ...bot(), text: pick(['ikut', 'ikut', 'ikut!', 'aku ikut', 'tarik', 'tarik', 'trik', 'serang', 'wkwk', 'sentak', 'mantap', 'ikannya gede!']) });
  if (Math.random() < .5 * mockRate) send({ type: 'like', ...bot(), count: 1 + Math.floor(Math.random() * 20) });
  if (Math.random() < .03 * mockRate) { const r = Math.random(); send({ type: 'gift', ...bot(), diamonds: r < .6 ? 1 : r < .85 ? 5 : r < .97 ? 30 : 299, giftName: r < .6 ? 'Rose' : r < .85 ? 'Finger Heart' : r < .97 ? 'Doughnut' : 'Hat and Mustache' }); }
  if (Math.random() < .004 * mockRate) send({ type: Math.random() < .5 ? 'follow' : 'share', ...bot() });
}, 500);

/* ---------- operator console ---------- */
if (process.stdin.isTTY) {
  readline.createInterface({ input: process.stdin }).on('line', line => {
    const [c, a] = line.trim().split(/\s+/);
    if (['golden', 'boss', 'rain'].includes(c)) controlCommand({ cmd: c });
    else if (c === 'reset') controlCommand({ cmd: 'reset' });
    else if (c === 'lang' && a) controlCommand({ cmd: 'lang', lang: a });
    else if (c === 'mock') controlCommand({ cmd: 'mock', on: a !== 'off' });
    else if (c === 'reconnect') controlCommand({ cmd: 'reconnect' });
    else if (c === 'status') log(JSON.stringify({ mode, tiktok: stats.tiktok, room: stats.roomId, viewers: stats.viewers, pages: gamePages().length, perMin: perMinute(), lastError: stats.lastError }));
    else if (c) log('Commands: golden · boss · rain · reset · lang id|en · mock on|off · reconnect · status');
  });
}
setInterval(() => log(`events/min ${stats.events} · pages ${gamePages().length} · tiktok ${stats.tiktok}`, (stats.events = 0, '')), 60000);
const bye = () => { clearTimeout(writeTimer); if (state) try { fs.writeFileSync(stateFile, JSON.stringify(state)); } catch { } process.exit(0); };
process.on('SIGINT', bye); process.on('SIGTERM', bye);
