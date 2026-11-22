'use strict';
const {randomUUID,createHash,timingSafeEqual}=require('node:crypto');
const first=v=>Array.isArray(v)?v[0]:v;
const finalStatus=s=>/^CANCELLED(?:_WITH_CHARGES)?$/i.test(s||'');
const amount=(v,currency)=>{const p=v?.display||v;return Number.isFinite(p?.amount)&&p.amount>=0&&p.currency===currency?Math.round(p.amount*100)/100:null;};
const same=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
function observe(item,booking){
 if(!booking)return;
 if(finalStatus(booking.status)){
  item.cancellation={...item.cancellation,state:'cancelled',updatedAt:new Date().toISOString(),result:booking.cancellation||item.cancellation?.result};
  delete item.cancellationQuote;
 }
 else if(booking.cancelIntentAt)item.cancellation={...item.cancellation,state:'pending',requestedAt:booking.cancelIntentAt};
}
function boundary(item,now=Date.now()){
 if(item.rehearsalId)return 'This fictional rehearsal cannot cancel a provider reservation.';
 if(!item.receipt?.id)return 'A confirmed provider booking is required. Check the booking status first.';
 if(finalStatus(item.receipt.status)||item.cancellation?.state==='cancelled')return 'This booking is already cancelled.';
 if(item.cancellation?.state==='pending'||item.cancellation?.state==='uncertain')return 'Your cancellation is awaiting confirmation. Check its status; do not submit another request.';
 if(!/^(CONFIRMED|TICKETED|ISSUED)$/i.test(item.receipt.status))return 'Online cancellation is not available for this booking status. Contact PetVoyage for help.';
 const today=new Date(now).toISOString().slice(0,10);
 if(item.kind==='hotel'&&item.hotelSettings?.checkin<today)return 'Your stay has already started or its check-in date has passed. Contact PetVoyage and the hotel about your remaining stay or any refund request.';
 if(item.kind==='flight'){
  const depart=item.flightSegments?.[0]?.depart||item.flightForm?.depart;
  if(typeof depart!=='string'||!/^\d{4}-\d{2}-\d{2}/.test(depart))return 'The departure time could not be verified. Contact PetVoyage to check cancellation options.';
  if(depart.slice(0,10)<today||(/[zZ]$|[+-]\d\d:\d\d$/.test(depart)&&Date.parse(depart)<=now))return 'The first flight has departed or its departure date has passed. Contact PetVoyage or the operating airline about unused flights and any refund options.';
 }
 return '';
}
function policyTime(p){
 const v=p.cancelTime||p.cancelDate||p.from;
 if(typeof v!=='string')return null;
 const zoned=/[zZ]$|[+-]\d\d:\d\d$/.test(v)?v:/^(GMT|UTC)$/i.test(p.timezone||'')?v.replace(' ','T')+'Z':null;
 const n=zoned?Date.parse(zoned):NaN;return Number.isFinite(n)?n:null;
}
function hotelQuote(item,booking,now=Date.now()){
 // Only use current provider booking policies, never the stale search/prebook estimate.
 const rooms=booking.bookedRooms||booking.rooms;
 const sets=booking.cancellationPolicies?[booking.cancellationPolicies]:Array.isArray(rooms)&&rooms.length?rooms.map(r=>r.cancellationPolicies):[];
 if(!sets.length||!Number.isFinite(item.total))return {allowed:false,reason:'The provider has not supplied a reliable cancellation charge. Contact PetVoyage before cancelling.'};
 let fee=0;const deadlines=[];
 for(const set of sets){
  const policies=set?.cancelPolicyInfos;
  if(!Array.isArray(policies)||!policies.length)return {allowed:false,reason:'Cancellation charges need to be checked with PetVoyage before this reservation can be cancelled online.'};
  let latest=null;
  for(const p of policies){const at=policyTime(p);if(at===null||!Number.isFinite(p.amount)||p.amount<0||p.currency!==item.currency||p.type!=='amount')return {allowed:false,reason:'The cancellation amount or its time zone is unclear. Contact PetVoyage to confirm the charge.'};if(at<=now&&(!latest||at>latest.at))latest={at,fee:p.amount};if(at>now)deadlines.push(new Date(at).toISOString());}
  if(!latest&&set.refundableTag!=='RFN')return {allowed:false,reason:'The room is not fully refundable and its current charge needs confirmation. Contact PetVoyage.'};
  fee+=latest?.fee||0;
 }
 if(fee>item.total)return {allowed:false,reason:'The cancellation charge needs confirmation. Contact PetVoyage.'};
 return {allowed:true,fee:Math.round(fee*100)/100,refund:Math.round((item.total-fee)*100)/100,currency:item.currency,destination:'Provider refund process',confidence:'policy estimate',nextDeadline:deadlines.sort()[0]||'',deadlinePassed:fee>0};
}
function flightQuote(item,raw){
 const q=first(raw);if(!q)return {allowed:false,reason:'No cancellation quote was returned. Contact PetVoyage.'};
 if(!['confirmed','estimated'].includes(q.confidence))return {allowed:false,reason:'The provider cannot give a sufficiently reliable cancellation quote. Contact PetVoyage to confirm the options and charges.'};
 if(q.isVoidable!==true&&q.isRefundable!==true)return {allowed:false,reason:'The provider is not offering an online void or refundable cancellation for this ticket. Contact PetVoyage to check any cancellation, credit or unused-tax options.'};
 const refund=amount(q.refund,item.currency),fee=amount(q.penalty,item.currency);
 if(refund===null||fee===null)return {allowed:false,reason:'The provider could not quote cancellation amounts in your booking currency. Contact PetVoyage.'};
 return {allowed:true,refund,fee,currency:item.currency,destination:typeof q.destination==='string'?q.destination:'Not supplied',confidence:['confirmed','estimated','heuristic','unknown'].includes(q.confidence)?q.confidence:'unknown',isVoidable:q.isVoidable===true};
}
const fingerprint=q=>createHash('sha256').update(JSON.stringify(q)).digest('hex');
function create(deps={}){
 const store=deps.store||require('./travelCheckoutStore'),provider=deps.provider||require('./travelProvider'),workspace=deps.workspace||require('./bookingWorkspace');
 const sync=async item=>{await store.recordBooking(item);await workspace.sync(item.owner);};
 async function latest(item){const b=first(await provider.request(item.kind,item.environment,'bookings/'+encodeURIComponent(item.receipt.id),null,'GET'));const booking=b?.booking||b;if(booking?.bookingId!==item.receipt.id||typeof booking.status!=='string')throw Error('Booking status could not be verified.');item.receipt.status=booking.status;observe(item,booking);return booking;}
 async function quote(item){const booking=await latest(item);const blocked=boundary(item);if(blocked)return {allowed:false,reason:blocked};return item.kind==='flight'?flightQuote(item,await provider.request('flight',item.environment,'bookings/'+encodeURIComponent(item.receipt.id)+'/cancellations',null,'GET')):hotelQuote(item,booking);}
 async function handle(req,res,next){
  res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'same-origin'});
  if(!req.user||req.user.role!=='admin'&&req.customerTravelEnabled!==true)return res.sendStatus(403);
  let item;let message='';
  const render=()=>res.render('experience/bookingCancellation',{title:'Manage cancellation | PetVoyage',robots:'noindex, nofollow',item,blocked:boundary(item),message,quote:item.cancellationQuote?.expires<Date.now()?{allowed:false,reason:'This quote expired. Refresh cancellation options to check the current charges.'}:item.cancellationQuote?.value,csrf:item.csrf,money:(v,c)=>new Intl.NumberFormat('en',{style:'currency',currency:c}).format(v)});
  try{
   const original=await store.get(req.params.id,req.user._id);if(!original)return res.sendStatus(404);
   if(req.user.role!=='admin'&&original.environment!=='production')return res.sendStatus(403);
   if(req.method==='POST'&&(req.get('sec-fetch-site')==='cross-site'||req.get('origin')&&req.get('origin')!=='https://www.petvoyage.ai'||!same(req.body?.csrf,original.csrf)))return res.sendStatus(403);
   if(req.method!=='POST'){item=await require('./bookingStatusSync').create({store,reconcile:deps.reconcile}).refresh(original);return render();}
   item=await store.claim(original.id,req.user._id);if(!item)return res.status(409).send('This booking is being updated. Return to the booking and check its status.');
   if(item.rehearsalId||!item.receipt?.id)throw Error(boundary(item));
   if(!['flight','hotel'].includes(item.kind)||!['production','sandbox'].includes(item.environment))throw Error('Invalid booking.');
   if(req.body.action==='refresh'){
    await latest(item);await store.save(item);await sync(item);message=finalStatus(item.receipt.status)?'The provider confirmed cancellation. Its final refund and charge are shown below.':'Booking status checked. A pending or unconfirmed cancellation is not final.';
   }else if(req.body.action==='review'){
    if(boundary(item))throw Error(boundary(item));
    delete item.cancellationQuote;
    const value=await quote(item);item.cancellationQuote={value,token:randomUUID(),expires:Date.now()+120000};await store.save(item);await sync(item);
   }else if(req.body.action==='confirm'){
    const saved=item.cancellationQuote;
    if(boundary(item))throw Error(boundary(item));
    if(!saved?.value.allowed||saved.expires<Date.now()||!same(req.body.quoteToken,saved.token)||req.body.confirmCancellation!=='yes')throw Error('Review a fresh cancellation quote and confirm it before continuing.');
    const value=await quote(item);
    if(!value.allowed||fingerprint(value)!==fingerprint(saved.value)){item.cancellationQuote={value,token:randomUUID(),expires:Date.now()+120000};await store.save(item);message='Cancellation conditions changed. Review the updated details before confirming.';return render();}
    item.cancellation={state:'pending',requestedAt:new Date().toISOString(),acceptedQuote:value};delete item.cancellationQuote;await store.save(item);
    try{
     const result=first(await provider.request(item.kind,item.environment,'bookings/'+encodeURIComponent(item.receipt.id)+(item.kind==='flight'?'/cancellations':''),null,item.kind==='flight'?'POST':'PUT'));
     if(result?.bookingId!==item.receipt.id)throw Error('The cancellation outcome needs checking.');
     item.cancellation.result={status:result.status,cancellation_fee:result.cancellation_fee,refund_amount:result.refund_amount,currency:result.currency,destination:result.destination};
     if(finalStatus(result.status)){item.receipt.status=result.status;item.cancellation.state='cancelled';}else item.cancellation.state='pending';
     await store.save(item);await sync(item);message=item.cancellation.state==='cancelled'?'The provider confirmed cancellation. Refund processing is separate.':'Cancellation requested. Wait for provider confirmation; do not submit another request.';
    }catch(error){if(finalStatus(item.receipt.status)){item.cancellation.state='cancelled';message='The provider confirmed cancellation. Updating your trip tasks needs another status check; do not cancel again.';}else{item.cancellation.state=error.uncertain===false?'unavailable':'uncertain';message='The provider has not confirmed cancellation. Check status or contact PetVoyage before making another request.';}await store.save(item);}
   }else return res.sendStatus(400);
   return render();
  }catch(error){if(!item)return next(error);if(Number(error.code)===49007)item.cancellation={...item.cancellation,state:'pending',requestedAt:new Date().toISOString()};message=error.message;if(item._lease)await store.save(item).catch(()=>{});return render();}
  finally{if(item?._lease)await store.release(item).catch(()=>{});}
 }
 return {handle,quote};
}
module.exports={create,observe,boundary,hotelQuote,flightQuote,policyTime,finalStatus};
