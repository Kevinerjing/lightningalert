// Coordinates are public catalogue data. The passport never uses a player's city or device location.
const Passport=(()=>{
 const nations={
 ...{"Fiji":["FJ",177.975427,-17.826099,"Oceania"],"United Republic of Tanzania":["TZ",34.959183,-6.051866,"Africa"],"Western Sahara":["EH",-12.630304,23.967592,"Africa"],"Canada":["CA",-101.9107,60.324287,"North America"],"United States of America":["US",-97.482602,39.538479,"North America"],"Kazakhstan":["KZ",68.685548,49.054149,"Asia"],"Uzbekistan":["UZ",64.005429,41.693603,"Asia"],"Papua New Guinea":["PG",143.910216,-5.695285,"Oceania"],"Indonesia":["ID",101.892949,-0.954404,"Asia"],"Argentina":["AR",-64.173331,-33.501159,"South America"],"Chile":["CL",-72.318871,-38.151771,"South America"],"Democratic Republic of the Congo":["CD",23.458829,-1.858167,"Africa"],"Somalia":["SO",45.19238,3.568925,"Africa"],"Kenya":["KE",37.907632,0.549043,"Africa"],"Sudan":["SD",29.260657,16.330746,"Africa"],"Chad":["TD",18.645041,15.142959,"Africa"],"Haiti":["HT",-72.224051,19.263784,"North America"],"Dominican Republic":["DO",-70.653998,19.104137,"North America"],"Russia":["RU",44.686469,58.249357,"Europe"],"The Bahamas":["BS",-77.146688,26.401789,"North America"],"Falkland Islands":["FK",-58.738602,-51.608913,"South America"],"Greenland":["GL",-39.335251,74.319387,"North America"],"French Southern and Antarctic Lands":["TF",69.122136,-49.303721,"Seven seas (open ocean)"],"East Timor":["TL",125.854679,-8.803705,"Asia"],"South Africa":["ZA",23.665734,-29.708776,"Africa"],"Lesotho":["LS",28.246639,-29.480158,"Africa"],"Mexico":["MX",-102.289448,23.919988,"North America"],"Uruguay":["UY",-55.966942,-32.961127,"South America"],"Brazil":["BR",-49.55945,-12.098687,"South America"],"Bolivia":["BO",-64.593433,-16.666015,"South America"],"Peru":["PE",-72.90016,-12.976679,"South America"],"Colombia":["CO",-73.174347,3.373111,"South America"],"Panama":["PA",-80.352106,8.72198,"North America"],"Costa Rica":["CR",-84.077922,10.0651,"North America"],"Nicaragua":["NI",-85.069347,12.670697,"North America"],"Honduras":["HN",-86.887604,14.794801,"North America"],"El Salvador":["SV",-88.890124,13.685371,"North America"],"Guatemala":["GT",-90.497134,14.982133,"North America"],"Belize":["BZ",-88.712962,17.202068,"North America"],"Venezuela":["VE",-64.599381,7.182476,"South America"],"Guyana":["GY",-58.942643,5.124317,"South America"],"Suriname":["SR",-55.91094,4.143987,"South America"],"Ecuador":["EC",-78.188375,-1.259076,"South America"],"Puerto Rico":["PR",-66.481065,18.234668,"North America"],"Jamaica":["JM",-77.318767,18.137124,"North America"],"Cuba":["CU",-77.975855,21.334024,"North America"],"Zimbabwe":["ZW",29.925444,-18.91164,"Africa"],"Botswana":["BW",24.179216,-22.102634,"Africa"],"Namibia":["NA",17.108166,-20.575298,"Africa"],"Senegal":["SN",-14.778586,15.138125,"Africa"],"Mali":["ML",-2.038455,18.692713,"Africa"],"Mauritania":["MR",-9.740299,19.587062,"Africa"],"Benin":["BJ",2.352018,10.324775,"Africa"],"Niger":["NE",9.504356,17.446195,"Africa"],"Nigeria":["NG",7.50322,9.439799,"Africa"],"Cameroon":["CM",12.473488,4.585041,"Africa"],"Togo":["TG",1.058113,8.80722,"Africa"],"Ghana":["GH",-1.036941,7.717639,"Africa"],"Ivory Coast":["CI",-5.568618,7.49139,"Africa"],"Guinea":["GN",-10.016402,10.618516,"Africa"],"Guinea-Bissau":["GW",-14.52413,12.163712,"Africa"],"Liberia":["LR",-9.460379,6.447177,"Africa"],"Sierra Leone":["SL",-11.763677,8.617449,"Africa"],"Burkina Faso":["BF",-1.36388,12.673048,"Africa"],"Central African Republic":["CF",20.906897,6.989681,"Africa"],"Republic of the Congo":["CG",15.9005,0.142331,"Africa"],"Gabon":["GA",11.835939,-0.437739,"Africa"],"Equatorial Guinea":["GQ",8.9902,2.333,"Africa"],"Zambia":["ZM",26.395298,-14.660804,"Africa"],"Malawi":["MW",33.608082,-13.386737,"Africa"],"Mozambique":["MZ",37.83789,-13.94323,"Africa"],"eSwatini":["SZ",31.467264,-26.533676,"Africa"],"Angola":["AO",17.984249,-12.182762,"Africa"],"Burundi":["BI",29.917086,-3.332836,"Africa"],"Israel":["IL",34.847915,30.911148,"Asia"],"Lebanon":["LB",35.992892,34.133368,"Asia"],"Madagascar":["MG",46.704241,-18.628288,"Africa"],"Palestine":["PS",35.291341,32.047431,"Asia"],"Gambia":["GM",-14.998318,13.641721,"Africa"],"Tunisia":["TN",9.007881,33.687263,"Africa"],"Algeria":["DZ",2.808241,27.397406,"Africa"],"Jordan":["JO",36.375991,30.805025,"Asia"],"United Arab Emirates":["AE",54.547256,23.466285,"Asia"],"Qatar":["QA",51.143509,25.237383,"Asia"],"Kuwait":["KW",47.313999,29.413628,"Asia"],"Iraq":["IQ",43.26181,33.09403,"Asia"],"Oman":["OM",57.336553,22.120427,"Asia"],"Vanuatu":["VU",166.908762,-15.37153,"Oceania"],"Cambodia":["KH",104.50487,12.647584,"Asia"],"Thailand":["TH",101.073198,15.45974,"Asia"],"Laos":["LA",102.533912,19.431821,"Asia"],"Myanmar":["MM",95.804497,21.573855,"Asia"],"Vietnam":["VN",105.387292,21.715416,"Asia"],"North Korea":["KP",126.444516,39.885252,"Asia"],"South Korea":["KR",128.129504,36.384924,"Asia"],"Mongolia":["MN",104.150405,45.997488,"Asia"],"India":["IN",79.358105,22.686852,"Asia"],"Bangladesh":["BD",89.684963,24.214956,"Asia"],"Bhutan":["BT",90.040294,27.536685,"Asia"],"Nepal":["NP",83.639914,28.297925,"Asia"],"Pakistan":["PK",68.545632,29.328389,"Asia"],"Afghanistan":["AF",66.496586,34.164262,"Asia"],"Tajikistan":["TJ",72.587276,38.199835,"Asia"],"Kyrgyzstan":["KG",74.532637,41.66854,"Asia"],"Turkmenistan":["TM",58.676647,39.855246,"Asia"],"Iran":["IR",54.931495,32.166225,"Asia"],"Syria":["SY",38.277783,35.006636,"Asia"],"Armenia":["AM",44.800564,40.459077,"Asia"],"Sweden":["SE",19.01705,65.85918,"Europe"],"Belarus":["BY",28.417701,53.821888,"Europe"],"Ukraine":["UA",32.140865,49.724739,"Europe"],"Poland":["PL",19.490468,51.990316,"Europe"],"Austria":["AT",14.130515,47.518859,"Europe"],"Hungary":["HU",19.447867,47.086841,"Europe"],"Moldova":["MD",28.487904,47.434999,"Europe"],"Romania":["RO",24.972624,45.733237,"Europe"],"Lithuania":["LT",24.089932,55.103703,"Europe"],"Latvia":["LV",25.458723,57.066872,"Europe"],"Estonia":["EE",25.867126,58.724865,"Europe"],"Germany":["DE",9.678348,50.961733,"Europe"],"Bulgaria":["BG",25.15709,42.508785,"Europe"],"Greece":["GR",21.72568,39.492763,"Europe"],"Turkey":["TR",34.508268,39.345388,"Asia"],"Albania":["AL",20.11384,40.654855,"Europe"],"Croatia":["HR",16.37241,45.805799,"Europe"],"Switzerland":["CH",7.463965,46.719114,"Europe"],"Luxembourg":["LU",6.07762,49.733732,"Europe"],"Belgium":["BE",4.800448,50.785392,"Europe"],"Netherlands":["NL",5.61144,52.422211,"Europe"],"Portugal":["PT",-8.271754,39.606675,"Europe"],"Spain":["ES",-3.464718,40.090953,"Europe"],"Ireland":["IE",-7.798588,53.078726,"Europe"],"New Caledonia":["NC",165.084004,-21.064697,"Oceania"],"Solomon Islands":["SB",159.170468,-8.029548,"Oceania"],"New Zealand":["NZ",172.787,-39.759,"Oceania"],"Australia":["AU",134.04972,-24.129522,"Oceania"],"Sri Lanka":["LK",80.704823,7.581097,"Asia"],"China":["CN",106.337289,32.498178,"Asia"],"Italy":["IT",11.076907,44.732482,"Europe"],"Denmark":["DK",9.018163,55.966965,"Europe"],"United Kingdom":["GB",-2.116346,54.402739,"Europe"],"Iceland":["IS",-18.673711,64.779286,"Europe"],"Azerbaijan":["AZ",47.210994,40.402387,"Asia"],"Georgia":["GE",43.735724,41.870087,"Asia"],"Philippines":["PH",122.465,11.198,"Asia"],"Malaysia":["MY",113.83708,2.528667,"Asia"],"Brunei":["BN",114.551943,4.448298,"Asia"],"Slovenia":["SI",14.915312,46.06076,"Europe"],"Finland":["FI",27.276449,63.252361,"Europe"],"Slovakia":["SK",19.049868,48.734044,"Europe"],"Czechia":["CZ",15.377555,49.882364,"Europe"],"Eritrea":["ER",38.285566,15.787401,"Africa"],"Japan":["JP",138.44217,36.142538,"Asia"],"Paraguay":["PY",-60.146394,-21.674509,"South America"],"Yemen":["YE",45.874383,15.328226,"Asia"],"Saudi Arabia":["SA",44.6996,23.806908,"Asia"],"Antarctica":["AQ",35.885455,-79.843222,"Antarctica"],"Cyprus":["CY",33.084182,34.913329,"Asia"],"Morocco":["MA",-7.187296,31.650723,"Africa"],"Egypt":["EG",29.445837,26.186173,"Africa"],"Libya":["LY",18.011015,26.638944,"Africa"],"Ethiopia":["ET",39.0886,8.032795,"Africa"],"Djibouti":["DJ",42.498825,11.976343,"Africa"],"Uganda":["UG",32.948555,1.972589,"Africa"],"Rwanda":["RW",30.103894,-1.897196,"Africa"],"Bosnia and Herzegovina":["BA",18.06841,44.091051,"Europe"],"North Macedonia":["MK",21.555839,41.558223,"Europe"],"Republic of Serbia":["RS",20.787989,44.189919,"Europe"],"Montenegro":["ME",19.143727,42.803101,"Europe"],"Trinidad and Tobago":["TT",-60.9184,10.9989,"North America"],"South Sudan":["SS",30.390151,7.230477,"Africa"]},
 France:['FR',2,47,'Europe'], Norway:['NO',10,62,'Europe'],
 Canada:['CA',-105,57,'North America'],'United States':['US',-99,38,'North America'],
 Austria:['AT',14,47.5,'Europe'],Kazakhstan:['KZ',67,48,'Asia'],China:['CN',104,35,'Asia'],
 'Hong Kong':['HK',114.17,22.32,'Asia'],Thailand:['TH',101,15,'Asia'],Japan:['JP',138,37,'Asia'],'South Korea':['KR',128,36,'Asia']
 };
 const distinct=(a,k)=>[...new Set(a.map(v=>v[k]).filter(Boolean))];
 const flag=k=>`<img class="ppFlag" src="./flags/${k.toLowerCase()}.svg" width="20" height="15" alt="${k}" draggable="false">`;
 let active=false,all=false,peer=null,focus=null,timer,observer,view=null,account;
 const reset=()=>{active=all=false;peer=focus=view=null;observer?.disconnect()};
 function records(){
   return Object.keys(catalog).map(Number).flatMap(i=>{
     const p=pinDetails[i]||{country:catalog[i][2]};
     const country=({USA:'United States',US:'United States',UK:'United Kingdom'})[p.country]||p.country;
     const n=Object.hasOwn(nations,country)&&nations[country];
     if(!n)return [];
     const [code,x,y,continent]=n,region=p.region?code+'-'+p.region:'',center=window.pqAtlas?.centers[region];
     const exact=!!(p.lat&&p.lng&&p.city);
     return [{i,code,continent,region,country,area:center?.[0]||p.region,
        city:exact?p.city.split(',')[0]:'',key:exact?[code,p.region,p.city.split(',')[0]].join('/'):'',
        x:exact?+p.lng:center?.[1]??x,y:exact?+p.lat:center?.[2]??y,own:peer?!!peer.bag[i]:!!count(i)}];
   });
 }
 function tabs(){return `<div class=ppTabs><button aria-pressed="${!active}" onclick="go(0)">Pins</button><button aria-pressed="${active}" onclick="Passport.open()">World Map</button></div>`}
 function open(i=null,friend=false){
   if(modal.open)modal.close();
   reset();account=user().account;active=true;focus=i;
   if(friend)peer=club?.friends.find(f=>f.id===selectedPeer)||null;
   all=i!==null&&!count(i);go(0,'passport');
 }
 function land(rows,regions=false){
   const codes=new Set(rows.map(r=>r.code)),areas=new Set(rows.map(r=>r.region));
   return Object.entries(window.pqAtlas?.paths||{}).map(([k,d])=>{
     const local=k.includes('-');
     if(local&&!regions)return '';
     const lit=local?areas.has(k):codes.has(k);
     return `<path data-zone="${k}" fill="${lit?'#67c8f3':local&&codes.has(k.slice(0,2))?'#bde8fa':'#e1e9ef'}" d="${d}"/>`
   }).join('');
 }
 function mini(rows,target){
   const dest=target||rows[0],x=dest?.x||0,y=-(dest?.y||0);
   const box=target?[x-24,y-11,48,22]:[-180,-84,360,168];
   const pts=new Set();
   return `<svg class=ppMini viewBox="${box.join(' ')}" aria-hidden=true><g stroke="white" stroke-width="${target?.12:.6}">${land(rows)}</g>
    ${rows.map(r=>{const key=r.x+','+r.y;if(pts.has(key))return '';pts.add(key);return `<circle cx="${r.x}" cy="${-r.y}" r="${target?.75:3}" fill="#09548c"/>`}).join('')}
    ${target?`<circle class=ppPulse cx="${x}" cy="${y}" r="1.5" fill="#ffc545" stroke="#674700" stroke-width=".25"/>`:''}</svg>`;
 }
 const cityCount=rows=>distinct(rows,'key').length;
 function preview(i=null,p=null){
   let a=records().filter(r=>i!=null?r.i===i:p?p.bag[r.i]:count(r.i));
   if(i!=null&&!a.length)return '';
   const row=a[0],codes=distinct(a,'code');
   return `<button class=ppPreview onclick="Passport.open(${i},${!!p})">${mini(a,i!=null?row:null)}<span><b>${i!=null?esc([row.city,row.area,row.country].filter(Boolean).join(' · ')):'Hockey Passport'}</b>
   ${i==null?`<br>${codes.map(flag).join(' ')} · ${counted(cityCount(a),'city','cities')}`:''}<br>View map →</span></button>`;
 }
 function challenges(a){
   const regions=distinct(a,'region');
   const goals=[['True North · Canadian provinces',regions.filter(k=>/^CA-(ON|QC|BC|AB|MB|NB|NS|PE|NL|SK)$/.test(k)).length,10],
    ['Road Trip · US states',regions.filter(k=>k.startsWith('US-')&&k!=='US-DC'&&pqAtlas.centers[k]).length,50],
    ['International · countries / regions',distinct(a,'code').length,10],['Across the Ocean · Europe',+a.some(r=>r.continent==='Europe'),1],
    ['Ottawa Explorer · pins',a.filter(r=>r.city==='Ottawa').length,10],['Global Legend · continents',distinct(a,'continent').length,6]];
   const rad=Math.PI/180,dist=r=>12742*Math.asin(Math.hypot(Math.sin((r.y-45.42)*rad/2),Math.cos(45.42*rad)**.5*Math.cos(r.y*rad)**.5*Math.sin((r.x+75.7)*rad/2)));
   const far=a.filter(r=>r.key).sort((l,r)=>dist(r)-dist(l))[0];
   return `<h2>Map challenges</h2>${goals.map(([t,n,m])=>`<div class=ppGoal>${t}<b>${n>=m?'✓ ':''}${Math.min(n,m)} / ${m}</b><progress value="${n}" max="${m}"></progress></div>`).join('')}
   ${far&&dist(far)>1?`<button class=ppFar onclick="detail(${far.i})">Farthest mapped pin · ${esc(far.city)}<br>≈ ${Math.round(dist(far)).toLocaleString()} km from Ottawa →</button>`:''}`;
 }
 function render(){
   if(account!==user().account){reset();return collection()}
   observer?.disconnect();
   const rows=records(),owned=rows.filter(r=>r.own),list=all?rows:owned,codes=distinct(list,'code');
   main.innerHTML=tabs()+`<div id=pp><small>HOCKEY PASSPORT</small><h1>${peer?esc(peer.name)+'’s map':'World Map'}</h1>
   ${peer?'':`<div class=ppTabs><button aria-pressed="${!all}" id=mine>My Pins</button><button aria-pressed="${all}" id=explore>Explore All</button></div>`}
   <div class=ppStats><span><b>${list.length}</b> ${list.length===1?'pin':'pins'}</span><span><b>${codes.length}</b> ${codes.length===1?'country / region':'countries / regions'}</span><span><b>${cityCount(list)}</b> ${cityCount(list)===1?'city':'cities'}</span></div>
   <div id=ppMap><svg id=ppWorld aria-label="Map of hockey pins"><g>${land(owned,true)}</g></svg><div id=ppMarks></div>
   <div id=ppTools><button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="World view">◎</button><button aria-label="Full screen">⛶</button></div>
   <span class=ppCredit>Natural Earth</span></div>
   <p id=ppHint>${list.length?'Tap a marker or choose a country. Pinch to zoom.':'Scan a pin to light up the map, or explore the catalogue.'}</p>
   <div id=ppCountries></div><div id=ppList></div>
   <p>Only known locations are shown. Dots use approximate city centres. Region and country totals include pins without a city.</p>
   ${all?'<p>Blue · collected　 Grey · missing　 Purple · wishlist　 Gold · rare finds</p>':''}
   ${challenges(owned)}</div>`;
   if(!peer)for(const [id,on] of [['mine',false],['explore',true]])$('#'+id).onclick=()=>{all=on;focus=view=null;render()};
   const box=$('#ppMap'),svg=$('#ppWorld'),marks=$('#ppMarks'),panel=$('#ppList');
   let selectedCode='';
   const v=view??={x:0,y:16,z:1};
   const scale=()=>Math.min(box.clientWidth/365,box.clientHeight/194)*v.z;
   function select(group,title){
     panel.innerHTML=`<h2>${esc(title)} · ${group.length}</h2>`;
     const towns=[...new Set(group.map(r=>r.city).filter(Boolean))].sort();
     if(towns.length>1){
       const sel=document.createElement('select');sel.setAttribute('aria-label','Filter by city');
       sel.add(new Option('All locations',''));towns.forEach(c=>sel.add(new Option(c,c)));panel.append(sel);
       sel.onchange=()=>cards(sel.value?group.filter(r=>r.city===sel.value):group);
     }
     const div=document.createElement('div');panel.append(div);
     function cards(a){
       div.innerHTML='<div class="grid">'+a.map(r=>`<button class="card ${r.own?'':'ppLocked'}" onclick="(window.showPinStory||detail)(${r.i})">${badge(r.i)}<span>${user().w.includes(r.i)?'♥ ':''}${esc(catalog[r.i][0])}</span></button>`).join('')+'</div>';
     }
     cards(group);
   }
   function jump(a,title,z){
      select(a,title);
      const xs=a.map(r=>r.x),ys=a.map(r=>r.y);
      const bounds=b=>[Math.min(...b),Math.max(...b)], [w,e]=bounds(xs),[s,n]=bounds(ys);
      v.x=(w+e)/2;v.y=(n+s)/2;v.z=z||Math.min(58,270/Math.max(1,e-w),200/Math.max(1,n-s));draw();
   }
   const choose=code=>{
     selectedCode=code;
     const group=list.filter(r=>r.code===code);
     jump(group,group[0].country);
     if(code==='CA'||code==='US'){
       v.x=code==='CA'?-99:-97;v.y=code==='CA'?55:38;v.z=code==='CA'?3.6:4.6;draw();
     }
   };
   for(const code of codes){
     const a=list.filter(r=>r.code===code),b=document.createElement('button');b.innerHTML=flag(code);b.append(' '+a[0].country+' · '+a.length);
     b.onclick=()=>choose(code);$('#ppCountries').append(b);
   }
   // Reserve a lane for the controls. Assign each country its own measured slot.
   function spread(items,w,h){
     if(!items.length || !w || !h)return;
     const mapRect=box.getBoundingClientRect();
     const bottom=$('#ppTools').getBoundingClientRect().top-mapRect.top-6;
     const cellW=Math.max(...items.map(m=>m.button.offsetWidth))+8;
     const cellH=Math.max(...items.map(m=>m.button.offsetHeight))+8;
     const cols=Math.max(1,Math.floor((w-4)/cellW));
     const required=Math.ceil(items.length/cols);
     if(!box.classList.contains('expanded') && required*cellH+4>bottom){
       box.style.minHeight=Math.ceil(required*cellH+4+h-bottom+2)+'px';
       return;
     }
     const rows=Math.max(required,Math.floor((bottom-4)/cellH));
     const dx=(w-4)/cols,dy=(bottom-4)/rows;
     const slots=Array.from({length:rows*cols},(_,i)=>({
       x:2+(i%cols+.5)*dx,y:2+(Math.floor(i/cols)+.5)*dy
     }));
     // Keep geographic anchors visible even when neighbouring labels are large.
     for(const q of slots){
       q.cover=items.reduce((n,m)=>n+(Math.abs(q.x-m.l)<cellW/2 && Math.abs(q.y-m.t)<cellH/2 ? 5500 : 0),0);
     }
     const cost=(m,q)=>(q.x-m.l)**2+(q.y-m.t)**2+q.cover;
     // Give the least flexible anchors first choice, then swap to shorten leaders.
     const order=items.slice().sort((a,b)=>b.l-a.l);
     for(const m of order){
       const best=slots.reduce((a,b)=>cost(m,a)<cost(m,b)?a:b);
       m.slot=best;slots.splice(slots.indexOf(best),1);
     }
     for(let pass=0;pass<items.length;pass++){
       let changed=false;
       for(const a of order){
         if(!a.slot)continue;
         for(let j=0;j<slots.length;j++){
           if(cost(a,slots[j])+.1<cost(a,a.slot)){
             [a.slot,slots[j]]=[slots[j],a.slot];changed=true;
           }
         }
       }
       for(const a of order)for(const b of order){
         if(a.slot && b.slot && cost(a,b.slot)+cost(b,a.slot)+.1<cost(a,a.slot)+cost(b,b.slot)){
           [a.slot,b.slot]=[b.slot,a.slot];changed=true;
         }
       }
       if(!changed)break;
     }
     const lines=[];
     for(const m of items){
       if(!m.slot)continue;
       const {x,y}=m.slot;
       m.button.style.left=x+'px';m.button.style.top=y+'px';
       if(Math.abs(x-m.l)>m.button.offsetWidth/2 || Math.abs(y-m.t)>m.button.offsetHeight/2){
         lines.push(`<path d="M${m.l} ${m.t}L${x} ${y}"/><circle cx="${m.l}" cy="${m.t}" r="2.6"/>`);
       }
     }
     marks.insertAdjacentHTML('afterbegin',`<svg class="ppLeaders" aria-hidden="true">${lines.join('')}</svg>`);
   }
   function draw(){
     v.x=Math.max(-180,Math.min(180,v.x));v.y=Math.max(-82,Math.min(82,v.y));
     const s=scale(),w=box.clientWidth,h=box.clientHeight;
     svg.firstElementChild.setAttribute('transform',`translate(${w/2-v.x*s} ${h/2+v.y*s}) scale(${s})`);
     svg.classList.toggle('local',v.z>=3);
     const clusters=[];
     for(const r of list){
       if(selectedCode&&v.z>=3&&r.code!==selectedCode)continue;
       const n=nations[r.country],center=pqAtlas.centers[r.region];
       const [x,y]=v.z<3?n.slice(1,3):v.z<9&&center?center.slice(1):[r.x,r.y];
       const l=(x-v.x)*s+w/2+(v.z>=3&&v.z<9&&r.region==='CA-QC'?10:0),t=(v.y-y)*s+h/2;
       if(l<-20||t<-20||l>w+20||t>h+20)continue;
       const hit=clusters.find(a=>v.z<3?a.rows[0].code===r.code:Math.hypot(l-a.l,t-a.t)<39);
       if(hit)hit.rows.push(r);else clusters.push({l,t,rows:[r]});
     }
     marks.replaceChildren();
     for(const cluster of clusters){
       const {l,t,rows:a}=cluster;
       const r=a[0],b=document.createElement('button'),one=a.length===1,city=v.z>=9&&r.city&&a.every(u=>u.key===r.key),same=a.every(u=>u.code===r.code);
       const name=city?r.city:!same?'Multiple countries':v.z>=3&&r.area&&a.every(u=>u.area===r.area)?r.area:r.country;
       b.className='ppMark'+(a.some(u=>u.own)?'':' cold')+(a.some(u=>user().w.includes(u.i))?' wished':'')+(a.some(u=>u.own&&/Legendary|Mythic|Godly/.test(rarity(u.i)))?' gold':'');
       b.style.left=l+'px';b.style.top=t+'px';b.title=name+' · '+a.length;
       b.setAttribute('aria-label',b.title);
       b.innerHTML=one&&city?badge(r.i):(same&&v.z<3?flag(r.code)+' ':'')+a.length;
       b.onclick=()=>{if(one&&city)return (window.showPinStory||detail)(r.i);
         if(same&&v.z<3)choose(r.code);
         else if(v.z<3){jump(a,name,4.5)}
         else if(same&&v.z<9&&r.region&&a.every(u=>u.region===r.region)){
            jump(a,name,10);
            const cities=a.filter(u=>u.key);
            if(cities.length){v.x=cities.reduce((s,u)=>s+u.x,0)/cities.length;v.y=cities.reduce((s,u)=>s+u.y,0)/cities.length;draw()}
         }else jump(a,name,city?Math.max(32,v.z):undefined);
         if(city||!a.some(u=>u.city)){box.classList.remove('expanded');full.textContent='⛶';panel.scrollIntoView({block:'start'})}};
       if(v.z<3){cluster.button=b;b.classList.add("ppNation")}
       marks.append(b);
     }
     if(v.z<3)spread(clusters,w,h);
     else box.style.minHeight="";
   }
   function zoom(z,dx=0,dy=0){
     const before=scale();v.z=Math.max(1,Math.min(240,z));v.x+=dx*(1/before-1/scale());v.y-=dy*(1/before-1/scale());draw();
   }
   const [plus,minus,home,full]=$('#ppTools').children;
   plus.onclick=()=>zoom(v.z*2);minus.onclick=()=>zoom(v.z/2);
   home.onclick=()=>{selectedCode="";Object.assign(v,{x:0,y:16,z:1});panel.replaceChildren();draw()};
   full.onclick=()=>{box.style.minHeight="";box.classList.toggle('expanded');full.textContent=box.classList.contains('expanded')?'×':'⛶'};
   box.onwheel=e=>{e.preventDefault();const rect=box.getBoundingClientRect();zoom(v.z*Math.exp(-e.deltaY*.002),e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2)};
   const pts=new Map(),span=()=>{const [a,b]=pts.values();return Math.hypot(a.x-b.x,a.y-b.y)||1};
   box.onpointerdown=e=>{if(e.target.closest('button'))return;box.setPointerCapture(e.pointerId);pts.set(e.pointerId,e)};
   box.onpointermove=e=>{
     const p=pts.get(e.pointerId);if(!p)return;
     const d=pts.size===2?span():0;pts.set(e.pointerId,e);
     if(d){const [a,b]=pts.values(),rect=box.getBoundingClientRect();zoom(v.z*span()/d,(a.x+b.x-rect.width)/2-rect.left,(a.y+b.y-rect.height)/2-rect.top)}
     else{v.x-=(e.x-p.x)/scale();v.y+=(e.y-p.y)/scale();draw()}
   };
   box.onlostpointercapture=e=>pts.delete(e.pointerId);
   svg.onclick=e=>{const k=e.target.dataset.zone;if(!k)return;const a=list.filter(r=>r.region===k);if(a.length)jump(a,a[0].area);else if(codes.includes(k.slice(0,2)))choose(k.slice(0,2))};
   observer=new ResizeObserver(draw);observer.observe(box);
   const target=list.find(r=>r.i===focus);
   if(target)jump(list.filter(r=>target.key?r.key===target.key:r.code===target.code),target.city||target.country,18);
   else draw();
 }
 function unlock(d,i){
   const a=records().filter(r=>r.own),r=a.find(v=>v.i===i);if(!r)return;
   const old=a.filter(v=>v.i!==i);
   const pair=[['continent','Continent'],['code','Country / region'],['region','Region'],['key','City']].find(([k])=>r[k]&&!old.some(o=>o[k]===r[k]));
   if(!pair){d.querySelector('.heroPin')?.animate?.([{filter:'brightness(1.4)'},{filter:'brightness(1)'}],600);return}
   const title=pair[1],label={continent:r.continent,code:r.country,region:r.area,key:r.city}[pair[0]];
   timer=setTimeout(()=>{
     if(!d.open)return;
     const stage=d.querySelector('.stage');if(!stage)return;
     stage.innerHTML=`<div class=ppFlight>${mini(a,null)}<strong>${flag(r.code)} ${esc(label)}</strong><br>New ${title.toLowerCase()} unlocked!</div>`;
     const svg=stage.querySelector('svg');
     if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
       svg.querySelector('[data-zone="'+r.code+'"]')?.animate([{fill:'#ffc135'},{fill:'#67c8f3'}],1600);
       if(chimeContext?.state==='running'){
         const osc=chimeContext.createOscillator(),gain=chimeContext.createGain(),now=chimeContext.currentTime;
         osc.frequency.value=1240;gain.gain.setValueAtTime(.045,now);gain.gain.exponentialRampToValueAtTime(.001,now+.24);
         osc.connect(gain).connect(chimeContext.destination);osc.start();osc.stop(now+.25);
       }
     }
     svg.insertAdjacentHTML('beforeend',`<path class=ppArc fill=none stroke="#ec9410" stroke-width="2" d="${['continent','code'].includes(pair[0])?'M-145 65 Q-50 -105 '+r.x+' '+(-r.y):''}"/><circle class=ppPulse cx="${r.x}" cy="${-r.y}" r="5" fill="#ffb422"/>`);
     d.querySelector('.ok').insertAdjacentHTML('beforebegin',`<button class=ok onclick="closeUnlock();Passport.open(${i})">View map</button>`);
   },2200);
 }
 return {tabs,preview,open,render,reset,unlock,cancel:()=>clearTimeout(timer),get active(){return active}};
})();
