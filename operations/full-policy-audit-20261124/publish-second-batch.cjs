'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),mongoose=require('mongoose'),{EJSON}=require('bson');require('dotenv').config({quiet:true});
const dir=__dirname,rollback='/home/ec2-user/petvoyage-rollback/full-policy-audit-20261124/second-batch',get=(o,p)=>p.split('.').reduce((v,k)=>v?.[k],o);
(async()=>{fs.mkdirSync(rollback,{recursive:true,mode:0o700});fs.chmodSync(rollback,0o700);const batch=EJSON.parse(fs.readFileSync(dir+'/tested-second-batch.ejson'));assert.equal(batch.status,'prepared-tested-unpublished');assert.equal(batch.entries.length,12);await mongoose.connect(process.env.mongoKey);
try{
 for(const e of batch.entries){const r=await mongoose.connection.collection(e.collection).findOne({_id:e.id});assert(r,'missing '+e.name);for(const [k,b]of Object.entries(e.before))assert.equal(EJSON.stringify(get(r,k)),EJSON.stringify(b.absent?undefined:b.value),'Changed field; stop before writes: '+e.name+' '+k);}
 const saved=rollback+'/tested-second-batch.ejson';assert(!fs.existsSync(rollback+'/PUBLISHED.json'),'Batch already published');fs.copyFileSync(dir+'/tested-second-batch.ejson',saved);fs.chmodSync(saved,0o600);
 const session=await mongoose.startSession();const done=[];
 try{await session.withTransaction(async()=>{done.length=0;for(const e of batch.entries){
  const and=Object.entries(e.before).map(([k,b])=>b.absent?{[k]:{$exists:false}}:{[k]:{$eq:b.value}});
  const result=await mongoose.connection.collection(e.collection).updateOne({_id:e.id,$and:and},{$set:{...e.set,updatedAt:new Date()},...(e.unset.length?{$unset:Object.fromEntries(e.unset.map(k=>[k,'']))}:{})},{session});
  assert.equal(result.matchedCount,1,'CAS failed '+e.name);done.push(e.name);
 }});}finally{await session.endSession();}
 const manifest={status:'PUBLISHED-awaiting-live-verification',publishedAt:new Date().toISOString(),sourceCommitBefore:batch.sourceCommitBefore,deploymentCommit:require('child_process').execSync('git rev-parse HEAD',{encoding:'utf8'}).trim(),rollback:saved,customerDataChanged:false,transaction:'Atomic compare-and-set across 12 airline policy records',entries:batch.entries.map(e=>({name:e.name,code:e.code||null,liveUrls:e.slug?['https://www.petvoyage.ai/airlines/'+e.slug]:['https://www.petvoyage.ai/country/Canada?petType=dog','https://www.petvoyage.ai/country/Canada?petType=cat'],fields:[...Object.keys(e.set),...e.unset],scope:e.scope,sources:e.sources,effectiveFrom:e.effectiveFrom,effectiveDates:e.effectiveDates||[],checkedAt:'2026-11-24',status:'PUBLISHED-not-yet-live-verified'})),coverageComplete:false};
 fs.writeFileSync(rollback+'/PUBLISHED.json',JSON.stringify(manifest,null,2));fs.writeFileSync(dir+'/second-publication.json',JSON.stringify(manifest,null,2)+'\n');console.log('PUBLISHED atomically: '+done.join(', ')+'. Live checks pending.');
}catch(e){console.error(e.message);process.exitCode=1;}finally{await mongoose.disconnect();}
})();
