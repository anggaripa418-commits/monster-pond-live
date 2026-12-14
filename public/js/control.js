/* Host controller: talks to the server over /ws?role=control&pin=…, shows live status, sends commands. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => new Intl.NumberFormat('id-ID').format(Math.round(n));
const kg = n => new Intl.NumberFormat('id-ID', { maximumFractionDigits: n < 10 ? 2 : 1 }).format(n) + ' kg';
const PIN_KEY = 'kolam-control-pin';
let ws = null, last = null, retry = 1000, authFailed = false;

const TT = { // TikTok connection states → label, pill colour
  live: ['LIVE tersambung', 'live'], connecting: ['Menyambung…', 'warn'], reconnecting: ['Menyambung ulang…', 'warn'],
  offline: ['Belum live', 'warn'], ended: ['Live selesai', 'warn'], error: ['Gagal tersambung', 'bad'], off: ['TikTok tidak dipakai', '']
};

function showLogin(msg = '') { $('#app').hidden = true; $('#login').hidden = false; $('#loginErr').textContent = msg; $('#pin').focus(); }
$('#loginForm').addEventListener('submit', e => { e.preventDefault(); const pin = $('#pin').value.trim(); if (!pin) return; sessionStorage.setItem(PIN_KEY, pin); authFailed = false; connect(); });
$('#bLogout').addEventListener('click', () => { sessionStorage.removeItem(PIN_KEY); ws?.close(); showLogin(); });

function connect() {
  const pin = sessionStorage.getItem(PIN_KEY) || new URLSearchParams(location.search).get('pin');
  if (!pin) return showLogin();
  sessionStorage.setItem(PIN_KEY, pin);
  if (location.search) history.replaceState(null, '', location.pathname); // keep the PIN out of the address bar
  try { ws?.close(); } catch { }
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?role=control&pin=${encodeURIComponent(pin)}`);
  let opened = false;
  ws.onopen = () => { opened = true; retry = 1000; };
  ws.onmessage = m => { let s; try { s = JSON.parse(m.data); } catch { return; } if (s.type === 'status') { $('#login').hidden = true; $('#app').hidden = false; render(s); } };
  ws.onclose = e => {
    if (e.code === 4001 || (!opened && !last)) { // wrong PIN (or refused after too many tries)
      sessionStorage.removeItem(PIN_KEY); authFailed = true;
      return showLogin(e.code === 4001 ? 'PIN salah.' : 'Tidak bisa tersambung. Cek PIN, atau tunggu 1 menit setelah 5 kali salah.');
    }
    if (authFailed) return;
    alertMsg('Server tidak terhubung. Mencoba lagi…');
    setTimeout(connect, retry); retry = Math.min(retry * 1.6, 8000);
  };
}
const send = o => { if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'cmd', ...o })); };
function alertMsg(t) { $('#alert').textContent = t; $('#alert').hidden = !t; }
const setBar = (el, v, max) => { el.style.width = Math.min(100, max ? v / max * 100 : 0) + '%'; };
const ago = ms => ms < 1500 ? 'baru saja' : ms < 60000 ? Math.round(ms / 1000) + ' dtk lalu' : ms < 3600000 ? Math.round(ms / 60000) + ' mnt lalu' : 'lama';

let hourDragging = false;
function render(s) {
  last = s;
  $('#mode').textContent = s.mode; $('#mode').className = 'mode ' + s.mode;
  $('#user').textContent = s.user ? '@' + s.user : 'tanpa akun TikTok';
  const [label, cls] = TT[s.tiktok] || [s.tiktok, ''];
  $('#ttState').textContent = label; $('#ttPill').className = 'pill ' + cls;
  const g = s.game;
  // the most important problem first
  alertMsg(!s.pages ? 'Layar game belum terbuka. Buka halaman game di OBS / TikTok LIVE Studio.'
    : !g ? 'Layar game tidak mengirim status. Muat ulang browser source di OBS.'
    : s.mode === 'production' && !s.user ? 'Username TikTok belum diisi (TIKTOK_USERNAME di .env).'
    : s.tiktok === 'error' ? 'TikTok gagal tersambung. Lihat pesan di bawah, lalu coba sambung ulang.' : '');
  $('#sViewers').textContent = s.viewers == null ? '—' : fmt(s.viewers);
  $('#sLast').textContent = s.lastEventAt ? ago(s.now - s.lastEventAt) : '—';
  $('#sPages').textContent = s.pages;
  $('#sFps').textContent = g ? g.fps : '—';
  $('#mComment').textContent = fmt(s.perMin.comment); $('#mLike').textContent = fmt(s.perMin.like); $('#mGift').textContent = fmt(s.perMin.gift); $('#tCoins').textContent = fmt(s.totals.coins);
  $('#sError').textContent = s.lastError ? explain(s.lastError) + ' (detail di Log server)' : s.tiktok === 'live' && s.connectedAt ? `Tersambung sejak ${new Date(s.connectedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : '';
  $('#bReconnect').disabled = !s.user;
  $('#bMock').hidden = s.mode !== 'staging'; $('#bMock').setAttribute('aria-pressed', s.mock);

  if (g) {
    $('#gSeats').textContent = `${g.seated.length}/${g.seats}${g.queue ? ` · ${g.queue} antre` : ''}`;
    $('#gRare').textContent = `${g.rare}/${g.rareGoal}`; setBar($('#gRareB'), g.rare, g.rareGoal);
    $('#gHearts').textContent = g.golden > 0 ? `Jam Emas ${g.golden} dtk` : `${fmt(g.hearts)}/${fmt(g.heartGoal)}`; setBar($('#gHeartsB'), g.golden > 0 ? 1 : g.hearts, g.golden > 0 ? 1 : g.heartGoal);
    $('#gDex').textContent = `${g.dex}/${g.species}`;
    const ev = g.boss ? `Monster: ${fmt(g.boss.hp)} HP · ${g.boss.t} dtk` : g.team ? 'Ikan legendaris: semua tarik bareng' : g.strike ? 'Ikan besar makan umpan' : g.golden > 0 ? `Jam Emas · ${g.golden} dtk` : '';
    $('#gEvent').textContent = ev; $('#gEvent').hidden = !ev;
    $('#bEndBoss').disabled = !g.boss; $('[data-cmd=boss]').disabled = !!g.boss;
    $('#bRain').textContent = g.rain ? 'Hentikan hujan' : 'Hujan'; $('#bRain').setAttribute('aria-pressed', g.rain);
    $('#bSound').setAttribute('aria-pressed', g.sound);
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === g.lang));
    if (!hourDragging) { $('#hour').value = g.hour; $('#hourV').textContent = clock(g.hour); }
    renderPlayers(g.seated);
  }
  renderBans(s.banned);
  const lg = $('#log'), atEnd = lg.scrollTop + lg.clientHeight >= lg.scrollHeight - 8;
  lg.textContent = s.log.join('\n'); if (atEnd) lg.scrollTop = lg.scrollHeight;
}
// TikTok errors in plain words; the full message stays in the server log
function explain(e) {
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|network/i.test(e)) return 'Komputer server tidak bisa menghubungi TikTok. Cek koneksi internet.';
  if (/offline|not live|isn't online/i.test(e)) return 'Akun belum live. Mulai LIVE di TikTok, server akan tersambung sendiri.';
  if (/rate ?limit|429/i.test(e)) return 'Terlalu banyak percobaan ke layanan tanda tangan TikTok. Tunggu sebentar, atau isi SIGN_API_KEY di .env.';
  if (/Room ID/i.test(e)) return 'Room LIVE tidak ditemukan. Cek username TikTok dan pastikan sedang live.';
  return 'Pesan terakhir: ' + e.slice(0, 160);
}
const clock = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;

let playersKey = '';
function renderPlayers(list) {
  const q = $('#pFind').value.trim().toLowerCase();
  const rows = list.filter(p => !q || p.name.toLowerCase().includes(q) || p.uid.toLowerCase().includes(q)).sort((a, b) => b.total - a.total);
  const key = q + JSON.stringify(rows); if (key === playersKey) return; playersKey = key;
  $('#pCount').textContent = list.length ? `(${list.length})` : '';
  $('#pList').innerHTML = rows.length ? rows.map(p => `<li><div class="nm"><b>${esc(p.name)}</b><small>@${esc(p.uid)} · ${kg(p.total)} · ${p.catches} ikan</small></div>
    <button data-kick="${esc(p.uid)}">Keluarkan</button><button class="danger" data-ban="${esc(p.uid)}" data-nick="${esc(p.name)}">Blokir</button></li>`).join('')
    : `<li class="empty">${q ? 'Tidak ada yang cocok' : 'Belum ada pemain'}</li>`;
}
let bansKey = '';
function renderBans(list) {
  const key = JSON.stringify(list); if (key === bansKey) return; bansKey = key;
  $('#bCount').textContent = `(${list.length})`;
  $('#bList').innerHTML = list.length ? list.map(b => `<li><div class="nm"><b>${esc(b.nick)}</b><small>@${esc(b.uid)}</small></div><button data-unban="${esc(b.uid)}">Buka blokir</button></li>`).join('') : '<li class="empty">Tidak ada</li>';
}

/* actions */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.cmd) send({ cmd: b.dataset.cmd });
  else if (b.dataset.lang) send({ cmd: 'lang', lang: b.dataset.lang });
  else if (b.dataset.kick) send({ cmd: 'kick', uid: b.dataset.kick });
  else if (b.dataset.ban) { if (confirm(`Blokir ${b.dataset.nick}? Komen, like dan gift dari akun ini akan diabaikan.`)) send({ cmd: 'ban', uid: b.dataset.ban, nick: b.dataset.nick }); }
  else if (b.dataset.unban) send({ cmd: 'unban', uid: b.dataset.unban });
  else if (b.dataset.test) send({ cmd: 'test', kind: b.dataset.test, diamonds: +b.dataset.d || 0, text: $('#tText').value });
});
$('#bRain').addEventListener('click', () => send({ cmd: last?.game?.rain ? 'rainStop' : 'rain' }));
$('#bSound').addEventListener('click', () => send({ cmd: 'sound', on: !last?.game?.sound }));
$('#bReconnect').addEventListener('click', () => send({ cmd: 'reconnect' }));
$('#bMock').addEventListener('click', () => send({ cmd: 'mock', on: !last?.mock }));
$('#bReset').addEventListener('click', () => { if (confirm('Reset sesi? Semua skor, papan peringkat dan koleksi dihapus.')) send({ cmd: 'reset' }); });
const hour = $('#hour');
hour.addEventListener('input', () => { hourDragging = true; $('#hourV').textContent = clock(+hour.value); });
hour.addEventListener('change', () => { send({ cmd: 'hour', h: +hour.value }); setTimeout(() => { hourDragging = false; }, 1500); });
$('#pFind').addEventListener('input', () => last?.game && renderPlayers(last.game.seated));
setInterval(() => { if (last && ws?.readyState !== 1) $('#ttPill').className = 'pill bad'; }, 2000);
connect();
})();
