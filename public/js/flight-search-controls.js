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
 let next=0,completed=0,failed=0;const offsets=[-3,-2,-1,1,2,3],status=strip.querySelector('[data-nearby-status]');
 async function worker(){while(next<offsets.length){const offset=offsets[next++],params=new URLSearchParams(location.search);params.set('offset',offset);const date=new Date((params.get('depart')||params.get('departureDate'))+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+offset);const tile=strip.querySelector('[data-flight-date="'+date.toISOString().slice(0,10)+'"]'),label=tile?.querySelector('[data-date-price]');if(tile?.getAttribute('aria-disabled')==='true'){completed++;continue;}
 try{const response=await fetch('/flights/nearby-prices?'+params,{credentials:'same-origin',signal:AbortSignal.timeout(55000)}),data=await response.json();if(!response.ok)throw Error();for(const row of data.rows||[]){if(label)label.textContent=Number.isFinite(row.amount)?new Intl.NumberFormat('en',{style:'currency',currency:data.currency}).format(row.amount)+' '+data.currency:row.notice||'No matching offers';}}catch{failed++;if(label)label.textContent='Price unavailable · select date';}completed++;status.textContent='Checked '+completed+' of 6 nearby dates'+(failed?' · '+failed+' checks unavailable':'')+'. Fares are rechecked before payment.';}}
 Promise.all([worker(),worker()]).then(()=>window.dispatchEvent(new Event('pv-nearby-dates-complete')));

})();

