
const {randomUUID,timingSafeEqual}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const {join}=require('node:path');
const {homedir}=require('node:os');
const countries=require('../data/nuitee-guest-countries.json');
const offers=new Map();
const PUBLIC='https://www.petvoyage.ai';
const money=(value,currency)=>new Intl.NumberFormat('en',{style:'currency',currency}).format(value);
function keep(req,item){
 const now=Date.now();for(const [id,value] of offers)if(value.expires<now)offers.delete(id);
 if(offers.size>=1000)return '';
 const id=randomUUID();offers.set(id,{...item,id,owner:String(req.user._id),expires:now+20*60*1000,csrf:randomUUID(),stage:'review'});
 return id;
}
function lookup(req){const item=offers.get(req.params.id);return item&&item.expires>Date.now()&&item.owner===String(req.user._id)?item:null;}
function headers(res){res.set('Cache-Control','private, no-store');res.set('X-Robots-Tag','noindex, nofollow');res.set('Referrer-Policy','same-origin');}
function same(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
function allowed(req,item){
 const origin=req.get('origin');const site=req.get('sec-fetch-site');
 return req.user?.role==='admin'&&site!=='cross-site'&&(!origin||origin===PUBLIC)&&same(req.body?.csrf,item.csrf);
}
function testOnly(item){if(item.kind!=='flight'||item.environment!=='sandbox')throw Error('Payment testing is available only for sandbox flights. Start a new sandbox search.');}
async function call(endpoint,body){
 const key=(await readFile(join(homedir(),'.petvoyage-nuitee-sandbox'),'utf8')).trim();
 if(!/^sand(?:box)?[_-]/.test(key))throw Error('The test environment is unavailable.');
 let response;try{response=await fetch('https://api.liteapi.travel/v3.0/flights/'+(endpoint==='bookings'?'bookings/':endpoint),{
 method:'POST',redirect:'error',signal:AbortSignal.timeout(endpoint==='bookings'?120000:45000),
 headers:{'X-API-Key':key,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body)});}catch(err){throw Error('The test provider connection was interrupted. No live purchase was attempted.');}
 let payload;try{payload=await response.json();}catch{throw Error('The provider returned an unreadable response. Start a new test search.');}
 if(!response.ok||payload.error){
  const code=payload.error?.code;
  // Never reflect provider messages that can contain traveler details or identifiers.
  throw Error(response.status===404?'This test fare has expired. Start a new search.':
   'The test provider could not complete this step'+(code?' (code '+String(code).replace(/[^0-9]/g,'')+')':'')+'. No live booking or charge was made.');
 }
 const data=Array.isArray(payload.data)?payload.data[0]:payload.data;
 if(!data)throw Error('The test provider returned no booking data.');
 return data;
}
function priceFrom(data,currency){
 const price=data?.journey?.pricing?.display;
 return price&&price.currency===currency&&Number.isFinite(price.total)?price.total:null;
}
async function verify(item){
 if(item.environment!=='sandbox')return null;
 const data=await call('verify',{offerId:item.offerId});const amount=priceFrom(data,item.currency);
 if(amount===null)throw Error('The final test fare could not be confirmed. Search again.');
 item.verified={amount,currency:item.currency,changed:amount!==item.amount};
 return item.verified;
}
function safeJson(value){return JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');}
function servicesFrom(data){
 return (data.servicesAttachable?.groups||[]).flatMap(group=>(group.services||[]).map(service=>({...service,category:group.category||service.category})))
 .filter(service=>typeof service.serviceId==='string'&&['seat','baggage','pet'].includes(service.category)&&
 service.metadata?.seat?.available!==false&&Number.isFinite(service.pricing?.display?.amount)&&service.pricing.display.amount>=0).slice(0,1200);
}
function applyPrebook(item,data){
 if(typeof data.prebookId!=='string'||typeof data.transactionId!=='string'||typeof data.secretKey!=='string'||
 !Number.isFinite(data.price)||data.currency!==item.currency)throw Error('The test payment session is incomplete. Start a new test search.');
 item.prebookId=data.prebookId;item.transactionId=data.transactionId;item.secretKey=data.secretKey;
 item.total=data.price;item.services=servicesFrom(data);
 const segments=data.booking?.journey?.segments||[];if(segments.length)item.segmentLabels=Object.fromEntries(segments.map(s=>[s.segmentKey,s.originCode+' → '+s.destinationCode]));item.expires=Date.now()+30*60*1000;
}
function counts(item){const f=item.flightForm||{};return [Number(f.adults)||1,f.children?f.children.split(',').length:0,Number(f.infants)||0];}
function sampleTravelers(item){
 const [adults,children,infants]=counts(item);const types=[...Array(adults).fill(0),...Array(children).fill(1),...Array(infants).fill(2)];
 return types.map((type,index)=>({passengerType:type,firstName:['Elena','Marco','Sofia','Lucas','Clara','Mateo','Isabel','Daniel','Julia'][index%9],lastName:'Martinez',
 birthday:type===0?'1990-06-15':(Number(item.flightForm.depart.slice(0,4))-(type===1?Number(item.flightForm.children.split(',')[index-adults]):1))+item.flightForm.depart.slice(4),gender:index%2?'M':'F',nationality:'US',
 documentType:'passport',documentNumber:'X12345'+String(600+index),documentExpiry:'2032-08-01',documentIssueCountry:'US'}));
}
function travelersFrom(item,body){
 const expected=sampleTravelers(item);const submitted=Array.isArray(body.passengers)?body.passengers:[];
 if(submitted.length!==expected.length)throw Error('Enter details for every passenger in this search.');
 const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
 const code=value=>countries.some(c=>c.code===value);
 return submitted.map((p,i)=>{
  if(!p||typeof p!=='object')throw Error('Check passenger details.');
  const row={passengerType:expected[i].passengerType,documentType:'passport'};
  for(const name of ['firstName','lastName']){
   if(typeof p[name]!=='string'||!p[name].trim()||p[name].length>60||/[<>\d]/.test(p[name]))throw Error('Enter passenger names using letters.');
   row[name]=p[name].trim();
  }
  if(!validDate(p.birthday)||!validDate(p.documentExpiry)||p.documentExpiry<=item.flightForm.depart||p.birthday>=item.flightForm.depart)throw Error('Check the passenger birth date and passport expiry.');
  let age=new Date(item.flightForm.depart).getUTCFullYear()-new Date(p.birthday).getUTCFullYear();
  if(item.flightForm.depart.slice(5)<p.birthday.slice(5))age--;
  if(row.passengerType===0&&age<12||row.passengerType===1&&(age<2||age>11)||row.passengerType===2&&age>=2)throw Error('Passenger age must match the adult, child or infant selected in search.');
  if(!code(p.nationality)||!code(p.documentIssueCountry)||!['F','M'].includes(p.gender)||typeof p.documentNumber!=='string'||!/^[A-Za-z0-9]{5,20}$/.test(p.documentNumber))throw Error('Check nationality, gender and sample passport details.');
  Object.assign(row,{birthday:p.birthday,gender:p.gender,nationality:p.nationality,documentNumber:p.documentNumber,documentExpiry:p.documentExpiry,documentIssueCountry:p.documentIssueCountry});
  return row;
 });
}
function page(req,res,item,error=''){
 headers(res);const test=item.kind==='flight'&&item.environment==='sandbox';
 const returnUrl=PUBLIC+'/travel-checkout/'+item.id+'/payment-return';
 return res.render('experience/adminTravelCheckoutTest',{title:'Test checkout | PetVoyage',robots:'noindex, nofollow',selection:item,verification:item.verified||null,checkoutError:error,
 countries,passengers:sampleTravelers(item),canTest:test,money,
 paymentConfig:test&&item.stage==='payment'?safeJson({publicKey:'sandbox',secretKey:item.secretKey,targetElement:'#pv-test-payment',returnUrl,options:{business:{name:'PetVoyage TEST'}},appearance:{theme:'flat'},submitButton:{text:'Pay test amount'}}):null});
}
async function show(req,res,next){
 headers(res);const item=lookup(req);if(!item)return res.status(410).send('This selection expired. Please search again.');
 try{if(item.kind==='flight'&&item.environment==='sandbox'&&item.stage==='review')await verify(item);return page(req,res,item);}
 catch(err){return page(req,res,item,err.message);}
}
async function mutate(req,res,next){
 headers(res);const item=lookup(req);if(!item)return res.status(410).send('This selection expired. Please search again.');
 if(!allowed(req,item))return res.sendStatus(403);
 try{testOnly(item);}catch(err){return res.status(403).send(err.message);}
 if(item.busy)return res.status(409).send('This test checkout is already processing. Please return to the review page.');
 item.busy=true;
 try{
  const action=req.params.action;
  if(action==='start'){
   if(item.prebookId||item.stage!=='review')return res.redirect(303,'/travel-checkout/'+item.id);
   if(req.body.testAcknowledged!=='yes')throw Error('Confirm that you are using fictional passenger details for a test.');
   const passengers=travelersFrom(item,req.body);
   const accepted=Number(req.body.acceptedAmount);
   const verified=await verify(item);
   if(!Number.isFinite(accepted)||accepted!==verified.amount)throw Error('The fare changed. Review the new total and confirm again.');
   // Sample contact prevents test-provider notifications to actual travelers.
   const contact={firstName:passengers[0].firstName,lastName:passengers[0].lastName,email:'petvoyage-qa@example.invalid',phoneCountryCode:'1',phoneNumber:'2025550123'};
   item.stage='preparing';
   const data=await call('prebooks',{offerId:item.offerId,usePaymentSdk:true,contact,passengers});
   applyPrebook(item,data);item.passengerCount=passengers.length;item.stage='extras';
  }else if(action==='extras'){
   if(item.stage!=='extras')throw Error('Return to the add-ons step before selecting payment.');
   const choices=(Array.isArray(req.body.choice)?req.body.choice:req.body.choice?[req.body.choice]:[]).filter(value=>value!=='');
   if(choices.length>100)throw Error('Too many add-ons selected.');
   const selected=[],unique=new Set(),seats=new Set(),seatAssignments=new Set();
   for(const choice of choices){
    if(typeof choice!=='string'||!/^\d+:\d+$/.test(choice)||unique.has(choice))throw Error('Check the selected add-ons.');
    unique.add(choice);const [index,passengerIndex]=choice.split(':').map(Number);const service=item.services[index];
    if(!service||passengerIndex>=item.passengerCount||service.pricing.display.currency!==item.currency)throw Error('An add-on is no longer available.');
    if(service.category==='seat'){
     const key=passengerIndex+':'+service.segmentKey;
     if(seats.has(key)||seatAssignments.has(service.serviceId))throw Error('Choose one seat per passenger and flight leg.');
     seats.add(key);seatAssignments.add(service.serviceId);
    }
    selected.push({passengerIndex,serviceId:service.serviceId,quantity:1});
   }
   if(req.body.petAcknowledged!=='yes')throw Error('Acknowledge that a pet reservation is not confirmed before proceeding.');
   const selectedLines=selected.map(s=>{const service=item.services.find(x=>x.serviceId===s.serviceId);return {name:service.name,category:service.category,amount:service.pricing.display.amount,passengerIndex:s.passengerIndex};});
   item.stage='updating';
   const data=await call('prebooks/'+encodeURIComponent(item.prebookId)+'/services',{selectedServices:selected});
   applyPrebook(item,data);item.selected=selected;item.selectedLines=selectedLines;
   item.stage='payment';
  }else if(action==='complete'){
   if(item.stage==='confirmed')return res.redirect(303,'/travel-checkout/'+item.id);
   if(item.stage!=='payment'||req.body.confirmTest!=='yes')throw Error('Complete test payment first and confirm the test booking.');
   item.stage='confirming';
   const data=await call('bookings',{prebookId:item.prebookId,payment:{method:'TRANSACTION_ID',transactionId:item.transactionId}});
   const booking=data.booking||data;
   if(typeof booking.bookingId!=='string'||!booking.status)throw Error('The test booking is awaiting a valid provider confirmation. Return here to retry the same booking request.');
   item.receipt={id:booking.bookingId,reference:booking.bookingRef||booking.order?.reference||'',status:String(booking.status),paymentStatus:String(booking.paymentStatus||'not returned'),time:new Date().toISOString()};
   item.stage='confirmed';delete item.secretKey;
  }else return res.sendStatus(404);
  return res.redirect(303,'/travel-checkout/'+item.id);
 }catch(err){
  if(item.stage==='confirming'){item.stage='payment';}
  else if(['preparing','updating'].includes(item.stage)){
   // Never auto-repeat provider mutations after an ambiguous result.
   item.stage='uncertain';
  }
  return page(req,res,item,err.message);
 }finally{item.busy=false;}
}
module.exports={keep,show,mutate,lookup,call,servicesFrom,travelersFrom,counts,verify};
