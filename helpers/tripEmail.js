'use strict';
const {readFile}=require('node:fs/promises'),{homedir}=require('node:os'),{join}=require('node:path'),{randomUUID}=require('node:crypto');
const mongoose=require('mongoose'),messages=require('./tripEmailMessages');
const collection=name=>mongoose.connection.collection(name);
async function configuration(){
 try{const c=JSON.parse(await readFile(join(homedir(),'.petvoyage-trip-email.json'),'utf8'));if(c.enabled!==true||c.provider!=='resend'||c.from!=='admin@petvoyage.ai'||c.staffTo!=='admin@petvoyage.ai'||c.domainVerified!==true||!Number.isFinite(Date.parse(c.activatedAt)))return null;const key=(await readFile(join(homedir(),'.petvoyage-resend-key'),'utf8')).trim();if(!/^re_[A-Za-z0-9_-]+$/.test(key))return null;return {...c,key};}catch{return null;}
}
async function queue(item,type,to,eventKey){
 const id=messages.hash([item.id,type,eventKey||messages.snapshot(item)]),store=require('./travelCheckoutStore');
 const message={...messages.message(item,type),to};
 const payload=await store.encrypt({id,owner:String(item.owner),environment:'production',kind:item.kind,message});
 await collection('trip_email_outbox').updateOne({_id:id},{$setOnInsert:{owner:String(item.owner),environment:'production',kind:item.kind,payload,status:'queued',attempts:0,createdAt:new Date(),nextAttemptAt:new Date()}},{upsert:true});
}
async function observe(item,deps={}){
 if(item.environment!=='production'||item.rehearsalId||!item.receipt?.id)return;
 const state=deps.state||collection('trip_email_state'),store=deps.store||require('./travelCheckoutStore'),previousDoc=await state.findOne({_id:item.id}),previous=previousDoc?await store.decrypt(previousDoc):null,snapshot=messages.snapshot(item);
 const config=await (deps.configuration||configuration)(),enqueue=deps.queue||queue;
 if(config){
  const existingBeforeActivation=Date.parse(item.createdAt)<Date.parse(config.activatedAt);
  const type=existingBeforeActivation?'':messages.event(previous?.snapshot,snapshot);
  if(type){const user=deps.user?await deps.user(item.owner):await require('../models/User').findById(item.owner).select('email').lean();if(!user?.email||!/^\S+@\S+\.\S+$/.test(user.email))throw Error('Booking customer email is unavailable');await enqueue(item,type,user.email);}
  if(snapshot.concierge&&!previous?.snapshot?.concierge&&!existingBeforeActivation)await enqueue(item,'staff',config.staffTo);
 }
 const owner=String(item.owner),payload=await store.encrypt({id:item.id,owner,environment:'production',kind:item.kind,snapshot});
 await state.updateOne({_id:item.id},{$set:{owner,environment:'production',kind:item.kind,payload,checkedAt:new Date()}},{upsert:true});
}
async function deliver(config,row,fetcher=fetch){
 const store=require('./travelCheckoutStore'),decoded=await store.decrypt(row),msg=decoded.message;
 const response=await fetcher('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json','Idempotency-Key':'petvoyage/'+row._id},body:JSON.stringify({from:'PetVoyage <admin@petvoyage.ai>',to:[msg.to],reply_to:require('./bookingSupport').validEmail(msg.replyTo)?msg.replyTo:'admin@petvoyage.ai',subject:msg.subject,text:msg.text,...(typeof msg.html==='string'?{html:msg.html}:{})})});
 if(!response.ok){const error=Error('Email service rejected request');error.status=response.status;throw error;}
 const result=await response.json();if(typeof result.id!=='string')throw Error('Email acceptance unverified');return result.id;
}
let running=false;
async function tick(){
 if(running)return;running=true;
 try{
  const config=await configuration();if(!config)return;
  // Keep booked flights/stays synchronized even when the customer is not online.
  const docs=await collection('travel_bookings').find({environment:'production',$and:[{$or:[{status:{$nin:['CANCELLED','CANCELLED_WITH_CHARGES','FAILED','REJECTED','EXPIRED']}},{status:{$in:['CANCELLED','CANCELLED_WITH_CHARGES']},createdAt:{$gte:new Date(Date.now()-30*86400000)}}]},{$or:[{statusPollAttemptAt:{$exists:false}},{statusPollAttemptAt:{$lt:new Date(Date.now()-300000)}}]}]}).sort({statusPollAttemptAt:1}).limit(5).toArray();
  const store=require('./travelCheckoutStore'),sync=require('./bookingStatusSync').create();
  for(const doc of docs){
   await collection('travel_bookings').updateOne({_id:doc._id},{$set:{statusPollAttemptAt:new Date()}});
   try {
   let item=await store.get(doc._id,doc.owner);
   if(item&&Date.now()-Date.parse(item.providerStatusCheckedAt||0)>300000)item=await sync.refresh(item).catch(()=>item);
   if(item)await observe(item);
   if(item&&Date.parse(item.createdAt)>=Date.parse(config.activatedAt)&&/^(CONFIRMED|TICKETED|ISSUED|BOOKED|SUCCESS|COMPLETED)$/i.test(item.receipt?.status||'')){
    const date=String(item.kind==='flight'?item.flightForm?.depart:item.hotelSettings?.checkin).slice(0,10),days=(Date.parse(date+'T12:00:00Z')-Date.now())/86400000;
    if(days>0&&days<=3){const user=await require('../models/User').findById(item.owner).select('email').lean();if(user?.email)await queue(item,'reminder',user.email,date);}
   }
   }catch{console.error('A booking notification needs retry.');}
  }
  const now=new Date(),rows=await collection('trip_email_outbox').find({status:{$in:['queued','retry','sending']},nextAttemptAt:{$lte:now},$or:[{leaseUntil:{$exists:false}},{leaseUntil:{$lt:now}}]}).sort({createdAt:1}).limit(5).toArray();
  for(const row of rows){
   const token=randomUUID(),claimed=await collection('trip_email_outbox').findOneAndUpdate({_id:row._id,status:{$in:['queued','retry','sending']},$or:[{leaseUntil:{$exists:false}},{leaseUntil:{$lt:now}}]},{$set:{status:'sending',leaseToken:token,leaseUntil:new Date(Date.now()+60000),firstAttemptAt:row.firstAttemptAt||now},$inc:{attempts:1}},{returnDocument:'after'});if(!claimed)continue;
   let update;
   if(Date.now()-new Date(claimed.firstAttemptAt).getTime()>23*3600000)update={status:'needs-review',lastError:'Retry exceeds email idempotency window'};
   else try{update={status:'accepted',providerMessageId:await deliver(config,claimed),acceptedAt:new Date()};}catch(e){update={status:claimed.attempts>=8?'needs-review':'retry',lastError:Number.isInteger(e.status)?'HTTP '+e.status:'Delivery outcome uncertain',nextAttemptAt:new Date(Date.now()+Math.min(3600000,60000*2**claimed.attempts))};}
   await collection('trip_email_outbox').updateOne({_id:row._id,leaseToken:token},{$set:update,$unset:{leaseToken:'',leaseUntil:''}});
  }
 }finally{running=false;}
}
function start(){if(process.env.NODE_ENV==='staging'||Number(process.env.PORT||3000)!==3000)return;const timer=setInterval(()=>tick().catch(()=>console.error('Trip notification worker needs review.')),60000);timer.unref();}
async function status(){const rows=await collection('trip_email_outbox').aggregate([{$group:{_id:'$status',count:{$sum:1}}}]).toArray();return {configured:!!await configuration(),counts:Object.fromEntries(rows.map(r=>[r._id,r.count]))};}
async function admin(_req,res,next){try{res.set('Cache-Control','private, no-store');res.render('experience/tripNotifications',{title:'Trip email notifications | PetVoyage',robots:'noindex, nofollow',emailStatus:await status()});}catch(error){next(error);}}
module.exports={configuration,observe,deliver,tick,start,status,admin};
