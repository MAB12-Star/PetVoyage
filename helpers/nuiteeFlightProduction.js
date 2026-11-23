const guestCountries=require('../data/nuitee-guest-countries.json');
const {readFile}=require('node:fs/promises');
const {homedir}=require('node:os');
const {join}=require('node:path');
const Airline=require('../models/airline');
let activeSearches=0;
const plain=value=>String(value||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
function fields(query){
 const text=(name,length=80)=>typeof query[name]==='string'?query[name].trim().slice(0,length):'';
 const form={
  from:(text('from',3)||text('departureAirport',3)).toUpperCase(),
  to:(text('to',3)||text('destinationAirport',3)).toUpperCase(),
  depart:text('depart',10)||text('departureDate',10),returnDate:text('returnDate',10),
  adults:/^[1-9]$/.test(text('adults',1))?Number(text('adults',1)):1,
  children:text('children',35),infants:/^[0-2]$/.test(text('infants',1))?Number(text('infants',1)):0,
  currency:['USD','CAD','EUR','GBP','MXN'].includes(text('currency',3))?text('currency',3):'USD',
  country:text('country',2).toUpperCase(),
  pet:['dog','cat','dog-and-cat','bird','other'].includes(text('pet'))?text('pet'):'dog',
  breed:text('breed'),weight:text('weight',8),dimensions:text('dimensions',40),
  cabin:['Economy','PremiumEconomy','Business','First'].includes(text('cabin'))?text('cabin'):'Economy',
  nonstop:query.nonstop==='1',refundable:query.refundable==='1',
  environment:query.environment==='production'?'production':'sandbox',
  sort:['best','price','stops','duration'].includes(text('sort'))?text('sort'):'best',bags:['any','cabin','checked','cabin_checked'].includes(text('bags'))?text('bags'):'any',
  placement:['any','cabin','hold'].includes(text('placement'))?text('placement'):'any',
  fromText:text('fromText',220)||text('departureCity',220),toText:text('toText',220)||text('destinationCity',220)||text('destination',220),airlineText:text('airlineText',160),airline:text('airline',3).toUpperCase(),maxPrice:text('maxPrice',10)
 };
 if(query.showAllAirlines==='1'){form.airline='';form.airlineText='';}
 return require('./flightDestinationChoice').apply(require('./flightTripTypes').read(form,query),query);
}
function validate(form,providerVerified=false){
 require('./flightDestinationChoice').validate(form,providerVerified);
 const validDate=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
 if(!/^[A-Z]{3}$/.test(form.from)||!/^[A-Z]{3}$/.test(form.to)||form.from===form.to)throw Error('Choose two different three-letter airport codes.');
 if(!validDate(form.depart)||form.depart<new Date().toISOString().slice(0,10))throw Error('Choose a valid future departure date.');
 const maxDate=new Date();maxDate.setMonth(maxDate.getMonth()+11);
 if(new Date(form.depart)>maxDate)throw Error('Choose a departure within the next 11 months.');
 if(form.returnDate&&(!validDate(form.returnDate)||form.returnDate<form.depart||new Date(form.returnDate)>maxDate))throw Error('Choose a return date after departure and within the next 11 months.');
 if(form.country&&!guestCountries.some(country=>country.code===form.country))throw Error('Choose a valid booking country, or leave it blank.');
 const children=form.children?form.children.split(',').map(value=>value.trim()):[];
 if(children.length>6||children.some(value=>!/^\d+$/.test(value)||Number(value)<2||Number(value)>11))throw Error('Enter child ages from 2 to 11, separated by commas.');
 if(form.infants>form.adults)throw Error('Each infant needs an accompanying adult.');
 require('./flightTripTypes').validate(form);
 return children.map(Number);
}
function policyMatch(record,pet,operator){
 if(!record)return {name:'Policy not found',cabin:'Unknown',hold:'Unknown',cargo:'Confirm dedicated cargo service',details:[],url:''};
 const feeReferences=require('./airlineFeeReferences').catalog({flightSegments:[{code:record.airlineCode,operator}]},[record],true);
 if(!require('./airlineIdentity').matchesOperatingCarrier(record,[{code:record.airlineCode,operator}])||record.identityReview?.status==='blocked'||record.identityReview?.policyNeedsReview||record.petFeeSchedule?.status==='identity_review_required')return {name:'Airline policy needs verification',cabin:'Unknown',hold:'Unknown',cargo:'Confirm with operating airline',details:[['Policy review','The stored airline identity or policy source needs verification. Do not rely on this record for pet acceptance.']],url:'',official:'',feeReferences};
 const species=Array.isArray(pet)?pet:pet==='dog-and-cat'?['dog','cat']:[pet];
 function supported(flag,animals){
  const list=(animals||[]).map(value=>plain(value).toLowerCase()).join(' ');
  if(String(flag).toLowerCase()!=='yes')return 'Not listed as permitted';
  return species.every(animal=>list.includes(animal))?'Listed for your pet type':'Species needs confirmation';
 }
 return {
  feeReferences,name:record.name,url:'/airlines/'+encodeURIComponent(record.slug),official:/^https:\/\//.test(record.petPolicyURL||'')?record.petPolicyURL:'',
  cabin:require('./petServiceEligibility').label(record,'cabin',supported(record.inCompartment,record.inCompartmentAnimals)),
  hold:require('./petServiceEligibility').label(record,'hold',supported(record.inCargo,record.inCargoAnimals)),
  cargo:require('./petServiceEligibility').label(record,'cargo',record.petShipping==='yes'?'Pet shipping is listed; confirm separately':'Confirm dedicated cargo service'),
  eligibilityNotes:['cabin','hold','cargo'].flatMap(mode=>require('./petServiceEligibility').conditions(record,mode)),
  details:[
   ['Cabin policy',record.inCompartmentDetails],['Cabin carrier',record.carrierCompartmentDetails],
   ['Permitted cabin species',(record.inCompartmentAnimals||[]).join(', ')||'Not specified; confirm with the airline'],['Permitted checked-hold species',(record.inCargoAnimals||[]).join(', ')||'Not specified or ordinary-traveler service not listed'],
   ['Hold / cargo policy',record.inCargoDetails],['Hold / cargo carrier',record.carrierCargoDetails],
   ['Breed restrictions',record.dangerousBreedList],['Short-nosed breeds',record.brachycephalicBreedList],
   ['Health certificate',record.healthCertificate],['Vaccinations',record.healthVaccinations],['Identification',record.microchip],
   ['Policy summary',record.ImprovedPetPolicySummary||record.PetPolicySummary]
  ].map(([label,value])=>[label,plain(value)]).filter(([,value])=>value)
 };
}
async function search(form,options={}){
 const childAges=validate(form,await require('./flightDestinationChoice').verifyProvider(form));
 if(activeSearches>=2)throw Error('Two searches are already running. Please try again shortly.');
 activeSearches++;
 try{
  const production=form.environment==='production';
  const key=(await readFile(join(homedir(),production?'.petvoyage-nuitee-production':'.petvoyage-nuitee-sandbox'),'utf8')).trim();
  if(!(production?/^prod[_-]/:/^sand(?:box)?[_-]/).test(key))throw Error('The selected environment is unavailable.');
  const legs=require('./flightTripTypes').legs(form);
  const response=await fetch('https://api.liteapi.travel/v3.0/flights/rates',{signal:AbortSignal.timeout(options.timeoutMs||25000),
   method:'POST',redirect:'error',
   headers:{'X-API-Key':key,'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify({legs,adults:form.adults,children:childAges.length,childrenAges:childAges,infants:form.infants,
    currency:form.currency,...(form.country?{country:form.country}:{}),cabinClass:form.cabin==='PremiumEconomy'?'PREMIUM_ECONOMY':form.cabin.toUpperCase()})
  });
  if(response.status===403)throw Error('Nuitée has not enabled flight access for this environment.');
  if(!response.ok)throw Error('Nuitée flight search returned HTTP '+response.status+'. Try again shortly.');
  const payload=await response.json();
  if(payload.error)throw Error('Nuitée could not return flight offers for this search.');
  if(production&&payload.sandbox===true)throw Error('Nuitée returned sandbox data for a production search.');
  const journeys=(Array.isArray(payload.data)?payload.data:[]).flatMap(group=>Array.isArray(group.journeys)?group.journeys:[]);
  const codes=[...new Set(journeys.flatMap(journey=>(journey.segments||[]).map(segment=>String(segment.carrier?.operatingCode||'').toUpperCase())).filter(Boolean))];
  const records=await Airline.find({airlineCode:{$in:codes}}).lean();
  const policies=new Map(records.map(record=>[String(record.airlineCode).toUpperCase(),record]));
  const all=journeys.map(journey=>{
   const segments=(journey.segments||[]).map(segment=>({
    durationMinutes:Number.isFinite(segment.duration?.minutes)?segment.duration.minutes:null,stopCount:Number(segment.stopCount)||0,
    direction:segment.direction,from:segment.originCode,to:segment.destinationCode,depart:segment.departureTime,arrive:segment.arrivalTime,
    operator:segment.carrier?.operatingName||'Operating airline unavailable',code:String(segment.carrier?.operatingCode||'').trim().toUpperCase(),
    marketing:segment.carrier?.marketingName||'',marketingCode:String(segment.carrier?.marketingCode||'').trim().toUpperCase(),number:segment.flight?.operatingNumber||'',
    logo:/^https:\/\//.test(segment.carrier?.operatingLogo||'')?segment.carrier.operatingLogo:'',
    key:segment.segmentKey,policy:policyMatch(policies.get(String(segment.carrier?.operatingCode||'').toUpperCase()),form.pet,segment.carrier?.operatingName)
   }));
   require('./flightTripTypes').markSegments(segments,form);
   const offers=(journey.offers||[]).filter(offer=>Number.isFinite(offer.pricing?.display?.total)&&offer.pricing.display.currency===form.currency)
    .filter(offer=>!form.refundable||offer.terms?.refundable===true)
    .filter(offer=>!form.maxPrice||Number(offer.pricing.display.total)<=Number(form.maxPrice))
    .filter(offer=>require('./flightSearchExperience').baggageMatches(offer,form.bags))
    .sort((a,b)=>a.pricing.display.total-b.pricing.display.total)
    .map(offer=>({offerId:offer.offerId,amount:offer.pricing.display.total,currency:form.currency,fare:plain(offer.fare?.family),refundable:offer.terms?.refundable===true,
      terms:require('./flightFareDisplay').terms(offer),bags:(offer.baggage?.included||[]).map(require('./flightFareDisplay').baggage),features:(offer.fare?.features||[]).filter(feature=>feature.status==='included').map(feature=>plain(feature.description)).filter(Boolean),
      petServices:(offer.servicesAttachable?.groups||[]).filter(group=>group.category==='pet').flatMap(group=>group.services||[])
       .map(service=>({name:plain(service.name),amount:service.pricing?.display?.amount,currency:service.pricing?.display?.currency,segment:service.segmentKey}))}));
   require('./flightFareDisplay').decorate(offers);
   const itineraryCheck=require('./petItineraryCheck').assess({flightSegments:segments,flightForm:form,petTravelMode:form.placement==='hold'?'hold':'cabin'},records);
   const holdCheck=require('./petItineraryCheck').assess({flightSegments:segments,flightForm:form,petTravelMode:'hold'},records);
   return {itineraryCheck,segments,offers,fareGroups:require('./flightFareDisplay').groups(offers),duration:journey.totalDuration?.minutes||null,
    cabin:segments.length>0&&segments.every(segment=>segment.policy.cabin==='Listed for your pet type'),
    hold:holdCheck.status!=='restricted'&&segments.length>0&&segments.every(segment=>segment.policy.hold==='Listed for your pet type'),
    direct:segments.length===legs.length};
  }).filter(journey=>journey.offers.length&&journey.segments.length)
   .filter(journey=>!form.nonstop||journey.direct)
   .filter(journey=>form.placement==='any'||journey[form.placement])
   .sort((a,b)=>a.offers[0].amount-b.offers[0].amount);
  const matching=require('./flightSearchExperience').rank(all.filter(journey=>require('./flightAirlineFilter').matches(journey,form.airline)),form,legs.length);
  const alternatives=form.airline&&!matching.length?require('./flightSearchExperience').rank(all,form,legs.length):[];
  return {searchTabs:require('./flightSearchExperience').tabs(matching.length?matching:alternatives,form),journeys:matching.slice(0,30),total:matching.length,alternatives:alternatives.slice(0,30),alternativeTotal:alternatives.length,airlines:codes,airlineChoices:require('./flightAirlineFilter').choices(all,form),allAirlinesHref:require('./flightSearchReturnUrl')({flightForm:{...form,airline:'',airlineText:''}})};
 }finally{activeSearches--;}
}
async function show(req,res,next){
 const form=fields(req.query); if(req.user?.role!=='admin')form.environment='production';
 let result=null,error='';
 res.set('Cache-Control','private, no-store');const landingSeo=require('./publicTravelSeo').build(req,'flight');res.set('X-Robots-Tag',landingSeo.robots);
 if(req.query.nuiteeSearch==='1'&&!require('./customerTravelAccess').searchBudget(req))return res.status(429).send('Please wait a few minutes before searching again.');
 if(req.query.nuiteeSearch==='1'){
  try{result=await search(form);req.session.flightAirlineOptions={key:[form.from,form.to,form.depart,form.returnDate,form.environment].join('|'),choices:result.airlineChoices,at:Date.now()};
if(!result.total&&result.alternativeTotal){result={...result,journeys:result.alternatives,total:result.alternativeTotal,showingAlternatives:true};}
const routeRuleCache=new Map();
for(const journey of result.journeys){
 const key=journey.segments.map(s=>s.from+'-'+s.to+'-'+s.depart).join('|');
 if(!routeRuleCache.has(key))routeRuleCache.set(key,await require('./tripTimeline').rules({kind:'flight',receipt:{},environment:form.environment,flightForm:form,flightSegments:journey.segments}).catch(()=>[]));
 journey.routeRequirements=routeRuleCache.get(key);
}
// Nearby fares load through a bounded, cached admin endpoint after the main results.
for(const journey of result.journeys)for(const offer of journey.offers){
 offer.selectionId=offer.offerId?await require('./productionTravelCheckout').keep(req,{
 kind:'flight',environment:form.environment,flightForm:result.showingAlternatives?{...form,airline:'',airlineText:''}:form,flightSegments:journey.segments.map(({from,to,code,operator,key,depart,arrive,logo,direction})=>({from,to,code,operator,key,depart,arrive,logo,direction})),segmentLabels:Object.fromEntries(journey.segments.map(s=>[s.key,s.from+' → '+s.to])),offerId:offer.offerId,amount:offer.amount,currency:offer.currency,name:form.from+' → '+form.to,image:'',
 lines:[form.depart+(form.returnDate?' to '+form.returnDate:''),offer.fare||'Passenger fare',form.adults+' adult(s), '+(form.children?form.children.split(',').length:0)+' child(ren), '+form.infants+' infant(s)',...journey.segments.map(segment=>segment.from+' → '+segment.to+' · '+segment.operator),...offer.bags,...offer.terms],
 petLines:[form.pet+' · '+(form.breed||'Breed not supplied')+' · '+(form.weight||'?')+' kg including carrier · '+(form.dimensions||'Carrier dimensions not supplied'),...journey.segments.map(segment=>segment.operator+': cabin '+segment.policy.cabin+'; hold/cargo '+segment.policy.hold),'Per-leg pet space and service availability have not been confirmed.']
 }):'';
}
}catch(err){error=err.message;}
 }
 try{res.render('regulations/flightShopping',{isAdmin:req.user?.role==='admin',airportLabel:require('./flightDestinationChoice').airportLabel,...landingSeo,form,result,error,guestCountries,destinationChoice:require('./flightDestinationChoice').choice(form),nearbyTiles:result&&form.tripType!=='multicity'?require('./flightNearbyDates').tiles(form,result.showingAlternatives?{journeys:[]}:result):[]});}
 catch(err){next(err);}
}
module.exports={show,search,fields,validate,policyMatch};
