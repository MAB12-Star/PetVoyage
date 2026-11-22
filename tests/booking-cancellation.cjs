'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {create,boundary,hotelQuote,flightQuote,observe}=require('../helpers/bookingCancellation');
const base=()=>({id:'11111111-1111-1111-1111-111111111111',owner:'owner',kind:'hotel',environment:'sandbox',stage:'booked',csrf:'token',name:'Test hotel',total:100,currency:'USD',receipt:{id:'provider-booking',status:'CONFIRMED'},hotelSettings:{checkin:'2099-01-01'},flightSegments:[{depart:'2099-01-01T12:00:00Z'}]});
const policy=(fee,at='2000-01-01 00:00:00')=>({cancelTime:at,amount:fee,currency:'USD',type:'amount',timezone:'GMT'});
const booking=(fee=0)=>({bookingId:'provider-booking',status:'CONFIRMED',bookedRooms:[{cancellationPolicies:{refundableTag:'RFN',cancelPolicyInfos:[policy(fee)]}}]});
let i=base();assert.equal(hotelQuote(i,booking()).refund,100);assert.equal(hotelQuote(i,booking(100)).refund,0);assert.equal(hotelQuote(i,booking(25)).deadlinePassed,true);
assert.equal(hotelQuote(i,{...booking(),bookedRooms:[{cancellationPolicies:{refundableTag:'RFN',cancelPolicyInfos:[{...policy(1),timezone:'America/New_York'}]}}]}).allowed,false);
assert.equal(hotelQuote(i,{}).allowed,false);
const rollover={...booking(),bookedRooms:[{cancellationPolicies:{refundableTag:'RFN',cancelPolicyInfos:[policy(50,'2030-01-01 12:00:00')]}}]};
assert.equal(hotelQuote(i,rollover,Date.parse('2030-01-01T11:59:00Z')).fee,0);assert.equal(hotelQuote(i,rollover,Date.parse('2030-01-01T12:00:00Z')).fee,50);
assert.equal(boundary({...i,hotelSettings:{checkin:'2000-01-01'}}).includes('passed'),true);
assert.equal(boundary({...i,kind:'flight',flightSegments:[{depart:'2000-01-01T12:00:00Z'}]}).includes('departed'),true);
assert.equal(boundary({...i,rehearsalId:'fake'}).includes('fictional'),true);
const fq={isRefundable:true,refund:{display:{amount:80,currency:'USD'}},penalty:{display:{amount:20,currency:'USD'}},confidence:'estimated',destination:'original_payment'};
assert.equal(flightQuote(i,fq).refund,80);assert.equal(flightQuote(i,{...fq,refund:{amount:80,currency:'EUR'}}).allowed,false);assert.equal(flightQuote(i,{isVoidable:false,isRefundable:false}).allowed,false);
observe(i,{status:'CONFIRMED',cancelIntentAt:'2030-01-01'});assert.equal(i.cancellation.state,'pending');observe(i,{status:'CANCELLED_WITH_CHARGES'});assert.equal(i.cancellation.state,'cancelled');
function harness(kind='hotel'){
 let saved=base();saved.kind=kind;let locked=false,cancels=0,reads=0,syncs=0,fee=0,outcome='CANCELLED',fail=false;
 const store={get:async(id,owner)=>owner==='owner'?structuredClone(saved):null,claim:async()=>{if(locked)return null;locked=true;return {...structuredClone(saved),_lease:'lock'};},save:async item=>{saved=structuredClone(item);delete saved._lease;},release:async()=>{locked=false;},recordBooking:async()=>{}};
 const provider={request:async(k,e,endpoint,body,method)=>{assert.equal(e,'sandbox');assert(endpoint.includes('provider-booking'));if(method==='GET'){reads++;return endpoint.endsWith('cancellations')?{...fq,penalty:{display:{amount:fee,currency:'USD'}}}:booking(fee);}assert.equal(method,kind==='flight'?'POST':'PUT');assert.equal(endpoint,'bookings/provider-booking'+(kind==='flight'?'/cancellations':''));cancels++;if(fail){const err=Error('timeout');err.uncertain=true;throw err;}return {bookingId:'provider-booking',status:outcome,cancellation_fee:fee,refund_amount:100-fee,currency:'USD'};}};
 const handler=create({store,provider,reconcile:async()=>false,workspace:{sync:async()=>{syncs++;}}}).handle;
 async function run(body={},options={}){const result={};const req={method:options.method||'POST',params:{id:saved.id},user:{_id:options.owner||'owner',role:options.role||'admin'},body:{csrf:'token',...body},get:k=>k==='origin'?(options.origin||'https://www.petvoyage.ai'):''};const res={set(){return this;},sendStatus(n){result.status=n;return this;},status(n){result.status=n;return this;},send(s){result.text=s;return this;},render(t,v){result.view=v;return this;}};await handler(req,res,e=>{throw e;});return result;}
 return {run,state:()=>saved,counts:()=>({cancels,reads,syncs}),setFee:n=>fee=n,setOutcome:s=>outcome=s,setFailure:()=>fail=true,lock:()=>locked=true};
}
(async()=>{
 let h=harness();await h.run({}, {method:'GET'});assert.equal(h.counts().reads,0);assert.equal((await h.run({action:'review'},{owner:'other'})).status,404);assert.equal((await h.run({action:'confirm'},{origin:'https://evil.test'})).status,403);assert.equal((await h.run({action:'review',csrf:'bad'})).status,403);assert.equal((await h.run({action:'review'},{role:'member'})).status,403);
 await h.run({action:'confirm',quoteToken:'no',confirmCancellation:'yes'});assert.equal(h.counts().cancels,0);
 await h.run({action:'review'});let token=h.state().cancellationQuote.token;
 h.state().cancellationQuote.expires=0;await h.run({action:'confirm',quoteToken:token,confirmCancellation:'yes'});assert.equal(h.counts().cancels,0);await h.run({action:'review'});token=h.state().cancellationQuote.token;
 await h.run({action:'confirm',quoteToken:token});assert.equal(h.counts().cancels,0);
 h.setFee(25);await h.run({action:'confirm',quoteToken:token,confirmCancellation:'yes'});assert.equal(h.counts().cancels,0);assert.equal(h.state().cancellationQuote.value.fee,25);
 token=h.state().cancellationQuote.token;await h.run({action:'confirm',quoteToken:token,confirmCancellation:'yes'});assert.equal(h.counts().cancels,1);assert.equal(h.state().receipt.status,'CANCELLED');await h.run({action:'confirm',quoteToken:token,confirmCancellation:'yes'});assert.equal(h.counts().cancels,1);
 h=harness('flight');h.setOutcome('CONFIRMED');await h.run({action:'review'});token=h.state().cancellationQuote.token;await h.run({action:'confirm',quoteToken:token,confirmCancellation:'yes'});assert.equal(h.state().cancellation.state,'pending');await h.run({action:'confirm',quoteToken:token,confirmCancellation:'yes'});assert.equal(h.counts().cancels,1);await h.run({action:'refresh'});assert.equal(h.state().cancellation.state,'pending');
 h=harness();h.setFailure();await h.run({action:'review'});token=h.state().cancellationQuote.token;await h.run({action:'confirm',quoteToken:token,confirmCancellation:'yes'});assert.equal(h.state().cancellation.state,'uncertain');await h.run({action:'confirm',quoteToken:token,confirmCancellation:'yes'});assert.equal(h.counts().cancels,1);
 h=harness();h.lock();assert.equal((await h.run({action:'review'})).status,409);assert.equal(h.counts().cancels,0);
 const ejs=require('ejs'),template=fs.readFileSync(path.join(__dirname,'../views/experience/bookingCancellation.ejs'),'utf8');
 for(const state of ['review','pending','cancelled','uncertain']){const item=base();item.cancellation={state};item.cancellationQuote={token:'quote'};const html=ejs.render(template,{layout(){},item,blocked:state==='review'?'':boundary(item),message:'',quote:state==='review'?{allowed:true,fee:20,refund:80,currency:'USD',destination:'original_payment'}:undefined,csrf:'token',money:(v,c)=>c+' '+v});assert(html.includes('Contact PetVoyage'));assert.equal(html.includes('Confirm cancellation'),state==='review');}
 console.log('PASS cancellation policies, deadline rollover, missing/ambiguous terms, ownership/CSRF/origin/admin, explicit consent, re-quote change, pending/uncertain no retry, duplicate prevention, locking, escaped UI states. Provider and storage mocked; no real cancellations.');
})().catch(e=>{console.error(e);process.exitCode=1;});
