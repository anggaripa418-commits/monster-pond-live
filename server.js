// Monster Pond bridge: TikTok LIVE events -> WebSocket -> the game page.
// Usage: node server.js <your_tiktok_username> [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';

const dir = path.dirname(fileURLToPath(import.meta.url));
const username = (process.argv[2] || process.env.TIKTOK_USERNAME || '').replace(/^@/, '');
const port = +(process.argv[3] || process.env.PORT || 8787);

// 1. Serve the game page
const server = http.createServer((req, res) => {
  if (req.url.split('?')[0] === '/' || req.url.startsWith('/index.html')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(dir, 'index.html')).pipe(res);
  } else { res.writeHead(404); res.end(); }
});

// 2. WebSocket the page listens on
const wss = new WebSocketServer({ server });
const send = (e) => {
  const msg = JSON.stringify(e);
  for (const c of wss.clients) if (c.readyState === 1) c.send(msg);
};
wss.on('connection', () => console.log(`game connected (${wss.clients.size} open)`));

server.listen(port, () => {
  console.log(`Game:   http://localhost:${port}/?stream`);
  console.log(`Socket: ws://localhost:${port}`);
});

// 3. TikTok LIVE connection
if (!username) {
  console.log('No TikTok username given: running without TikTok (send events from the page panel).');
} else {
  const who = (d) => d?.user?.uniqueId ?? d?.uniqueId ?? 'guest';
  const conn = new TikTokLiveConnection(username, { enableExtendedGiftInfo: true });

  conn.on(WebcastEvent.CHAT, (d) => send({ type: 'comment', user: who(d), text: d.comment }));
  conn.on(WebcastEvent.LIKE, (d) => send({ type: 'like', user: who(d), count: d.likeCount ?? d.count ?? 1 }));
  conn.on(WebcastEvent.FOLLOW, (d) => send({ type: 'follow', user: who(d) }));
  conn.on(WebcastEvent.SHARE, (d) => send({ type: 'share', user: who(d) }));
  conn.on(WebcastEvent.MEMBER, (d) => send({ type: 'join', user: who(d) }));
  conn.on(WebcastEvent.GIFT, (d) => {
    const giftType = d.giftType ?? d.giftDetails?.giftType;
    // Streakable gifts fire on every tap of a combo: only count the final one.
    if (giftType === 1 && !d.repeatEnd) return;
    const each = d.diamondCount ?? d.giftDetails?.diamondCount ?? d.extendedGiftInfo?.diamond_count ?? 1;
    const diamonds = Math.max(1, each * (d.repeatCount || 1));
    const giftName = d.giftName ?? d.giftDetails?.giftName ?? d.extendedGiftInfo?.name ?? 'gift';
    send({ type: 'gift', user: who(d), diamonds, giftName });
  });

  const connect = () => conn.connect()
    .then((s) => console.log(`Connected to @${username}'s LIVE (room ${s.roomId})`))
    .catch((err) => { console.error('TikTok connect failed, retrying in 15s:', err?.message || err); setTimeout(connect, 15000); });
  conn.on(WebcastEvent.STREAM_END, () => console.log('Stream ended.'));
  conn.on('disconnected', () => { console.log('Disconnected, reconnecting in 10s'); setTimeout(connect, 10000); });
  connect();
}
