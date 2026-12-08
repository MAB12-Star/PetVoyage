const cheerio = require('cheerio');
const Country = require('../models/countryPetRegulationList');
const lookups = require('./travelLookups');
const plain = value => cheerio.load(String(value || '')).text().replace(/\s+/g,' ').trim();
const day = value => /^\d{4}-\d{2}-\d{2}/.test(String(value||'')) ? String(value).slice(0,10) : '';
const shift = (value,n) => new Date(Date.parse(value+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
async function airport(iata,env) {
  if(!/^[A-Z]{3}$/.test(iata||''))return '';
  try {const raw=await lookups.get(env,'flights/airports/iatas/'+iata,{},86400000);const a=Array.isArray(raw.data)?raw.data[0]:raw.data;return String(a?.airport?.country||a?.country||'');}catch{return '';}
}
function countryName(value) {
  const aliases={US:'United States',USA:'United States','United States of America':'United States',MX:'Mexico',CA:'Canada',FR:'France'};
  return aliases[value]||value;
}
async function rules(item) {
  if(item.kind!=='flight'||!item.receipt)return [];
  const legs=item.flightSegments||[], output=[];
  const places=new Map();
  for(const iata of [...new Set(legs.flatMap(l=>[l.from,l.to]))])places.set(iata,countryName(item.environment==='sandbox'&&item.rehearsalId&&['LAX','PVR'].includes(iata)?({LAX:'US',PVR:'MX'})[iata]:await airport(iata,item.environment)));
  const pets=(item.selectedPets?.length ? item.selectedPets.map(p=>p.species).join(' ') : String(item.flightForm?.pet||'')).toLowerCase();
  for(let index=0;index<legs.length;index++){
    const leg=legs[index],origin=places.get(leg.from),destination=places.get(leg.to),travel=day(leg.arrive)||day(leg.depart);
    if(!origin||!destination){output.push({suffix:'route-unknown|'+index,title:'Confirm entry and transit rules · '+leg.from+' → '+leg.to,due:travel,steps:['The country for this airport could not be verified. Review the destination and any transit requirements with your veterinarian before travel.'],links:[{url:'/getCountryRegulationList',label:'Country requirements'}]});continue;}
    if(origin===destination)continue;
    const record=await Country.findOne({destinationCountry:destination}).lean();
    const steps=['Route: '+origin+' → '+destination+'. Check recent residence and transit history with your veterinarian; these can change the applicable requirements.'];
    const categories=Object.entries(record?.regulationsByPetType||{}).filter(([key])=>['dog','cat','bird','ferret','reptile'].some(p=>pets.includes(p)&&new RegExp('\\b'+p+'s?\\b','i').test(key)));
    for(const [category,regs] of categories){
      for(const section of ['vaccinations','certifications','moreInfo'])for(const [name,detail] of Object.entries(regs[section]||{})){
        const text=plain(detail.description);if(text&&text!=='Not specified.')steps.push(category+' · '+name+': '+text.slice(0,2200));
        for(const requirement of detail.requirements||[])steps.push(plain(requirement).slice(0,1200));
      }
      const chip=plain(regs.microchip);if(chip&&chip!=='Not specified.')steps.push(category+' · Identification: '+chip);
    }
    for(const group of require('./routeEvidence').originGroups(record,pets.match(/dog|cat|ferret|bird|reptile/g)||[]))steps.push('Potential origin rule — applicability unconfirmed · '+group.name+': '+plain(group.details));
    if(!categories.length)steps.push('Detailed rules for this pet category need confirmation. Do not assume that the dog or cat requirements apply.');
    steps.push('Dates below are added only for verified route-specific rules. Any other timing in these requirements must be confirmed with your veterinarian for your pet before appointments are finalized.');
    const links=[{url:'/findAVet',label:'Find a travel veterinarian'},{url:'/country/'+encodeURIComponent(destination),label:destination+' requirements'},...(record?.officialLinks||[]).slice(0,8).map(l=>({url:l.url,label:l.name}))];
    output.push({suffix:'country|'+index,title:'Review '+destination+' entry paperwork · '+leg.from+' → '+leg.to,due:travel,steps,links});
    if(travel&&origin==='United States'&&destination==='France'&&/dog|cat|ferret/.test(pets)){
      const source='https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-france';
      output.push({suffix:'health-certificate|'+index,title:'Confirm France health certificate and endorsement dates · '+leg.from+' → '+leg.to,due:travel,windowStart:shift(travel,-9),steps:[
        'Arrival in France: '+travel+'. Confirm the first EU entry date if the routing changes.',
        'For qualifying non-commercial movement, USDA endorsement must be within 10 days of EU arrival. Planning window shown: '+shift(travel,-9)+' through '+travel+' (inclusive). Endorsement must be completed before travel; arrange processing time with your accredited veterinarian.',
        'APHIS currently states the non-commercial certificate is valid for 30 days after the accredited veterinarian issues it. Ask your veterinarian to schedule issuance and endorsement separately; do not treat the endorsement window as the examination date.',
        'Non-commercial versus commercial rules depend on ownership, number of pets and the owner/designated person travel timing. Cargo alone does not establish the certificate category. Commercial movement has different examination and endorsement windows; confirm classification before using these dates.',
        'Check microchip-before-vaccination and valid rabies records. A primary or lapsed rabies course needs at least 21 days or the manufacturer immunity period; a timely booster may have no wait. No vaccination deadline is assumed without the pet records.',
        'A valid EU pet passport may change the certificate requirement. Use the current certificate model, not an obsolete form. Official APHIS source checked November 19, 2026.'
      ],links:[{url:'/findAVet',label:'Find an accredited travel veterinarian'},{url:source,label:'Official France certificate and timing requirements'}]});
    }
    if(travel&&pets.includes('dog')&&((origin==='United States'&&destination==='Mexico')||(origin==='Mexico'&&destination==='United States'))){
      const outbound=destination==='Mexico';
      const source=outbound?'https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-mexico':'https://www.aphis.usda.gov/pet-travel/another-country-to-us-import/dogs';
      output.push({suffix:'screwworm|'+index,title:'Dog screwworm inspection window · '+origin+' → '+destination,due:outbound?travel:day(leg.depart),windowStart:shift(outbound?travel:day(leg.depart),-4),steps:[
        'Permitted inspection window: '+shift(outbound?travel:day(leg.depart),-4)+' through '+(outbound?travel:day(leg.depart))+'. This is a validity window, not an instruction to complete the inspection earlier.',
        outbound?'For dogs originating in and proceeding from the U.S.: obtain the NWS inspection certificate from a USDA-accredited veterinarian, issued no more than five days before entry. APHIS endorsement is not required. This requirement took effect August 3, 2026. Cats must not be added to the dog form.':'For dogs departing Mexico for the U.S.: obtain screwworm-freedom certification after inspection within five days before shipment. A trained and authorized Mexican clinical veterinarian may issue it. CDC and state requirements are separate.',
        'Confirm the local travel/arrival date with your veterinarian, especially for overnight flights. Official source checked November 19, 2026. The five-day display counts the travel day inclusively; confirm the appointment date with your veterinarian.'
      ],links:[{url:'/findAVet',label:'Find a travel veterinarian'},{url:source,label:'Official APHIS requirement'}]});
    }
  }
  return output;
}
function events(trips,toDoList,selected=''){
  const out=[];
  for(const trip of trips.filter(t=>!selected||t.id===selected))for(const item of trip.items.filter(i=>i.receipt&&!/CANCELLED|FAILED|REJECTED/.test(i.receipt.status||''))){
    const common={trip:trip.title,tripId:trip.id,test:item.environment==='sandbox',url:'/travel-checkout/'+item.id};
    if(item.kind==='hotel'){
      out.push({...common,date:day(item.hotelSettings?.checkin),title:'Hotel check-in · '+item.name,type:'Stay'});
      out.push({...common,date:day(item.hotelSettings?.checkout),title:'Hotel check-out · '+item.name,type:'Stay'});
    }else for(const leg of item.flightSegments||[]){
      out.push({...common,date:day(leg.depart),title:'Flight departs · '+leg.from+' → '+leg.to,time:leg.depart,type:'Flight'});
      out.push({...common,date:day(leg.arrive),title:'Flight arrives · '+leg.to,time:leg.arrive,type:'Flight'});
    }
  }
  for(const [status,tasks] of Object.entries(toDoList||{}))for(const html of tasks){
    const $=cheerio.load(html),node=$('[data-pv-booking-task]').first(),tripId=node.attr('data-pv-trip');
    if(!tripId||selected&&tripId!==selected||$('[data-pv-archived]').length)continue;
    const date=node.attr('data-pv-due');if(!date)continue;
    out.push({date:node.attr('data-pv-window')||date,deadline:date,tripId,trip:node.find('strong').text(),title:node.attr('data-pv-title')||'Travel task',type:'Pet preparation',status,html,windowStart:node.attr('data-pv-window')||'',url:'#pv-task-board'});
  }
  return out.filter(e=>e.date).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||'')||a.title.localeCompare(b.title));
}
module.exports={rules,events,day,shift,countryName,airport};
