// Optional tips on the hosted hangar only. No PayPal code runs inside the game.
(() => {
 'use strict';
 const opener = $('#supportDev');
 if (!opener || document.documentElement.hasAttribute('data-portable')) return;
 const payee = 'https://paypal.me/KevinEricJing/';

 // Accept a decimal point or a mobile keyboard's decimal comma. Keep the
 // cents exact and reject sub-dollar inputs instead of rounding them up.
 function amountCAD(raw) {
   const match = /^0*([1-9]\d*)(?:[.,](\d{1,2}))?$/.exec(raw.trim());
   if (!match) return null;
   const cents = (match[2] || '').padEnd(2, '0');
   return match[1] + (cents === '00' ? '' : '.' + cents);
 }

 opener.onclick = () => {
   if (modal.open || cur) return;
   const close = () => modal.close();
   showModal(`
     <section id="devPanel" aria-labelledby="devTitle">
       <button class="close" type="button" aria-label="Close">${icon('close')}</button>
       <div class="devFlight" aria-hidden="true">
         <svg viewBox="0 0 156 38" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 6" stroke-linecap="round">
           <path d="M3 24 C28 6 49 11 63 24 S97 35 97 18 S69 14 79 25 Q97 42 143 12"/>
         </svg>
         <i>${icon('plane')}</i>
       </div>
       <h2 id="devTitle"><span>Support the dev</span></h2>
       <p>Sketch Wings is free to play. Your one-time tip helps us build new features.</p>
       <div class="devAmounts" role="group" aria-label="Choose a tip in Canadian dollars">
         ${[1, 2, 5, 10].map(n => `<button type="button" value="${n}">$${n}</button>`).join('')}
       </div>
       <label class="devCustom" for="devAmount">Amount (CAD)
         <span><b aria-hidden="true">$</b><input id="devAmount" type="text" inputmode="decimal" value="1" autocomplete="off" aria-describedby="devHelp"></span>
       </label>
       <p id="devHelp" role="status">Minimum CA$1</p>
       <a id="devPay" target="_blank" rel="noopener noreferrer"><span></span>
         <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15 15 5M5 5h10v10"/></svg>
       </a>
       <p class="devNote">Review your tip on PayPal in a new tab.</p>
     </section>`, close);

   const input = $('#devAmount'), pay = $('#devPay'), help = $('#devHelp');
   const choices = $$('#devPanel .devAmounts button');
   function update() {
     const amount = amountCAD(input.value);
     for (const button of choices) button.setAttribute('aria-pressed', String(button.value === amount));
     input.setAttribute('aria-invalid', String(!amount));
     help.textContent = amount ? 'Minimum CA$1' : 'Enter CA$1 or more, with up to 2 decimal places.';
     if (amount) {
       pay.href = payee + amount + 'CAD';
       pay.removeAttribute('aria-disabled');
       pay.querySelector('span').textContent = 'Continue to PayPal · CA$' + amount;
     } else {
       pay.removeAttribute('href');
       pay.setAttribute('aria-disabled', 'true');
       pay.querySelector('span').textContent = 'Continue to PayPal';
     }
   }
   $('#devPanel .close').onclick = close;
   for (const button of choices) button.onclick = () => {
     input.value = button.value;
     update();
   };
   input.onfocus = () => input.select();
   input.oninput = update;
   input.onchange = update;
   update();
 };
 opener.hidden = false;
})();
