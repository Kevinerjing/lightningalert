const $ = (s)=>document.querySelector(s), $$=(s)=>Array.from(document.querySelectorAll(s));
const ink='#192c43', ic={
  eye:'<path d="M1 12Q12-4 23 12 12 28 1 12Z"/><circle cx="12" cy="12" r="4"/><path d="M12 11v1" stroke-width="3"/>',
  rings:'<ellipse cx="9" cy="13" rx="7" ry="9.5" transform="rotate(30 9 13)" stroke="#ffda6b" stroke-width="2.8"/><path d="M16 4C24 1 23 14 17 17M16 10l5-3m-2 4 2-4-4-1" stroke="#b8f1ff"/>',
  settings:'<path d="M2 6h5m5 0h10M2 12h12m5 0h3M2 18h4m5 0h11"/><circle cx="9.5" cy="6" r="2.25"/><circle cx="16.5" cy="12" r="2.25"/><circle cx="8.5" cy="18" r="2.25"/>',
  camera:'<rect x="2" y="6" width="20" height="15" rx="3"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13" r="4"/>',
  brake:'<path d="M3 6l9 6 9-6M3 12l9 6 9-6M4 21h16"/>',
  pin:'<path d="M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  folder:'<path d="M2 20V4h8l3 3h9v13ZM2 10h20"/>',
  plane:'<path fill="currentColor" stroke-width="1.4" d="M11 2Q12 0 13 2L14 9 22 15V17L14 14 13.5 19 16 21V22L12 21 8 22V21L10.5 19 10 14 2 17V15L10 9Z" transform="rotate(38 12 12)"/>',
  badge:'<path d="M12 3 21 6V12Q21 17 12 22Q3 17 3 12V6Z"/><path d="m12 7 1.5 3.2 3.5.3-2.7 2.3.8 3.6-3.1-1.9-3.2 1.9.8-3.6L7 10.5l3.5-.3Z" fill="currentColor" stroke-width=".4"/>',
  eraser:'<path d="m3 14 11-11q1-1 2 0l6 6-12 12H8l-5-5q-1-1 0-2ZM7 10l7 7M10 21h11"/>',
  new:'<path d="M4 21V3h11l5 5v13ZM14 4v5h5M12 11v7m-3.5-3.5h7"/>',
  cube:'<path fill="#effdff" d="M2 7 12 1.5 22 7 12 13Z"/><path fill="#6cc3fa" d="M2 7v10l10 5.5V13Z"/><path fill="#318add" d="M12 13v9.5L22 17V7Z"/>',
  edit:'<path d="M4 16L17 3q3-2 5 3L9 20 2 22Z" fill="#ffce48"/><path d="m14 6 5 5M4 16l5 4"/>',
  rotate:'<path d="M18 6c7 2 5 10-5 11C3 18-3 10 6 6M15 13l-3 4 5 3M12 2v8"/>',
  aim:'<circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="2" fill="#f34d3e"/>',
  boost:'<path fill="#ffc83b" d="M3 9 12 2l9 7v5l-9-7-9 7Z M3 18l9-7 9 7v4l-9-6-9 6Z"/>',
  question:'<circle cx="12" cy="12" r="10" fill="none"/><path d="M8.8 8.7a3.2 3.2 0 1 1 5.1 2.6Q12 12.4 12 14"/><circle cx="12" cy="17.5" r=".6" fill="currentColor"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor"/><path d="M16 8.2q3.4 3.8 0 7.6M19 5Q25 12 19 19"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3Z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  undo:'<path d="M4 10h9q8 0 8 6t-7 5M9 4l-6 6 6 5" transform="translate(0 -1)"/>',
  redo:'<path d="M4 10h9q8 0 8 6t-7 5M9 4l-6 6 6 5" transform="translate(24 -1) scale(-1 1)"/>',
  clear:'<path d="M3 6h18M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13M9 6V3h6v3M10 10v7m4-7v7"/>',
  mirror:'<path d="M12 2v2m0 3v3m0 4v3m0 3v2M8 6l-6 12h6ZM16 6l6 12h-6Z" stroke-width="1.9"/>',
  reset:'<path d="M4 11a8.5 8.5 0 1 1 2 7M3 5v7h7"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="5"/>', close:'<path d="M5 5l14 14M5 19 19 5"/>',
  heart:'<path fill="#ff5954" d="M12 21C7 17 1.5 13 1.5 8A5.5 5.5 0 0 1 12 5.7 5.5 5.5 0 0 1 22.5 8C22.5 13 17 17 12 21Z"/><path stroke="#fff1be" stroke-width="1.7" d="M5 8Q5 6 7 6"/>',
  star:'<path fill="#ffcf37" d="M12 1l3.3 7 7.7.9-5.8 5.5 1.7 7.6-6.9-3.9L5.1 22l1.7-7.6L1 9l7.7-1Z"/>',
  cup:'<path fill="#ffc32d" d="M6 5H1Q1 13 8 13m10-8h5q0 8-7 8"/><path d="M6 3h12q0 11-5 12v3l4 1 1 2H6l1-2 4-1v-3Q6 14 6 3Z" fill="#ffce3b"/><path d="M9 6q0 3 1 4" stroke="#fff5be" stroke-width="1.5"/>',
  speed:'<path d="M3 6h8M1 11h6m-3 5h4" stroke-width="2"/><path d="M20 3 9 12h5l-4 9 13-12h-6Z" fill="#56caff"/>',
  guns:'<g transform="rotate(30 12 12)" fill="#ff9651"><path d="M5 19V9q3-10 6 0v10Zm9 0V9q3-10 6 0v10Z"/><path d="M5 14h6m3 0h6M5 19h6m3 0h6"/></g>',
  rapid:'<path d="M2 10a9 9 0 1 1 1 7M1 6l1 5 5-1"/><path fill="#bb92ff" d="M14 5l-7 8h5l-1 6 7-9h-5Z" stroke-width="1.5"/>',
  jet:'<path d="M1 9 23 2 15 22l-5-7-5 3 1-6Z" fill="white" stroke-width="1.8"/><path d="M6 12 23 2 10 15l-5 3Z" fill="#8ac7f8" stroke-width="1.35"/>',
  check:'<path stroke-width="3.8" d="M5.5 12.3l4.2 4.2L19 7"/>'
};
function icon(name){return '<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ic[name]+'</svg>'}
$$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const illustrations={
body:'<g transform="rotate(41 26 27)"><path fill="#ffc43a" d="M18 13H34V41L26 53 18 41Z"/><path fill="#ef7953" d="M18 15V7Q18 3 22 3H30Q34 3 34 7V15Z"/><path fill="#dae5e8" d="M17 11h18v6H17Z"/><path fill="#ffdf9a" d="M18 41l4-3 4 3 4-3 4 3-8 12Z"/><path d="M22 38V18m8 20V18" stroke-width="1.7"/><path d="M23 48h6l-3 5Z" fill="#192c43"/><path d="M20.5 20v15" stroke="#fff4a9" stroke-width="2"/></g>',
gun:'<g transform="rotate(33 26 27)"><path fill="#526780" d="M21 24V7H32V24"/><path d="M19 5h15v8H19Z" fill="#95b0c4"/><path d="M15 20Q27 17 38 20V44H15Z" fill="#f36146"/><path d="M27 24H34V40H27Z" fill="#c54238" stroke="none"/><path d="M15 39H38V45L34 49H19L15 45Z" fill="#839fb2"/><path d="M21 25V35" stroke="#ffca83"/><path d="M28 27h9m-9 5h9" stroke-width="2"/></g><path d="M6 36 3 40m6 1-4 6m11-2-3 5" stroke-width="2.5"/>',
engine:'<g transform="rotate(38 27 27)"><path d="M19 30Q9 40 26 53 43 41 34 30Z" fill="#ff8a31"/><path d="M26 47Q18 37 26 34 34 37 26 47" fill="#ffef66" stroke="none"/><path d="M15 26L9 36 20 33H32l12 3L38 26Z" fill="#2184bc"/><path d="M16 29Q11 11 26 3 42 13 37 29Z" fill="#64d4ff"/><path d="M17 16Q26 18 36 16 34 8 26 3 19 8 17 16Z" fill="#f6fcfa"/><path d="M15 27h23v7H15Z" fill="#a1baca"/><path stroke="#ffffff" d="M20 21v2" stroke-width="3.5"/></g>',
armor:'<g transform="rotate(8 27 27)"><path fill="#ffc236" d="M27 4Q16 11 6 11Q5 40 27 51 49 40 48 11 38 11 27 4Z"/><path d="M27 11Q20 16 13 16Q13 34 27 43 41 34 41 16 34 16 27 11Z" fill="#ffe892" stroke-width="2.2"/><path d="M27 13V41Q39 32 40 17Z" fill="#ee9429" stroke="none"/><path d="M17 19q0 5 2 8" stroke="white"/></g>',
rapid:'<path d="M25 4h19L30 22l13-1-30 30 7-23-13 1Z" fill="#b48afa"/><path d="M28 8h8L21 23" stroke="#e4ceff" stroke-width="3"/><path d="m46 8 4-4M12 12l-6-4m33 31 6 3M4 37h6" stroke-width="2.5"/>',
erase:'<g transform="rotate(39 27 27)"><rect x="14" y="5" width="26" height="44" rx="5" fill="#ff99ac"/><path d="M14 24h26v20q0 5-5 5H19q-5 0-5-5Z" fill="#fff8df"/><path fill="#72c6f9" d="M13 21h28v15H13Z"/><path d="M19 15v-4h11" stroke="#ffdee3" stroke-width="2.4"/><path d="M34 24v9" stroke="#359bd7" stroke-width="4"/></g><path d="M29 48h3m7 0h7" stroke-width="2.5"/>'
};
function pic(name){return '<svg viewBox="0 0 54 56" stroke="#192c43" stroke-width="3.1" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+illustrations[name]+'</svg>'}
// Single-stroke hand lettering, outlined as a group so adjacent glyphs interlock.
const letters={
 S:'M30 4Q7 -3 6 10Q5 16 19 20Q36 24 27 35Q20 42 1 36',
 K:'M4 1V39 M30 0L4 24 M16 14L31 39',E:'M29 1L4 1V39L30 38 M5 20L24 19',
 T:'M0 2L32 1M16 3L16 40',C:'M31 4Q4 -5 4 21Q4 46 31 36',H:'M3 1L3 39 M30 0L30 39 M5 20L29 19',
 W:'M0 1L6 39 18 16 26 39 39 0',I:'M4 1L4 39',N:'M3 39V0L31 39V0',
 G:'M31 4Q4 -6 4 21Q4 47 32 36V21L21 21'
};
function lettering(str, color, x=0, weight=11) {
 let d='',i=0; for (let l of str) {
 let off=[2,-1,1,0,-1,1,1,-1,0,-1,0][i++],rot=[-4,-2,2,-2,2,2,-4,3,-2,2,5][i-1];
 d+='<path transform="translate('+x+' '+off+') rotate('+rot+' 15 20)" d="'+letters[l]+'"/>';
 x+=l=='I'?19:l=='W'?47:42;
 }
 return '<g stroke="'+color+'" stroke-width="'+weight+'">'+d+'</g>';
}
function brand(){
 let paths=(c,w)=>lettering('SKETCH',c||'#fffef4',0,w)+lettering('WINGS',c||'#ffcc38',263,w);
 $('#logo').innerHTML='<img src="mark.svg" alt=""><svg viewBox="0 0 488 78" aria-hidden="true"><g transform="translate(22 14) skewX(-10)" stroke-linecap="round" stroke-linejoin="round" fill="none"><g transform="translate(1 5)">'+paths(ink,21)+'</g>'+paths(ink,21)+paths(null,12.5)+'</g></svg>';
}
brand();
