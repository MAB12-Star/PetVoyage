(()=>{
 const pickers=[...document.querySelectorAll('[data-seat-picker]')];
 const reviews=[...document.querySelectorAll('[data-seat-review]')];
 let switcher,progress;
 const state=review=>review.querySelector('[data-seat-select]')?.value?'Seat selected':review.querySelector('[data-seat-skip]')?.checked?'No seat chosen':'Needs review';
 const centeredWidths=new WeakMap();
 function centerMap(review){
  const scroll=review?.querySelector('.pv-plane-scroll');if(!scroll||!scroll.clientWidth||centeredWidths.get(scroll)===scroll.clientWidth)return;
  scroll.scrollLeft=Math.max(0,(scroll.scrollWidth-scroll.clientWidth)/2);
  centeredWidths.set(scroll,scroll.clientWidth);
 }
 function show(index){reviews.forEach((r,i)=>r.hidden=i!==index);if(switcher)switcher.value=String(index);requestAnimationFrame(()=>centerMap(reviews[index]));}
 if(reviews.length){
  progress=document.createElement('div');progress.className='pv-seat-review-progress';progress.setAttribute('aria-live','polite');
  const heading=document.createElement('strong');heading.textContent='Review seats on every flight';
  const message=document.createElement('p');message.dataset.seatReviewCount='';
  progress.append(heading,message);
  const label=document.createElement('label');label.textContent='Passenger and flight leg';switcher=document.createElement('select');switcher.setAttribute('aria-label','Passenger and flight leg for seat review');
  reviews.forEach((review,i)=>{const option=document.createElement('option');option.value=String(i);switcher.append(option);});label.append(switcher);progress.append(label);
  reviews[0].closest('fieldset').before(progress);show(0);switcher.addEventListener('change',()=>show(Number(switcher.value)));
 }
 function update(){
  for(const picker of pickers){const select=picker.querySelector('[data-seat-select]');if(!select)continue;
   for(const button of picker.querySelectorAll('.pv-seat[data-value]')){if(!button.dataset.value)continue;const taken=pickers.some(other=>other!==picker&&other.dataset.segment===picker.dataset.segment&&[...other.querySelectorAll('.pv-seat')].some(b=>b.dataset.seat===button.dataset.seat&&other.querySelector('[data-seat-select]')?.value===b.dataset.value));button.disabled=taken;button.setAttribute('aria-pressed',String(select.value===button.dataset.value));}
   const selected=picker.querySelector('.pv-seat[aria-pressed=true]'),msg=picker.querySelector('[data-seat-selection]');if(msg)msg.textContent=selected?'Selected '+selected.dataset.seat+' · '+selected.getAttribute('aria-label').split(', ').slice(1).join(', '):'No seat selected. Choose a seat or explicitly continue without one below.';
  }
  if(switcher){reviews.forEach((r,i)=>switcher.options[i].textContent='Passenger '+(Number(r.dataset.passenger)+1)+' · '+r.dataset.legLabel+' · '+state(r));progress.querySelector('[data-seat-review-count]').textContent=reviews.filter(r=>state(r)!=='Needs review').length+' of '+reviews.length+' passenger / flight decisions complete.';}
 }
 for(const picker of pickers){const select=picker.querySelector('[data-seat-select]');if(!select)continue;const review=picker.closest('[data-seat-review]');
  const changed=()=>{if(select.value&&review)review.querySelector('[data-seat-skip]').checked=false;update();};
  picker.querySelectorAll('.pv-seat[data-value]').forEach(button=>button.addEventListener('click',()=>{select.value=select.value===button.dataset.value?'':button.dataset.value;changed();}));
  picker.querySelector('.pv-seat-clear')?.addEventListener('click',()=>{select.value='';update();});select.addEventListener('change',changed);
 }
 reviews.forEach((review,i)=>{
  review.querySelector('[data-seat-skip]')?.addEventListener('change',event=>{if(event.target.checked){const select=review.querySelector('[data-seat-select]');if(select)select.value='';}update();});
  review.querySelector('[data-seat-next]')?.addEventListener('click',()=>{if(state(review)==='Needs review'){alert('Choose a seat or select continue without choosing a seat for this flight.');return;}const next=reviews.findIndex((r,n)=>n>i&&state(r)==='Needs review');const remaining=reviews.findIndex(r=>state(r)==='Needs review');show(next>=0?next:remaining>=0?remaining:(i+1)%reviews.length);progress.scrollIntoView({block:'start',behavior:'smooth'});});
 });
 reviews[0]?.closest('form')?.addEventListener('submit',event=>{const missing=reviews.findIndex(r=>state(r)==='Needs review');if(missing>=0){event.preventDefault();show(missing);progress.querySelector('[data-seat-review-count]').textContent='Review this flight before continuing. Choose a seat or explicitly continue without one.';progress.scrollIntoView({block:'start'});switcher.focus();}});
 update();
 if(typeof ResizeObserver!=='undefined'){
  const observer=new ResizeObserver(()=>reviews.filter(r=>!r.hidden).forEach(centerMap));
  reviews.forEach(r=>{const scroll=r.querySelector('.pv-plane-scroll');if(scroll)observer.observe(scroll);});
 }
})();
