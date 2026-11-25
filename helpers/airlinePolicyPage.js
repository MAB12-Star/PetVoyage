'use strict';
const {safe,build:guidance}=require('./petQuoteGuidance');
const numeric=f=>['fixed','estimate','ceiling','range','from'].includes(f.priceType)&&(Number.isFinite(f.amount)||Number.isFinite(f.minAmount));
const currency=f=>String(f.currency||'').toUpperCase();
const plain=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
function build(airline,requestedCurrency){
 const supported=['USD','CAD','MXN','EUR','GBP','CHF','AUD','NZD','BRL','JPY','INR','ZAR'];
 const displayCurrency=supported.includes(String(requestedCurrency||'').toUpperCase())?String(requestedCurrency).toUpperCase():'USD';
 const schedule=airline.petFeeSchedule||{},all=schedule.fees||[];
 const modes=['cabin','hold','cargo'].map(mode=>{
  const guide=guidance({kind:'flight',petTravelMode:mode,flightSegments:[{code:airline.airlineCode,operator:airline.name,policy:{official:airline.petPolicyURL}}]},[airline])[0];
  const fees=all.filter(f=>f.mode===mode),priced=fees.filter(numeric),currencies=[...new Set(priced.map(currency).filter(Boolean))];
  const selectedCurrency=currencies.includes(displayCurrency)?displayCurrency:currencies.includes('USD')?'USD':currencies[0];
  const rows=priced.filter(f=>{const choices=priced.filter(other=>other.routeScope===f.routeScope).map(currency);const preferred=choices.includes(displayCurrency)?displayCurrency:choices.includes('USD')?'USD':choices[0];return currency(f)===preferred;}).filter(f=>/^[A-Z]{3}$/.test(currency(f))).map(f=>{
   const money=n=>new Intl.NumberFormat('en',{style:'currency',currency:currency(f),currencyDisplay:'code',maximumFractionDigits:2}).format(n);
   const price=f.priceType==='range'?money(f.minAmount)+'–'+money(f.maxAmount):f.priceType==='from'?'From '+money(f.amount):money(f.amount);
   return {...f,price,source:safe(f.sourceUrl),basisLabel:String(f.basis||'').replace(/_/g,' '),conditions:(f.conditions||[]).filter(Boolean)};
  });
  const groups=[];
  for(const row of rows){const key=[row.routeScope,row.price,row.basisLabel,row.conditions.join('|')].join('::');const existing=groups.find(g=>g.key===key);if(existing)continue;groups.push({...row,key});}
  const blocked=guide?.unavailable;const restrictedReference=!!blocked&&airline.airlineCode==='AA'&&mode==='hold';
  return {mode,id:mode==='hold'?'checked-pets':mode==='cargo'?'pet-cargo':'cabin-pets',title:mode==='hold'?'Checked pets':mode==='cargo'?'Separate pet cargo':'Pets in the cabin',description:mode==='hold'?'Your pet travels in the aircraft hold as checked baggage on your passenger flight.':mode==='cargo'?'A separate live-animal shipment, arranged with the airline’s cargo team or an approved pet shipper.':'Your pet travels with you in a carrier that fits under the seat.',guide,blocked,
   details:mode==='cabin'?airline.inCompartmentDetails:mode==='hold'?airline.inCargoDetails:airline.petCargoDetails||'',carrier:mode==='cabin'?airline.carrierCompartmentDetails:mode==='hold'?airline.carrierCargoDetails:'',
   animals:[].concat((mode==='cabin'?airline.inCompartmentAnimals:mode==='hold'?airline.inCargoAnimals:[])||[]),restrictedReference,fees:blocked&&!restrictedReference?[]:groups,currency:selectedCurrency,currencyFallback:rows.some(f=>currency(f)!==displayCurrency),
   status:blocked?'Unavailable for ordinary pet travel':(guide?.availabilityLabel || (rows.length?'Saved fee references':mode==='cargo'?'Request a cargo quote':'Confirm availability and price')),
   notes:require('./petServiceEligibility').conditions(airline,mode)};
 });
 return {modes,displayCurrency,supported,checkedAt:schedule.checkedAt||'',summary:plain(airline.ImprovedPetPolicySummary||airline.PetPolicySummary),official:safe(airline.petPolicyURL),scheduleNotes:schedule.notes||[]};
}
module.exports={build};
