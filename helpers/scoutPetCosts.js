const SOURCE='https://cms.volaris.com/globalassets/pdfs/eng/ancillariesandfees.en.pdf';
const POLICY='https://cms.volaris.com/en/travel-info/optional-services/fly-with-your-pet/';
let cached,pending;
function parse(text){
 const output={};
 for(const [mode,label] of [['hold','Pet in belly'],['cabin','Pet on board']]){
  const blocks=[...text.matchAll(new RegExp(label+'([\\s\\S]*?)(?=Pet on board|Volaris is with You|$)','g'))].map(m=>m[1]);
  for(const currency of ['USD','MXN']){
   const values=blocks.flatMap(block=>[...block.matchAll(new RegExp('up to\\s*\\$\\s*([0-9,]+(?:\\.[0-9]+)?)\\s*'+currency,'gi'))].map(m=>Number(m[1].replaceAll(',',''))));
   if(!values.length||values.some(n=>!Number.isFinite(n)||n<=0||n>20000))throw Error('Official fee format needs review.');
   output[mode+currency]=Math.max(...values);
  }
 }
 return output;
}
async function tariffs(){
 if(cached&&cached.until>Date.now())return cached.value;
 if(pending)return pending;
 pending=(async()=>{
  const response=await fetch(SOURCE,{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('The official pet fee schedule could not be checked.');
  if(Number(response.headers.get('content-length')||0)>5000000)throw Error('Official fee file exceeds the review limit.');
  const reader=response.body.getReader(),chunks=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>5000000){await reader.cancel();throw Error('Official fee file exceeds the review limit.');}chunks.push(Buffer.from(value));}
  const pdf=await require('pdf-parse')(Buffer.concat(chunks));const rates=parse(pdf.text);
  const feeSourceText=[...pdf.text.matchAll(/Pet in belly[\s\S]*?(?=Volaris is with You)/g)].map(m=>m[0].replace(/\s+/g,' ').trim()).join(' ');
  const value={...rates,text:feeSourceText,source:SOURCE,checkedAt:new Date().toISOString(),policy:POLICY};cached={until:Date.now()+6*3600000,value};return value;
 })().finally(()=>{pending=null;});return pending;
}
function assess(pet,mode){
 if(!['dog','cat'].includes(pet.species))return {blocked:true,message:'This Volaris pet service is listed for dogs and cats only.'};
 if(mode==='cargo')return{blocked:true,message:'Dedicated cargo is a separate service and needs a separate quote.'};
 const carrier=pet.carrierMeasurements||{},combined=Number(pet.weight)+(Number(carrier.carrierWeight)||0);
 const limit=mode==='cabin'?26*0.45359237:45;
 if(Number(pet.weight)>limit||carrier.carrierWeight&&combined>limit)return{blocked:true,message:'Known pet/carrier weight exceeds the published '+(mode==='cabin'?'26 lb cabin':'45 kg checked-hold')+' limit.'};
 if(mode==='cabin'&&['length','width','height'].some((key,i)=>Number(carrier[key])>[44,30,19][i]))return{blocked:true,message:'A saved carrier dimension exceeds the published cabin limit.'};
 if(mode==='hold'&&Number(carrier.height)>90)return{blocked:true,message:'Saved carrier height exceeds the published checked-carrier limit.'};
 return {blocked:false,message:!carrier.carrierWeight?'Add empty carrier weight to check combined weight. Airline confirmation is still required.':'Weight is within the published limit; breed, carrier fit, pet space and all other requirements still need airline confirmation.'};
}
async function estimate(item,dependencies={}){
 if(item.kind!=='flight')return null;
 const mode=['cabin','hold','cargo'].includes(item.petTravelMode)?item.petTravelMode:['cabin','hold'].includes(item.flightForm?.placement)?item.flightForm.placement:'hold';
 const base={mode,source:SOURCE,policy:POLICY,rows:[],totals:{},assumption:'Planning allowance assumes one separate pet-service charge per pet on each flight segment. The airline may price a connecting itinerary differently. These are published service ceilings, not a quote or guaranteed trip maximum.',notIncluded:true};
 const legs=item.flightSegments||[];
 if(legs.some(l=>require('./airlineFeeReferences').code(l.code)!=='Y4')||!legs.length)return require('./allAirlinePetBudget').estimate(item,{...dependencies,volaris:estimate});
 let records=dependencies.records;
 if(!records&&!dependencies.tariffs){try{records=await require('../models/airline').find({airlineCode:'Y4'}).select('airlineCode name petFeeSchedule identityReview').lean();}catch{records=[];}}
 let rates=require('./airlineFeeReferences').volarisRates(item,records||[]);
 if(!rates){try{rates=await (dependencies.tariffs||tariffs)();}catch{return{...base,notice:'The current Volaris tariff could not be refreshed. Review the saved fee references and confirm the exact route price with the airline.'};}}
 base.checkedAt=rates.checkedAt;base.references={cabinUSD:rates.cabinUSD,holdUSD:rates.holdUSD,cabinMXN:rates.cabinMXN,holdMXN:rates.holdMXN};
 const pets=item.selectedPets||[];
 if(!pets.length)return{...base,notice:'Select your saved pets to calculate a route planning allowance. Published international service ceilings are shown below.'};
 if(mode==='cargo')return{...base,rows:pets.flatMap(pet=>legs.map(leg=>({pet:pet.name,route:leg.from+' - '+leg.to,airline:leg.operator||leg.code,currency:'',amount:null,message:'Separate cargo quote required; not included in the trip estimate.'}))),notice:'Dedicated cargo requires a separate quote. The full trip cost is not yet available.'};
 const geography=new Map(),timeline=require('./tripTimeline');
 for(const iata of [...new Set(legs.flatMap(l=>[l.from,l.to]))])geography.set(iata,timeline.countryName(await (dependencies.airport||timeline.airport)(iata,item.environment)));
 for(const pet of pets)for(const leg of legs){
  const status=assess(pet,mode),origin=geography.get(leg.from),destination=geography.get(leg.to);
  const currency=origin==='Mexico'&&destination==='Mexico'?'MXN':new Set([origin,destination]).size===2&&[origin,destination].every(c=>['United States','Mexico'].includes(c))?'USD':'';
  const row={pet:pet.name,route:leg.from+' - '+leg.to,airline:leg.operator||leg.code,currency,amount:null,message:status.message};
  if(require('./airlineFeeReferences').code(leg.code)!=='Y4')row.message='This operating airline needs its own verified fee quote.';
  else if(!currency)row.message='The fee for this route has not been verified.';
  else if(status.blocked)row.message=status.message;
  else{row.amount=rates[mode+currency];base.totals[currency]=(base.totals[currency]||0)+row.amount;}
  base.rows.push(row);
 }
 return base;
}
async function integratedEstimate(item,dependencies={}){if(item.kind!=='flight')return null;return require('./allAirlinePetBudget').estimate(item,{...dependencies,volaris:estimate});}
module.exports={parse,tariffs,assess,estimate:integratedEstimate};
