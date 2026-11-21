const mongoose=require('mongoose');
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
 await mongoose.connection.collection('pet_flight_setup_requests').updateOne({_id:item.id,owner:String(item.owner)},{$set:{owner:String(item.owner),checkoutId:item.id,environment:item.environment,bookingStatus:item.receipt.status,readiness,fee:{...FEE}},$setOnInsert:{feePaid:false,status:'new',createdAt:new Date()}},{upsert:true});
}
async function admin(req,res,next){
 res.set('Cache-Control','private, no-store');res.set('X-Robots-Tag','noindex, nofollow');
 try{
  const rows=await mongoose.connection.collection('pet_flight_setup_requests').find({status:{$ne:'withdrawn'}}).sort({createdAt:-1}).limit(100).toArray(),requests=[];
  const store=require('./travelCheckoutStore');
  for(const row of rows){const item=await store.get(row.checkoutId,row.owner);if(item&&item.conciergeRequest?.selected&&['ready','waiting_airline_code'].includes(state(item)))requests.push({id:item.id,name:item.name,contact:item.contact||item.holder||{},environment:item.environment,readiness:state(item),status:row.status,createdAt:row.createdAt,airlineReservations:item.receipt?.airlineReservations||[],pets:(item.selectedPets||[]).map(p=>({name:p.name,species:p.species})),fee:row.fee});}
  res.render('experience/petFlightRequests',{title:'Pet flight setup requests | PetVoyage',robots:'noindex, nofollow',requests});
 }catch(error){next(error);}
}
async function staffAlert(req,res,next){
 res.locals.petSetupReadyCount=0;
 if(req.user?.role==='admin')try{res.locals.petSetupReadyCount=await mongoose.connection.collection('pet_flight_setup_requests').countDocuments({environment:'production',status:'new',readiness:'ready',bookingStatus:{$in:['CONFIRMED','TICKETED','ISSUED']}});}catch{res.locals.petSetupReadyCount=null;}
 next();
}
module.exports={FEE,state,choose,sync,admin,staffAlert};
