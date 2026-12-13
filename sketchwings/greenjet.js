// The pointed nose, swept winglets and broad tail follow the pilot's sketch.
function paintOriginalJet(c, col=2, solid=false) {
  const [paint,low,high] = col===2 ? ['#35ae4d','#157142','#a4ea79'] : palettes[col];
  const ink='#132940', paper='#fffdea', white='#fffdf8', metal='#9db7cb', steel='#4c6883',
    gold='#ffbb29', pale='#ffeb89', soft='#c9dfdf', deep=col===2?'#104d3f':ink;
  c.save();
  c.lineJoin='round';
  c.lineCap='round';
  function path(d,fill,width=0,edge=ink) {
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(width){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p)}
  }
  function pen(d,w=2,color=ink){path(d,null,w,color)}
  function dot(x,y,r=1.5,color=ink){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  }
  function pair(fn){
    fn();c.save();c.translate(720,0);c.scale(-1,1);fn();c.restore()
  }
  // A pair of bright, differently shaped tags of exhaust fire.
  if(!solid)for(const x of [335,385]){
    c.save();c.translate(x,455);
    if(x===385)c.scale(-1,1);
    path('M-14-3L14-3Q16 7 9 22L7 15Q5 26-2 37Q-15 22-14 11L-10 14Z','#ff7933',3.5);
    path('M-9-1H10Q7 18-1 28Q-7 19-9 12L-5 14Z','#ffdf43');
    path('M-6-2H7L0 16Z','#fff7be');
    c.restore();
  }
  // Twin engine bells with ribbed steel bands.
  pair(()=>{
    path('M314 397L356 396L353 444L349 455Q335 460 321 455L317 444Z',steel,5);
    path('M320 429H332V455L323 453Z',metal);
    path('M344 429H352L348 453L343 455Z',ink);
    pen('M327 433L329 454M336 433L336 455M345 433L343 454M319 443Q334 447 351 443',2.4);
    pen('M323 447L324 451',2.5,white);
    path('M315 420Q335 424 354 420L353 435Q335 439 316 435Z',metal,3.7);
    pen('M320 426L335 427',3,white);
  });
  // Broad faceted tail, with a shallow notch between the nozzles.
  const tail='M327 296L393 296L398 345L469 390Q474 394 469 402L465 426Q464 432 457 431L386 423L360 420L334 423L263 431Q255 432 255 425L249 397Q248 392 252 389L322 345Z';
  path(tail,paint,5.5);
  pair(()=>{
    path('M252 394L310 359L296 384L253 407Z',high);
    path('M254 408L317 380L348 376L333 421L258 429Z',low);
    path('M258 419L302 407L307 426L259 429Z',deep);
    path('M282 373L295 363L304 426L289 428Z',paper,2.3);
    path('M267 383L275 378L282 428L273 429Z',gold,2.1);
    pen('M250 404L322 367M255 417L313 400M265 412L266 426',1.9);
    pen('M255 394L265 387 M283 380L290 375',2.7,white);
    pen('M311 383l-7 11m11-7-7 11m9-6-5 8',1.5,deep);
  });
  pen(tail,5);
  // The drawing's long triangular wings. The stripes wrap under the edge.
  pair(()=>{
    const wing='M329 216Q302 240 266 274L174 360Q164 369 171 374Q175 377 185 373L333 304Z';
    path(wing,paint,5.6);
    path('M176 363L314 236L304 255L191 361Z',high);
    path('M181 367L291 302L299 267L330 236L330 303L180 373Z',low);
    path('M203 355L290 313L319 288L326 307L194 367Z',deep);
    path('M175 359L201 335L213 360L183 373Q168 379 169 367Z',gold,2.7);
    path('M175 368L209 351L212 359L176 374Z','#ed8328');
    path('M211 325L229 309L248 344L228 354Z',paper,2.8);
    path('M239 300L245 294L265 336L258 340Z',paper,2.2);
    path('M226 344L243 334L247 344L230 352Z M255 327L259 325L264 335L260 337Z',soft);
    pen('M192 362L302 298L316 274M277 314L281 325M249 329L253 337',1.9);
    pen('M191 354L204 343 M268 283L303 250',2.7,paper);
    pen('M208 344l-3 8m7-5-2 5m64-69-4 8m10-13-5 13m11-18-5 13m10-16-5 12',1.8,deep);
    dot(271,316);dot(284,310);dot(217,337);dot(235,343);
    pen(wing,5.4);
  });
  // Four marker-style pod shapes match the four loops in the source drawing.
  function pod(x,y,h) {
    c.save();c.translate(x,y);c.scale(1,h/73);
    path('M-10 25L-8 4Q0-4 8 4L10 25Z',steel,4);
    path('M-9 14L-9 6Q-8 0 0 0Q8 0 9 6V14Z',metal,3.7);
    pen('M-4 7Q-2 4 2 5',2.5,white);
    path('M-13 29Q-13 18-6 17L7 17Q14 19 14 28L12 60L5 73H-5L-12 60Z','#ff553c',4.7);
    path('M2 19L9 21L12 28L10 59L4 70H0Z','#b93332');
    path('M-13 31L13 31L13 40L-13 40Z',gold,2.7);
    path('M-13 53H12V60L5 73H-5L-12 60Z',metal,3);
    path('M0 55L10 55L10 60L4 71H0Z',steel);
    pen('M-7 28V26Q-7 22-4 22M-8 44V48',3.2,'#ffb77f');
    pen('M-7 35H1',2.6,pale);
    pen('M-11 61H11M-4 67H4',2.1);
    pen('M-6 57H0',2,white);
    c.restore()
  }
  pair(()=>{pod(228,255,68);pod(278,212,77)});
  // Swept fuselage and the two long, green fairings under the fins.
  const base='M360 12Q353 17 337 81L315 158L312 169L315 235Q309 274 316 306L320 345L311 409Q310 416 319 420L349 422L360 414L371 422L401 420Q410 417 409 409L400 345L404 306Q411 274 405 235L408 169L405 158L383 81Q367 17 360 12Z';
  path(base,paint,5.5);
  pair(()=>{
    path('M316 164L333 133L325 207L331 250L342 277L343 379L336 418L317 414L322 344L317 296L315 271L318 231Z',low);
    path('M318 173L331 147L323 197L325 221L318 231Z',high);
    path('M316 172L327 151L327 179L321 213L317 211Z',paper,2.5);
    path('M314 223L326 209L333 249L329 259L315 267Z',deep,3);
    pen('M318 240L328 229M318 247L330 235M318 254L332 242',2.35,metal);
    path('M316 277L333 258L343 276L336 369L317 413L322 343Z',paper,2.8);
    path('M316 277L332 265L328 303L320 327Z',soft);
    pen('M317 284L333 271M320 313L330 303',2);
    pen('M319 293l7-6m-6 12 7-6m-6 12 5-5',1.6,steel);
    path('M327 383L349 375L349 415Q333 423 316 415L314 405Z',low,2.7);
    pen('M320 403L349 401M330 406l-2 7m8-7-2 7m8-7-2 7',2.1);
  });
  // Slender pointed nose, painted radome and sweeping shine strokes.
  path('M360 17Q360 92 381 146L395 180L402 160Q384 92 377 67Z',low);
  path('M355 34L344 108L323 149L339 84Z',high);
  path('M360 12Q354 16 345 53Q360 49 375 53Q367 19 360 12Z',deep,3.7);
  path('M343 64Q360 59 377 64L381 77Q360 72 339 77Z',gold,3.2);
  pen('M351 68Q357 66 366 67M336 113L344 85M330 132L332 124',3.3,white);
  pen('M334 104L348 92Q360 86 372 92L386 104',2.1);
  pen('M377 88l4 7m-4 2 6 9m-5-1 5 8',1.5,deep);
  // Dorsal spine, cooling slats and gold star.
  path('M340 246Q360 257 380 246L378 310L373 384L360 414L347 384L342 310Z',paint,3.8);
  path('M361 255L378 250L372 379L360 409Z',low);
  path('M344 299L376 299L374 325L346 325Z',deep,2.3);
  pen('M348 304H371M349 311H370M350 318H369',2.65,high);
  pen('M346 337L360 346L374 337M350 381L360 393L371 381',2.4);
  path('M360 349L365 359L376 360L368 368L370 379L360 374L350 379L352 368L344 360L355 359Z',gold,2.5);
  pen('M353 363L357 362L360 356',2.1,pale);
  pen('M349 332L351 341M350 381L356 393',2.7,high);
  // Tall glossy canopy with a pair of reflected sky bands.
  path('M360 97C336 97 321 161 329 216Q331 247 350 266L360 276L370 266Q389 247 391 216C399 161 384 97 360 97Z',deep,5);
  path('M360 105C340 105 329 163 335 209Q338 248 360 258Q382 248 385 209C391 163 380 105 360 105Z',gold,3.3);
  path('M360 112C345 112 334 165 340 209Q343 240 360 250Q377 240 380 209C386 165 375 112 360 112Z','#4dd1fa',3.4);
  path('M364 115Q381 149 368 204Q363 223 347 227Q352 242 360 248Q378 235 379 198Q383 134 364 115Z','#267ab9');
  path('M376 186Q369 220 351 233L360 245Q374 234 376 208Z','#135590');
  path('M341 169Q346 119 359 116Q364 116 366 121Z M341 187L371 130L375 141L342 204Z M345 211L368 172L366 187L347 218Z','#c2f6ff');
  pen('M337 162Q360 148 383 162M340 217Q360 225 380 217',3.6);
  pen('M348 144Q352 126 360 123M343 194V182',4.2,white);
  pen('M341 240L347 250M340 247L346 257M378 245L373 254',1.8,metal);
  pen(base,5.2);
  // Twin stabilizers lean outwards, gold-tipped with a white stripe.
  pair(()=>{
    const fin='M322 316Q316 320 306 351L287 397L287 407L303 419L312 402L325 349Z';
    path(fin,paint,4.6);
    path('M321 322L303 388L293 406L302 416L311 400L323 344Z',deep);
    path('M304 355L313 334L324 349L320 369Z',paper,2.4);
    path('M287 397L293 383L309 400L303 419L287 407Z',gold,3.3);
    pen('M301 371L297 381M315 339L321 323',2.7,high);
    pen('M292 396L295 392',2.5,pale);
    pen(fin,4.2);
  });
  c.restore();
}

const interceptor=new Image();
interceptor.onload=()=>{if(typeof rebuild==='function'&&!cur)rebuild()};
interceptor.src='interceptor.png';
function paintGreenJet(c,col=2,solid=false){
 if(!interceptor.naturalWidth)return paintOriginalJet(c,col,solid);
 c.save();
 if(col!==2)c.filter=col===5?'grayscale(1) brightness(2.18) contrast(.97)':'hue-rotate('+[-117,-72,0,101,161][col]+'deg) saturate(1.5) brightness(1.32)';
 c.drawImage(interceptor,151,8,418,484);
 c.restore();
}
