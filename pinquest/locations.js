const originalPinLabels=new Map();
// Layer built-in places on existing profiles. Saved map edits, including explicit blanks, win.
function applyLocations(data,rows,info){
 const eligible=[],saved={...info};
 for(const [id,g] of Object.entries(data.locations||{})){
   const v=info[id],row=rows[id];
   if(row&&!originalPinLabels.has(id))originalPinLabels.set(id,row[0]);
   if(!row || (v?.name||originalPinLabels.get(id))!==g.name || v&&Object.hasOwn(v,'lat'))continue;
   eligible.push([id,g]);
 }
 window.applyPinProfiles?.(rows,info);
 for(const [id,g] of eligible){
   const {name,...place}=g;
   info[id]={name,builtin:true,...info[id],...place};
 }
 for(const [id,v] of Object.entries(saved)){
   if(Object.hasOwn(v,'lat'))info[id]={...info[id],...v};
 }
}
