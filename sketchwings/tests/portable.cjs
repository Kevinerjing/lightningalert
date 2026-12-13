// Check the shipped desktop archive directly, including the offline assets.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const dist=path.join(__dirname,'..');
const zip=path.join(dist,'Sketch-Wings-Desktop.zip');
execFileSync('unzip',['-tqq',zip]);
const html=execFileSync('unzip',['-p',zip,'Sketch Wings.html'],{maxBuffer:24*1024*1024}).toString();
const web=fs.readFileSync(path.join(dist,'index.html'),'utf8');
const dependencies=[...web.matchAll(/(?:src|href)="([\w.-]+\.(?:js|css))(?:\?v=[a-f0-9]{10})?"/g)].map(m=>m[1]);
const code=[web,...dependencies.map(f=>fs.readFileSync(path.join(dist,f),'utf8'))].join('\n');
const referenced=fs.readdirSync(dist).filter(file=>/\.(ttf|png|svg|jpg|webp)$/.test(file)&&code.includes(file));
for(const file of referenced)assert(html.includes(fs.readFileSync(path.join(dist,file)).toString('base64')),file+' missing from desktop build');
assert(html.includes('data-portable>')&&html.includes('globalThis.Computer=')&&html.includes('globalThis.PlaneFile='));
assert.doesNotMatch(html,/\b(?:src|href)=["'](?!data:)[^'"]+["']/i);
assert.doesNotMatch(html,/url\(\s*["']?(?:\.\/)?[\w.-]+\.(?:svg|ttf|png|webp|jpg)/i);
assert.doesNotMatch(html,/\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/);
assert.doesNotMatch(html,/Sketch-Wings-Desktop\.zip/);
console.log('Desktop archive passed. All '+referenced.length+' referenced images and fonts are embedded. No external resources.');
