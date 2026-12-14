# Go-live checklist

## Once, before your first LIVE

1. Install Node.js 18 or newer on the streaming PC.
2. Get the project and install it:
   ```bash
   git clone https://github.com/anggaripa418-commits/monster-pond-live.git
   ```
   ```bash
   cd monster-pond-live
   ```
   ```bash
   npm install
   ```
3. Make your settings file:
   ```bash
   cp .env.example .env
   ```
   In `.env`, set:
   - `TIKTOK_USERNAME`: your TikTok handle, without `@`.
   - `CONTROL_PIN`: a PIN only you know, so it stays the same every stream.
   - `SIGN_API_KEY`: optional; add it only if the connection is refused (see Problems).
4. Check the TikTok event handling works on this PC:
   ```bash
   npm run check:tiktok
   ```
   It should end with "All TikTok bridge checks passed".
5. Try the whole thing without TikTok:
   ```bash
   npm run staging
   ```
   Open `http://localhost:8787/` (the game) and `http://localhost:8787/control` (the controller), and play with the buttons. Stop it with Ctrl+C.
6. Add the overlay to OBS or TikTok LIVE Studio:
   - In OBS: Browser source, URL `http://localhost:8787/`, width 1080, height 1920.
   - In OBS, also tick "Control audio via OBS" if you want the game sounds on stream.
   - In LIVE Studio: add a Link source with the same URL.

## Rehearsal LIVE (do this once before the real one)

Go live for 10 to 15 minutes, ideally with a friend watching, and work through this:

1. Start the server: `npm run production`.
2. Check the TikTok status on the controller:
   - **LIVE tersambung**: connected.
   - **Belum live**: you're not live yet. It keeps retrying by itself.
3. Your friend comments `mancing`. They should sit at the pond **with their real name and photo**.
4. Your friend likes and sends a small gift (a Rose). The like bar fills, the gift shows on screen, and the controller counts it.
5. Your friend sends a Rose combo (tap it several times). The controller should count it as one gift worth the right number of coins, not many.
6. Try Blokir on a test account, then Buka blokir.
7. Stop and restart the server. Everyone should still be seated with their scores.

If all of that works, you're ready.

## Each stream

1. Start the stream session in TikTok LIVE Studio / OBS and go live.
2. Start a fresh session:
   ```bash
   npm run reset:production
   ```
   Use plain `npm run production` instead to keep the last session's scores.
3. Look at the server window for two lines:
   - the controller address with the PIN;
   - a `192.168...` address you can open on your phone (same Wi-Fi).
4. On your phone, open the controller and check:
   - the status is **LIVE tersambung**;
   - **Layar game** shows 1;
   - there's no warning line at the top.
5. Tell viewers: comment **mancing** to fish.
6. During the stream, use the controller to:
   - fire Golden Hour or the Monster when chat goes quiet;
   - remove trolls with **Blokir**.
7. When you finish, close the server window (Ctrl+C).

## Problems

| What you see | What to do |
|---|---|
| **Gagal tersambung** with a rate-limit or SIGN_API_KEY message | Get a free key at eulerstream.com, put it in `SIGN_API_KEY` in `.env`, restart the server |
| **Belum live** while you are live | Check the username in `.env`. Wait 30 seconds. Then press **Sambung ulang TikTok** |
| Warning: game screen not open | The OBS/LIVE Studio browser source isn't loaded. Refresh it |
| Phone can't open the controller | Phone and PC must be on the same Wi-Fi. Allow Node.js through the Windows firewall |
| Overlay frozen or blank | Refresh the browser source. Players and scores come back by themselves |

Notes:
- The TikTok connection uses an unofficial library. TikTok can change things at any time, so if the connection stops working after a TikTok update, the library needs updating (it is pinned in `package.json`).
- Viewer names are shown as TikTok sends them. Use **Blokir** for offensive names.
