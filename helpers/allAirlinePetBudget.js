'use strict';
const refs=require('./airlineFeeReferences');
const europe=new Set('AL AD AT BE BG BA HR CY CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MC ME NL MK NO PL PT RO SM RS SK SI ES SE CH TR UA GB VA'.split(' ').map(c=>new Intl.DisplayNames(['en'],{type:'region'}).of(c)));
const normalize=value=>{const s=String(value||'');return /^[A-Z]{2}$/.test(s)?new Intl.DisplayNames(['en'],{type:'region'}).of(s):s;};
const compact=value=>String(value||'').toLowerCase().replace(/[^a-z]/g,'');
function scopeScore(fee,origin,destination,leg,code){
 const scope=String(fee.routeScope||'').replace(/\bUS\b|\bUSA\b/g,'United States'),s=compact(scope),o=compact(origin),d=compact(destination);
 if(/excluding Canary/i.test(scope)&&['ACE','FUE','LPA','GMZ','SPC','VDE','TFN','TFS'].some(c=>c===leg.from||c===leg.to))return 0;
 if(!origin||!destination)return 0;
 if(code==='DL'){
  const regional=['United States','Canada','Puerto Rico','U.S. Virgin Islands'].map(compact);
  return /international/i.test(scope)?(regional.includes(o)&&regional.includes(d)?0:80):(regional.includes(o)&&regional.includes(d)?90:0);
 }
 if(/wholly.*hawaii/i.test(scope))return ['HNL','OGG','LIH','KOA','ITO','MKK','LNY'].includes(leg.from)&&['HNL','OGG','LIH','KOA','ITO','MKK','LNY'].includes(leg.to)?100:0;
 if(/international/i.test(scope)&&!/\b(?:domestic|national)\b/i.test(scope))return origin!==destination?60:0;
 if(/domestic|national|within/i.test(scope)&&origin===destination&&(s.includes(o)||/all domestic/i.test(scope)))return 80;
 if(o&&d&&s.includes(o)&&s.includes(d))return 80;
 if(/Europe/i.test(scope)&&europe.has(origin)&&europe.has(destination))return 50;
 if(/route.specific.*confirmation|eligible.*travel|eligible.*service|all routes|worldwide|all flights|general.*range|route.dependent/i.test(scope))return 20;
 if(/except wholly hawaii/i.test(scope))return 20;
 if(/reported|historical/i.test(scope)&&fee.priceType==='estimate')return 5;
 return 0;
}
function amounts(fee){
 if(fee.priceType==='range'&&Number.isFinite(fee.minAmount)&&Number.isFinite(fee.maxAmount))return [fee.minAmount,fee.maxAmount];
 if(['fixed','estimate','ceiling'].includes(fee.priceType)&&Number.isFinite(fee.amount))return [fee.amount,fee.amount];
 return null;
}
function unit(fee){const b=String(fee.basis||'');return /segment|leg/.test(b)?'segment':/direction|one_way|connecting_journey|per_journey/.test(b)?'direction':/per_booking|per_trip/.test(b)?'booking':'';}
function currency(fee,origin,item,code){
 if(fee.currency)return fee.currency;
 if(code==='DL')return origin==='Canada'?'CAD':europe.has(origin)?'EUR':'USD';
 return fee.currencies?.includes(item.currency)?item.currency:fee.currencies?.includes('USD')?'USD':fee.currencies?.length===1?fee.currencies[0]:'';
}
function directions(legs,item){
 let inbound=false;
 return legs.map((leg,i)=>{if(i&&legs[i-1].to===item.flightForm?.to)inbound=true;return {...leg,code:refs.code(leg.code),direction:leg.direction||(inbound?'INBOUND':'OUTBOUND'),index:i};});
}
async function convert(totals,lowerTotals,target,dependencies={}){
 if(!target||!Object.keys(totals).length)return null;
 if(Object.keys(totals).every(c=>c===target))return {currency:target,amount:totals[target],minAmount:lowerTotals[target],converted:false};
 try{
  const fx=await (dependencies.fx||require('./petBudgetExchange').rates)();
  if(!fx.rates[target]||Object.keys(totals).some(c=>!fx.rates[c]))return null;
  const sum=values=>Math.round(Object.entries(values).reduce((n,[c,a])=>n+a/fx.rates[c]*fx.rates[target],0)*100)/100;
  return {currency:target,amount:sum(totals),minAmount:sum(lowerTotals),converted:true,date:fx.date,source:fx.source};
 }catch{return null;}
}
async function estimate(item,dependencies={}){
 const mode=refs.mode(item),legs=directions(item.flightSegments||[],item);
 let records=dependencies.records;
 if(!records)records=await require('../models/airline').find({airlineCode:{$in:[...new Set(legs.map(l=>l.code))]}}).lean();
 const catalog=refs.catalog(item,records,true);
 const research=item.petFeeResearch;
 if(research?.fingerprint===require('./scoutPetFeeResearch').fingerprint(item)&&Date.now()-Date.parse(research.checkedAt)<21600000){for(const fee of research.fees||[]){if(!require('./scoutPetFeeResearch').allowed(fee.sourceUrl,fee.operatorCode)||fee.mode!==mode)continue;let entry=catalog.find(r=>r.code===fee.operatorCode);if(!entry){entry={code:fee.operatorCode,name:records.find(r=>r.airlineCode===fee.operatorCode)?.name||fee.operatorCode,fresh:true,checkedAt:research.checkedAt,fees:[]};catalog.push(entry);}entry.fees.push({...fee,priceType:fee.priceType==='published'?'estimate':fee.priceType==='up_to'?'ceiling':fee.priceType,routeScope:'Route-specific airline confirmation required',conditions:['Scout extracted this reference for the current trip; airline confirmation is still required.']});}}
 const selected=item.selectedPets?.length?item.selectedPets:null;
 const pets=selected||String(item.flightForm?.pet||'dog').split('-and-').map(species=>({name:species+' (planning assumption)',species}));
 const output={mode,source:'',policy:'',rows:[],totals:{},lowerTotals:{},catalog,notIncluded:true,assumption:'Saved fee references are matched to the selected method, species, route and billing unit. One carrier per pet is assumed. Per-direction charges are counted once across connections on that airline; optional connection surcharges, taxes and acceptance still need confirmation.'};
 if(!selected)output.notice='Planning for '+pets.length+' '+(pets.length===1?'pet':'pets')+' in separate carriers. Select saved pet profiles to check their details. This estimate does not confirm size, breed or space.';
 const countries={};
 await Promise.all([...new Set(legs.flatMap(l=>[l.from,l.to]))].map(async airport=>{countries[airport]=normalize(item.airportCountries?.[airport]||await (dependencies.airport||require('./tripTimeline').airport)(airport,item.environment));}));
 const check=require('./petItineraryCheck').assess({...item,flightSegments:legs,airportCountries:countries,petTravelMode:mode},records);
 const charged=new Map();
 for(let pi=0;pi<pets.length;pi++)for(const leg of legs){
  const pet=pets[pi],record=records.find(r=>refs.code(r.airlineCode)===leg.code),saved=catalog.find(r=>r.code===leg.code),group=legs.filter(l=>l.code===leg.code&&l.direction===leg.direction);
  const row={pet:pet.name,route:leg.from+' - '+leg.to,airline:leg.operator||leg.code,currency:'',amount:null,message:'No applicable '+mode+' price could be matched. Use the airline quote/contact instructions.',label:'Quote needed'};
  const restricted=check.findings.find(f=>f.level==='restricted'&&f.code===leg.code);
  if(restricted){row.message=restricted.text;row.restricted=true;row.label=restricted.ordinaryPetsProhibited?'Unavailable for ordinary travelers':'Not eligible for this itinerary';row.source=restricted.source;output.rows.push(row);continue;}
  if(leg.code==='Y4'&&dependencies.volaris){const calculated=await dependencies.volaris({...item,flightSegments:[leg],selectedPets:[pet]},{...dependencies,records});if(calculated.references){output.references=calculated.references;output.checkedAt=calculated.checkedAt;}if(legs.every(l=>l.code==='Y4'))output.source=calculated.source;if(!output.volarisAssumption){output.assumption+=' Volaris: '+calculated.assumption;output.volarisAssumption=true;}const existing=calculated.rows?.[0];if(existing){Object.assign(row,existing,{label:'Published service ceiling',source:calculated.source});if(row.amount!==null){output.totals[row.currency]=(output.totals[row.currency]||0)+row.amount;output.lowerTotals[row.currency]=(output.lowerTotals[row.currency]||0)+row.amount;}output.rows.push(row);continue;}}
  if((mode==='cabin'&&String(record?.inCompartment).toLowerCase()==='no')||(mode==='hold'&&String(record?.inCargo).toLowerCase()==='no')){row.message='The saved airline policy does not permit ordinary pets in this travel method. Choose another method or airline.';output.rows.push(row);continue;}
  const options=(saved?.fresh?saved.fees:[]).filter(f=>f.mode===mode&&(!f.species?.length||f.species.some(s=>compact(s).includes(compact(pet.species))))).map(f=>{
   const billing=unit(f),origin=countries[(billing==='direction'?group[0]:leg).from],destination=countries[(billing==='direction'?group.at(-1):leg).to];
   return {fee:f,billing,origin,destination,score:require('./checkedPetFeeMatch').score(f,origin,destination,leg)??scopeScore(f,origin,destination,leg,leg.code),values:amounts(f),currency:currency(f,origin,item,leg.code)};
  }).filter(x=>require('./checkedPetFeeMatch').eligible(x.fee,item,pet,countries,leg)&&x.score&&x.values&&x.currency&&x.billing&&x.values.every(n=>n>=0&&Number.isFinite(n))&&(!x.fee.effectiveFrom||String(leg.depart).slice(0,10)>=x.fee.effectiveFrom)&&(!x.fee.effectiveUntil||String(leg.depart).slice(0,10)<=x.fee.effectiveUntil))
  .sort((a,b)=>b.score-a.score||(b.currency===item.currency)-(a.currency===item.currency)||b.values[1]-a.values[1]);
  const chosen=options[0];
  if(chosen&&(chosen.fee.conditions||[]).some(c=>/season.*not confirmed|season dates.*unconfirmed/i.test(c))){const seasonal=options.filter(o=>o.score===chosen.score&&o.currency===chosen.currency&&o.billing===chosen.billing&&(o.fee.conditions||[]).some(c=>/season/i.test(c)));if(seasonal.length>1){chosen.values=[Math.min(...seasonal.map(o=>o.values[0])),Math.max(...seasonal.map(o=>o.values[1]))];chosen.fee={...chosen.fee,priceType:'range',conditions:[...new Set(seasonal.flatMap(o=>o.fee.conditions||[])),'Range covers saved seasonal prices; applicable season dates still need airline confirmation.']};}}
  if(chosen){
   const key=[pi,leg.code,chosen.billing,chosen.billing==='segment'?leg.index:chosen.billing==='direction'?leg.direction:'trip'].join('|');
   row.currency=chosen.currency;row.source=chosen.fee.sourceUrl;row.checkedAt=saved.checkedAt;row.basis=chosen.fee.basis;row.conditions=chosen.fee.conditions||[];row.priceType=chosen.fee.priceType;
   if(charged.has(key)){row.amount=0;row.minAmount=0;row.included=true;row.message='Included in the '+chosen.billing+' allowance shown for '+charged.get(key)+'.';}
   else{
    row.minAmount=chosen.values[0];row.amount=chosen.values[1];row.label=chosen.fee.priceType==='ceiling'?'Published ceiling for planning':chosen.fee.priceType==='range'?'Published planning range':chosen.score===5?'Comparable-route estimate':'Pet fee estimate';
    row.message=(chosen.fee.calculation?.pointOfSaleUnconfirmedEstimate&&!item.pointOfSaleCountry?'Estimate assumes tickets sold outside Paraguay, Peru and Dominican Republic. Aerolíneas must confirm its price for your booking. ':'')+(chosen.fee.calculation?.generalPlanningRange?'Range spans published route/crate categories; exact category and extra charges require airline confirmation. ':'')+(chosen.score===5?'Historical comparable route: '+chosen.fee.routeScope+'. ':'')+'One charge per pet/carrier per '+chosen.billing+'. Airline confirmation required.';
    charged.set(key,row.route);
    output.totals[row.currency]=(output.totals[row.currency]||0)+row.amount;output.lowerTotals[row.currency]=(output.lowerTotals[row.currency]||0)+row.minAmount;
   }
  }else if(saved?.fees.some(f=>f.mode!==mode)){row.message+=' Other travel methods have saved fees; those are not charges for '+mode+'.';}
  output.rows.push(row);
 }
 output.convertedTotal=await convert(output.totals,output.lowerTotals,item.currency,dependencies);
 return output;
}
module.exports={estimate,scopeScore,amounts,unit,convert,directions};

