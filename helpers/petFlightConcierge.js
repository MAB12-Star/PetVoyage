const mongoose=require('mongoose');
const {randomUUID,timingSafeEqual}=require('node:crypto');
const STATUSES=Object.freeze({new:'Request received',contacted:'Customer contacted',awaiting_airline:'Awaiting airline confirmation',confirmed:'Pet space confirmed',unable:'Unable to arrange — contact PetVoyage'});
function progress(item){const value=item.conciergeRequest?.progress;return value&&Object.hasOwn(STATUSES,value.status)?{...value,label:STATUSES[value.status]}:{status:'new',label:STATUSES.new};}
function validateProgress(body){
 if(!Object.hasOwn(STATUSES,body.status))throw Error('Choose a valid setup status.');
 const reference=typeof body.reference==='string'?body.reference.trim():'';
 if(reference.length>120||/[<>\r\n]/.test(reference))throw Error('Use a confirmation reference of up to 120 characters.');
 if(body.status==='confirmed'&&(!reference||body.allLegs!=='yes'))throw Error('Enter the airline pet confirmation reference and confirm acceptance for every selected pet and flight leg.');
 return {status:body.status,...(body.status==='confirmed'?{reference}:{})};
}
const same=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
const FEE=Object.freeze({amount:20,currency:'USD',basis:'per passenger booking'});
function state(item){
 if(!item.conciergeRequest?.selected)return 'not_requested';
 if(!item.receipt)return 'after_purchase';
 if(['cancelled','pending','uncertain'].includes(item.cancellation?.state)||/CANCELLED|CANCELED|FAILED|REJECTED|EXPIRED/i.test(item.receipt.status||''))return 'blocked';
 if(!/^(CONFIRMED|TICKETED|ISSUED)$/i.test(item.receipt.status||''))return 'awaiting_confirmation';
 const codes=new Set((item.receipt.airlineReservations||[]).filter(r=>r.airlinePnr).map(r=>r.airlineCode));
 const operators=[...new Set((item.flightSegments||[]).map(l=>l.code).filter(Boolean))];
 return codes.size&&(!operators.length||operators.every(code=>codes.has(code)))?'ready':'waiting_airline_code';
}
function choose(item,selected){
 if(item.kind!=='flight'||item.receipt||!['review','extras','payment-review'].includes(item.stage))throw Error('Choose pet-flight setup before passenger payment.');
 item.conciergeRequest={selected:!!selected,fee:{...FEE},acceptedAt:new Date().toISOString(),feePaid:false};
}
async function sync(item){
 if(item.kind!=='flight'||!item.conciergeRequest?.selected)return;
 const readiness=state(item);if(!['ready','waiting_airline_code'].includes(readiness)){if(item.receipt)await mongoose.connection.collection('pet_flight_setup_requests').updateOne({_id:item.id,owner:String(item.owner)},{$set:{readiness,bookingStatus:item.receipt.status}});return;}
 await mongoose.connection.collection('pet_flight_setup_requests').updateOne({_id:item.id,owner:String(item.owner)},{$set:{owner:String(item.owner),checkoutId:item.id,environment:item.environment,bookingStatus:item.receipt.status,readiness,fee:{...FEE},status:progress(item).status},$setOnInsert:{feePaid:false,createdAt:new Date()}},{upsert:true});
}
async function admin(req,res,next){
 res.set('Cache-Control','private, no-store');res.set('X-Robots-Tag','noindex, nofollow');
 try{
  if(!req.session.petSetupCsrf)req.session.petSetupCsrf=randomUUID();
  const rows=await mongoose.connection.collection('pet_flight_setup_requests').find({status:{$ne:'withdrawn'}}).sort({createdAt:-1}).limit(100).toArray(),requests=[];
  const store=require('./travelCheckoutStore');
  for(const row of rows){const item=await store.get(row.checkoutId,row.owner);if(item&&item.conciergeRequest?.selected&&['ready','waiting_airline_code'].includes(state(item)))requests.push({id:item.id,name:item.name,contact:item.contact||item.holder||{},environment:item.environment,readiness:state(item),status:progress(item).status,progress:progress(item),createdAt:row.createdAt,airlineReservations:item.receipt?.airlineReservations||[],pets:(item.selectedPets||[]).map(p=>({name:p.name,species:p.species})),fee:row.fee});}
  res.render('experience/petFlightRequests',{title:'Pet flight setup requests | PetVoyage',robots:'noindex, nofollow',requests,statuses:STATUSES,csrf:req.session.petSetupCsrf,emailConfigured:!!await require('./tripEmail').configuration()});
 }catch(error){next(error);}
}
async function staffAlert(req,res,next){
 res.locals.petSetupReadyCount=0;
 if(req.user?.role==='admin')try{res.locals.petSetupReadyCount=await mongoose.connection.collection('pet_flight_setup_requests').countDocuments({environment:'production',status:'new',readiness:'ready',bookingStatus:{$in:['CONFIRMED','TICKETED','ISSUED']}});}catch{res.locals.petSetupReadyCount=null;}
 next();
}
function createUpdate(deps={}){
 const store=deps.store||require('./travelCheckoutStore'),rows=deps.rows||(()=>mongoose.connection.collection('pet_flight_setup_requests'));
 return async function update(req,res,next){
  res.set('Cache-Control','private, no-store');let item;
  try{
   if(req.user?.role!=='admin')return res.sendStatus(403);
   if(req.get('sec-fetch-site')==='cross-site'||req.get('origin')&&req.get('origin')!=='https://www.petvoyage.ai'||!same(req.body?.csrf,req.session?.petSetupCsrf))return res.sendStatus(403);
   if(!/^[a-f0-9-]{36}$/i.test(req.params.id||''))return res.sendStatus(400);
   let value;try{value=validateProgress(req.body);}catch(e){return res.status(400).send(e.message);}
   const row=await rows().findOne({_id:req.params.id});if(!row)return res.sendStatus(404);
   item=await store.claim(row.checkoutId,row.owner);if(!item)return res.status(409).send('Booking is being updated. Refresh and try again.');
   if(item.kind!=='flight'||!item.conciergeRequest?.selected||!['ready','waiting_airline_code'].includes(state(item)))return res.status(409).send('This booking is not available for pet-flight setup.');
   if(value.status==='confirmed'&&state(item)!=='ready')return res.status(409).send('Wait for all operating-airline codes before confirming pet space.');
   const before=progress(item);if(before.status===value.status&&(before.reference||'')===(value.reference||''))return res.redirect(303,'/admin/pet-flight-requests');
   value.updatedAt=new Date().toISOString();value.updatedBy=String(req.user._id);
   item.conciergeRequest.progress=value;
   item.conciergeRequest.history=[...(item.conciergeRequest.history||[]),value].slice(-50);
   await store.save(item);
   await (deps.sync||sync)(item);
   await store.recordBooking(item);
   res.redirect(303,'/admin/pet-flight-requests');
  }catch(error){next(error);}finally{if(item)await store.release(item);}
 };
}
module.exports={FEE,STATUSES,progress,validateProgress,state,choose,sync,admin,staffAlert,createUpdate};
