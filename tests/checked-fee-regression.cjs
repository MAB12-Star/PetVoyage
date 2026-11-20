const assert=require('assert/strict'),batch=require('../operations/checked-fee-updates-2026-11-19.json'),estimator=require('../helpers/allAirlinePetBudget');
function record(code){const update=batch.updates.find(r=>r.code===code);return {airlineCode:code,name:code,petFeeSchedule:{status:'partial',checkedAt:'2026-11-19',fees:update?.fees||[]},petItineraryRules:update?.rule?[update.rule]:[]};}
function trip(code,from='JFK',to='MAD',origin='United States',destination='Spain',weight=10){return {currency:'USD',petTravelMode:'hold',environment:'production',selectedPets:[{name:'Fixture dog',species:'dog',weight}],flightForm:{from,to,pet:'dog',returnDate:'2026-12-10'},airportCountries:{[from]:origin,[to]:destination},flightSegments:[{from,to,code,operator:code,direction:'OUTBOUND',depart:'2026-12-03'},{from:to,to:from,code,operator:code,direction:'INBOUND',depart:'2026-12-10'}]};}
(async()=>{
 for(const code of ['IB','LX','SN','DE','TP','UX']){const result=await estimator.estimate(trip(code),{records:[record(code)],fx:async()=>({rates:{USD:1,EUR:0.9,CAD:1.3,CHF:0.9,GBP:0.8},date:'2026-11-19',source:'fixture'})});assert.equal(result.rows.length,2);assert(result.rows.every(r=>r.amount>0&&r.minAmount>0),code+' estimates populated');}
 let result=await estimator.estimate(trip('LA','JFK','GRU','United States','Brazil'),{records:[record('LA')]});assert.equal(result.totals.USD,450);assert.equal(result.rows[0].amount,225);
 result=await estimator.estimate(trip('LA','CUN','GRU','Mexico','Brazil'),{records:[record('LA')]});assert.equal(result.totals.USD,340);
 result=await estimator.estimate(trip('LA','MEX','GRU','Mexico','Brazil'),{records:[record('LA')]});assert.equal(result.totals.USD,450);
 const old=trip('LA','JFK','GRU','United States','Brazil');old.ticketIssuedAt='2026-11-17';result=await estimator.estimate(old,{records:[record('LA')]});assert(result.rows.every(r=>r.amount===null));
 result=await estimator.estimate(trip('TP','JFK','LIS','United States','Portugal',40),{records:[record('TP')]});assert(result.rows.every(r=>r.amount===null));
 for(const code of ['AA','WN','PD','XP','BQ','JB','F9','EI','VA','TN']){result=await estimator.estimate(trip(code),{records:[record(code)]});assert(result.rows.every(r=>r.restricted&&r.amount===null),code+' no fabricated ordinary checked-pet charge');}
 assert.equal(estimator.unit({basis:'per_journey'}),'direction');
 console.log('PASS checked estimates across six new carriers; LATAM regional/long-haul and issue-date boundary; TAP loaded weight; ten unavailable/restricted checked services; journey billing.');
})().catch(e=>{console.error(e);process.exit(1)});
