'use strict';
const cache=new Map(),pending=new Map();
async function handle(req,res,next){
 res.set('Cache-Control','private, no-store');
 try{
  const api=require('./nuiteeFlightProduction'),form=api.fields(req.query);api.validate(form,await require('./flightDestinationChoice').verifyProvider(form));
  if(form.tripType==='multicity')return res.status(400).json({error:'Nearby-date comparison is for one-way or round-trip searches.'});
  const offset=req.query.offset===undefined?null:Number(req.query.offset);if(offset!==null&&![-3,-2,-1,1,2,3].includes(offset))return res.status(400).json({error:'Invalid nearby date.'});const key=JSON.stringify({form,offset}),entry=cache.get(key);if(entry&&entry.until>Date.now())return res.json(entry.value);
  let job=pending.get(key);
  if(!job){job=require('./flightNearbyDates').compare(form,{journeys:[]},api.search,offset===null?undefined:[offset]).then(rows=>{const value={rows:rows.filter(r=>!r.selected),currency:form.currency,environment:form.environment};cache.set(key,{value,until:Date.now()+300000});while(cache.size>100)cache.delete(cache.keys().next().value);return value;}).finally(()=>pending.delete(key));pending.set(key,job);}
  return res.json(await job);
 }catch(error){return res.status(400).json({error:error.message||'Nearby prices unavailable.'});}
}
module.exports={handle};

