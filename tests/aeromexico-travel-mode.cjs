const assert=require('assert/strict'),guidance=require('../helpers/petQuoteGuidance'),budget=require('../helpers/allAirlinePetBudget');
require('dotenv').config({quiet:true});const mongoose=require('mongoose');
(async()=>{await mongoose.connect(process.env.mongoKey);try{
const record=await require('../models/airline').findOne({airlineCode:'AM'}).lean();assert(record);
const item={kind:'flight',currency:'USD',environment:'production',petTravelMode:'hold',selectedPets:[{name:'Test dog',species:'dog',weight:40}],flightForm:{from:'SFO',to:'MEX',pet:'dog',returnDate:'2026-12-10'},airportCountries:{SFO:'United States',MEX:'Mexico'},flightSegments:[{from:'SFO',to:'MEX',code:'AM',operator:'Aeromexico',direction:'OUTBOUND',depart:'2026-12-03'},{from:'MEX',to:'SFO',code:'AM',operator:'Aeromexico',direction:'INBOUND',depart:'2026-12-10'}]};
let result=await budget.estimate(item,{records:[record]});assert.equal(result.rows.length,2);assert(result.rows.every(r=>r.minAmount===283&&r.amount===290));assert.equal(result.totals.USD,580);
assert.notEqual(guidance.build(item,[record])[0].url,'https://amcargo.aeromexico.com/');
item.petTravelMode='cargo';assert.equal(guidance.build(item,[record])[0].url,'https://amcargo.aeromexico.com/');result=await budget.estimate(item,{records:[record]});assert(result.rows.every(r=>r.amount===null));
console.log('PASS AM checked fees 283–290 USD per segment; cargo uses cargo quote link and never checked fee.');
}finally{await mongoose.disconnect();}})().catch(e=>{console.error(e);process.exit(1)});
