'use strict';
const {randomUUID}=require('node:crypto');
const mongoose=require('mongoose');
const fields=['name','email','phone','pickup_location','pickup_dt','flight','message','trip_type','from_location','to_location','depart_dt','return_dt','airline_pref','passengers','pet_type','pet_breed','pet_name','pet_count','pet_weight_value','pet_weight_unit','crate_size','service_animal','pet_special','svc_documents','svc_vet','svc_customs','svc_ground','svc_meet','svc_boarding','ad_placement','page_url'];
function message(body){
 if(!['concierge','taxi'].includes(body.service))throw Error('Choose a valid service.');
 const clean={};for(const key of fields)if(typeof body[key]==='string')clean[key]=body[key].trim().slice(0,key==='message'?4000:400);
 if(!clean.name||!require('./bookingSupport').validEmail(clean.email))throw Error('Enter your name and a valid email address.');
 if(body.service==='taxi'&&(!clean.pickup_location||!clean.pickup_dt))throw Error('Enter the pickup location and date.');
 return {to:'admin@petvoyage.ai',replyTo:clean.email,subject:body.service==='taxi'?'PetVoyage airport taxi request':'PetVoyage concierge request',text:'New website service request\n\n'+Object.entries(clean).map(([k,v])=>k.replaceAll('_',' ')+': '+v).join('\n')};
}
const limits=new Map();
async function submit(req,res){
 res.set('Cache-Control','no-store');
 if(!['https://www.petvoyage.ai','https://petvoyage.ai'].includes(req.get('origin')))return res.status(403).json({error:'Please submit this form from PetVoyage.'});
 const now=Date.now();for(const [key,value] of limits)if(value.until<now)limits.delete(key);
 let msg;try{msg=message(req.body||{});}catch(e){return res.status(400).json({error:e.message});}
 const key=req.ip+'|'+req.body.service,limit=limits.get(key)||{count:0,until:now+600000};
 if(limit.count>=5||limits.size>10000){res.set('Retry-After',String(Math.max(1,Math.ceil((limit.until-now)/1000))));return res.status(429).json({error:'You have sent several requests. Please wait up to 10 minutes before trying again, or email admin@petvoyage.ai.'});}
 limit.count++;limits.set(key,limit);
 try{
  if(!await require('./tripEmail').configuration())return res.status(503).json({error:'Please email admin@petvoyage.ai directly.'});
  const id=randomUUID(),payload=await require('./travelCheckoutStore').encrypt({id,owner:'website-service-request',environment:'production',kind:'service',message:msg});
  await mongoose.connection.collection('trip_email_outbox').insertOne({_id:id,owner:'website-service-request',environment:'production',kind:'service',payload,status:'queued',attempts:0,createdAt:new Date(),nextAttemptAt:new Date()});
  return res.json({ok:true,reference:id});
 }catch{return res.status(503).json({error:'Unable to submit. Please email admin@petvoyage.ai directly.'});}
}
module.exports={message,submit};
