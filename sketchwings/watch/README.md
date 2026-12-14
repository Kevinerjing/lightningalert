# Sketch Wings · Watch Lite

[Open Watch Lite](https://www.kevin-apps.com/sketchwings/watch/)

A separate, small browser game for short dogfights. It uses Canvas 2D, system fonts and procedural artwork, with no framework, video, account requirement or external requests. The full Sketch Wings game remains at `/sketchwings/`.

## Play

- Choose Dart (70 HP, speed 68), Falcon (100 HP, speed 55) or Fortress (140 HP, speed 44). Speed is a game-relative value, not an aircraft's real-world speed.
- Press **Take off**. Flight and the machine gun are automatic.
- Hold either arrow to turn; release to fly straight along the current heading.
- Tap **Missile** or the arena to fire at the highlighted target. A missile requires a forward lock and has a 4.5-second cooldown.
- **Try tilt** requests motion access when needed, calibrates a comfortable neutral position and uses small left/right tilts. If the browser supplies no sensor data, the game switches to touch. Mid-flight sensor loss pauses the game before offering touch controls.
- Rounds last 45 seconds by default; settings offer 30 or 60 seconds. HP can run out earlier. Every destroyed aircraft scores 100 points.
- The best score is stored locally for each aircraft and round length. It does not update the main game's accounts or leaderboard.
- Pause, backgrounding, switching tabs or a long animation stall freezes the simulation. Resume provides a countdown and recalibrates tilt.
- Desktop controls: A/D or arrow keys to turn, Space for a missile, P/Escape to pause.

## Apple Watch compatibility

This is an **experimental webpage**, not an installable watchOS application and not proof that a particular Watch website viewer supports games. Apple documents a Safari-like website interface in Watch Messages and Mail. Apple also says WebKit and JavaScriptCore run on watchOS, but that does not guarantee that the system's website viewer exposes Canvas animation or motion APIs to an arbitrary page.

Open the link from Messages or Mail on the Watch to try it. The boot screen checks JavaScript/module loading, Canvas 2D and animation availability; a blocked or unsupported viewer displays an explanation instead of promising a playable game. Tilt is only enabled after actual sensor samples arrive. The Digital Crown is **not** mapped to steering in this web build: it normally scrolls a webpage.

The page includes Apple's `disabled-adaptations=watch` meta tag to request the actual Watch viewport instead of shrinking a 320-point layout. Layout checks cover 162×197, 184×224 and 205×251 pixels, plus phones. A desktop iframe or device emulator cannot validate Watch runtime behavior, sensor delivery, thermal performance or actual touch ergonomics. Those need a real Watch.

Official references:

- [Supporting universal links in your app — watchOS web interface](https://developer.apple.com/documentation/xcode/supporting-universal-links-in-your-app)
- [Read mail on Apple Watch](https://support.apple.com/guide/watch/read-mail-apddca457a4f/watchos)
- [Safari and Web Technologies Group Lab, WWDC26](https://developer.apple.com/videos/play/wwdc2026/8015/)
- [Designing Web Content for watchOS, WWDC18 slides](https://devstreaming-cdn.apple.com/videos/wwdc/2018/239oqke16leldnu3010/239/239_designing_web_content_for_watchos.pdf)
- [Device Orientation and Motion specification](https://www.w3.org/TR/orientation-event/)

## Development and verification

From the repository root:

```sh
node --test sketchwings/watch/tests/*.test.mjs
node sketchwings/watch/scripts/version.mjs
python3 -m http.server 8000
```

Open `http://localhost:8000/sketchwings/watch/`. Motion permissions generally require a secure context; use the published HTTPS site for phone sensor testing.

`tests/viewport.html` embeds the real page at five fixed viewport sizes for layout checks. It does not emulate watchOS. The game simulation uses a fixed 1/60-second step while rendering is capped at approximately 30 FPS. Entity limits cap enemies at six, projectiles at 64 and effects at 40. No simulation timer or sensor listener is left active in the menu, results or pause screen.

Files:

- `flight-core.js`: deterministic simulation without DOM or browser dependencies.
- `motion-steering.js`: permission, sensor sampling, calibration and tilt filtering.
- `renderer.js`: procedural aircraft, city, target markers and effects.
- `app.js`: input, view state, pause/resume, scores and render scheduling.
- `boot.js`: simple compatibility and load-error messaging.
- `index.html` / `style.css`: responsive interface and controls.

No native watchOS project is included. A native app would be the next step for reliable Digital Crown and Core Motion integration, with a separate signing and installation process.
