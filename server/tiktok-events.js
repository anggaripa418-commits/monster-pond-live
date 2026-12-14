// Turns raw TikTok LIVE messages (tiktok-live-connector 2.x, v3 message format) into the game's events.
// Kept separate from server.js so scripts/check-tiktok.mjs can test it without a live stream.
//
// Game events: { type: 'comment'|'like'|'gift'|'follow'|'share'|'join', user, nick, avatar, ... }

// Who sent it. v3 messages carry the @handle in displayId; older formats used uniqueId.
export function toUser(d) {
  const u = d?.user || {};
  const user = String(u.displayId || u.uniqueId || u.id || u.userId || '').trim();
  if (!user || user === '0') return null; // empty protobuf ids decode as "0"
  const avatar = u.avatarThumb?.urlList?.[0] || u.avatarMedium?.urlList?.[0] || u.profilePicture?.url?.[0] || u.profilePicture?.urls?.[0] || '';
  return { user, nick: String(u.nickname || user), avatar: /^https:\/\//.test(avatar) ? avatar : '' };
}

// Gift price and name: v3 has them under `gift`; extendedGiftInfo (gift list fetched on connect) and the old giftDetails are fallbacks.
export function giftInfo(d) {
  const g = d.gift || {}, ext = d.extendedGiftInfo || {}, old = d.giftDetails || {};
  return {
    id: String(d.giftId || g.id || ext.id || ''),
    each: Math.max(1, +(g.diamondCount || ext.diamond_count || ext.diamondCount || old.diamondCount || d.diamondCount || 1) || 1),
    name: String(g.name || ext.name || old.giftName || d.giftName || 'gift').slice(0, 40),
    streak: (g.type ?? ext.type ?? old.giftType ?? d.giftType) === 1 // combo gifts send updates, then one final message
  };
}

/**
 * Attach handlers to a TikTokLiveConnection.
 * send(event) receives game events; note(kind, info) receives counters and status for the controller.
 */
export function attachTikTok(conn, { send, note = () => {}, streakTimeoutMs = 6000 }) {
  const seen = new Set(), order = [];
  const fresh = d => { // TikTok can deliver the same message twice (initial batch + socket): keep the last 5000 ids
    const id = d?.common?.msgId;
    if (!id || id === '0') return true;
    if (seen.has(id)) return false;
    seen.add(id); order.push(id); if (order.length > 5000) seen.delete(order.shift());
    return true;
  };
  const on = (name, fn) => conn.on(name, d => { try { if (fresh(d)) fn(d); } catch (e) { note('error', `${name}: ${e.message}`); } });
  const emit = (e, kind = e.type) => { send(e); note(kind); };

  on('chat', d => { const u = toUser(d); if (!u) return; emit({ type: 'comment', ...u, text: String(d.content ?? d.comment ?? '').slice(0, 200) }); });
  on('like', d => { const u = toUser(d); if (!u) return; emit({ type: 'like', ...u, count: Math.max(1, +(d.count ?? d.likeCount) || 1) }); });
  on('follow', d => { const u = toUser(d); if (u) emit({ type: 'follow', ...u }); });
  on('share', d => { const u = toUser(d); if (u) emit({ type: 'share', ...u }); });
  on('member', d => { const u = toUser(d); if (u) emit({ type: 'join', ...u }); });
  on('roomUser', d => { const n = +(d.total ?? d.viewerCount); if (n >= 0) note('viewers', n); });

  // Combo gifts: count once with the final repeatCount. If the final message never comes, flush after a quiet spell.
  const streaks = new Map();
  const flush = key => { const s = streaks.get(key); if (!s) return; streaks.delete(key); clearTimeout(s.timer); emit({ type: 'gift', ...s.u, diamonds: s.each * s.count, giftName: s.name }); };
  on('gift', d => {
    const u = toUser(d); if (!u) return;
    const g = giftInfo(d), count = Math.max(1, +d.repeatCount || 1);
    if (!g.streak) return emit({ type: 'gift', ...u, diamonds: g.each * count, giftName: g.name });
    const key = `${u.user}|${g.id}|${d.groupId || ''}`;
    const s = streaks.get(key) || { u, each: g.each, name: g.name, count: 0 };
    s.count = Math.max(s.count, count); clearTimeout(s.timer);
    streaks.set(key, s);
    if (d.repeatEnd) flush(key); else s.timer = setTimeout(() => flush(key), streakTimeoutMs);
  });
  return { flushAll: () => [...streaks.keys()].forEach(flush) };
}
