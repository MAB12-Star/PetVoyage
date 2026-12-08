const journey=require('./journeyPlanner');
function originGroups(record,pets){return Object.entries(record?.originRequirements||{}).filter(([,r])=>!r.appliesTo?.length||r.appliesTo.some(p=>pets.includes(String(p).toLowerCase()))).map(([name,r])=>({name,details:typeof r==='string'?r:r.details,status:'Potentially applicable — confirm origin, residence, travel history and document pathway'}));}
function eligibility(plan,airline){
 const result={status:'confirmation_required',messages:[]};
 if(!airline){result.messages.push('Choose the operating airline and confirm the exact flight.');return result;}
 if(plan.petPathway==='assistance'&&plan.petType!=='dog'){result.messages.push('The assistance-dog pathway does not establish recognition or airline acceptance for '+plan.petType+'. Obtain explicit species-specific approval.');return result;}
 if(airline.identityReview?.policyNeedsReview||['blocked','archived'].includes(airline.identityReview?.status)){result.messages.push('This airline policy needs verification; acceptance is not established.');return result;}
 if(plan.petPathway==='assistance'){result.messages.push('Assistance-dog approval is separate from ordinary pet rules. Confirm recognition, documents and operating-flight acceptance; no ordinary-pet prohibition is applied to this pathway.');return result;}
 if(!['dog','cat','dog-and-cat'].includes(plan.petType))result.messages.push('Airline acceptance for '+plan.petType+' is not established by dog/cat policies. Obtain species-specific confirmation.');
 const rules=(airline.petItineraryRules||[]).filter(r=>r.mode===plan.petTravelMode&&r.ordinaryPetsProhibited&&Object.keys(r).every(k=>['id','mode','ordinaryPetsProhibited','message','exception','source','checkedAt','sourceDate','reviewLimitation'].includes(k)));
 if(plan.operatingCarrierConfirmed==='yes'&&rules.length){result.status='restricted';result.messages.push(...rules.map(r=>r.message||'Ordinary pets are unavailable in this transport mode.'));}
 else if(rules.length)result.messages.push('The selected airline prohibits ordinary pets in this mode. Confirm the actual operating carrier before applying its restriction.');
 result.messages.push('Cabin, checked hold and partner cargo are distinct services. Direction, aircraft, class, connections and pet space still require confirmation.');
 return result;
}
async function build(plan,load,airline){
 const pets=plan.petType==='dog-and-cat'?['dog','cat']:[plan.petType],cards=[];
 async function card(role,origin,destination,note){const record=await load(destination);cards.push({role,origin,destination,note,status:'Not validated for entry',url:record?'/country/'+encodeURIComponent(destination):'/getCountryRegulationList',species:pets.map(pet=>{const key=journey.speciesKey(record,pet)||null;return {pet,key,requirements:key?record.regulationsByPetType[key]:null,url:key?'/country/'+encodeURIComponent(destination)+'?petType='+String(key).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''):null}}),originGroups:originGroups(record,pets),sources:journey.safeLinks(record?.officialLinks||[]),missing:!record});}
 await card('Outward',plan.origin,plan.destination,'Review first entry, owner residence, recent travel and the applicable passport/certificate route.');
 const tokens=String(plan.transit||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean).slice(0,8);
 for(const token of tokens)await card('Transit',plan.origin,token,'Country name must match a listed jurisdiction. Sterile airside transit differs from entering, collecting/rechecking a pet or changing airports. Sequence and entry status are unverified.');
 if(!tokens.length)cards.push({role:'Transit',status:'Not validated',note:'No transit countries supplied. Confirm all stops and whether the pet enters each country.',originGroups:[],species:[],sources:[]});
 if(plan.returnDate)await card('Return',plan.destination,plan.origin,'Return rules are a separate journey. Confirm return routing, document eligibility, rabies validity and any pre-departure titre evidence; outward approval does not establish return approval.');
 else cards.push({role:'Return',status:'Not validated',note:'No return date supplied. A future return requires its own country and route review.',originGroups:[],species:[],sources:[]});
 return {cards,airline:eligibility(plan,airline)};
}
module.exports={originGroups,eligibility,build};
