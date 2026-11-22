'use strict';
const assert=require('node:assert/strict'),messages=require('../helpers/tripEmailMessages'),access=require('../helpers/customerTravelAccess');
const item=()=>({id:'booking',owner:'owner',environment:'production',kind:'flight',currency:'USD',name:'SFO → PVR',receipt:{id:'provider',reference:'REFERENCE',status:'PENDING_CONFIRMATION',airlineReservations:[]},flightSegments:[{from:'SFO',to:'PVR',depart:'2027-02-26T09:00:00',arrive:'2027-02-26T14:47:00',operator:'Alaska Airlines',code:'AS'}]});
(async()=>{
 const i=item();let before=messages.snapshot(i);assert.equal(messages.event(null,before),'pending');assert(messages.message(i,'pending').text.includes('not an issued ticket'));
 i.receipt.status='CONFIRMED';i.receipt.airlineReservations=[{airlineCode:'AS',airlinePnr:'ABC123'}];let after=messages.snapshot(i);assert.equal(messages.event(before,after),'confirmed');assert(messages.message(i,'confirmed').text.includes('ABC123'));assert.equal(messages.event(after,after),'');
 before=after;i.receipt.airlineReservations[0].airlinePnr='NEW123';after=messages.snapshot(i);assert.equal(messages.event(before,after),'updated');
 i.receipt.status='CANCELLED';i.cancellation={state:'cancelled',result:{currency:'USD',refund_amount:517.86,cancellation_fee:0}};assert.equal(messages.event(after,messages.snapshot(i)),'cancelled');const cancelled=messages.message(i,'cancelled');assert(cancelled.text.includes('517.86'));assert(cancelled.text.includes('0.00'));assert(!cancelled.text.includes('arrange your pet'));assert(!cancelled.text.includes('254.72'));
 before=messages.snapshot(i);i.cancellation.result.refund_amount=500;assert.equal(messages.event(before,messages.snapshot(i)),'refund');
 i.cancellation.result.currency='EUR';assert(!messages.message(i,'refund').text.includes('500.00'));
 const req={user:{role:'user'},session:{}};for(let n=0;n<12;n++)assert(access.searchBudget(req));assert(!access.searchBudget(req));req.session.travelSearchBudget.until=0;assert(access.searchBudget(req));
 let passed=false;await access.account(req,{},()=>passed=true);assert(passed&&req.customerTravelEnabled);assert.equal(await access.enabled('invalid'),false);
 const store=require('../helpers/travelCheckoutStore');await assert.rejects(()=>store.create({user:{role:'user',_id:'owner'}},{environment:'sandbox',kind:'flight'}),/not available/);
 console.log('PASS customer sign-in gate, sandbox rejection, search budget, booking update classification, zero-fee refund, changed airline code, deduplication snapshot and no pet action after cancellation. No email or paid booking sent.');
})().catch(e=>{console.error(e);process.exitCode=1;});
