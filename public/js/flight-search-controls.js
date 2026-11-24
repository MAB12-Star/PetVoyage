(()=>{
 const form=document.querySelector('[data-shopping-search]'),types=[...document.querySelectorAll('input[name="tripType"]')],returnField=document.querySelector('[data-return-date]'),multi=document.querySelector('[data-multicity]'),rows=[...document.querySelectorAll('[data-multicity-leg]')],add=document.querySelector('[data-add-flight]');
 function refresh(){const type=types.find(r=>r.checked)?.value||'roundtrip';if(returnField){returnField.hidden=type!=='roundtrip';const input=returnField.querySelector('input');input.disabled=type!=='roundtrip';input.required=type==='roundtrip';}
  if(multi){multi.hidden=type!=='multicity';for(const row of rows){const active=type==='multicity'&&row.dataset.active==='true';row.hidden=!active;row.querySelectorAll('input').forEach(input=>{input.disabled=!active;input.required=active&&input.type!=='hidden';});}if(add)add.hidden=rows.every(r=>r.dataset.active==='true');}
 }
 types.forEach(r=>r.addEventListener('change',refresh));refresh();
 add?.addEventListener('click',()=>{const row=rows.find(r=>r.dataset.active!=='true');if(row){row.dataset.active='true';refresh();row.querySelector('input:not([type=hidden])')?.focus();}});
 rows.forEach(row=>row.querySelector('[data-remove-flight]')?.addEventListener('click',()=>{if(rows.filter(r=>r.dataset.active==='true').length<=1)return;row.dataset.active='false';row.querySelectorAll('input').forEach(input=>input.value='');refresh();}));
 const strip=document.querySelector('[data-nearby-prices]');if(!strip)return;
 const dateTrack=strip.querySelector('.pv-date-tiles'),selectedDate=strip.querySelector('[aria-current="date"]');let datesTouched=false;
 function centerSelectedDate(){if(!dateTrack||!selectedDate||datesTouched)return;const track=dateTrack.getBoundingClientRect(),tile=selectedDate.getBoundingClientRect();dateTrack.scrollLeft=Math.max(0,Math.min(dateTrack.scrollWidth-dateTrack.clientWidth,dateTrack.scrollLeft+tile.left-track.left+(tile.width-dateTrack.clientWidth)/2));}
 if(dateTrack&&selectedDate){for(const event of ['pointerdown','touchstart','wheel','keydown'])dateTrack.addEventListener(event,()=>{datesTouched=true;},{passive:true});requestAnimationFrame(centerSelectedDate);window.addEventListener('load',centerSelectedDate,{once:true});if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(centerSelectedDate);observer.observe(dateTrack);observer.observe(selectedDate);}}
 let pending=false;
 async function prices(){if(pending)return;pending=true;const retry=strip.querySelector('[data-retry-nearby]'),status=strip.querySelector('[data-nearby-status]');if(retry)retry.disabled=true;status.textContent='Checking nearby fares…';
 try{const response=await fetch('/flights/nearby-prices?'+location.search.slice(1),{credentials:'same-origin',headers:{Accept:'application/json'},signal:AbortSignal.timeout(60000)});if(!response.headers.get('content-type')?.includes('application/json'))throw Error('Sign in again to compare nearby fares.');
 const data=await response.json();if(!response.ok)throw Error(data.error||'Nearby prices could not be checked. Select a date to search directly.');for(const row of data.rows||[]){const tile=[...strip.querySelectorAll('[data-flight-date]')].find(t=>t.dataset.flightDate===row.depart);if(!tile)continue;const label=tile.querySelector('[data-date-price]');label.textContent=Number.isFinite(row.amount)?(strip.dataset.priceEnvironment==='sandbox'?'TEST · ':'')+new Intl.NumberFormat('en',{style:'currency',currency:data.currency}).format(row.amount)+' '+data.currency:row.notice||'No matching offers';}
 status.textContent='Same passengers and filters. Select a date to load its flights. Fares are rechecked before payment.';
 }catch(error){strip.querySelectorAll('[data-date-price][data-awaiting]').forEach(label=>label.textContent='Select date to check');status.textContent=error.name==='TimeoutError'?'Nearby fare search timed out. Select a date to search directly, or retry.':error.message;}
 finally{pending=false;if(retry)retry.disabled=false;}}
 strip.querySelector('[data-retry-nearby]')?.addEventListener('click',prices);const disclosure=strip.closest('[data-nearby-disclosure]');if(disclosure){let started=false;disclosure.addEventListener('toggle',()=>{if(disclosure.open&&!started){started=true;prices();}});}else prices();
})();

