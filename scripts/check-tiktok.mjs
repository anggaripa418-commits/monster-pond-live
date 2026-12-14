// Checks the TikTok bridge without a live stream: builds real v3 protobuf messages, sends them through
// tiktok-live-connector's own message dispatch, and checks the game events that come out.
//   node scripts/check-tiktok.mjs
import * as P from 'tiktok-live-proto/v3';
import { TikTokLiveConnection } from 'tiktok-live-connector';
import { attachTikTok } from '../server/tiktok-events.js';

const EMPTY = new Uint8Array();
// A message as it arrives off the wire: defaults for every field, ours filled in, then encoded and decoded.
const make = (type, fields) => P[type].decode(P[type].encode(Object.assign(P[type].decode(EMPTY), fields)).finish());
const part = (type, fields) => Object.assign(P[type].decode(EMPTY), fields);
let id = 0;
const common = extra => part('CommonMessageData', { msgId: String(++id), ...extra });
const user = (handle, nick) => part('User', { displayId: handle, nickname: nick, avatarThumb: part('ImageModel', { urlList: [`https://p16.tiktokcdn.com/${handle}.jpeg`] }) });
const gift = (gid, diamonds, name, type) => part('Gift', { id: gid, diamondCount: diamonds, name, type });

const conn = new TikTokLiveConnection('test_streamer');
const out = [], notes = [];
attachTikTok(conn, { send: e => out.push(e), note: (k, v) => notes.push([k, v]), streakTimeoutMs: 300 });
const feed = (type, data) => conn.processDecodedData({ type, data });

let failed = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '\n      got: ' + JSON.stringify(got)}`); if (!ok) failed++; };
const take = () => out.splice(0);

await feed('WebcastChatMessage', make('WebcastChatMessage', { common: common(), user: user('budi_77', 'Budi'), content: 'ikut mancing dong' }));
let e = take();
check('comment: text, handle, nickname, avatar', e.length === 1 && e[0].type === 'comment' && e[0].text === 'ikut mancing dong' && e[0].user === 'budi_77' && e[0].nick === 'Budi' && e[0].avatar.startsWith('https://'), e);

await feed('WebcastChatMessage', make('WebcastChatMessage', { common: common(), user: user('sari', 'Sari'), content: 'mancing' }));
e = take();
check('two viewers stay two different players', e.length === 1 && e[0].user === 'sari', e);

const dup = make('WebcastChatMessage', { common: common(), user: user('andi', 'Andi'), content: 'mancing' });
await feed('WebcastChatMessage', dup); await feed('WebcastChatMessage', dup);
check('the same message delivered twice counts once', take().length === 1);

await feed('WebcastLikeMessage', make('WebcastLikeMessage', { common: common(), user: user('dewi', 'Dewi'), count: 15 }));
e = take();
check('like: count', e.length === 1 && e[0].type === 'like' && e[0].count === 15, e);

await feed('WebcastGiftMessage', make('WebcastGiftMessage', { common: common(), user: user('rizky', 'Rizky'), giftId: '5655', repeatCount: 1, repeatEnd: 0, gift: gift('5655', 99, 'Hat and Mustache', 2) }));
e = take();
check('single gift: coins and name', e.length === 1 && e[0].type === 'gift' && e[0].diamonds === 99 && e[0].giftName === 'Hat and Mustache', e);

for (const [n, end] of [[1, 0], [2, 0], [3, 0], [5, 0], [5, 1]])
  await feed('WebcastGiftMessage', make('WebcastGiftMessage', { common: common(), user: user('putri', 'Putri'), giftId: '5655', groupId: '77', repeatCount: n, repeatEnd: end, gift: gift('5655', 1, 'Rose', 1) }));
e = take();
check('combo of 5 roses counts once, as 5 coins', e.length === 1 && e[0].diamonds === 5 && e[0].giftName === 'Rose', e);

for (const n of [1, 2, 3])
  await feed('WebcastGiftMessage', make('WebcastGiftMessage', { common: common(), user: user('bagas', 'Bagas'), giftId: '5655', groupId: '78', repeatCount: n, repeatEnd: 0, gift: gift('5655', 1, 'Rose', 1) }));
check('combo with no final message waits', take().length === 0);
await new Promise(r => setTimeout(r, 450));
e = take();
check('… then counts after a quiet spell', e.length === 1 && e[0].diamonds === 3 && e[0].user === 'bagas', e);

const text = key => part('Text', { key, pieces: [] });
await feed('WebcastSocialMessage', make('WebcastSocialMessage', { common: common({ displayText: text('pm_main_follow_message_viewer_2') }), user: user('wulan', 'Wulan') }));
await feed('WebcastSocialMessage', make('WebcastSocialMessage', { common: common({ displayText: text('pm_mt_guidance_share') }), user: user('agus', 'Agus') }));
e = take();
check('follow and share', e.length === 2 && e[0].type === 'follow' && e[0].user === 'wulan' && e[1].type === 'share' && e[1].user === 'agus', e);

await feed('WebcastMemberMessage', make('WebcastMemberMessage', { common: common(), user: user('fajar', 'Fajar') }));
e = take();
check('viewer enters the room', e.length === 1 && e[0].type === 'join' && e[0].user === 'fajar', e);

await feed('WebcastRoomUserSeqMessage', make('WebcastRoomUserSeqMessage', { common: common(), total: '1234' }));
check('viewer count', notes.some(([k, v]) => k === 'viewers' && v === 1234), notes);

await feed('WebcastChatMessage', make('WebcastChatMessage', { common: common(), user: part('User', {}), content: 'mancing' }));
check('a message with no sender is dropped, not given to a shared "guest"', take().length === 0);

console.log(failed ? `\n${failed} check(s) failed` : '\nAll TikTok bridge checks passed');
process.exit(failed ? 1 : 0);
