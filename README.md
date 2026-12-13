# Monster Pond LIVE

An interactive TikTok LIVE fishing game built with three.js. Viewers play by chatting, tapping likes and sending gifts. The whole pond is played together on your stream in 9:16.

## How to play (what viewers see)

| Viewer action | What happens in the pond |
|---|---|
| **Comment anything** | Joins the game and casts a bobber with their name on it. Comment again to recast. |
| **Tap likes** | Fills the chum meter. When it's full: **Feeding Frenzy** for 25s (bites 2× faster, bigger fish). |
| **Small gift (1–9 coins)** | Bait upgrade (Worm → Lure → Glow) for the next 3 catches. |
| **Mid gift (10–99 coins)** | Golden Rod: best bait and double points for 90s. |
| **Big gift (100+ coins)** | Summons the **Leviathan** boss. |
| **Follow / Share** | Free bait / +50 chum. |

### Fish ladder: minnow to monster
Minnow → Sunfish → Perch → Bass → Pike → Catfish → Golden Koi (rare) → Sturgeon → **Pond Shark** → **Leviathan**

Better bait, frenzies and the Golden Rod push the odds toward bigger fish.

### The two group moments
- **Monster on the line (Pond Shark):** when someone hooks one, the whole chat has 25 seconds to type **REEL** (likes and gifts help too) to fill the bar before the line snaps. Everyone who helps gets a share of the points.
- **Leviathan boss:** wakes every 3rd frenzy or when someone sends a big gift. Comments throw harpoons, likes chip at it, gifts hit hard. Beat it in 75 seconds and everyone who did damage shares 6,000 points. The top damage dealer is the MVP.

The leaderboard, record catch and Fishdex (how many of each fish were caught) update live.

## Run it on your stream

You need Node.js 18 or newer.

```bash
npm install
```

```bash
node server.js your_tiktok_username
```

Then add this page as a browser source in OBS or a link source in TikTok LIVE Studio, at 1080×1920:

```
http://localhost:8787/?stream
```

`?stream` hides the control panel. Leave it off to see the controls; press **H** to toggle them. When the page is served by the bridge it connects automatically and the demo crowd turns off. Add `&goal=300` to change how many likes fill the chum meter (default 500), and `&sound` to turn sound on.

The bridge uses the unofficial [tiktok-live-connector](https://www.npmjs.com/package/tiktok-live-connector) library. You must be live for it to connect. It retries every 15 seconds until you are.

## Testing without going live

Open `index.html` in a browser. A demo crowd plays on its own. Use the side panel to act as a viewer (comment, likes, Rose, Golden Rod, Leviathan). From the browser console you can also run:

```js
MonsterPond.testMonster('you')   // hook a Pond Shark
MonsterPond.testBoss()           // summon the Leviathan
MonsterPond.event({type:'gift', user:'ana', diamonds:30, giftName:'Doughnut'})
```

## Event format

The page accepts JSON over the WebSocket (or `window.postMessage({monsterPond: event})`), so any other bridge can drive it:

```json
{"type":"comment","user":"ana","text":"reel"}
{"type":"like","user":"ana","count":15}
{"type":"gift","user":"ana","diamonds":30,"giftName":"Doughnut"}
{"type":"follow","user":"ana"}
{"type":"share","user":"ana"}
```
