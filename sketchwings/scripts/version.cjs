// Run after the offline build. Unchanged files keep their cache keys.
'use strict';
const {createHash}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..');
function update(name,pattern){
 const file=path.join(base,name),src=fs.readFileSync(file,'utf8');
 const out=src.replace(pattern,(_,prefix,asset)=>{
   const hash=createHash('sha256').update(fs.readFileSync(path.join(base,asset))).digest('hex').slice(0,10);
   return prefix+asset+'?v='+hash+'"'
 });
 if(out!==src)fs.writeFileSync(file,out)
}
update('desktop.js',/(href=")(Sketch-Wings-Desktop\.zip)(?:\?v=[\w-]+)?"/g);
update('index.html',/((?:href|src)=")([\w.-]+\.(?:css|js))(?:\?v=[\w-]+)?"/g);
