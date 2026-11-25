'use strict';
const assert=require('node:assert/strict'),mongoose=require('mongoose'),policy=require('../helpers/airlinePolicyPage'),ejs=require('ejs'),cheerio=require('cheerio');
require('dotenv').config({quiet:true});
(async()=>{await mongoose.connect(process.env.mongoKey);try{
 const a=await mongoose.connection.collection('airlines').findOne({airlineCode:'G3'},{projection:{name:1,slug:1,airlineCode:1,petPolicyURL:1,petFeeSchedule:1,petItineraryRules:1,ImprovedPetPolicySummary:1,inCompartment:1,inCompartmentAnimals:1,inCompartmentDetails:1,carrierCompartmentDetails:1,inCargoDetails:1,petCargoDetails:1,destinationRestrictions:1,healthDocumentationCheckedAt:1,healthDocumentationDetails:1}});
 assert(a);assert.equal(a.petFeeSchedule.fees.length,12);assert(a.petFeeSchedule.fees.every(f=>f.mode==='cabin'));assert(a.healthDocumentationCheckedAt);
 for(const [currency,amounts]of [['USD',[45,50,200,210,220,250]],['BRL',[200,250,1000,1050,1100,1250]]]){
  const p=policy.build(a,currency),cabin=p.modes[0],hold=p.modes[1],cargo=p.modes[2];assert.deepEqual(cabin.fees.map(f=>f.amount).sort((x,y)=>x-y),amounts);assert(cabin.fees.every(f=>f.currency===currency));assert(hold.blocked);assert.equal(hold.fees.length,0);assert(!cargo.blocked);assert.match(cargo.status,/Dogs\/cats suspended/);assert.equal(cargo.guide.url,'https://www.gollog.com.br/solucoes-gollog/gollog-animais');assert.match(cargo.guide.instructions,/another species/);
  const $=cheerio.load(await ejs.renderFile('views/regulations/showAirline.ejs',{airline:a,airlinePolicyPage:p,reviews:[],relatedStories:[],currentUser:null,layout:()=>{}}));assert.equal($('#cabin-pets .pv-policy-fee').length,6);assert($('#cabin-pets details[open]').length);assert.match($('#cabin-pets').text(),/six months/);assert.match($('#cabin-pets').text(),/43 × 32 × 22/);assert.match($('#health').text(),/boosters/);assert.match($('#pet-cargo .pv-policy-status').text(),/Dogs\/cats suspended/);
 }
 console.log('PASS GOL regional/timing fee bands in both currencies; visible carrier/documents; checked suspension; cargo dog/cat scope and direct GOLLOG guidance.');
}finally{await mongoose.disconnect();}})().catch(e=>{console.error(e.message);process.exit(1)});
