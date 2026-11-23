'use strict';
const assert=require('node:assert/strict'),ejs=require('ejs'),helper=require('../helpers/petFlightConcierge'),messages=require('../helpers/tripEmailMessages');
const id='22222222-2222-4222-8222-222222222222';
const base={id,owner:'customer',kind:'flight',environment:'production',stage:'booked',currency:'USD',name:'Fixture flight',flightForm:{depart:'2027-02-26'},flightSegments:[{code:'AS',from:'SFO',to:'PVR'}],selectedPets:[{name:'Piper',species:'dog'}],conciergeRequest:{selected:true},receipt:{id:'fixture',status:'CONFIRMED',airlineReservations:[{airlineCode:'AS',airlinePnr:'FIX123'}]}};
async function main(){
 assert.throws(()=>helper.validateProgress({status:'confirmed',reference:'PET123'}),/every selected pet/);
 assert.throws(()=>helper.validateProgress({status:'confirmed',allLegs:'yes'}),/reference/);
 assert.throws(()=>helper.validateProgress({status:'invalid'}),/valid/);
 assert.throws(()=>helper.validateProgress({status:'confirmed',reference:'<bad>',allLegs:'yes'}),/characters/);
 const pending=structuredClone(base);pending.receipt.status='PENDING_CONFIRMATION';assert.equal(helper.state(pending),'awaiting_confirmation');
 const two=structuredClone(base);two.flightSegments.push({code:'UA'});assert.equal(helper.state(two),'waiting_airline_code');
 let item=structuredClone(base),saves=0,records=0,releases=0,syncs=0,claims=0;
 const store={claim:async()=>{claims++;return item;},save:async()=>{saves++;},recordBooking:async()=>{records++;},release:async()=>{releases++;}};
 const handler=helper.createUpdate({store,rows:()=>({findOne:async()=>({checkoutId:id,owner:'customer'})}),sync:async()=>{syncs++;}});
 const req={user:{role:'admin',_id:'staff'},params:{id},session:{petSetupCsrf:'secret'},body:{csrf:'secret',status:'contacted'},get:()=>''};
 let code,redirect;const res={set(){},sendStatus(n){code=n;},status(n){code=n;return this;},send(){},redirect(n,url){code=n;redirect=url;}};
 const next=e=>{throw e;};
 await handler({...req,user:{role:'customer'}},res,next);assert.equal(code,403);assert.equal(claims,0);
 await handler({...req,body:{...req.body,csrf:'wrong'}},res,next);assert.equal(code,403);assert.equal(claims,0);
 await handler({...req,get:k=>k==='origin'?'https://evil.example':''},res,next);assert.equal(code,403);assert.equal(claims,0);
 await handler(req,res,next);assert.equal(code,303);assert.equal(item.conciergeRequest.progress.status,'contacted');assert.equal(saves,1);assert.equal(records,1);assert.equal(syncs,1);assert.equal(releases,1);
 await handler(req,res,next);assert.equal(saves,1);assert.equal(records,1);
 const before=messages.snapshot(item);req.body={csrf:'secret',status:'awaiting_airline'};await handler(req,res,next);assert.equal(messages.event(before,messages.snapshot(item)),'pet_setup_updated');
 const {setupProgress,...old}=messages.snapshot(base);assert.equal(messages.event(old,messages.snapshot(base)),'');
 for(const selected of [false,true]){const legacyItem={...base,conciergeRequest:{selected}};const {setupProgress:unused,...legacy}=messages.snapshot(legacyItem);assert.equal(messages.event(legacy,messages.snapshot(legacyItem)),'');}
 const hotel={...base,kind:'hotel',conciergeRequest:undefined};const {setupProgress:unusedHotel,...legacyHotel}=messages.snapshot(hotel);assert.equal(messages.event(legacyHotel,messages.snapshot(hotel)),'');
 item=structuredClone(two);req.body={csrf:'secret',status:'confirmed',reference:'PET123',allLegs:'yes'};await handler(req,res,next);assert.equal(code,409);
 item=structuredClone(base);await handler(req,res,next);assert.equal(code,303);assert.equal(item.conciergeRequest.progress.reference,'PET123');assert.equal(item.conciergeRequest.feePaid,undefined);
 const text=messages.message(item,'pet_setup_updated').text;assert(text.includes('Pet space confirmed'));assert(text.includes('PET123'));assert(!text.includes('Our team will contact you'));
 const workspace=require('../helpers/bookingWorkspace');const tasks=workspace.buildTasks(item,{_id:'fixture',title:'Fixture'},new Map());assert(tasks[0].html.includes('Review confirmed pet reservation'));assert(tasks[0].html.includes('PET123'));assert(!tasks.some(t=>t.html.includes('Await team follow-up')));
 const b=structuredClone(item);b.receipt.status='CANCELLED';await handler(req,res,next); // current item still confirmed
 item=b;const prior=saves;await handler(req,res,next);assert.equal(code,409);assert.equal(saves,prior);
 const file=process.cwd()+'/views/partials/petFlightNextSteps.ejs';
 const html=await ejs.renderFile(file,{selection:{...base,conciergeRequest:{selected:true,progress:{status:'confirmed',reference:'PET123'}}},compact:false});assert(html.includes('Pet space confirmed'));assert(html.includes('PET123'));assert(!html.includes('Have pet and carrier details ready'));
 const waitingHtml=await ejs.renderFile(file,{selection:pending,compact:false});assert(waitingHtml.includes('wait for passenger confirmation'));assert(!waitingHtml.includes('Pet space confirmed'));
 const guide=await ejs.renderFile(process.cwd()+'/views/partials/petTicketGuide.ejs',{selection:{...base,receipt:null,stage:'review'},root:'/travel-checkout/'+id,csrf:'secret',petCostEstimate:{mode:'cabin'},feeCatalog:[],petQuoteGuidance:[]});assert(guide.includes('PetVoyage, arrange it for me'));assert(guide.includes('I’ll arrange it myself'));assert(guide.includes('not charged in this checkout'));assert(guide.includes('<details open>'));
 const admin=await ejs.renderFile(process.cwd()+'/views/experience/petFlightRequests.ejs',{layout:()=>{},requests:[{...base,progress:{status:'new',label:'Request received'},status:'new',pets:base.selectedPets,airlineReservations:[],contact:{}}],statuses:helper.STATUSES,csrf:'secret',emailConfigured:true});assert(admin.includes('Save setup progress'));assert(admin.includes('Booking emails are configured'));assert(!admin.includes('Automatic customer email delivery is not configured'));
 console.log('PASS staff authorization, CSRF/origin, confirmation evidence, every-airline readiness, cancelled booking guard, persistence, idempotency, customer email updates, legacy snapshot suppression and rendered staff/customer choices. No booking, charge or email sent.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
