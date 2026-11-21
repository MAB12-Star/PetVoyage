(()=>{
 const node=document.getElementById('pv-hotel-map-data'),container=document.getElementById('pv-results-map'),status=document.querySelector('[data-map-status]');
 if(!node||!container)return;
 if(!window.L){if(status)status.textContent='The map could not load. Hotel addresses remain available in the results.';return;}
 let hotels;try{hotels=JSON.parse(node.textContent);}catch{return;}
 hotels=hotels.filter(h=>Number.isFinite(h.lat)&&Number.isFinite(h.lon)&&Math.abs(h.lat)<=90&&Math.abs(h.lon)<=180);
 if(!hotels.length)return;
 const map=L.map(container,{scrollWheelZoom:false});
 const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
 tiles.on('tileerror',()=>{if(status)status.textContent='Some map tiles could not load. Hotel pins and addresses are still available.';});
 tiles.addTo(map);
 const markers=[],entries=new Map(),reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const reveal=element=>{const box=element.getBoundingClientRect();if(box.top<0||box.bottom>innerHeight)element.scrollIntoView({block:'nearest',behavior:reduceMotion?'auto':'smooth'});};
 function select(key,options={}){
  const entry=entries.get(key);if(!entry)return;
  for(const [id,value] of entries){
   const selected=id===key;
   value.card?.classList.toggle('is-map-selected',selected);
   if(selected)value.card?.setAttribute('aria-current','true');else value.card?.removeAttribute('aria-current');
   const pin=value.marker.getElement();pin?.classList.toggle('is-map-selected',selected);pin?.setAttribute('aria-pressed',String(selected));
   value.marker.setZIndexOffset(selected?1000:0);
  }
  if(status)status.textContent='Selected '+entry.hotel.name+'. Its hotel card and map pin are highlighted.';
  if(options.openPopup){map.panTo(entry.marker.getLatLng(),{animate:!reduceMotion});entry.marker.openPopup();}
  if(options.revealMap)reveal(container);
  if(options.revealCard&&entry.card)reveal(entry.card);
 }

 for(const hotel of hotels){
  const price=hotel.amount===null?'Hotel '+hotel.number:new Intl.NumberFormat('en',{style:'currency',currency:hotel.currency,maximumFractionDigits:0}).format(hotel.amount)+' '+hotel.currency+(hotel.nightly?' / nt':'');
  const label=document.createElement('span');label.textContent=price;
  const icon=L.divIcon({className:'pv-map-price-pin',html:label.outerHTML,iconSize:[145,42],iconAnchor:[72,21]});
  const marker=L.marker([hotel.lat,hotel.lon],{icon,title:hotel.name,alt:hotel.name,keyboard:true}).addTo(map);
  const popup=document.createElement('div');popup.className='pv-map-hotel-popup';
  const name=document.createElement('h4');name.textContent=hotel.name;popup.append(name);
  const address=document.createElement('p');address.textContent=hotel.address;popup.append(address);
  if(hotel.amount!==null){const amount=document.createElement('p');amount.textContent=new Intl.NumberFormat('en',{style:'currency',currency:hotel.currency}).format(hotel.amount)+' '+hotel.currency+(hotel.nightly?' average per night per room':hotel.example?' example stay total':' stay total');popup.append(amount);if(hotel.nightly){const total=document.createElement('p');total.textContent=new Intl.NumberFormat('en',{style:'currency',currency:hotel.currency}).format(hotel.total)+' '+hotel.currency+(hotel.example?' example stay total':' stay total')+' · '+hotel.nights+' night(s) · '+hotel.rooms+' room(s)';popup.append(total);}}
  const actions=document.createElement('div');actions.className='pv-map-popup-actions';
  const rooms=document.createElement('button');rooms.type='button';rooms.textContent='View rooms';rooms.addEventListener('click',()=>{map.closePopup();document.querySelector('[data-dialog="'+hotel.dialog+'"]')?.click();});actions.append(rooms);
  const directions=document.createElement('a');directions.href='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(hotel.lat+','+hotel.lon);directions.target='_blank';directions.rel='noopener noreferrer';directions.textContent='Directions';actions.append(directions);popup.append(actions);
  marker.bindPopup(popup);markers.push(marker);
  const card=document.querySelector('[data-hotel-map-key="'+hotel.dialog+'"]');
  entries.set(hotel.dialog,{marker,card,hotel});
  const initializePin=()=>{const pin=marker.getElement();pin?.setAttribute('data-hotel-map-pin',hotel.dialog);pin?.setAttribute('aria-pressed',String(!!card?.classList.contains('is-map-selected')));};marker.on('add',initializePin);initializePin();
  marker.on('click',()=>select(hotel.dialog,{revealCard:true}));
  marker.on('popupopen',()=>select(hotel.dialog));
  card?.addEventListener('click',event=>{
   if(event.target.closest('[data-save-hotel]'))return;
   const interactive=event.target.closest('a,button,input,select,textarea,summary');
   const showMap=event.target.closest('[data-map-select]');
   select(hotel.dialog,{openPopup:!interactive||!!showMap,revealMap:!interactive||!!showMap});
  });

 }
 const group=L.featureGroup(markers);if(markers.length===1)map.setView(markers[0].getLatLng(),14);else map.fitBounds(group.getBounds().pad(.15),{maxZoom:14});
 if(window.ResizeObserver)new ResizeObserver(()=>map.invalidateSize({pan:false})).observe(container);
})();
