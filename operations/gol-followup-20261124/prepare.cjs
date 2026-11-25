'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),mongoose=require('mongoose'),{EJSON}=require('bson'),ejs=require('ejs');
require('dotenv').config({quiet:true});
const dir=__dirname,rollback='/home/ec2-user/petvoyage-rollback/gol-visible-details-20261124',policy=require('../../helpers/airlinePolicyPage'),journey=require('../../helpers/journeyPlanner');
const get=(o,p)=>p.split('.').reduce((v,k)=>v?.[k],o);
function put(o,p,v){const keys=p.split('.'),last=keys.pop();let t=o;for(const k of keys)t=t[k]??={};t[last]=v;}
(async()=>{await mongoose.connect(process.env.mongoKey);try{
 assert(!fs.existsSync(rollback+'/PUBLISHED.json'),'Published batch is immutable; create a separate follow-up');
 const p=JSON.parse(fs.readFileSync(dir+'/prepared.json')),r=await mongoose.connection.collection('airlines').findOne({airlineCode:'G3'},{projection:{name:1,slug:1,airlineCode:1,updatedAt:1,ImprovedPetPolicySummary:1,PetPolicySummary:1,body:1,petPolicyURL:1,petPolicyCheckedAt:1,inCompartment:1,inCompartmentAnimals:1,inCompartmentDetails:1,carrierCompartmentDetails:1,inCargo:1,inCargoAnimals:1,inCargoDetails:1,carrierCargoDetails:1,petShipping:1,petCargoDetails:1,destinationRestrictions:1,healthCertificate:1,healthVaccinations:1,healthDocumentationCheckedAt:1,healthDocumentationDetails:1,brachycephalicBreedList:1,serviceAnimals:1,serviceAnimalDetails:1,esAnimals:1,esaDetails:1,identityReview:1,petFeeSchedule:1,petItineraryRules:1}});
 assert(r);const set={...p.set,petFeeSchedule:p.feeSchedule,petItineraryRules:[...(r.petItineraryRules||[]),...p.rules.filter(rule=>!(r.petItineraryRules||[]).some(x=>x.id===rule.id))],
 'identityReview.notes':'Verified current rendered GOL fee block and embedded cabin rules; populated visible policy sections. Hidden legacy table excluded. Current GOLLOG notices establish dog/cat suspension; other species remain separately assessed.',
 'identityReview.coverageGaps':p.remainingGaps,
 'identityReview.sourceUrls':[...new Set([...(r.identityReview?.sourceUrls||[]),...p.sources])]};
 const next=EJSON.parse(EJSON.stringify(r));for(const [k,v]of Object.entries(set))put(next,k,v);for(const k of p.unset)delete next[k];
 for(const [currency,amounts]of [['USD',[45,50,200,210,220,250]],['BRL',[200,250,1000,1050,1100,1250]]]){
  const built=policy.build(next,currency),cabin=built.modes[0];assert.equal(cabin.fees.length,6);assert.deepEqual(cabin.fees.map(f=>f.amount).sort((a,b)=>a-b),amounts);assert(cabin.fees.every(f=>f.currency===currency));
  assert(built.modes[1].blocked,'suspended checked service must not appear available');assert.equal(built.modes[1].fees.length,0);assert(!built.modes[2].blocked,'dog/cat suspension cannot close all other-species cargo');
  const html=await ejs.renderFile('views/regulations/showAirline.ejs',{airline:next,airlinePolicyPage:built,reviews:[],relatedStories:[],currentUser:null,layout:()=>{}});
  for(const value of ['43 × 32 × 22','43 × 32 × 24','six months'])assert(html.includes(value),'visible '+value);
  assert(html.includes('first rabies dose'));assert(html.includes('suspends transport of dogs and cats'));assert(!html.includes('International prices on the current page conflict'));
 }
 const ctx=journey.contextFor({petType:'dog'},{destinationCountry:'Fixture',regulationsByPetType:{}},next);assert(ctx.airline.healthDocumentationDetails.includes('boosters'));assert(ctx.airline.destinationRestrictions.includes('Caracas'));
 const before={};for(const k of [...new Set([...Object.keys(set),...p.unset])])before[k]=get(r,k)===undefined?{absent:true}:{value:get(r,k)};
 fs.mkdirSync(rollback,{recursive:true,mode:0o700});fs.chmodSync(rollback,0o700);const prepared={status:'tested-prepared-unpublished',id:r._id,name:r.name,slug:r.slug,sourceCommit:require('child_process').execSync('git rev-parse HEAD',{encoding:'utf8'}).trim(),before,set,unset:p.unset,sources:p.sources,checkedAt:p.checkedAt,preparedAt:new Date().toISOString()};
 fs.writeFileSync(rollback+'/tested.ejson',EJSON.stringify(prepared,null,2),{mode:0o600});
 fs.writeFileSync(dir+'/validation.json',JSON.stringify({status:'PASS',checkedAt:new Date().toISOString(),record:'G3',renderedCurrencies:['USD','BRL'],feeRowsPerCurrency:6,transportModes:'Checked service unavailable; cargo dog/cat suspension scoped without blocking other species',details:'Cabin, carrier, health and route sections populated; Scout receives verified document guidance',databaseWrites:false},null,2)+'\n');
 console.log('PASS GOL proposed USD/BRL fees, visible policy sections, checked suspension, species-scoped cargo and Scout documents. No DB mutation.');
}finally{await mongoose.disconnect();}})().catch(e=>{console.error(e.message);process.exit(1)});
