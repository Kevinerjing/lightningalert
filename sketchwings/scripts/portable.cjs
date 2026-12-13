// Run "node scripts/portable.cjs [output.zip]" from the project root.
// Keep the online and offline builds on exactly the same game code.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const dist = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] || path.join(dist, 'Sketch-Wings-Desktop.zip'));
assert.equal(path.extname(output), '.zip', 'Provide an output ZIP file');
const read = file => fs.readFileSync(path.join(dist, file), 'utf8');
const types = {
  png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml',
  ttf: 'font/ttf', woff2: 'font/woff2'
};
const media = Object.create(null);
const variables = new Map();
const raster = /\.(png|webp|jpg)$/i;
function data(file) {
  const type = types[path.extname(file).slice(1)];
  assert(type && /^[\w.-]+$/.test(file), 'Unknown embedded file ' + file);
  return 'data:' + type + ';base64,' + fs.readFileSync(path.join(dist,file)).toString('base64');
}
function share(file) {
  if (!media[file]) media[file] = data(file);
  return file;
}
function script(file) {
  // Embed tiny SVGs directly, including any that occur in HTML literals.
  // Use a shared table for the large panorama and aircraft bitmaps.
  const js = read(file).replace(/(?<!download=)(['"`])(?:\.\/)?([\w.-]+\.svg)\1/g, (_,q,f) => q + data(f) + q)
    .replace(/(?<!download=)(['"`])(?:\.\/)?([\w.-]+\.(?:png|webp|jpg))\1/g,
      (_,q,f) => 'window.swDesktopArt[' + JSON.stringify(share(f)) + ']');
  assert(!/<\/script/i.test(js), 'Unexpected closing script in ' + file);
  new vm.Script(js, { filename:file });
  return '<script>\n' + js + '\n</script>';
}
function style(file) {
  const css = read(file).replace(/url\(\s*(['"]?)(?:\.\/)?([^\s'")]+)\1\s*\)/g, (value,q,f) => {
    if (/^(?:data:|#)/.test(f)) return value;
    if (!raster.test(f)) return 'url("' + data(f) + '")';
    if (!variables.has(f)) variables.set(share(f), '--swArt' + variables.size);
    return 'var(' + variables.get(f) + ')';
  });
  assert(!/<\/style|@import/i.test(css), 'Unexpected style dependency in ' + file);
  return '<style>\n' + css + '\n</style>';
}
// URL fingerprints apply only to hosted files.
let html = read('index.html').replace(/\?v=[a-f0-9]{10}(?=")/g,'')
  .replace('<html lang="en">', '<html lang="en" data-portable>')
  // Keep the lobby button, which opens the hosted game. Offline play has
  // no matchmaking client, network loader, or external script dependencies.
  .replace(/<script src="online(?:-state|-planes)?\.js"><\/script>\s*/g, '')
  .replace(/<link\s+rel="preload"[^>]*>\s*/g, '')
  .replace(/<link\s+rel="stylesheet"\s+href="(?:\.\/)?([\w.-]+\.css)"\s*\/?>/g, (_,f) => style(f))
  .replace(/<link\s+rel="icon"\s+href="(?:\.\/)?([\w.-]+\.svg)"[^>]*>/g,
      (_,f) => '<link rel="icon" href="' + data(f) + '">')
  .replace(/<script\s+src="(?:\.\/)?([\w.-]+\.js)">\s*<\/script>/g, (_,f) => script(f))
  .replace(/\shref="(?:\.\/)?Sketch-Wings-Desktop\.zip(?:\?v=[\w-]+)?"/g, '');
assert(html.includes('data-portable>') && html.includes('<script>'), 'Missing desktop entrypoint');
assert(!/<link\s+rel="(?:stylesheet|preload)"|<script\s+src=/i.test(html), 'Unbundled dependency');
// The CSS variables point to the same images the renderer reads. Data URLs
// also keep the canvases readable in browsers that isolate local files.
const loader = 'window.swDesktopArt=Object.freeze(' + JSON.stringify(media) + ');\n' +
  [...variables].map(([file,key]) => 'document.documentElement.style.setProperty("' + key +
    '", "url("+window.swDesktopArt[' + JSON.stringify(file) + '] +")");').join('\n');
new vm.Script(loader);
html = html.replace('</head>', () => '<script>\n' + loader + '\n</script>\n</head>');

const intro = `SKETCH WINGS   /   Desktop edition

Extract the ZIP first. Open Sketch Wings.html in a recent browser such
as Chrome, Edge, Firefox or Safari. Training and Battle work offline.

Multiplayer opens the online game in a new tab. Enter a nickname and
choose Join match for 5 v 5. AI fills empty places. To play together,
choose With friends and share a room code or invite link. Everyone
should press Join room. Keep the game open during play. The pause
menu shows scores while the match continues.

Choose Draw full screen, then New plane for a blank slate.
Draw one side from nose to tail with Mirror on, or turn it off and
close the outline yourself. Use Nose to draw a new front or try a
sharp, round or flat shape. Apply it, or cancel to keep the old one.
Choose Body to reshape the fuselage or Start blank to draw a new one.
Trace the width in Top, the roof and belly in Side and the cross section
in Front. Add a cockpit or fins, then rotate the preview to check the
shape. Choose Apply. Pick Wings, Tail, Engine or Paint for your next
stroke, or choose Auto for automatic recognition.
Use the wheel to zoom on the board. Hold Space and drag to pan.
Press V for a 3D preview. Drag to rotate the plane and scroll to zoom.
In the editor, press L to train or Enter to join a team battle.
Press K for the Computer menu and G to switch full screen on or off.

In flight
  W / S or up / down     Climb or descend
  A / D or left / right  Turn
  Shift / B              Hold to boost or brake
  M                      Turn mouse steering on or off
  N                      Switch between local map and full map
  Space or left click    Hold to fire
  T or right click       Chase a rival, or mark one during Auto fire
  F                      Toggle Auto fire. You still have to aim.
  C                      Switch between cockpit and outside views
  R                      Hold to look behind you
  P                      Pause or resume

Your browser keeps local progress when it allows storage for local
files. Keep the game in the same place and use the same browser.
Online and offline progress are separate. To take your design to another
computer or browser, export your plane from the Computer menu. Open that
menu in the other copy of the game to import the saved plane.
`;
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sketch-wings-'));
try {
  const files = ['Sketch Wings.html','Start here.txt'];
  fs.writeFileSync(path.join(folder, files[0]), html);
  fs.writeFileSync(path.join(folder, files[1]), intro.replace(/\n/g,'\r\n'));
  for (const file of fs.readdirSync(dist).filter(f => f.endsWith('-license.txt')).sort()) {
    fs.copyFileSync(path.join(dist,file),path.join(folder,file));
    files.push(file);
  }
  // Avoid old entries, machine-specific paths or changing timestamps.
  const stamp = new Date('2026-01-01T00:00:00Z');
  for (const file of files) fs.utimesSync(path.join(folder,file),stamp,stamp);
  const archive = path.join(folder,'game.zip');
  execFileSync('zip', ['-qX',archive,...files], {cwd:folder,env:{...process.env,TZ:'UTC'}});
  execFileSync('unzip',['-tqq',archive]);
  fs.copyFileSync(archive,output);
  console.log('Built ' + path.basename(output) + ' (' + fs.statSync(output).size + ' bytes)');
} finally {
  fs.rmSync(folder,{recursive:true,force:true});
}
