(() => {
  const input=document.getElementById('journey-input');
  if(!input) return;
  const {plan,saved,signedIn}=JSON.parse(input.textContent);
  const translations = {
    es:{'Destination requirements':'Requisitos de entrada','Prepare your bag':'Prepara el equipaje','Your preparation timeline':'Calendario de preparación','Details still to confirm':'Datos por confirmar','Before booking':'Antes de reservar','Veterinary preparation':'Preparación veterinaria','Before departure':'Antes de salir','Travel day':'Día del viaje','Dog':'Perro','Cat':'Gato','Your next steps':'Próximos pasos','Save & open My To-Do':'Guardar y abrir mis tareas','Plan your vet visit':'Planifica la visita al veterinario','Find nearby vets & health certificates':'Buscar veterinarios y certificados sanitarios'},
    fr:{'Destination requirements':'Conditions d’entrée','Prepare your bag':'Préparez vos bagages','Your preparation timeline':'Calendrier de préparation','Details still to confirm':'Points à confirmer','Before booking':'Avant de réserver','Veterinary preparation':'Préparation vétérinaire','Before departure':'Avant le départ','Travel day':'Jour du voyage','Dog':'Chien','Cat':'Chat','Your next steps':'Prochaines étapes','Save & open My To-Do':'Enregistrer et ouvrir mes tâches','Plan your vet visit':'Planifiez la visite vétérinaire','Find nearby vets & health certificates':'Chercher un vétérinaire et des certificats sanitaires'}
  };
  const t = value => translations[plan.language]?.[value] || value;

  const status=document.getElementById('journey-status'),root=document.getElementById('journey-result'),flightOptions=document.getElementById('journey-flight-comparison') || document.getElementById('journey-flight-options');
  function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=t(text);if(cls)n.className=cls;return n;}
  function list(items){const ul=el('ul');(items||[]).forEach(t=>ul.append(el('li',t)));return ul;}
  function card(title,items,cls=''){const s=el('section',null,'pv-itinerary-card '+cls);if(title==='Prepare your bag'){const art=el('img',null,'pv-packing-art');art.src='/images/'+({cat:'Cat.png',bird:'Bird.png'}[plan.petType]||'Dog.png');art.alt='';art.loading='lazy';s.append(art);}s.append(el('h2',title),list(items));return s;}
  function link(label,url,cls){const a=el('a',label,cls);a.href=url;return a;}
  function details(value,holder,prefix=''){
    if(!value)return;
    if(typeof value==='string'){holder.append(el('p',(prefix?prefix+': ':'')+value));return;}
    Object.entries(value).forEach(([k,v])=>{if(['links','sources','recordUpdatedAt','name','speciesCategory'].includes(k))return;details(v,holder,/^\d+$/.test(k)?prefix:k.replace(/([A-Z])/g,' $1'));});
  }
  function evidence(data){
    const d=el('details',null,'pv-evidence');d.append(el('summary','Policy details & sources used'));
    d.append(el('p','These are the policy records supplied to Scout, not a new live source check. Review any origin, transit or species gaps before booking.','pv-fine-print'));
    for (const record of data.evidence?.species || [data.evidence]) {
      for (const [key, label] of [['country', 'Destination record'], ['airline', 'Airline record']]) {
        const info = record?.[key];
        if (!info) continue;
        const prefix = record.petType ? (record.petType === 'dog' ? 'Dog · ' : 'Cat · ') : '';
        d.append(el('h3', prefix + label));
        details(info,d);
        if(info.recordUpdatedAt)d.append(el('p','Record updated: '+new Date(info.recordUpdatedAt).toLocaleDateString()));
      }
    }
    const sources=el('ul');(data.sources||[]).forEach(s=>{if(!/^https?:\/\//i.test(s.url))return;const li=el('li'),a=link(s.name||'Official reference',s.url);a.target='_blank';a.rel='noopener noreferrer';li.append(a);sources.append(li);});
    d.append(sources);return d;
  }
  function destinationCard(data){
    const section=el('section',null,'pv-itinerary-card pv-destination-requirements');section.append(el('h2','Destination requirements'));
    const checklists=data.destinationChecklists || (data.result?.species ? data.result.species.map(p=>p.destinationChecklist).filter(Boolean) : [data.result?.destinationChecklist].filter(Boolean));
    if(!checklists.length){section.append(el('p','This saved plan uses an older short summary. Rebuild Scout to see the full requirements checklist; the summary does not establish whether your pet can enter.'));section.append(link('Rebuild requirements →','/plan?'+new URLSearchParams(Object.fromEntries(Object.entries(plan).filter(([,v])=>typeof v==='string'||typeof v==='boolean'))),'pv-button'));return section;}
    let displayed=0;
    for(const c of checklists){
      const available=c.items.filter(item=>item.status==='record_details'&&item.sections?.some(record=>record.details?.length));
      if(!available.length)continue;
      displayed++;
      section.append(el('h3',c.origin+' → '+c.destination+' · '+c.petType));
      section.append(el('p','Requirements from the available policy sources for this route.','pv-fine-print'));
      for(const item of available){const block=el('div',null,'pv-requirement-category');block.append(el('h4',item.label));
        for(const record of item.sections){const detail=el('details');detail.open=true;detail.append(el('summary',record.title),list(record.details));block.append(detail);}section.append(block);
      }
      if(c.sources.length){const refs=el('details');refs.append(el('summary','Official references attached to this record'));for(const source of c.sources){if(!/^https?:\/\//i.test(source.url))continue;const a=link(source.name||'Official reference',source.url);a.target='_blank';a.rel='noopener noreferrer';const p=el('p');p.append(a);refs.append(p);}section.append(refs);}
      section.append(el('p','Cabin, checked-hold and cargo acceptance are separate airline decisions. Border requirements, transit rules and your return journey must also be satisfied.','pv-fine-print'));
    }if(!displayed)section.hidden=true;return section;
  }
  function mountAnswers(section,data,questions){
    const form=el('form',null,'pv-scout-question-form'),fields=[];form.append(el('p','Answer any questions you can. Scout will respond here using the available policy sources.'));
    const oldAnswers=data.refinement?.answers||[],oldReplies=data.refinement?.replies||[];
    questions.forEach((question,index)=>{const block=el('div',null,'pv-scout-question'),label=el('label'),text=el('textarea');label.append(el('span',question));text.rows=3;text.maxLength=1000;text.name='answer-'+index;text.placeholder='Your answer (optional)';text.value=oldAnswers.find(a=>a.index===index)?.text||'';label.append(text);const reply=el('div',null,'pv-scout-question-reply');reply.setAttribute('aria-live','polite');block.append(label,reply);form.append(block);fields.push({text,reply});});
    const submit=el('button','Ask Scout','pv-button');submit.type='submit';const message=el('p',null,'pv-fine-print');message.setAttribute('role','status');const save=el('button','Save updated plan','pv-button');save.type='button';save.hidden=true;save.onclick=async()=>{save.disabled=true;try{const response=await fetch('/my-trips/itinerary',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({resultId:data.id})}),value=await response.json();if(!response.ok)throw Error(value.error||'Unable to save.');location.assign(value.url||value.todoUrl);}catch(e){message.textContent=e.message;save.disabled=false;}};
    function replies(items){for(const field of fields)field.reply.replaceChildren();for(const item of items){const field=fields[item.index];if(!field)continue;field.reply.append(el('strong','Scout'),el('p',item.text));for(const source of item.sources||[]){if(!/^https?:\/\//i.test(source.url))continue;const a=link(source.name||'Policy source',source.url,'pv-text-link');a.target='_blank';a.rel='noopener noreferrer';field.reply.append(a);}}}
    replies(oldReplies);form.append(submit,message,save);form.addEventListener('submit',async event=>{event.preventDefault();if(submit.disabled)return;const answers=fields.map((f,index)=>({index,text:f.text.value.trim()})).filter(a=>a.text);if(!answers.length){message.textContent='Answer at least one question first.';return;}submit.disabled=true;submit.textContent='Scout is answering…';message.textContent='';save.hidden=true;try{const response=await fetch('/ai/journey/answers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({resultId:data.id,answers})}),value=await response.json();if(!response.ok)throw Error(value.error||'Scout could not answer. Please try again.');data.id=value.resultId;data.refinement=value.refinement;replies(value.refinement.replies);message.textContent='Scout’s replies are below your answers. These use policy records, not a new live source check.';save.hidden=!signedIn;}catch(e){message.textContent=e.message||'Scout could not answer. Your answers are still here.';}finally{submit.disabled=false;submit.textContent='Ask Scout';}});section.append(form);
  }
  function show(data){
    status.setAttribute('aria-busy','false');
    root.replaceChildren();root.hidden=false;root.setAttribute('aria-busy','false');
    if (!data.result) {
      showFallback('Your policy details are available', data.error || 'Scout is temporarily unavailable.', data);
      return;
    }
    status.replaceChildren(el('span','✦','pv-scout-orb'),el('div',(saved?'Saved itinerary · ':'AI itinerary ready · ')+(data.plan.airlineName||'Airline not chosen')));
    const intro=el('section',null,'pv-journey-intro');intro.append(el('p','YOUR TRIP AT A GLANCE','pv-eyebrow'),el('p',data.result.summary,'pv-lead'));const photo=el('img',null,'pv-journey-pet-photo');photo.src='/images/'+({dog:'emma.jpg',cat:'backpack_cat.jpg',bird:'Bird.png'}[plan.petType]||'family.jpg');photo.alt='A companion from the PetVoyage photo and illustration collection';photo.loading='lazy';intro.append(photo);root.append(intro);
    const grid=el('div',null,'pv-itinerary-layout pv-itinerary-columns'+(data.plan.airlineName?' pv-itinerary-has-airline':'')),main=el('div',null,'pv-itinerary-column'),aside=el('div',null,'pv-itinerary-column');
    function policyCard(title, field, cls) {
      if (!data.result.species) return card(title, data.result[field], cls);
      const section = el('section', null, 'pv-itinerary-card ' + cls);
      section.append(el('h2', title));
      data.result.species.forEach(pet => {
        section.append(el('h3', pet.petType === 'dog' ? 'Dog' : 'Cat'), list(pet[field]));
      });
      return section;
    }
    main.append(destinationCard(data));
    const questions=[...new Set([...(data.result.questions||[]),...(data.result.species||[]).flatMap(p=>p.questions||[])].filter(q=>typeof q==='string'&&q.trim()))];
    if(questions.length){const followUp=el('details',null,'pv-itinerary-card pv-requirement-questions');followUp.open=true;followUp.append(el('summary','Questions that may affect your requirements'));main.append(followUp);mountAnswers(followUp,data,questions.slice(0,25));}

    const bookingActions=el('div',null,'pv-journey-actions');bookingActions.append(link('Compare & book flights →','/flights/searchFlights?'+new URLSearchParams({from:plan.departureAirport||'',to:plan.destinationAirport||'',fromText:plan.departureCity||'',toText:plan.destinationCity||plan.destination||'',destinationCountry:plan.destination||'',depart:plan.departureDate||'',returnDate:plan.returnDate||'',pet:plan.petType,environment:'production',tripType:plan.tripType==='oneway'?'oneway':'roundtrip',...(plan.departureAirport&&plan.destinationAirport&&plan.departureDate&&(plan.returnDate||plan.tripType==='oneway')?{nuiteeSearch:'1'}:{})}),'pv-button'),link('Compare pet-friendly hotels ↓','#scout-hotels','pv-button'));main.append(bookingActions);
    const hotels = document.getElementById('scout-hotels');
    if (hotels) main.append(hotels);
    if (data.plan.airlineName) aside.append(policyCard(data.plan.airlineName + ' pet policy', 'airline', 'pv-airline-section'));
    if (flightOptions) {
      flightOptions.classList.add('pv-flight-sidebar');
      aside.append(flightOptions);
    }
    if (edit) {
      aside.append(edit);
      edit.hidden = false;
    }
    const packing=card('Prepare your bag',data.result.packing,'pv-packing-section');main.append(packing);
    const selection=el('div',null,'pv-trip-products');packing.append(selection);
    fetch('/trip-essentials?petType='+encodeURIComponent(data.plan.petType)).then(r=>r.ok?r.json():{products:[]}).then(({products})=>{
      if(!selection.isConnected||!Array.isArray(products)||!products.length)return;
      selection.append(el('h3','From our store · for your packing list'));
      products.slice(0,2).forEach(product=>{if(!/^[a-z0-9-]+$/.test(product.handle)||!/^https:\/\/cdn\.shopify\.com\//.test(product.image))return;
        const item=el('article',null,'pv-trip-product'),image=el('img');image.src=product.image;image.alt=product.title;image.loading='lazy';image.width=150;image.height=150;
        const copy=el('div');copy.append(el('h4',product.title),el('p',product.note),link('View current price & details →','https://petsvoyage.myshopify.com/products/'+product.handle+'?'+(Number.isSafeInteger(product.variantId)?'variant='+product.variantId+'&':'')+'utm_source=petvoyage&utm_medium=itinerary&utm_campaign=trip_essentials','pv-text-link'));item.append(image,copy);selection.append(item);
      });
      selection.append(el('p','Optional store suggestions. Check fit, delivery and your airline’s rules before purchase.','pv-fine-print'));
    }).catch(()=>{}); // Move the existing node; retain async results/listeners without refetching.
    const timeline=el('section',null,'pv-itinerary-card pv-timeline-section');timeline.append(el('p','FROM NOW TO DEPARTURE','pv-eyebrow'),el('h2','Your preparation timeline'));
    const ol=el('ol',null,'pv-journey-timeline');data.result.timeline.forEach(t=>{const li=el('li');li.append(el('h3',t.when),el('p',t.action));ol.append(li)});timeline.append(ol);main.append(timeline);

    const vet=el('section',null,'pv-itinerary-card pv-vet-section');vet.append(el('h2','Plan your vet visit'),el('p','Find nearby clinics on our vet map, then confirm they provide the certificates and appointments your trip needs.'),link('Find nearby vets & health certificates','/findAVet','pv-button'));aside.append(vet);
    const tools=el('section',null,'pv-itinerary-card pv-trip-tools');tools.append(el('h2','Your next steps'));
    const actions=el('div',null,'pv-journey-actions');
    if(signedIn&&!saved){const btn=el('button','Save & open My To-Do','pv-button');btn.type='button';btn.onclick=async()=>{btn.disabled=true;try{const r=await fetch('/my-trips/itinerary',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({resultId:data.id})});const v=await r.json();if(!r.ok)throw Error(v.error||'Unable to save');location.assign(v.todoUrl||v.url)}catch(e){btn.disabled=false;btn.textContent=e.message}};actions.append(btn)}
    else if(saved){actions.append(link('Open My To-Do','/toDoList','pv-button'),link('Saved in My trips','/my-trips'));if(data.todoSync)tools.append(el('p',data.todoSync.added+' preparation tasks added to My To-Do when saved. You can edit and move them on your board.','pv-fine-print'));}
    else actions.append(link('Sign in to save your itinerary','/auth/login','pv-button'));
    if(!saved)tools.append(el('p','Saving this itinerary also adds its preparation steps to your editable My To-Do board.','pv-fine-print'));
    actions.append(link('My to-do board','/toDoList'));if(data.plan.flightNumber)tools.append(el('p','Your flight: '+data.plan.flightNumber+' · flight details supplied by you; schedule not verified','pv-fine-print'));
    actions.append(link('Search flights','/flights/searchFlights?'+new URLSearchParams(Object.fromEntries(['origin','destination','destinationCity','destinationAirport','flightNumber','petType','departureCity','departureAirport','departureDate','returnDate','departureConfirmed','departureMismatchConfirmed'].map(k=>[k,data.plan[k]??''])))),link('Find a vet','/findAVet'),link('Browse travel essentials','https://petsvoyage.myshopify.com/collections/all'));
    const print=el('button','Print itinerary','pv-text-button');print.type='button';print.onclick=()=>window.print();actions.append(print);tools.append(actions);aside.append(tools);grid.append(main,aside);root.append(grid,evidence(data));
    root.append(el('p','Generated '+new Date(data.generatedAt).toLocaleString()+'. Saved plans retain this version; rebuild when your route or policies change.','pv-fine-print'));
  }
  const edit=document.getElementById('edit-journey');
  function showFallback(title, message, data) {
    status.setAttribute('aria-busy', 'false');
    status.replaceChildren(el('strong', title), el('p', message));
    root.hidden = false;
    root.setAttribute('aria-busy', 'false');
    const grid = el('div', null, 'pv-itinerary-columns');
    const main = el('div', null, 'pv-itinerary-column pv-destination-requirements');
    const aside = el('div', null, 'pv-itinerary-column');
    if (data) {
      if(data.destinationChecklists?.length)main.append(destinationCard(data));
      const policies = evidence(data);
      policies.open = true;
      main.append(policies);
    }
    const retry = el('button', 'Try Scout again', 'pv-button');
    retry.type = 'button';
    retry.onclick = () => location.reload();
    main.append(retry);
    if (plan.destination) main.append(link('Review country requirements →','/country/'+encodeURIComponent(plan.destination),'pv-text-link'));
    if (flightOptions) {
      flightOptions.classList.add('pv-flight-sidebar');
      aside.append(flightOptions);
    }
    if (edit) {
      edit.classList.add('pv-flight-sidebar');
      edit.open = false;
      edit.hidden = false;
      aside.append(edit);
    }
    grid.append(main, aside);
    root.replaceChildren(grid);
  }
  document.querySelectorAll('a[href="#edit-journey"]').forEach(anchor => {
    anchor.addEventListener('click', () => { if (edit) edit.open = true; });
  });
  if (edit && location.hash === '#edit-journey') edit.open = true;
  if(saved){show(saved);return;}
  const unavailable = () => showFallback('Scout is temporarily unavailable', 'Your trip details are still here. Try Scout again, or review the country requirements below. Route suggestions are separate and do not confirm a flight or pet space.');
  fetch('/ai/journey',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(plan)})
    .then(async r=>{
      let data;
      try { data=await r.json(); } catch { unavailable(); return; }
      if (!data || typeof data !== 'object') { unavailable(); return; }
      if(!r.ok&&!data.evidence){showFallback('Scout could not finish this plan',typeof data.error==='string'?data.error:'Please try again shortly.');return;}
      show(data);
    })
    .catch(unavailable);
})();
