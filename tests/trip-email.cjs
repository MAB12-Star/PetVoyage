'use strict';
const assert=require('node:assert/strict'),mail=require('../helpers/tripEmail'),store=require('../helpers/travelCheckoutStore');
(async()=>{
 const item={id:'test',owner:'customer',environment:'production',kind:'flight',createdAt:'2030-02-01T00:00:00Z',name:'Test trip',currency:'USD',receipt:{id:'provider',status:'PENDING_CONFIRMATION',airlineReservations:[]},flightSegments:[{code:'AS'}]};
 let doc=null;const queued=[];
 const fakeStore={encrypt:async i=>JSON.stringify(i),decrypt:async d=>JSON.parse(d.payload)};
 const deps={state:{findOne:async()=>doc,updateOne:async(q,u)=>{doc={_id:q._id,...u.$set};}},store:fakeStore,configuration:async()=>({activatedAt:'2030-01-01T00:00:00Z',staffTo:'admin@petvoyage.ai'}),user:async owner=>{assert.equal(owner,'customer');return {email:'purchaser@example.invalid'};},queue:async(i,type,to)=>queued.push({type,to})};
 await mail.observe(item,deps);await mail.observe(item,deps);assert.equal(queued.length,1);assert.equal(queued[0].to,'purchaser@example.invalid');assert(!doc.snapshot);assert(doc.payload);
 item.receipt.status='CONFIRMED';item.receipt.airlineReservations=[{airlineCode:'AS',airlinePnr:'ABC123'}];item.conciergeRequest={selected:true};await mail.observe(item,deps);assert.deepEqual(queued.slice(1),[{type:'confirmed',to:'purchaser@example.invalid'},{type:'staff',to:'admin@petvoyage.ai'}]);await mail.observe(item,deps);assert.equal(queued.length,3);
 item.receipt.status='CANCELLED';item.cancellation={state:'cancelled',result:{currency:'USD',refund_amount:517.86,cancellation_fee:0}};await mail.observe(item,deps);assert.equal(queued.at(-1).type,'cancelled');
 doc=null;const count=queued.length;await mail.observe({...item,createdAt:'2029-01-01T00:00:00Z'},deps);assert.equal(queued.length,count);await mail.observe({...item,environment:'sandbox'},deps);assert.equal(queued.length,count);
 const decrypt=store.decrypt;store.decrypt=async()=>({message:{to:'purchaser@example.invalid',subject:'Trip update',text:'Booking cancelled. Refund reported; arrival not verified.'}});
 let captured;const sender=async(url,options)=>{captured={url,...options};return {ok:true,json:async()=>({id:'accepted-id'})};};
 assert.equal(await mail.deliver({key:'test-only'},{_id:'stable-event'},sender),'accepted-id');assert.equal(captured.headers['Idempotency-Key'],'petvoyage/stable-event');const body=JSON.parse(captured.body);assert.deepEqual(body.to,['purchaser@example.invalid']);assert.equal(body.from,'PetVoyage <admin@petvoyage.ai>');assert(!body.cc&&!body.bcc);
 await assert.rejects(()=>mail.deliver({key:'test-only'},{_id:'stable-event'},async()=>({ok:false,status:429})),/rejected/);store.decrypt=decrypt;
 console.log('PASS encrypted state, purchaser-only mail, staff setup alert, duplicate suppression, cancellation result, historical/sandbox exclusion, stable transport idempotency and quota failure. No messages sent.');
})().catch(e=>{console.error(e);process.exitCode=1;});
