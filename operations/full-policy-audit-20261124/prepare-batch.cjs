'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),ejs=require('ejs'),mongoose=require('mongoose'),{EJSON}=require('bson');
require('dotenv').config({quiet:true});
const dir=__dirname,airline=require('../../models/airline'),country=require('../../models/countryPetRegulationList'),page=require('../../helpers/airlinePolicyPage'),journey=require('../../helpers/journeyPlanner');
const get=(o,p)=>p.split('.').reduce((v,k)=>v?.[k],o);
function put(o,p,v){const a=p.split('.'),k=a.pop();let t=o;for(const x of a)t=t[x]??={};t[k]=v;}
function del(o,p){const a=p.split('.'),k=a.pop();let t=o;for(const x of a){t=t?.[x];if(!t)return;}delete t[k];}
const clone=o=>EJSON.parse(EJSON.stringify(o));
function updates(p,r){
 const set=clone(p.set),unset=[...p.unset||[]];
 if(p.appendRules?.length){const old=r.petItineraryRules||[];set.petItineraryRules=[...old,...p.appendRules.filter(x=>!old.some(y=>y.id===x.id))];}
 if(p.withholdFees||p.removeCargoFees||p.removeVirginTrialFee){
  const schedule=clone(r.petFeeSchedule||{});let fees=schedule.fees||[];
  if(p.withholdFees){fees=fees.filter(f=>f.priceType==='quote');schedule.status='unresolved';}
  if(p.removeCargoFees)fees=fees.filter(f=>f.mode!=='cargo');
  if(p.removeVirginTrialFee){fees=fees.filter(f=>!(f.mode==='cabin'&&f.amount===149&&f.currency==='AUD'&&f.effectiveUntil==='2027-01-31'&&f.routeScope==='Adelaide ↔ Melbourne trial'));schedule.notes=(schedule.notes||[]).filter(n=>!/\b149\b/.test(n));}
  schedule.fees=fees;schedule.checkedAt='2026-11-24';schedule.notes=[...(schedule.notes||[]),'November 24 source review: unsupported historical prices or unavailable-service prices withheld; confirm current service and route quote.'];set.petFeeSchedule=schedule;
 }
 return {set,unset:[...new Set(unset)].filter(k=>!Object.hasOwn(set,k))};
}
(async()=>{await mongoose.connect(process.env.mongoKey);try{
 const batch=JSON.parse(fs.readFileSync(dir+'/critical-airline-patches.json')),entries=[],checks=[];
 const records=await airline.find(require('../../helpers/airlineIdentity').visibleFilter).lean();
 for(const p of batch.patches){
  const matches=records.filter(x=>x.airlineCode===p.code);assert.equal(matches.length,1,p.code+' unique active record');
  const r=matches[0],u=updates(p,r),next=clone(r);
  for(const [k,v]of Object.entries(u.set))put(next,k,v);for(const k of u.unset)del(next,k);
  const html=await ejs.renderFile('views/regulations/showAirline.ejs',{airline:next,airlinePolicyPage:page.build(next,'USD'),reviews:[],relatedStories:[],currentUser:null,layout:()=>{}});
  assert(!html.includes('href=\\"'),'invalid escaped link '+p.code);
  for(const rule of p.appendRules||[])if(rule.startDate||/holiday|season|December/.test(rule.message))assert(!rule.ordinaryPetsProhibited,p.code+' seasonal rule must not block all year');
  if(next.healthDocumentationCheckedAt && next.healthDocumentationDetails)assert(html.includes(next.healthDocumentationDetails),p.code+' documents visible');
  if(next.identityReview?.policyNeedsReview){
   const ctx=journey.contextFor({petType:'dog'},{destinationCountry:'Fixture',regulationsByPetType:{}},next);assert(!JSON.stringify(ctx).includes('Southwind'));assert.equal(ctx.airline.healthVaccinations,null);assert.equal(ctx.airline.microchip,null);assert(ctx.airline.ImprovedPetPolicySummary.includes('not verified'));
  }
  const fields=[...new Set([...Object.keys(u.set),...u.unset])],before={};for(const k of fields)before[k]=get(r,k)===undefined?{absent:true}:{value:get(r,k)};
  entries.push({collection:'airlines',id:r._id,name:r.name,code:p.code,slug:r.slug,updatedAt:r.updatedAt,before,...u,sources:p.sources,scope:p.scope,effectiveFrom:p.effectiveFrom||null});
  checks.push({code:p.code,rendered:true,fields:fields.length});
 }
 const ca=JSON.parse(fs.readFileSync(dir+'/canada-age-prepared.json')),r=await country.collection.findOne({_id:new mongoose.Types.ObjectId(ca.id)});assert(r);for(const [k,expected]of Object.entries(ca.before))assert.equal(EJSON.stringify(get(r,k)),EJSON.stringify(expected.absent?undefined:expected.value),'Canada stale preparation '+k);
 const next=clone(r);for(const [k,v]of Object.entries(ca.patch))put(next,k,v);
 const dog=journey.contextFor({petType:'dog'},next,null),cat=journey.contextFor({petType:'cat'},next,null);
 assert(JSON.stringify(dog.destination).includes('72 hours of examination'));assert(JSON.stringify(dog.destination).includes('eight weeks'));assert(JSON.stringify(cat.destination).includes('under three months'));assert(!JSON.stringify(cat.destination.requirements).includes('Young personal dogs'));
 entries.push({collection:'country_regulations_list',id:r._id,name:'Canada',updatedAt:r.updatedAt,before:ca.before,set:ca.patch,unset:[],sources:ca.sources,scope:ca.scope,effectiveFrom:null});
 const out={status:'prepared-tested-unpublished',preparedAt:new Date().toISOString(),sourceCommitBefore:require('child_process').execSync('git rev-parse HEAD',{encoding:'utf8'}).trim(),entries};
 fs.writeFileSync(dir+'/tested-batch.ejson',EJSON.stringify(out,null,2));
 fs.writeFileSync(dir+'/validation.json',JSON.stringify({status:'PASS',date:new Date().toISOString(),airlines:checks,country:'Canada dog/cat age branches included in Scout context; species isolation checked',seasonalRules:'No blanket year-round prohibitions added for seasonal rules',databaseWrites:false},null,2)+'\n');
 console.log('PASS in-memory proposed '+checks.length+' airline renders; review-blocked Scout redaction; Canada age/source branches and species isolation. Database unchanged.');
}finally{await mongoose.disconnect();}})().catch(e=>{console.error(e.message);process.exit(1)});
