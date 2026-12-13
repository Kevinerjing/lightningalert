# Sketch Wings

[Play Sketch Wings](https://www.kevin-apps.com/sketchwings/) · [Multiplayer](https://www.kevin-apps.com/sketchwings/#online) · [Build from scratch](https://www.kevin-apps.com/sketchwings/#build) · [Drawing board](https://www.kevin-apps.com/sketchwings/#draw)

## Play together

Choose **Multiplayer**, enter a nickname, and press **Join match**. Your browser remembers the name. You can use a starter plane or fly your own drawing.

- **Quick match** puts you in a public 5v5 match. The first pilot starts with nine AI pilots. New players replace AI on the team with fewer people. An AI pilot takes over when someone leaves.
- **With friends** lets you enter a room code or choose **New code** and **Copy link**. Anyone with the code can join. Each player still needs to press **Join room**.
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
