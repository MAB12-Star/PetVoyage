'use strict';
const SOURCE='https://cms.volaris.com/globalassets/pdfs/eng/ancillariesandfees.en.pdf';
const code=value=>String(value||'').trim().toUpperCase();
const mode=item=>['cabin','hold','cargo'].includes(item.petTravelMode)?item.petTravelMode:['cabin','hold','cargo'].includes(item.flightForm?.placement)?item.flightForm.placement:'hold';
function safe(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
function catalog(item,records,allModes=false){
 const legs=(item.flightSegments||[]).map(l=>({...l,code:code(l.code)})),codes=new Set(legs.map(l=>l.code));
 return (records||[]).filter(r=>codes.has(code(r.airlineCode))&&require('./airlineIdentity').matchesOperatingCarrier(r,legs)&&r.petFeeSchedule?.checkedAt&&Date.now()>=Date.parse(r.petFeeSchedule.checkedAt)&&['verified','partial','quote_required','calculator_required'].includes(r.petFeeSchedule.status)).map(r=>{
 const schedule=r.petFeeSchedule,fresh=Date.now()-Date.parse(schedule.checkedAt)<30*86400000;
 return {code:code(r.airlineCode),name:r.name,status:schedule.status,checkedAt:schedule.checkedAt,fresh,notes:schedule.notes||[],fees:(schedule.fees||[]).filter(f=>(allModes||f.mode===mode(item))&&safe(f.sourceUrl))};
 }).filter(r=>r.fees.length);
}
function volarisRates(item,records){
 const carrier=catalog(item,records,true).find(r=>r.code==='Y4'&&r.fresh);if(!carrier)return null;
 const rows=carrier.fees.filter(f=>f.sourceUrl===SOURCE&&f.priceType==='ceiling'&&Number.isFinite(f.amount)&&f.amount>0),rates={};
 for(const m of ['cabin','hold'])for(const currency of ['USD','MXN']){
  const fees=rows.filter(f=>f.mode===m&&f.currency===currency&&(currency==='USD'?/international/i.test(f.routeScope||''):/within\s*mexico|domestic|^national/i.test(f.routeScope||'')));
  if(!fees.length)return null;
  rates[m+currency]=Math.max(...fees.map(f=>f.amount));
 }
 return {...rates,source:SOURCE,checkedAt:carrier.checkedAt,fromDatabase:true};
}
module.exports={catalog,volarisRates,mode,code};
