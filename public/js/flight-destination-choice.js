(()=>{
 const form=document.querySelector('[data-shopping-search]'),panel=form?.querySelector('[data-country-flight-target]');if(!panel)return;
 const arrival=form.elements.namedItem('to'),text=form.elements.namedItem('toText');
 function update(){text.value=arrival.value?arrival.selectedOptions[0].textContent:'';arrival.setCustomValidity('');}
 arrival.addEventListener('change',update);update();
 panel.querySelectorAll('[data-country-airport]').forEach(button=>button.addEventListener('click',()=>{arrival.value=button.dataset.countryAirport;update();panel.querySelector('details').open=false;arrival.focus();}));
 panel.querySelector('[data-change-arrival-country]')?.addEventListener('click',event=>{
  event.preventDefault();const params=new URLSearchParams(new FormData(form));
  for(const key of ['destinationCountry','to','toText','nuiteeSearch','showAllAirlines'])params.delete(key);
  location.assign('/flights/searchFlights?'+params);
 });
 form.querySelector('[data-swap-airports]')?.addEventListener('click',event=>{
  event.preventDefault();event.stopImmediatePropagation();
  if(!arrival.value){arrival.reportValidity();return;}
  const params=new URLSearchParams(new FormData(form));
  const from=params.get('from'),fromText=params.get('fromText');
  params.set('from',arrival.value);params.set('fromText',text.value);params.set('to',from||'');params.set('toText',fromText||from||'');
  params.delete('destinationCountry');params.delete('nuiteeSearch');params.delete('showAllAirlines');
  location.assign('/flights/searchFlights?'+params);
 },true);
})();
