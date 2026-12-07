'use strict';
const assert=require('node:assert/strict'),Module=require('node:module');
const express=require('express'),session=require('express-session');
let writes=[],fail=false,admin=false;
const originalLoad=Module._load;
Module._load=function(id,parent,...rest){
 if(parent?.filename.endsWith('conversionAnalytics.js')){
  if(id==='mongoose')return {connection:{collection:()=>({updateOne:async(...args)=>{if(fail)throw Error('Unavailable');writes.push(args);},aggregate:()=>({toArray:async()=>[]})})}};
  if(id==='./visitAnalytics')return {shouldTrack:req=>!req.internal};
  if(id==='../middleware')return {ensureAdmin:(req,res,next)=>req.user?.role==='admin'?next():res.sendStatus(403)};
 }
 return originalLoad.call(this,id,parent,...rest);
};
const a=require('../helpers/conversionAnalytics');Module._load=originalLoad;
function req(query={},ref=''){return {query,session:{},get:n=>n==='referer'?ref:n==='user-agent'?'Mozilla/5.0':'',originalUrl:'/'};}
assert.deepEqual(a.sourceFrom(req({},'https://l.facebook.com/abc?private=secret')),{source:'facebook',medium:'referral'});
assert.deepEqual(a.sourceFrom(req({},'https://facebook.com.evil.invalid/')),{source:'other',medium:'referral'});
assert.deepEqual(a.sourceFrom(req({utm_source:['facebook'],utm_medium:'private@email.invalid'})),{source:'direct',medium:'direct'});
let r=req({utm_source:'facebook',utm_medium:'group_reply',email:'PRIVATE'});a.attribution(r);r.query={};r.get=n=>n==='referer'?'https://www.petvoyage.ai/airlines/copa-airlines':'';assert.deepEqual(a.attribution(r),{source:'facebook',medium:'group_reply'});
r.query={utm_source:'google',utm_medium:'cpc'};assert.equal(a.attribution(r).source,'facebook');
assert.equal(a.sourceFrom(req({utm_source:'google',gclid:'PRIVATECLICK'})).medium,'paid_search');
async function main(){
 const app=express();app.use(express.json());app.use(session({secret:'isolated-conversion-tests',resave:false,saveUninitialized:false}));
 app.use((req,res,next)=>{if(admin)req.user={role:'admin'};next();});app.use(a.middleware);app.use(a.router);
 app.get('/landing',(req,res)=>res.type('html').send('<!doctype html><h1>Policy</h1>'));
 app.post('/ai/journey',(req,res)=>req.body.fail?res.status(503).json({error:'Unavailable'}):res.json({id:'PRIVATEID',result:{question:'PRIVATEQUESTION'}}));
 app.post('/ai/journey/answers',(req,res)=>req.body.fail?res.status(503).json({error:'Unavailable'}):res.json({resultId:'PRIVATEID',refinement:{replies:[{text:'PRIVATEANSWER'}]}}));
 app.post('/plan/start',(req,res)=>req.body.fail?res.status(400).send('Invalid'):res.redirect(303,'/plan?private=PRIVATE'));
 app.post('/my-trips/itinerary',(req,res)=>res.json({url:'/plan?saved=PRIVATEID'}));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const base='http://127.0.0.1:'+server.address().port;
 try{
  let response=await fetch(base+'/landing?utm_source=facebook&utm_medium=group_reply');let cookie=response.headers.get('set-cookie').split(';')[0];await response.text();
  for(const path of ['/ai/journey','/ai/journey/answers','/my-trips/itinerary','/plan/start']){response=await fetch(base+path,{method:'POST',redirect:'manual',headers:{cookie,'content-type':'application/json'},body:'{}'});await response.text();}
  assert.ok(writes.some(w=>w[1].$setOnInsert.event==='trip_plan_created'&&w[1].$setOnInsert.source==='facebook'&&w[1].$setOnInsert.medium==='group_reply'));
  assert.ok(writes.some(w=>w[1].$setOnInsert.event==='scout_answered'));assert.ok(writes.some(w=>w[1].$setOnInsert.event==='planner_started'));assert.ok(writes.some(w=>w[1].$setOnInsert.event==='trip_plan_saved'));
  const before=writes.length;
  for(const path of ['/ai/journey','/ai/journey/answers','/plan/start'])await fetch(base+path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:'{"fail":true}'});
  assert.equal(writes.length,before);
  response=await fetch(base+'/landing',{headers:{cookie}});await response.text();const visit=writes.filter(w=>w[1].$setOnInsert.event==='visit');assert.equal(visit[0][1].$inc.dailySessions,1);assert.equal(visit.at(-1)[1].$inc.dailySessions,0);
  const beforeBot=writes.length;await fetch(base+'/landing',{headers:{'user-agent':'facebookexternalhit/1.1'}});assert.equal(writes.length,beforeBot);
  assert.equal((await fetch(base+'/admin/conversion-analytics')).status,403);
  admin=true;response=await fetch(base+'/admin/conversion-analytics');assert.equal(response.status,200);assert.ok((await response.text()).includes('not bookings, payments or revenue'));
  await fetch(base+'/ai/journey',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});assert.equal(writes.at(-1)[1].$setOnInsert.mode,'internal');
  fail=true;response=await fetch(base+'/ai/journey',{method:'POST',headers:{cookie,'content-type':'application/json'},body:'{}'});assert.equal(response.status,200);
  assert.ok(!JSON.stringify(writes).includes('PRIVATE'));assert.ok(!JSON.stringify(writes).includes('gclid'));
  console.log('PASS source retention, strict domains, bounded fields, success-only events, failure exclusion, daily-session dedup, bot exclusion, admin access, internal separation, failure isolation and privacy');
 }finally{server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
