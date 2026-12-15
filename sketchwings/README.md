# Sketch Wings

**Can a flying pizza win a match?** Draw your own plane, preview it in 3D and try it against bots or friends. No download or account required.

[How to draw and fly your plane · Controls and FAQ](https://www.kevin-apps.com/sketchwings/guide/) · [Play solo without chat](https://www.kevin-apps.com/sketchwings/arcade)

[Take the daily challenge](https://www.kevin-apps.com/sketchwings/challenge/?utm_source=github) · [Watch 12 seconds of gameplay](https://www.kevin-apps.com/sketchwings/media/welcome-loop-v1.mp4)


[Play Sketch Wings](https://www.kevin-apps.com/sketchwings/) · [Multiplayer](https://www.kevin-apps.com/sketchwings/#online) · [Build from scratch](https://www.kevin-apps.com/sketchwings/#build) · [Drawing board](https://www.kevin-apps.com/sketchwings/#draw)

## Watch Lite

[Try Watch Lite](https://www.kevin-apps.com/sketchwings/watch/) for a separate 45-second browser dogfight with automatic flight and firing, touch steering and homing missiles. A clear sky, compact HUD and at most two slower enemies leave room to react on small screens. Three aircraft trade HP against speed; settings offer 30, 45 or 60 seconds. Scores stay in the current browser. Touch play has been confirmed on the user's physical Watch. Watch-sized viewers use Touch only after a reported tilt-mode exit; optional tilt remains available on compatible larger phones. Touch takeoff requests fullscreen where supported, but page code cannot hide the Watch viewer's system navigation bar. It is not a native watchOS app and does not map the Digital Crown to steering. See [Watch Lite details](watch/README.md).

The main game's **How to play** menu also links to Watch Lite.

## Welcome screen and trailer

First-time visitors see a 12-second silent preview with **Play now** and **Watch trailer · 44 seconds**. Play is available immediately, even if the video cannot load. Entering the hangar remembers that choice on the same browser; later visits go straight to the game. The **Trailer** button in the hangar opens the full trailer, and [the welcome link](https://www.kevin-apps.com/sketchwings/#welcome) shows the opening screen again.

The silent preview is about 1.18 MB. The 44-second trailer is about 11 MB and loads only after the visitor chooses to watch it. Videos stop and release their sources when closed or when entering the game. Reduced-motion, data-saving and offline settings use the poster until playback is requested. Existing drawing, preview and multiplayer invitation links continue directly to their destinations.

Hosted media lives in `media/` with versioned filenames. The offline desktop edition skips the welcome screen and keeps its trailer button hidden, so it does not need to download video.

## Play together

Choose **Multiplayer**, enter a nickname, and press **Join match**. Your browser remembers the name. You can use a starter plane or fly your own drawing.

- **Quick match** puts you in a public 5v5 match. The first pilot starts with nine AI pilots. New players replace AI on the team with fewer people. An AI pilot takes over when someone leaves.
- **With friends** lets you enter a room code or choose **New code** and **Copy link**. Room IDs are public. Hosts can press **Lock room** during a match to require a separate six-character invite code, or **Unlock** to reopen it. A new host inherits the lock with a fresh code.
- **Browse rooms** lists current matches every five seconds. Join an open match directly or enter the host’s invite code for a locked match. Quick match skips locked games.
- Public lobby chat shows up to 30 messages from the last five minutes. Sign in to send, or mute chat locally. Expired rows are purged on the next send.
- With Kill Cam enabled, the results screen prepares a silent 720×1280 replay of your last personal takedown locally. Tap Instagram and select the app in the device share sheet, or save the file before leaving results. MP4 export depends on browser support. WebM fallback may need conversion.
- Your team is always blue on your screen. The first team to 12 wins, or the higher score wins after three minutes. The pause menu shows names and scores while the match continues.

The first pilot's browser runs the match. Keep that tab active. If the host leaves, the game tries to transfer the match to a remaining pilot. If reconnection fails, you can finish against AI. A network that blocks WebRTC may prevent joining.

Online play loads the bundled [PeerJS](https://peerjs.com/) client on demand and uses its public connection service. Direct connections can reveal your IP address to peers. Use a nickname. The game shares that name, a simplified model of your plane, flight stats and match data. Saved drawings and pilot logs stay in your browser. See [the PeerJS license](vendor/peerjs-license.txt).

## Draw a plane

Choose **Body** to edit an existing fuselage, or **Start blank** for a fresh design. In **Top**, trace one edge from nose to tail with Mirror on, or turn it off to draw both sides. Use **Side** to shape the back and belly and **Front** to draw the cross section. Add a cockpit or fins if you want them. Rotate the 3D preview to check the shape, then choose **Apply**.

Choose **Wings**, **Tail**, **Engine** or **Paint** to decide what each new stroke does. **Auto** recognizes strokes for you. Choose **Nose** to reshape just the tip.

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [localhost:8000/sketchwings/](http://localhost:8000/sketchwings/). The game is static and needs no build step. The desktop ZIP contains a standalone HTML copy for offline play.

## Development

Run these commands from the `sketchwings` directory. The tests use Node.js, `@napi-rs/canvas` and the `unzip` command. The desktop build also uses `zip`.

```sh
npm install --prefix . --no-save --package-lock=false @napi-rs/canvas@0.1.100
node scripts/portable.cjs
node scripts/version.cjs
for suite in tests/*.cjs; do node "$suite" || exit 1; done
```

When the game or its assets change, rebuild `Sketch-Wings-Desktop.zip` so the download stays in sync with the browser version. Then run the version script to refresh browser caches for any changed files. Font licenses are included alongside the fonts and in the archive.

## Pilot accounts and casual global leaderboard

Guest play remains available without signing up. Register with a unique nickname (3–16 ASCII letters, numbers, underscores or hyphens) and a unique password (8–64 characters). Existing passwords up to 128 characters still work. No email is collected. There is no password recovery in this release. Signed-in pilots earn 100 leaderboard points per kill, 50 per assist and 250 per win in Battle, Quick Match and With Friends. Equal totals share a rank. Training and abandoned flights are unranked. Finish between 15 seconds and 10 minutes after the server records the start. Saving requires connectivity. The leaderboard is explicitly casual, client-reported and not cheat-proof. A dedicated authoritative match server is needed before offering competitive prizes or verified ranks.

### Enable on Cloudflare Pages (one-time setup)

1. Create a **new, dedicated** Cloudflare D1 database named `sketchwings-accounts`. Do not use a database containing other applications' accounts.
2. In its SQL console, execute the contents of `sketchwings/accounts-schema.sql`, or from the repository root run `npx wrangler d1 execute sketchwings-accounts --remote --file=sketchwings/accounts-schema.sql` after authenticating Wrangler.
3. In Workers & Pages → lightningalert → Settings → Bindings, add the D1 database as `SKETCHWINGS_DB`. Configure Production (and a separate test database for Preview if needed).
4. In Variables and Secrets add an encrypted secret `SKETCHWINGS_AUTH_PEPPER` with a randomly generated value of at least 32 characters (e.g. `openssl rand -hex 32`). Keep this secret backed up securely; changing it makes existing passwords unusable. Never commit the secret.
5. Redeploy from Git with the root `functions/` directory enabled. The endpoint `/sketchwings/api/me` should return JSON `{"pilot":null}` for a signed-out visitor. Test sign-up, incorrect password, login, completed Quick Match, logout, password change and deletion in the preview environment before allowing public registration. Check the Workers CPU limits for password hashing. The API fails closed with a 503 if its database or secret is missing; the game still works as a guest.

Passwords use salted PBKDF2-HMAC-SHA256 at the Cloudflare 100,000-iteration platform limit with a required independent secret pepper. Sessions use hashed random tokens and Secure, HttpOnly, SameSite=Strict cookies. Authentication endpoints have basic rate limiting. This is an initial implementation, not an independently audited auth service. Consider managed authentication and recovery before public launch. Player names and finished match statistics are public; account deletion removes the online profile, sessions and matches, not local aircraft.
