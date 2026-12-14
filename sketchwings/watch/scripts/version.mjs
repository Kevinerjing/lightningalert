// Fingerprint the leaf modules first, then the app loader and HTML assets.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const base=new URL('../',import.meta.url);
const hash=name=>createHash('sha256').update(readFileSync(new URL(name,base))).digest('hex').slice(0,10);
function update(name,pattern){
  const file=fileURLToPath(new URL(name,base)),before=readFileSync(file,'utf8');
  const after=before.replace(pattern,(_,path,asset)=>`${path}${asset}?v=${hash(asset)}`);
  if(after!==before)writeFileSync(file,after);
}
update('app.js',/(\.\/)(flight-core\.js|motion-steering\.js|renderer\.js)(?:\?v=[\w-]+)?/g);
update('boot.js',/()(app\.js)(?:\?v=[\w-]+)?/g);
update('index.html',/()(style\.css|boot\.js)(?:\?v=[\w-]+)?/g);
