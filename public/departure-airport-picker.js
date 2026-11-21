(()=>{
 if(window.pvDepartureAirportPickerReady)return;window.pvDepartureAirportPickerReady=true;
 const pickers=[...document.querySelectorAll('[data-departure-airport-picker]')];if(!pickers.length)return;
 const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
 const catalog=fetch('/data/destination-airports.json').then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();});
 for(const picker of pickers){
  const form=picker.form,country=form.elements.namedItem('origin'),source=form.elements.namedItem('departureSource'),status=picker.parentElement.querySelector('[data-departure-airport-status]');
  let city=form.elements.namedItem('departureCity');
  let data,lastCountry=country?.value;
  function render(){
   const keep=picker.value,iso=data.countryCodes[norm(country?.value)];
   const rows=data.airports.filter(a=>a.country===iso),selected=rows.find(a=>a.code===keep);
   if(city?.tagName==='SELECT'){
    const keepCity=selected?.city||city.value,cities=[...new Set(rows.map(a=>a.city).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
    city.replaceChildren(new Option('Any departure city',''));
    for(const name of cities)city.add(new Option(name,name));
    if(keepCity&&!cities.includes(keepCity))city.add(new Option(keepCity,keepCity));city.value=keepCity;
   }
   const match=a=>city?.value&&norm(a.city)===norm(city.value)?0:1;
   rows.sort((a,b)=>match(a)-match(b)||(a.city||a.name).localeCompare(b.city||b.name)||a.code.localeCompare(b.code));
   picker.replaceChildren(new Option('Choose an airport (optional)',''));
   for(const a of rows)picker.add(new Option((a.city?a.city+' — ':'')+a.name+' ('+a.code+')',a.code));
   if(keep&&!rows.some(a=>a.code===keep))picker.add(new Option(keep+' (current selection)',keep));
   picker.value=keep;
   status.textContent=rows.length?'Choose a different departure airport to update your trip.':'No airport list is available for this country. You can use the departure city field below.';
  }
  picker.addEventListener('change',()=>{const airport=data?.airports.find(a=>a.code===picker.value);if(city&&airport)city.value=airport.city||airport.name;if(source)source.value='manual';status.textContent=airport?'Selected '+airport.name+' ('+airport.code+'). Update your itinerary to apply this change.':'No departure airport selected. You can choose a departure city above.';});
  const changed=()=>{if(country.value===lastCountry)return;lastCountry=country.value;picker.value='';if(city)city.value='';if(data)render();};
  country?.addEventListener('change',changed);country?.addEventListener('input',changed);
  const bindCity=()=>city?.addEventListener(city.tagName==='SELECT'?'change':'input',()=>{form.elements.namedItem('departureAirport').value='';if(source)source.value='manual';if(data)render();status.textContent='Departure city changed. Choose an airport below if you know it.';});bindCity();
  catalog.then(value=>{data=value;render();}).catch(()=>{status.textContent='Airport list could not load. Enter a three-letter airport code, or use your departure city.';const input=document.createElement('input');input.name=picker.name;input.value=picker.value;input.maxLength=3;input.pattern='[A-Za-z]{3}';input.placeholder='e.g. SFO';input.setAttribute('aria-label','Departure airport code (optional)');input.addEventListener('input',()=>{if(city)city.value='';if(source)source.value='manual';});picker.replaceWith(input);if(city?.tagName==='SELECT'){const text=document.createElement('input');text.name=city.name;text.value=city.value;text.maxLength=100;text.setAttribute('aria-label','Departure city (optional)');city.replaceWith(text);city=text;bindCity();}});
 }
})();
