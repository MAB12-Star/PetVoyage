(()=>{'use strict';
 const script=document.querySelector('script[data-pv-activity]');if(!script?.dataset.token)return;
 const send=event=>{try{fetch('/activity/events',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({event,token:script.dataset.token})}).catch(()=>{});}catch{}};
 document.addEventListener('submit',e=>{const form=e.target;if(!(form instanceof HTMLFormElement))return;
  if(new URL(form.action,location.href).pathname==='/plan/start')send('planner_submit');
  if(/^\/travel-checkout\/[^/]+\/(start|extras|pay)$/.test(new URL(form.action,location.href).pathname))send('checkout_continue');
  if(/\/pet-concierge$/.test(new URL(form.action,location.href).pathname))send('pet_setup_click');
  if(form.matches('[data-shopping-search]')&&(!e.submitter||e.submitter.type==='submit'))send('search_submit');
 },true);
 document.addEventListener('click',e=>{const el=e.target.closest('a,button');if(!el)return;
  if(el.matches('[data-dialog]')&&el.dataset.dialog.startsWith('property-'))send('room_options_open');
  if(el.matches('[data-pet-setup]'))send('pet_setup_click');
  const href=el.getAttribute('href');if(!href)return;let url;try{url=new URL(href,location.href);}catch{return;}
  if(url.origin===location.origin){
   if(/^\/travel-checkout\/[^/]+\/?$/.test(url.pathname)&&!location.pathname.startsWith('/travel-checkout'))send(script.dataset.kind==='hotel'?'room_select':'flight_select');
   if(/^\/airlines\/[^/]+/.test(url.pathname))send('airline_policy_click');
   if(/^\/country\/[^/]+/.test(url.pathname))send('country_policy_click');
   if(url.pathname.toLowerCase()==='/todolist')send('todo_click');
   if(/^\/store(?:\/|$)|^\/shop(?:\/|$)/.test(url.pathname))send('shop_click');
  }else if(url.hostname==='petsvoyage.myshopify.com'||url.hostname==='shop.petvoyage.ai')send('shop_click');

 },true);
})();

