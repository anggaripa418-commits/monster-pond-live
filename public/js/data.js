/* Hồ Câu Cá — game data: rarities, 32 species, gift tiers and translations.
   Plain script: defines globalThis.PondData (browser and Node). */
(function (g) {
  const RARITY = [
    { key: 'common',    color: '#c9d4db', w: 70,  vi: 'Thường',      id: 'Biasa',          en: 'Common' },
    { key: 'uncommon',  color: '#5fe07a', w: 22,  vi: 'Khá hiếm',    id: 'Lumayan langka', en: 'Uncommon' },
    { key: 'rare',      color: '#3fa9ff', w: 6.5, vi: 'Hiếm',        id: 'Langka',         en: 'Rare' },
    { key: 'epic',      color: '#c06bff', w: 1.3, vi: 'Rất hiếm',    id: 'Sangat langka',  en: 'Epic' },
    { key: 'legendary', color: '#ffbf1f', w: .22, vi: 'Huyền thoại', id: 'Legendaris',     en: 'Legendary' },
    { key: 'mythic',    color: '#ff3d6e', w: 0,   vi: 'Thần thoại',  id: 'Mitos',          en: 'Mythic' }
  ];

  // r = rarity index, kg = weight range, size = how big it looks (shadow / jump sprite),
  // time: 'night' only at night, 'day' only by day; boost: { night, rain } multipliers; luck = minimum luck needed
  // art = parameters for fish-art.js
  const S = (id, r, kg, size, names, art, extra = {}) => Object.assign({ id, r, kg, size, names, art }, extra);
  const SPECIES = [
    S('longtong', 0, [.01, .05], .35, ['Cá lòng tong', 'Ikan seluang', 'Rasbora'],
      { h: .26, c1: '#6f8b98', c2: '#d5e3e8', c3: '#f6fafb', fin: '#f2a35c', pattern: 'lateral', pc: '#26343d', tail: 'fork', dorsal: 'low' }),
    S('bong', 0, [.02, .15], .38, ['Cá bống', 'Ikan gobi', 'Goby'],
      { h: .3, c1: '#7d6243', c2: '#bf9f74', c3: '#efe1c4', fin: '#a88a62', pattern: 'spots', pc: '#4a3826', tail: 'round', dorsal: 'double', eye: 1.25 }),
    S('diec', 0, [.1, .8], .45, ['Cá diếc', 'Ikan karas', 'Crucian carp'],
      { h: .46, c1: '#66623a', c2: '#c9b25a', c3: '#f1e6ad', fin: '#b9863c', pattern: 'scales', pc: '#6b5a22', tail: 'fork', dorsal: 'long' }),
    S('ro_dong', 0, [.1, .4], .42, ['Cá rô đồng', 'Ikan betok', 'Climbing perch'],
      { h: .4, c1: '#46553a', c2: '#8e9a5f', c3: '#dcd7a2', fin: '#7c7a48', pattern: 'scales', pc: '#2f3a22', tail: 'round', dorsal: 'spiny', gillspot: 1 }, { boost: { rain: 2 } }),
    S('sac', 0, [.1, .5], .45, ['Cá sặc', 'Ikan sepat', 'Gourami'],
      { h: .52, c1: '#5f6f80', c2: '#a8b9c6', c3: '#e6edf2', fin: '#7f8f9c', pattern: 'bands', pc: '#3c4854', tail: 'round', dorsal: 'low', threads: 1 }),
    S('ro_phi', 0, [.3, 2], .55, ['Cá rô phi', 'Ikan nila', 'Tilapia'],
      { h: .48, c1: '#475a5e', c2: '#97a7a3', c3: '#e0e6dd', fin: '#c8634f', pattern: 'bands', pc: '#33403f', tail: 'square', dorsal: 'spiny' }),
    S('chach', 0, [.05, .3], .45, ['Cá chạch', 'Ikan uceng', 'Loach'],
      { h: .17, c1: '#735a3a', c2: '#b8955e', c3: '#ead9b2', fin: '#9c7c4c', pattern: 'spots', pc: '#4a3820', tail: 'round', dorsal: 'small', whisk: 3 }, { boost: { night: 1.5 } }),
    S('tre', 0, [.3, 3], .6, ['Cá trê', 'Ikan lele', 'Walking catfish'],
      { h: .22, c1: '#3a3732', c2: '#6c6458', c3: '#bdb099', fin: '#4a453e', pattern: 'dots', pc: '#d8d0bf', tail: 'round', dorsal: 'longlow', whisk: 4, flathead: 1 }, { boost: { night: 2 } }),
    S('me', 0, [1, 8], .8, ['Cá mè', 'Ikan mola', 'Silver carp'],
      { h: .4, c1: '#587080', c2: '#c6d3da', c3: '#f3f6f7', fin: '#8a9aa4', pattern: 'scales', pc: '#7d8f9a', tail: 'fork', dorsal: 'low', mouth: 'up', eyeLow: 1 }),
    S('tram_co', 0, [2, 15], .9, ['Cá trắm cỏ', 'Ikan koan', 'Grass carp'],
      { h: .3, c1: '#4b5634', c2: '#a69b62', c3: '#ebe2ba', fin: '#7d7546', pattern: 'scales', pc: '#4b4a22', tail: 'fork', dorsal: 'low' }),

    S('chep', 1, [1, 12], .8, ['Cá chép', 'Ikan mas', 'Common carp'],
      { h: .42, c1: '#7a4a14', c2: '#e09a33', c3: '#f9df98', fin: '#e0602e', pattern: 'scales', pc: '#8a4f12', tail: 'fork', dorsal: 'long', whisk: 2 }),
    S('dieu_hong', 1, [.5, 3], .6, ['Cá điêu hồng', 'Ikan nila merah', 'Red tilapia'],
      { h: .48, c1: '#cf4334', c2: '#f38b6a', c3: '#ffdcc8', fin: '#e8543f', pattern: 'scales', pc: '#b23a2a', tail: 'square', dorsal: 'spiny' }),
    S('loc', 1, [1, 8], .8, ['Cá lóc', 'Ikan gabus', 'Snakehead'],
      { h: .22, c1: '#2c372b', c2: '#5c6c4c', c3: '#d2d6b7', fin: '#3e4a36', pattern: 'chevrons', pc: '#1b2219', tail: 'round', dorsal: 'longlow', teeth: 1, flathead: 1 }, { boost: { rain: 2 } }),
    S('chim_trang', 1, [1, 10], .75, ['Cá chim trắng', 'Ikan bawal', 'Pacu'],
      { h: .64, c1: '#505b66', c2: '#b8c2ca', c3: '#e6553f', fin: '#47515a', pattern: 'none', tail: 'fork', dorsal: 'tall' }),
    S('basa', 1, [2, 15], .9, ['Cá basa', 'Ikan patin', 'Basa catfish'],
      { h: .3, c1: '#495a6a', c2: '#a8b7c3', c3: '#f4f6f8', fin: '#6d7c88', pattern: 'none', tail: 'fork', dorsal: 'shark', whisk: 2 }),
    S('that_lat', 1, [.5, 5], .7, ['Cá thát lát', 'Ikan belida', 'Featherback'],
      { h: .4, c1: '#66757c', c2: '#c4cdd1', c3: '#eff2f3', fin: '#a3b0b5', pattern: 'dots', pc: '#3d4a50', tail: 'none', dorsal: 'small', knife: 1 }),
    S('hoi_van', 1, [1, 7], .75, ['Cá hồi vân', 'Ikan trout pelangi', 'Rainbow trout'],
      { h: .3, c1: '#4b6852', c2: '#cbbca5', c3: '#f4efe5', fin: '#8f8a6a', pattern: 'rainbow', pc: '#1f2620', tail: 'square', dorsal: 'low' }),
    S('mao_tien', 1, [.3, 1.5], .55, ['Cá mao tiên', 'Ikan lepu ayam', 'Lionfish'],
      { h: .4, c1: '#b52f28', c2: '#f4e2d4', c3: '#fff5ec', fin: '#d9483d', pattern: 'stripes', pc: '#a8271f', tail: 'round', dorsal: 'lion', pect: 'fan' }),

    S('cho', 2, [4, 20], 1.1, ['Cá chó', 'Ikan pike', 'Northern pike'],
      { h: .2, c1: '#365229', c2: '#7d9b52', c3: '#e8eac4', fin: '#6e8a44', pattern: 'dots', pc: '#eef0b6', tail: 'fork', dorsal: 'rear', snout: 'duck', teeth: 1 }),
    S('koi', 2, [2, 15], .9, ['Cá chép Koi', 'Ikan koi', 'Koi'],
      { h: .36, c1: '#ffffff', c2: '#ffffff', c3: '#f6f1e8', fin: '#ffd9c7', pattern: 'koi', pc: '#f2561f', tail: 'fan', dorsal: 'long', whisk: 2, finAlpha: .8 }, { time: 'day' }),
    S('lang', 2, [3, 30], 1.1, ['Cá lăng', 'Ikan baung', 'Hemibagrus'],
      { h: .24, c1: '#575b4e', c2: '#9ba18d', c3: '#e4e3d5', fin: '#6f7464', pattern: 'none', tail: 'fork', dorsal: 'tall', whisk: 4, longWhisk: 1, adipose: 1, flathead: 1 }, { boost: { night: 2 } }),
    S('ho', 2, [1, 6], .75, ['Cá hổ', 'Ikan macan', 'Tiger perch'],
      { h: .46, c1: '#b2842a', c2: '#ebc768', c3: '#f8e8b4', fin: '#c99a3a', pattern: 'tiger', pc: '#1c1912', tail: 'round', dorsal: 'spiny' }),
    S('tam', 2, [10, 80], 1.4, ['Cá tầm', 'Ikan sturgeon', 'Sturgeon'],
      { h: .2, c1: '#46515c', c2: '#8a96a0', c3: '#e0e4e7', fin: '#5a6670', pattern: 'scutes', pc: '#f2f4f5', tail: 'shark', dorsal: 'rear', snout: 'point', whisk: 4 }),
    S('rong', 2, [2, 8], .95, ['Cá rồng', 'Ikan arwana', 'Arowana'],
      { h: .28, c1: '#a97f22', c2: '#ead27a', c3: '#fff3c8', fin: '#d9a63c', pattern: 'bigscales', pc: '#a87a1c', tail: 'round', dorsal: 'rear', mouth: 'up', whisk: 2, chin: 1, metal: 1 }),
    S('chinh', 2, [2, 20], 1.2, ['Cá chình', 'Ikan sidat', 'Giant eel'],
      { eel: 1, h: .14, c1: '#463a20', c2: '#8a733f', c3: '#d9cd9b', fin: '#6b5a30', pattern: 'marble', pc: '#2f2612' }, { boost: { night: 2.5, rain: 1.5 } }),

    S('ho_khong_lo', 3, [30, 150], 1.8, ['Cá hô', 'Ikan temoleh', 'Giant barb'],
      { h: .44, c1: '#526069', c2: '#cfd8de', c3: '#f3f5f6', fin: '#e4683a', pattern: 'bigscales', pc: '#7f8d96', tail: 'fork', dorsal: 'tall' }),
    S('tra_dau', 3, [80, 300], 2.1, ['Cá tra dầu', 'Ikan patin raksasa', 'Mekong giant catfish'],
      { h: .3, c1: '#3a4651', c2: '#8b97a2', c3: '#e9ecef', fin: '#55616c', pattern: 'none', tail: 'fork', dorsal: 'shark', eyeLow: 1, eye: .8 }, { boost: { night: 1.8 } }),
    S('sau_hoa_tien', 3, [30, 140], 1.9, ['Cá sấu hỏa tiễn', 'Ikan aligator', 'Alligator gar'],
      { h: .18, c1: '#3a4628', c2: '#8a8a55', c3: '#ddd9b1', fin: '#5e5c34', pattern: 'dots', pc: '#232716', tail: 'round', dorsal: 'rear', snout: 'gar', teeth: 1 }),
    S('duoi', 3, [50, 350], 2.2, ['Cá đuối nước ngọt', 'Ikan pari air tawar', 'Giant freshwater stingray'],
      { ray: 1, c1: '#5f4f3c', c2: '#a38b68', c3: '#d9c7a4', pattern: 'spots', pc: '#efe3c6' }),

    S('chep_hoa_rong', 4, [88, 188], 2.1, ['Cá chép hóa rồng', 'Ikan mas naga', 'Dragon carp'],
      { h: .4, c1: '#b8780a', c2: '#ffd54a', c3: '#fff4b8', fin: '#ff5a24', pattern: 'bigscales', pc: '#c47d08', tail: 'fan', dorsal: 'flame', whisk: 2, longWhisk: 1, glow: '#ffd34d', metal: 1 }, { luck: 2 }),
    S('rong_ma', 4, [20, 60], 1.7, ['Cá rồng ma', 'Ikan arwana hantu', 'Ghost arowana'],
      { h: .28, c1: '#23607e', c2: '#7fe3ff', c3: '#e8fbff', fin: '#9ff3ff', pattern: 'bigscales', pc: '#c4f7ff', tail: 'round', dorsal: 'rear', mouth: 'up', whisk: 2, chin: 1, glow: '#5ff0ff', ghost: 1 }, { time: 'night' }),

    S('thuy_quai', 5, [2000, 9000], 6, ['Thủy quái', 'Monster danau', 'Lake monster'],
      { serpent: 1, c1: '#15302f', c2: '#2f7a66', c3: '#c9e6b0', fin: '#ff4f6d', glow: '#ff4f6d' }, { boss: 1 })
  ];

  // Gift tiers by total coins (diamondCount x repeat). First match from the top wins.
  const GIFTS = [
    { min: 1000, act: 'boss' },
    { min: 200, act: 'rain' },   // fish rain = golden hour for everyone + golden rod for sender
    { min: 30, act: 'rod' },     // golden rod for 3 minutes
    { min: 5, act: 'bait2' },    // big bait: luck +2 for 5 casts
    { min: 1, act: 'bait' }      // bait: luck +1 for 5 casts
  ];

  const T = {
    vi: {
      title: 'HỒ CÂU CÁ', join: 'Comment “{kw}” để xuống hồ', rare: 'Cá hiếm', hearts: 'tim',
      biggest: 'Cá to nhất', total: 'Tổng cân nặng', newSpecies: 'Loài mới: {f} ({n}/{t})',
      caught: '{u} giật được', toBoard: '+{kg} vào bảng xếp hạng', record: 'Kỷ lục mới!',
      joined: '{u} xuống hồ', left: '{u} rời hồ', full: 'Hồ đầy · {n} người đang chờ',
      strike: 'GIẬT!', strikeSub: 'comment ngay', strikeTitle: 'Cá {r} cắn câu của {u}!', escaped: '{f} đã thoát khỏi {u}',
      teamTitle: 'CÁ HUYỀN THOẠI cắn câu {u}!', teamCmd: 'kéo', teamHint: 'Cả hồ comment “{cmd}” để kéo cùng', teamHelp: '{n} người đang kéo',
      teamWin: 'Cả hồ đã kéo được', teamLose: 'Đứt dây! Cá đã thoát', teamShare: 'Người kéo cùng được chia {kg}',
      golden: 'GIỜ VÀNG', goldenSub: 'Cá cắn nhanh gấp đôi · cá hiếm nhiều hơn', goldenBy: '{u} gọi Mưa cá!',
      boss: 'THỦY QUÁI XUẤT HIỆN', bossHint: 'Comment để phóng lao · tim gây sát thương · quà đánh mạnh',
      bossWin: 'Đã hạ Thủy quái!', bossLose: 'Thủy quái đã lặn mất', mvp: 'MVP', bossReward: '{n} cần thủ chia {kg}', bossBy: '{u} triệu hồi Thủy quái',
      bait: '{u} nhận Mồi thơm (may mắn +{n})', rod: '{u} nhận Cần câu vàng · 3 phút', follow: '{u} theo dõi · nhận mồi miễn phí', share: '{u} chia sẻ · +{n} tim',
      rain: 'Trời mưa · cá rô, cá lóc cắn mạnh', night: 'Đêm xuống · cá đêm xuất hiện', dawn: 'Trời sáng',
      seats: 'chỗ', escapedShort: 'Sổng mất!', trophy: 'Cỡ khủng!', waiting: 'đang chờ', you: 'bạn', disconnected: 'Mất kết nối máy chủ',
      dex: 'Bộ sưu tập', caughtN: 'đã câu'
    },
    id: {
      title: 'KOLAM MANCING', join: 'Komen “{kw}” untuk ikut mancing', rare: 'Ikan langka', hearts: 'like',
      biggest: 'Ikan terbesar', total: 'Total berat', newSpecies: 'Spesies baru: {f} ({n}/{t})',
      caught: '{u} dapat', toBoard: '+{kg} ke papan peringkat', record: 'Rekor baru!',
      joined: '{u} ikut mancing', left: '{u} pulang', full: 'Kolam penuh · {n} orang antre',
      strike: 'TARIK!', strikeSub: 'komen sekarang', strikeTitle: 'Ikan {r} makan umpan {u}!', escaped: '{f} lepas dari {u}',
      teamTitle: 'IKAN LEGENDARIS di kail {u}!', teamCmd: 'tarik', teamHint: 'Semua komen “{cmd}” untuk tarik bareng', teamHelp: '{n} orang menarik',
      teamWin: 'Semua berhasil menarik', teamLose: 'Senar putus! Ikan lepas', teamShare: 'Yang bantu tarik dapat {kg}',
      golden: 'JAM EMAS', goldenSub: 'Ikan makan 2× lebih cepat · lebih banyak ikan langka', goldenBy: '{u} memanggil Hujan ikan!',
      boss: 'MONSTER DANAU MUNCUL', bossHint: 'Komen untuk lempar tombak · like memberi damage · gift serangan besar',
      bossWin: 'Monster danau kalah!', bossLose: 'Monster danau menyelam pergi', mvp: 'MVP', bossReward: '{n} pemancing berbagi {kg}', bossBy: '{u} memanggil Monster danau',
      bait: '{u} dapat Umpan wangi (hoki +{n})', rod: '{u} dapat Joran emas · 3 menit', follow: '{u} follow · umpan gratis', share: '{u} share · +{n} like',
      rain: 'Hujan turun · betok & gabus lagi lapar', night: 'Malam tiba · ikan malam muncul', dawn: 'Pagi tiba',
      seats: 'kursi', escapedShort: 'Lepas!', trophy: 'Ukuran monster!', waiting: 'antre', you: 'kamu', disconnected: 'Koneksi server terputus',
      dex: 'Koleksi', caughtN: 'tertangkap'
    },
    en: {
      title: 'FISHING POND', join: 'Comment “{kw}” to join the pond', rare: 'Rare fish', hearts: 'likes',
      biggest: 'Biggest fish', total: 'Total weight', newSpecies: 'New species: {f} ({n}/{t})',
      caught: '{u} caught', toBoard: '+{kg} to the leaderboard', record: 'New record!',
      joined: '{u} joined the pond', left: '{u} went home', full: 'Pond full · {n} waiting',
      strike: 'STRIKE!', strikeSub: 'comment now', strikeTitle: 'A {r} fish hit {u}’s line!', escaped: '{f} got away from {u}',
      teamTitle: 'LEGENDARY FISH on {u}’s line!', teamCmd: 'reel', teamHint: 'Everyone comment “{cmd}” to pull together', teamHelp: '{n} pulling',
      teamWin: 'The whole pond reeled in', teamLose: 'Line snapped! It got away', teamShare: 'Helpers share {kg}',
      golden: 'GOLDEN HOUR', goldenSub: 'Bites 2× faster · more rare fish', goldenBy: '{u} called a Fish rain!',
      boss: 'THE LAKE MONSTER RISES', bossHint: 'Comment to throw harpoons · likes deal damage · gifts hit hard',
      bossWin: 'Lake monster defeated!', bossLose: 'The lake monster dived away', mvp: 'MVP', bossReward: '{n} anglers share {kg}', bossBy: '{u} summoned the Lake monster',
      bait: '{u} got Fragrant bait (luck +{n})', rod: '{u} got the Golden rod · 3 min', follow: '{u} followed · free bait', share: '{u} shared · +{n} likes',
      rain: 'Rain · perch and snakehead are biting', night: 'Night falls · night fish appear', dawn: 'Morning',
      seats: 'seats', escapedShort: 'Got away!', trophy: 'Trophy size!', waiting: 'waiting', you: 'you', disconnected: 'Server connection lost',
      dex: 'Collection', caughtN: 'caught'
    }
  };
  const LOCALE = { vi: 'vi-VN', id: 'id-ID', en: 'en-US' };
  const LANG_IDX = { vi: 0, id: 1, en: 2 };
  const TEAM_WORDS = ['kéo', 'keo', 'tarik', 'reel', 'pull', 'kéoo', 'kéo kéo'];
  const BOSS_WORDS = ['đánh', 'danh', 'serang', 'attack', 'lao', 'tombak'];

  g.PondData = { RARITY, SPECIES, GIFTS, T, LOCALE, LANG_IDX, TEAM_WORDS, BOSS_WORDS };
})(typeof window !== 'undefined' ? window : globalThis);
