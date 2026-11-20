'use strict';
const cache=new Map(),pending=new Map();
function clean(query){return Object.fromEntries(Object.entries(query).filter(([k,v])=>typeof v==='string'&&k.length<40&&v.length<=220));}
async function handle(req,res,next){
 res.set('Cache-Control','private, no-store');if(!require('./bookingWorkspace').sameSite(req))return res.sendStatus(403);
 try{const query=clean(req.query),kind=req.params.kind;if(!['flights','hotels'].includes(kind))return res.sendStatus(404);
 const key=String(req.user._id)+':'+kind+':'+new URLSearchParams(query);for(const [k,v] of cache)if(v.until<Date.now())cache.delete(k);while(cache.size>40)cache.delete(cache.keys().next().value);
 if(cache.has(key))return res.json(cache.get(key).value);
 if(!pending.has(key)){if(pending.size>=4)return res.status(429).json({error:'Search is busy. Please try again shortly.'});
 pending.set(key,(async()=>{
 const clone=Object.create(req);Object.defineProperty(clone,'query',{value:{...query,...(kind==='flights'?{nuiteeSearch:'1'}:{search:'1',pets:['allowed','review'].includes(query.pets)?query.pets:'allowed'})}});
 let locals;const capture={set:()=>capture,render:(view,data)=>{locals=data;}};
 await require(kind==='flights'?'./nuiteeFlightProduction':'./nuiteeHotelProduction').show(clone,capture,error=>{throw error;});
 if(!locals)throw Error('No search results were returned.');
 if(locals.error)throw Error(locals.error);
 const html=await require('ejs').renderFile(require('path').join(__dirname,'../views/partials/scoutBookingResults.ejs'),{kind,data:locals});
 const value={html,checkedAt:new Date().toISOString()};cache.set(key,{value,until:Date.now()+180000});return value;
 })().finally(()=>pending.delete(key)));}
 return res.json(await pending.get(key));
 }catch(error){return res.status(400).json({error:error.message||'Search unavailable. Please try again.'});}
}
module.exports={handle,clean};
