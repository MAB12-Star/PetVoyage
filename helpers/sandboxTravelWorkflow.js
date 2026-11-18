'use strict';
// A deterministic fictional supplier rehearsal. This module never calls a payment or booking provider.
const mongoose=require('mongoose'),{randomUUID,timingSafeEqual}=require('node:crypto');
const checkoutStore=require('./travelCheckoutStore'),workspace=require('./bookingWorkspace');
const ROOT='/admin/travel-workflow-test',PUBLIC='https://www.petvoyage.ai';
const tests=()=>mongoose.connection.collection('travel_workflow_tests');
const day=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const seats=['18A','18B','18C','18D','18E','18F','19A','19B','19C','19D','19E','19F'];
const money=cents=>new Intl.NumberFormat('en',{style:'currency',currency:'USD'}).format(cents/100);
function equal(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
function allowed(req){return req.user?.role==='admin'&&req.get('sec-fetch-site')!=='cross-site'&&(!req.get('origin')||req.get('origin')===PUBLIC)&&equal(req.body?.csrf,req.session.travelWorkflowToken);}
function validate(input){
 if(!validDate(input.depart)||!validDate(input.returnDate)||input.depart<day(0)||input.returnDate<=input.depart||Date.parse(input.returnDate)-Date.parse(input.depart)>30*86400000)throw Error('Choose future travel dates, with a return within 30 days of departure.');
 if(!seats.includes(input.seat)||!['cabin','hold','cargo'].includes(input.mode)||!['follow-up','included'].includes(input.scenario))throw Error('Choose a test seat, pet travel method and scenario.');
 if(input.mode==='cargo'&&input.scenario==='included')throw Error('Choose the follow-up scenario for separate cargo. Cargo is not an add-on to this passenger ticket.');
 const value=String(input.petFee||'');
 if(!/^\d{1,4}(?:\.\d{1,2})?$/.test(value)||Number(value)<1||Number(value)>5000)throw Error('Enter a fictional pet fee between US$1 and US$5,000.');
 return {depart:input.depart,returnDate:input.returnDate,seat:input.seat,mode:input.mode,scenario:input.scenario,petFeeCents:Math.round(Number(value)*100),hotel:input.hotel==='yes',concierge:input.concierge==='yes'};
}
function invoice(config){
 const nights=Math.round((Date.parse(config.returnDate)-Date.parse(config.depart))/86400000);
 const lines=[{label:'TEST passenger round trip · LAX ↔ PVR',cents:32000},{label:'TEST seat '+config.seat+' · both directions',cents:2500},{label:'TEST baggage · both directions',cents:3500}];
 if(config.scenario==='included')lines.push({label:'TEST '+config.mode+' pet service · round trip',cents:config.petFeeCents});
 if(config.concierge)lines.push({label:'TEST PetVoyage setup service · simulated fee only',cents:2000});
 if(config.hotel)lines.push({label:'TEST hotel package · '+nights+' nights × US$80',cents:nights*8000});
 return {currency:'USD',supplierId:'TEST-SUPPLIER-001',supplierName:'PetVoyage Fictional Travel Supplier',lines,totalCents:lines.reduce((sum,line)=>sum+line.cents,0),estimatedPetCents:config.scenario==='follow-up'?config.petFeeCents:0};
}
function fixtureItems(test){
 if(test.environment!=='sandbox'||test.stage!=='paid'||!test.payment?.simulated||!test.payment.id.startsWith('TEST-'))throw Error('Only a paid simulation can create test trip records.');
 const c=test.config,reference=test.id.toUpperCase();
 const common={owner:test.owner,environment:'sandbox',stage:'booked',currency:'USD',csrf:randomUUID(),returnNonce:randomUUID(),createdAt:test.createdAt.toISOString(),expires:Date.now()+86400000,tripId:test.id,rehearsalId:test.id,sandboxWorkflow:{simulated:true,petConfirmed:c.scenario==='included',petReference:c.scenario==='included'?'TEST-PET-'+reference:''}};
 const flight={...common,id:test.flightId,kind:'flight',name:'TEST · LAX ↔ Puerto Vallarta',amount:380,total:380+(c.scenario==='included'?c.petFeeCents/100:0),petTravelMode:c.mode,flightForm:{from:'LAX',to:'PVR',depart:c.depart,returnDate:c.returnDate,pet:'dog',adults:'1'},flightSegments:[
 {code:'Y4',operator:'Volaris',number:'TEST-OUT',from:'LAX',to:'PVR',depart:c.depart+'T09:00:00-08:00',arrive:c.depart+'T14:00:00-06:00',direction:'OUTBOUND',key:'TEST-OUT'},
 {code:'Y4',operator:'Volaris',number:'TEST-RETURN',from:'PVR',to:'LAX',depart:c.returnDate+'T15:00:00-06:00',arrive:c.returnDate+'T16:00:00-08:00',direction:'INBOUND',key:'TEST-RETURN'}],
 selectedPets:[{name:'Demo dog',species:'dog',breed:'Test mixed breed',weight:7.5,carrierMeasurements:{length:40,width:25,height:20},carrierWeight:1}],travelers:[{firstName:'Demo',lastName:'Traveler'}],selectedLines:[{name:'TEST seat '+c.seat,category:'seat',amount:25},{name:'TEST checked bag',category:'baggage',amount:35}],conciergeRequest:{selected:c.concierge,fee:{amount:20,currency:'USD'},feePaid:false,simulatedFeePaid:c.concierge,acceptedAt:new Date().toISOString()},
 receipt:{id:'TEST-FLIGHT-'+reference,reference:'TEST-BOOKING-'+reference,status:'TICKETED',paymentStatus:'SIMULATED_PAID',time:test.payment.at,airlineReservations:[{airlineCode:'Y4',airlinePnr:'TEST-Y4-'+reference}]}};
 const items=[flight];
 if(c.hotel)items.push({...common,id:test.hotelId,kind:'hotel',name:'TEST · Fictional Puerto Vallarta Hotel',amount:(test.invoice.lines.find(l=>l.label.startsWith('TEST hotel'))?.cents||0)/100,total:(test.invoice.lines.find(l=>l.label.startsWith('TEST hotel'))?.cents||0)/100,hotelSettings:{checkin:c.depart,checkout:c.returnDate},receipt:{id:'TEST-HOTEL-'+reference,reference:'TEST-STAY-'+reference,status:'CONFIRMED',paymentStatus:'SIMULATED_PAID',time:test.payment.at}});
 return items;
}
async function materialize(test){
 const items=fixtureItems(test);
 for(const item of items){
  const doc={_id:item.id,owner:item.owner,kind:item.kind,environment:'sandbox',stage:'booked',payload:await checkoutStore.encrypt(item),version:0,createdAt:new Date(),updatedAt:new Date()};
  await mongoose.connection.collection('travel_checkout_sessions').updateOne({_id:item.id,owner:item.owner,environment:'sandbox'},{$setOnInsert:doc},{upsert:true});
  await checkoutStore.recordBooking(item);
 }
 await mongoose.connection.collection('travel_trip_links').updateOne({_id:test.id,owner:test.owner,environment:'sandbox'},{$setOnInsert:{title:'Workflow rehearsal · LAX ↔ PVR',checkoutIds:items.map(i=>i.id),createdAt:new Date(),rehearsalId:test.id},$set:{updatedAt:new Date()}},{upsert:true});
 await workspace.sync(test.owner);
 const flight=items[0];if(flight.conciergeRequest.selected)await require('./petFlightConcierge').sync(flight);
 await tests().updateOne({_id:test.id,owner:test.owner,environment:'sandbox',stage:'paid'},{$set:{tasksSynced:true,tasksSyncedAt:new Date()}});
}
async function show(req,res,next,message=''){
 res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'});
 if(req.user?.role!=='admin')return res.sendStatus(403);
 try{
  const csrf=req.session.travelWorkflowToken ||= randomUUID();
  const id=typeof req.query.id==='string'&&/^[a-f0-9-]{36}$/i.test(req.query.id)?req.query.id:'';
  const test=id?await tests().findOne({_id:id,owner:String(req.user._id),environment:'sandbox'}):null;
  if(id&&!test)return res.status(404).send('This test was not found in your account.');
  return res.render('experience/sandboxTravelWorkflow',{title:'Test travel workflow | PetVoyage',robots:'noindex, nofollow',csrf,test,message,root:ROOT,money,seats,defaults:{depart:day(30),returnDate:day(36)}});
 }catch(error){next(error);}
}
async function mutate(req,res,next){
 res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'});
 if(!allowed(req))return res.sendStatus(403);
 const owner=String(req.user._id);
 try{
  if(req.body.action==='create'){
   const config=validate(req.body),id=randomUUID(),test={_id:id,id,owner,environment:'sandbox',kind:'workflow_rehearsal',stage:'invoice',config,invoice:invoice(config),flightId:randomUUID(),hotelId:randomUUID(),createdAt:new Date(),tasksSynced:false};
   await tests().insertOne(test);
   return res.redirect(303,ROOT+'?id='+id);
  }
  if(typeof req.body.id!=='string'||!/^[a-f0-9-]{36}$/i.test(req.body.id))return res.sendStatus(404);
  let test=await tests().findOne({_id:req.body.id,owner,environment:'sandbox'});if(!test)return res.sendStatus(404);
  req.query.id=test.id;
  if(req.body.action==='review'){
   if(test.stage==='invoice')await tests().updateOne({_id:test.id,owner,environment:'sandbox',stage:'invoice'},{$set:{stage:'payment'}});
  }else if(req.body.action==='pay'){
   if(!['payment','paid'].includes(test.stage))throw Error('Review the test invoice before simulating payment.');
   if(test.stage!=='paid'){
    if(req.body.paymentAccepted!=='yes'||Number(req.body.acceptedCents)!==test.invoice.totalCents)throw Error('Accept the exact test invoice amount before continuing.');
    if(!['success','declined'].includes(req.body.outcome))throw Error('Choose a simulated payment result.');
    if(req.body.outcome==='declined'){
     await tests().updateOne({_id:test.id,owner,environment:'sandbox',stage:'payment'},{$set:{lastPaymentResult:'declined'}});
     return show(req,res,next,'The fake payment was declined. No booking or tasks were created. You can retry the simulation.');
    }
    await tests().updateOne({_id:test.id,owner,environment:'sandbox',stage:'payment'},{$set:{stage:'paid',lastPaymentResult:'success',payment:{id:'TEST-PAY-'+test.id.toUpperCase(),invoiceId:'TEST-INV-'+test.id.toUpperCase(),amountCents:test.invoice.totalCents,currency:'USD',simulated:true,livemode:false,at:new Date().toISOString()}}});
    test=await tests().findOne({_id:test.id,owner,environment:'sandbox'});
   }
   try{await materialize(test);}catch{ return show(req,res,next,'The fake payment is saved. Task sync is pending; retry task sync below. Do not simulate a second charge.');}
  }else if(req.body.action==='sync'){
   if(test.stage!=='paid')throw Error('Finish the test payment before adding trip tasks.');
   await materialize(test);
  }else return res.sendStatus(404);
  return res.redirect(303,ROOT+'?id='+test.id);
 }catch(error){if(error.code===11000)return res.status(409).send('This test is already being saved. Refresh the test page.');if(error.message?.startsWith('Choose')||error.message?.startsWith('Enter')||error.message?.startsWith('Review')||error.message?.startsWith('Accept')||error.message?.startsWith('Finish'))return show(req,res,next,error.message);next(error);}
}
module.exports={show,mutate,validate,invoice,fixtureItems,materialize,allowed,ROOT,seats};
