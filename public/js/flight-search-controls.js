(()=>{
 const form=document.querySelector('[data-shopping-search]'),types=[...document.querySelectorAll('input[name="tripType"]')],returnField=document.querySelector('[data-return-date]'),multi=document.querySelector('[data-multicity]'),rows=[...document.querySelectorAll('[data-multicity-leg]')],add=document.querySelector('[data-add-flight]');
 function refresh(){const type=types.find(r=>r.checked)?.value||'roundtrip';if(returnField){returnField.hidden=type!=='roundtrip';const input=returnField.querySelector('input');input.disabled=type!=='roundtrip';input.required=type==='roundtrip';}
  if(multi){multi.hidden=type!=='multicity';for(const row of rows){const active=type==='multicity'&&row.dataset.active==='true';row.hidden=!active;row.querySelectorAll('input').forEach(input=>{input.disabled=!active;input.required=active&&input.type!=='hidden';});}if(add)add.hidden=rows.every(r=>r.dataset.active==='true');}
 }
 types.forEach(r=>r.addEventListener('change',refresh));refresh();
 add?.addEventListener('click',()=>{const row=rows.find(r=>r.dataset.active!=='true');if(row){row.dataset.active='true';refresh();row.querySelector('input:not([type=hidden])')?.focus();}});
 rows.forEach(row=>row.querySelector('[data-remove-flight]')?.addEventListener('click',()=>{if(rows.filter(r=>r.dataset.active==='true').length<=1)return;row.dataset.active='false';row.querySelectorAll('input').forEach(input=>input.value='');refresh();}));
 const strip=document.querySelector('[data-nearby-prices]');if(!strip)return;
 let pending=false;
 async function prices(){if(pending)return;pending=true;const retry=strip.querySelector('[data-retry-nearby]'),status=strip.querySelector('[data-nearby-status]');if(retry)retry.disabled=true;status.textContent='Checking nearby fares…';
 try{const response=await fetch('/flights/nearby-prices?'+location.search.slice(1),{credentials:'same-origin',headers:{Accept:'application/json'},signal:AbortSignal.timeout(60000)});if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('Nearby price check unavailable. Try again.');
 const data=await response.json();for(const row of data.rows||[]){const tile=[...strip.querySelectorAll('[data-flight-date]')].find(t=>t.dataset.flightDate===row.depart);if(!tile)continue;const label=tile.querySelector('[data-date-price]');label.textContent=Number.isFinite(row.amount)?new Intl.NumberFormat('en',{style:'currency',currency:data.currency}).format(row.amount):row.notice||'No matching offers';}
 status.textContent='Same passengers and filters. Select a date to load its flights. Fares are rechecked before payment.';
 }catch(error){strip.querySelectorAll('[data-date-price][data-awaiting]').forEach(label=>label.textContent='Check unavailable');status.textContent=error.message;}
 finally{pending=false;if(retry)retry.disabled=false;}}
 strip.querySelector('[data-retry-nearby]')?.addEventListener('click',prices);prices();
})();

