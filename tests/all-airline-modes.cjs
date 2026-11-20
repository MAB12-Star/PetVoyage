'use strict';
const assert=require('assert/strict'),fs=require('fs'),guidance=require('../helpers/petQuoteGuidance'),budget=require('../helpers/allAirlinePetBudget'),refs=require('../helpers/airlineFeeReferences'),cargo=require('../helpers/airlineCargoContacts');
require('dotenv').config({quiet:true});const mongoose=require('mongoose');
function trip(r,mode){return {kind:'flight',currency:'USD',environment:'production',petTravelMode:mode,selectedPets:[{name:'Fixture dog',species:'dog',weight:10}],airportCountries:{SFO:'United States',MEX:'Mexico'},flightSegments:[{from:'SFO',to:'MEX',code:r.airlineCode,operator:r.name,depart:'2026-12-03',direction:'OUTBOUND'}]};}
(async()=>{await mongoose.connect(process.env.mongoKey);try{
 const records=await require('../models/airline').find({}).lean(),coverage=[];
 for(const r of records){
  for(const mode of ['cabin','hold','cargo']){
   const item=trip(r,mode),guide=guidance.build(item,[r])[0];assert(guide&&guide.url&&guide.mode===mode,r.airlineCode+' guidance '+mode);
   assert(refs.catalog(item,[r]).every(c=>c.fees.every(f=>f.mode===mode)));
   if(mode!=='cargo'&&cargo[r.airlineCode]&&!cargo[r.airlineCode].unavailable)assert.notEqual(guide.url,cargo[r.airlineCode].url,r.airlineCode+' cargo URL leaks to '+mode);
  }
  const guide=guidance.build(trip(r,'cargo'),[r])[0];coverage.push({code:r.airlineCode,name:r.name,cargoLink:guide.url,cargoServiceUnavailable:guide.unavailable,dedicatedCargoContact:!guide.unavailable&&(!!cargo[r.airlineCode]||!!guidance.CONTACTS[r.airlineCode]?.modes?.includes('cargo')),cargoContactUnverified:guide.contactUnverified,checkedNumericFees:(r.petFeeSchedule?.fees||[]).filter(f=>f.mode==='hold'&&budget.amounts(f)).length,identityStatus:r.identityReview?.status||'active'});
 }
 // Exercise the actual estimator for every carrier code with distinct mode prices.
 // These are isolated fixtures, not added to airline records.
 for(const original of records){
  const r={airlineCode:original.airlineCode,name:original.name,inCargo:'yes',inCompartment:'yes',petFeeSchedule:{status:'verified',checkedAt:new Date().toISOString(),fees:['cabin','hold','cargo'].map((mode,i)=>({mode,priceType:'fixed',amount:(i+1)*111,currency:'USD',routeScope:'International flights',basis:'per_pet_per_segment',species:['dog'],sourceUrl:'https://example.com/fixture'}))}};
  for(const [i,mode] of ['cabin','hold','cargo'].entries()){const result=await budget.estimate(trip(r,mode),{records:[r]});assert.equal(result.rows[0].amount,(i+1)*111,original.airlineCode+' '+mode+' estimate isolation');}
 }
 const cargoOnly={airlineCode:'ZZ',name:'Fixture',petFeeSchedule:{status:'verified',checkedAt:new Date().toISOString(),fees:[{mode:'hold',priceType:'fixed',amount:300,currency:'USD',routeScope:'International flights',basis:'per_pet_per_segment',sourceUrl:'https://example.com/fixture'}]}};
 const missing=await budget.estimate(trip(cargoOnly,'cargo'),{records:[cargoOnly]});assert(missing.rows.every(r=>r.amount===null));
 fs.writeFileSync('operations/AIRLINE-TRAVEL-MODE-COVERAGE-2026-11-19.json',JSON.stringify({date:'2026-11-19',records:records.length,dedicatedCargoContacts:coverage.filter(r=>r.dedicatedCargoContact).length,remainingCargoContactGaps:coverage.filter(r=>r.cargoContactUnverified).length,validation:'All records: guidance and catalog mode isolation. All carrier codes: actual estimator with isolated three-price fixtures. Missing cargo prices never inherit checked fees. Existing real AM and checked-fee regressions run separately.',coverage},null,2));
 console.log('PASS '+records.length+' airline records: mode-specific guidance, fee catalogs and estimator isolation; cargo never inherits checked fees.');
 console.log(JSON.stringify({dedicatedCargoContacts:coverage.filter(r=>r.dedicatedCargoContact).length,remainingCargoContactGaps:coverage.filter(r=>r.cargoContactUnverified).length}));
}finally{await mongoose.disconnect();}})().catch(e=>{console.error(e);process.exit(1)});
