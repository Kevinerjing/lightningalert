(()=>{
 if(document.documentElement.hasAttribute('data-portable'))return;
 const params=new URLSearchParams(location.search);
 const target=params.get('beat');
 const goal=/^\d{1,6}$/.test(target||'')?Number(target):null;
 window.SWChallenge={result(score,anchor){
   if(!anchor)return;
   const button=document.createElement('button');
   button.type='button';button.className='secondary';
   button.textContent='Challenge a friend · '+score+' pts';
   if(goal!==null){
     const status=document.createElement('p');
     status.textContent=(score>goal?'You beat it! ':score===goal?'Tie! ':'Try again! ')+score+' vs '+goal+' points';
     anchor.before(status)
   }
   anchor.before(button);
   button.onclick=async()=>{
     const url='https://www.kevin-apps.com/sketchwings/challenge/?utm_source=challenge&beat='+score;
     const text='I scored '+score+' in Sketch Wings. Can your plane beat mine?';
     try{
       if(navigator.share){await navigator.share({title:'Sketch Wings',text,url});return}
     }catch(e){if(e.name==='AbortError')return}
     try{await navigator.clipboard.writeText(text+' '+url);button.textContent='Challenge link copied!'}
     catch{window.prompt('Copy your challenge link',url)}
   }
 }};
})();