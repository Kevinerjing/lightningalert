# Sketch Wings · Watch Lite

[Open Watch Lite](https://www.kevin-apps.com/sketchwings/watch/)

A separate, small browser game for short dogfights. It uses Canvas 2D, system fonts and procedural artwork, with no framework, video, account requirement or external requests. The full Sketch Wings game remains at `/sketchwings/`.

## Play

- Choose Dart (70 HP, speed 68), Falcon (100 HP, speed 55) or Fortress (140 HP, speed 44). Speed is a game-relative value, not an aircraft's real-world speed.
- Press **Take off**. Flight and the machine gun are automatic. Touch flights request fullscreen from this tap when the browser supports it; a denied or unavailable fullscreen API does not interrupt the game.
- In Touch mode, tap an arrow for a small sideways movement or hold it to keep moving. The aircraft stays at its new horizontal position after release while automatic forward flight continues. The camera follows forward travel only, so the aircraft's actual movement is visible instead of being kept at the center.
- A short tap receives at least 0.24 seconds of active movement, even if it happens between slow animation frames. Click-only viewers are supported; compatibility clicks do not duplicate a physical tap. Pause, cancelled gestures and a new flight clear pending movement.
- Tap **Missile** or the arena to fire at the highlighted target. A missile requires a forward lock and has a 4.5-second cooldown.
- Apple Watch and wrist-sized viewports use **Touch** only. The tilt option is hidden and saved tilt preferences migrate to Touch without reading or initializing motion APIs.
- On compatible, larger phone screens, **Try tilt** requests motion access when needed, calibrates a comfortable neutral position and uses small left/right tilts. If the browser supplies no sensor data, the game switches to touch. Mid-flight sensor loss pauses the game before offering touch controls.
- The arena uses an uncluttered sky background. One enemy appears at takeoff, with at most two active enemies. The first reinforcement is no earlier than six seconds; later reinforcement attempts are five seconds apart. Enemy speed is 14–20 units/second, below all three player aircraft, and enemies turn into an outward fly-by before reaching the player.
- Rounds last 45 seconds by default; settings offer 30 or 60 seconds. HP can run out earlier. Every destroyed aircraft scores 100 points.
- The best score is stored locally for each aircraft and round length. It does not update the main game's accounts or leaderboard.
- Pause, backgrounding, switching tabs or a long animation stall freezes the simulation. Resume provides a countdown and recalibrates tilt when that mode is in use.
- Desktop controls: A/D or arrow keys to move, Space for a missile, P/Escape to pause.

## Apple Watch compatibility

This is a small webpage, not an installable watchOS application. The user has confirmed that Touch play works on their physical Watch; their exact model and watchOS version have not been recorded. They also reported that selecting the alternate tilt mode exits the viewer. The Watch path therefore never probes or initializes motion APIs. This avoids the reported trigger; it does not establish the cause of the native viewer exit or promise compatibility with every Watch.

Open the link from Messages or Mail on the Watch to try it. Apple documents a Safari-like website interface there. The boot screen checks JavaScript/module loading, Canvas 2D and animation availability. The Digital Crown is **not** mapped to steering in this web build: use the on-screen arrows.

The page includes Apple's `disabled-adaptations=watch` meta tag to request the actual Watch viewport instead of shrinking a 320-point layout. Layout checks cover 162×160 (with less available height), 162×197, 184×224 and 205×251 pixels, plus phones. A compact HUD and lower player position leave more visible space ahead. A desktop iframe or device emulator cannot validate Watch runtime behavior, thermal performance or actual touch ergonomics. Those still need a real Watch.

Fullscreen is best effort on supported browsers. The Apple Watch website viewer's system address/navigation bar cannot be removed by page code; the game fills the viewport that the viewer makes available. Fullscreen layout applies only when the browser actually grants fullscreen. Phone tilt permission keeps the takeoff gesture and does not compete with a fullscreen request.

Official references:

- [Supporting universal links in your app — watchOS web interface](https://developer.apple.com/documentation/xcode/supporting-universal-links-in-your-app)
- [Read mail on Apple Watch](https://support.apple.com/guide/watch/read-mail-apddca457a4f/watchos)
- [Safari and Web Technologies Group Lab, WWDC26](https://developer.apple.com/videos/play/wwdc2026/8015/)
- [Designing Web Content for watchOS, WWDC18 slides](https://devstreaming-cdn.apple.com/videos/wwdc/2018/239oqke16leldnu3010/239/239_designing_web_content_for_watchos.pdf)
- [Device Orientation and Motion specification](https://www.w3.org/TR/orientation-event/)
- [WebKit fullscreen platform configuration](https://github.com/WebKit/WebKit/blob/main/Source/WTF/wtf/PlatformEnableCocoa.h)
- [The User Activation API — WebKit](https://webkit.org/blog/13862/the-user-activation-api/)

## Development and verification

From the repository root:

```sh
node --test sketchwings/watch/tests/*.test.mjs
node sketchwings/watch/scripts/version.mjs
python3 -m http.server 8000
```

Open `http://localhost:8000/sketchwings/watch/`. Motion permissions generally require a secure context; use the published HTTPS site for phone sensor testing.

`tests/viewport.html` embeds the real page at six fixed viewport sizes for layout checks. Fullscreen is disabled inside the harness so a takeoff cannot escape the selected size; test supported fullscreen with the direct game link. The harness does not emulate watchOS. The game simulation uses a fixed 1/60-second step while rendering is capped at approximately 30 FPS. Entity limits cap enemies at two, projectiles at 64 and effects at 40. No simulation timer or sensor listener is left active in the menu, results or pause screen.

Files:

- `flight-core.js`: deterministic simulation without DOM or browser dependencies.
- `motion-steering.js`: permission, sensor sampling, calibration and tilt filtering.
- `renderer.js`: procedural aircraft, sky, target markers and effects.
- `app.js`: input, view state, pause/resume, scores and render scheduling.
- `boot.js`: simple compatibility and load-error messaging.
- `index.html` / `style.css`: responsive interface and controls.

No native watchOS project is included. A native app would be the next step for reliable Digital Crown and Core Motion integration, with a separate signing and installation process.
