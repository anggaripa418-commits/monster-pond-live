# Kolam Mancing LIVE

An interactive fishing pond for TikTok LIVE, built with three.js. Viewers comment to take a seat on the boardwalk and fish together. There are **200 species**, from neon tetras and guppies to koi, arowanas, giant catfish, twenty legendary fish and the Monster danau. The overlay is 9:16, in Indonesian by default, with English as an option.

![Custom fish illustrations](preview/08-koleksi.png)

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
- **Epic:** the angler sees **TARIK!** and has 60 seconds to comment. If they make it, they land the fish +15% heavier. If not, it's a 45% chance.
- **Legendary** (20 fish, such as Ikan dewa, Ikan api phoenix and Ikan arwana kaisar): the whole chat types **tarik** (or `reel`) to pull together within 60 seconds. The helpers share 30% of the weight.
- **Monster danau (boss):** comments throw harpoons from each angler's rod, likes do damage, and gifts hit hard. It stays for up to 2 minutes and can't be beaten in the first minute, and one gift can take at most 20% of its HP, so everyone gets to play. When it's defeated, everyone shares its weight according to the damage they did.
- **Day and night, and rain:** the in-game clock runs a full day (24 real minutes in production). Night brings catfish, eels and the **Ikan arwana hantu** (night only). Rain makes snakehead and climbing perch bite. Night brings Ikan raja laut and Ikan bulan purnama too, and rain brings Ikan pelangi suci. The **Ikan mas naga**, **Ikan api phoenix** and **Ikan arwana kaisar** only bite with luck 2+ (gift bait).

The angler with the biggest fish is the **Raja Kolam** (Pond King): they wear a gold crown on the boardwalk and their name tag turns gold. The leaderboard switches between **Ikan terbesar** (biggest fish) and **Total berat** (total weight) every 12 seconds. New species, joins and gifts show in the feed. Uncommon or better catches, trophy sizes and records pop up as a catch card. The **Koleksi** counter shows how many of the 200 species the stream has caught.

**On screen**

The overlay is laid out around TikTok LIVE's own UI. TikTok draws the host badge and viewer count over the top ~11% of the video, and the chat, gift and like buttons over the bottom left. All game UI sits in the band between them:

- **Join bar:** "Komen **mancing** untuk ikut", plus seats taken and the in-game clock.
- **Stats strip:** the rare-fish meter (fills toward the boss), the like meter (fills toward Golden Hour) and the **Koleksi** count out of 200.
- **Leaderboard** (left): top 4, flipping between *Terbesar* (biggest fish, with the fish shown) and *Total* every 12 seconds.
- **Right panel**: left empty by default so the stream can show its own gift graphics there (set `giftCard: true` in the config to show the built-in gift list). Strike, team reel and boss boxes appear there while they run.
- **Catch cards and big moments** appear in the middle of the screen, never under the chat. One line of activity (new species, new Raja Kolam) runs under the panels.
- Name tags follow seat order. When one bank fills up, its extra names rotate every five seconds to keep chat clear. The king and active event owners keep their places.

In staging, **Show TikTok UI zones** in the test panel shades the areas TikTok covers, so you can check the layout before going live. The font (Nunito) ships in `public/fonts/`, so the overlay looks the same in OBS without internet.

The pond lives through the day: koi and goldfish cruise at the surface, dragonflies dart by day, fish leap out of the water, mist rises at dawn, fairy lights twinkle on the railing, and paper lanterns float on the water at night.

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

Going live? Follow **[GO-LIVE.md](GO-LIVE.md)**: setup, a rehearsal checklist, stream-day steps and fixes for common problems.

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

### Controller page

Open `http://localhost:8787/control` and enter the PIN. The server prints the PIN when it starts, plus a LAN address so you can run it from a phone on the same Wi-Fi. Set `CONTROL_PIN` in `.env` to keep the same PIN between restarts.

The controller shows:
- the TikTok connection state, viewers, and comments, likes and gifts per minute
- whether the overlay page is open and its FPS
- seated players, with buttons to kick or block a viewer (blocks are saved in `data/banned.json`)

It also has buttons for Golden Hour, the lake monster, rain, time of day, language, sound and session reset. The test section sends a fake comment, likes, follow, share or gifts as "Tes Host", so you can check the overlay before going live.

**Server console commands** (type them while it runs): `golden`, `boss`, `rain`, `reset`, `reconnect`, `lang id|en`, `mock on|off`, `status`. `http://localhost:8787/health` shows status as JSON.

**Check the TikTok event handling** without going live. This feeds real TikTok message formats through the library and checks comments, viewers, likes, gift combos, follows and shares:

```bash
npm run check:tiktok
```

The bridge uses the unofficial [tiktok-live-connector](https://www.npmjs.com/package/tiktok-live-connector) library.

## Galeri ikan and overlay checks

In staging, choose **Buka galeri** to search all 200 species by English name, Indonesian name or ID. Use **Ikan baru** for the 81 additions. The gallery shows time restrictions, minimum luck and weather bonuses. Filter by rarity, then select a fish to force the test viewer’s next bite. Selecting Monster Danau starts the boss event. Press Escape to close the gallery. [Gallery preview](preview/10-galeri.png)

Before the first catch, **Kenali ikan** cycles through the species every eight seconds. Catch cards pause during Strike, Team Reel and boss events.

To check the overlay, install the development dependencies and Playwright Chromium, start staging, then run the following command with the URL printed by the server. The test uses a separate browser context with the WebSocket disabled. It checks the catalogue, event transitions, language switching and mobile layout.

```bash
node scripts/check-overlay.mjs http://localhost:8787/
```

## Fish art

The overlay uses 28 custom PNGs, including all 20 Legendary fish, from `public/assets/fish/custom/`. Legendary fish are registered automatically. To add another custom sprite for a different tier, save a transparent 512×320 image facing right and register its ID in `customFish` in `public/js/game.js`. Missing images fall back to the base sprite, then to FishArt. Regenerating assets leaves the custom folder intact.

Showa koi, platinum koi, redtail, super red arowana, goldfish and oranda have 3D models for swimming and jumping. The lake monster has a separate segmented model.

The base sprites are drawn by `public/js/fish-art.js` from the parameters in `public/js/data.js` (colours, body shape, fins, pattern, whiskers, glow). The PNGs in `public/assets/fish/` are already generated. To change a fish or add one, edit its entry in `data.js` and regenerate:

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
public/            the overlay (index.html, css, js, vendor/three.min.js, assets/fish) and control.html
  js/data.js       species, rarities, gift tiers, translations
  js/fish-art.js   fish drawing generator
  js/game.js       game engine
server/server.js   web server, controller socket, TikTok connection, mock crowd, saved sessions
server/tiktok-events.js  turns TikTok messages into game events (combos, duplicates)
scripts/           build-fish-assets.mjs, check-overlay.mjs, check-tiktok.mjs
```

Other bridges can drive the game. Send JSON to the page's WebSocket at `/ws`, or call `window.HoCauCa.event({...})`:

```json
{"type":"comment","user":"uid","nick":"Dewi","avatar":"https://…","text":"mancing"}
{"type":"like","user":"uid","count":15}
{"type":"gift","user":"uid","diamonds":30,"giftName":"Doughnut"}
```
