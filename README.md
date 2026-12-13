# Kolam Mancing LIVE

An interactive fishing pond for TikTok LIVE, built with three.js. Viewers comment to take a seat on the boardwalk and fish together. There are **119 species**, from neon tetras and guppies to koi, arowanas, giant catfish, seven legendary fish and the Monster danau. The overlay is 9:16, in Indonesian by default, with English as an option.

![All 119 fish](public/assets/fish/_sheet.png)

## How viewers play

| Viewer does | What happens |
|---|---|
| Comments **mancing** (or `pancing`, `ikut`, `fish`) | Takes a seat on the boardwalk (32 seats, then a queue) and fishes automatically. |
| Taps likes | Their own fish bites sooner. Everyone's likes fill the **heart meter** → **Golden Hour** (bites 2× faster, more rare fish). |
| Rose (1 coin) / 5+ coins | Fragrant bait: luck +1 / +2 for 5 casts, and an instant bite. |
| 30+ coins | **Golden rod** for 3 minutes: best luck, fish 25% heavier. |
| 200+ coins | **Fish rain**: Golden Hour for everyone, plus a golden rod for the sender. |
| 1000+ coins | Summons the **Monster danau** boss. |
| Follow / Share | Free bait / +100 hearts. |

**Rarity and big moments**

- **Common, Uncommon, Rare** fish land automatically. Rare catches fill the **Rare fish** meter. When it's full, the boss appears.
- **Epic:** the angler sees **TARIK!** and has 10 seconds to comment. If they make it, they land the fish +15% heavier. If not, it's a 45% chance.
- **Legendary** (9 fish, such as Ikan dewa, Ikan api phoenix and Ikan arwana kaisar): the whole chat types **tarik** (or `reel`) to pull together. The helpers share 30% of the weight.
- **Monster danau (boss):** comments throw harpoons from each angler's rod, likes do damage, and gifts hit hard. When it's defeated, everyone shares its weight according to the damage they did.
- **Day and night, and rain:** the in-game clock runs a full day (24 real minutes in production). Night brings catfish, eels and the **Ikan arwana hantu** (night only). Rain makes snakehead and climbing perch bite. Night brings Ikan raja laut and Ikan bulan purnama too, and rain brings Ikan pelangi suci. The **Ikan mas naga**, **Ikan api phoenix** and **Ikan arwana kaisar** only bite with luck 2+ (gift bait).

The angler with the biggest fish is the **Raja Kolam** (Pond King): they wear a gold crown on the boardwalk and their name tag turns gold. The leaderboard switches between **Ikan terbesar** (biggest fish) and **Total berat** (total weight) every 12 seconds. New species, joins and gifts show in the feed. Uncommon or better catches, trophy sizes and records pop up as a catch card. The **Koleksi** counter shows how many of the 119 species the stream has caught.

**On screen**

- A red **Komen mancing** button at the top tells new viewers how to join.
- The **Cara main** card (top right) lists the comment, likes and every gift tier with its coin price. Event boxes (strike, team reel, Golden Hour, boss) take its place while they run.
- Name tags sit beside each angler, over the grass, so the anglers stay visible.
- The pond lives through the day: koi and goldfish cruise at the surface, dragonflies dart by day, fish leap out of the water, mist rises at dawn, fairy lights twinkle on the railing, and paper lanterns float on the water at night.

## Two modes

| | **Staging** (testing) | **Production** (your LIVE) |
|---|---|---|
| Start | `npm run staging` | `npm run production -- @yourname` |
| Events | Mock crowd on the server, plus anything you send from the panel | Real TikTok LIVE comments, likes, gifts, follows and shares |
| Screen | Test panel (H hides it), STAGING badge, event log, FPS stats | Clean overlay. A red notice appears only if the server disconnects |
| Timers | Fast: 8-minute day, 600-heart goal, 6 rare fish for the boss | Real: 24-minute day, 3,000 hearts, 20 rare fish |
| Saved data | `data/state-staging.json` | `data/state-production.json` |

Both modes read their settings from `config/staging.json` or `config/production.json`: seats, join keywords, goals, timers, language and sound. Edit a file and restart the server to apply changes.

The staging panel lets you act as a viewer (comment, likes, every gift tier, follow, share). From it you can also:
- force your next fish to any species
- fill or empty the pond
- trigger Golden Hour, the boss or rain
- scrub the time of day, run at up to 8× speed, switch language and reset the session

## Setup

You need Node.js 18 or newer.

```bash
npm install
```

```bash
cp .env.example .env
```

Put your TikTok username in `.env`. Then go live on TikTok and start the server:

```bash
npm run production
```

Add `http://localhost:8787/` as a browser source at **1080×1920** in OBS, or as a link source in TikTok LIVE Studio. The server prints connection status. It retries until you're live and reconnects if TikTok drops.

The session (leaderboard, collection, who is seated) is saved every few seconds. If you refresh the overlay or restart the server mid-LIVE, everyone stays where they were. To start fresh for a new stream:

```bash
npm run reset:production
```

**Server console commands** (type them while it runs): `golden`, `boss`, `rain`, `reset`, `lang id|en`, `mock on|off`, `status`. `http://localhost:8787/health` shows status as JSON.

The bridge uses the unofficial [tiktok-live-connector](https://www.npmjs.com/package/tiktok-live-connector) library.

## Fish art

All fish are drawn by `public/js/fish-art.js` from the parameters in `public/js/data.js` (colours, body shape, fins, pattern, whiskers, glow). The PNGs in `public/assets/fish/` are already generated. To change a fish or add one, edit its entry in `data.js` and regenerate:

```bash
npx playwright install chromium
```

```bash
npm run assets
```

This writes `<id>.png` (512×320, transparent), `<id>.svg` and `_sheet.png`, the preview of all fish.

## Project layout

```
config/            staging.json, production.json
public/            the overlay (index.html, css, js, vendor/three.min.js, assets/fish)
  js/data.js       species, rarities, gift tiers, translations
  js/fish-art.js   fish drawing generator
  js/game.js       game engine
server/server.js   web server, TikTok bridge, mock crowd, saved sessions
scripts/           build-fish-assets.mjs
```

Other bridges can drive the game. Send JSON to the page's WebSocket at `/ws`, or call `window.HoCauCa.event({...})`:

```json
{"type":"comment","user":"uid","nick":"Dewi","avatar":"https://…","text":"mancing"}
{"type":"like","user":"uid","count":15}
{"type":"gift","user":"uid","diamonds":30,"giftName":"Doughnut"}
```
