# Sketch Wings

[Play Sketch Wings](https://www.kevin-apps.com/sketchwings/) · [Draw the body](https://www.kevin-apps.com/sketchwings/#body) · [Open the full-screen drawing board](https://www.kevin-apps.com/sketchwings/#draw)

Draw a plane from above, preview it in 3D and fly in training or team battles. With Mirror enabled, start on the centerline at the nose and outline one side of the plane down to the tail. Select Nose to redraw just the tip. Choose Body in the full-screen editor to draw the width, back, belly, cockpit and tail fin. You can also sketch the body first on a blank board, then add the wings. A long line down the center section redraws the body directly.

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
