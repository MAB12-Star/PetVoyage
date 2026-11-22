'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),ejs=require('ejs');
const root=path.join(__dirname,'..'),realRequire=require('node:module').createRequire(path.join(root,'helpers/nuiteeFlightProduction.js'));
const date=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const base={nuiteeSearch:'1',from:'SFO',to:'PVR',depart:date(30),returnDate:date(37),tripType:'roundtrip',adults:'2',children:'7',infants:'0',currency:'USD',airline:'ZZ',airlineText:'Requested Airline',maxPrice:'600',environment:'production'};
function journey(code,amount,{refundable=true,stops=0,currency='USD',returnCode=code}={}){
 const segments=[{originCode:'SFO',destinationCode:stops?'LAX':'PVR',departureTime:date(30)+'T10:00:00',arrivalTime:date(30)+'T12:00:00',direction:'OUTBOUND',segmentKey:code+'out',carrier:{operatingCode:code,operatingName:'Airline '+code}}];
 if(stops)segments.push({originCode:'LAX',destinationCode:'PVR',departureTime:date(30)+'T13:00:00',arrivalTime:date(30)+'T15:00:00',direction:'OUTBOUND',segmentKey:code+'connect',carrier:{operatingCode:code,operatingName:'Airline '+code}});
 segments.push({originCode:'PVR',destinationCode:'SFO',departureTime:date(37)+'T10:00:00',arrivalTime:date(37)+'T12:00:00',direction:'INBOUND',segmentKey:code+'back',carrier:{operatingCode:returnCode,operatingName:'Airline '+returnCode}});
 return {segments,offers:[{offerId:code+amount,pricing:{display:{total:amount,currency}},fare:{family:'Standard'},terms:{refundable,summary:[]}}]};
}
let payload=[],requests=[],kept=[];
const context={module:{exports:{}},exports:{},console,URLSearchParams,AbortSignal,Date,fetch:async(url,init)=>{requests.push(JSON.parse(init.body));return {ok:true,status:200,json:async()=>({data:[{journeys:payload}]})};},require(name){
 if(name==='node:fs/promises')return {readFile:async()=> 'prod_fixture_only'};
 if(name==='../models/airline')return {find:()=>({lean:async()=>[]})};
 if(name==='./petItineraryCheck')return {assess:()=>({status:'unknown',findings:[]})};
 if(name==='./customerTravelAccess')return {searchBudget:()=>true};
 if(name==='./tripTimeline')return {rules:async()=>[]};
 if(name==='./productionTravelCheckout')return {keep:async(req,item)=>{kept.push(item);return 'fixture-selection-'+kept.length;}};
 return realRequire(name);
}};
vm.runInNewContext(fs.readFileSync(path.join(root,'helpers/nuiteeFlightProduction.js'),'utf8'),context);
const api=context.module.exports;
async function run(changes={},rows=[journey('AA',500),journey('AS',450)]){payload=rows;requests=[];return api.search(api.fields({...base,...changes}));}
(async()=>{
 let result=await run();assert.equal(requests.length,1);assert.equal(result.total,0);assert.equal(result.alternativeTotal,2);assert.equal(result.alternatives[0].offers[0].amount,450);assert.equal(requests[0].adults,2);assert.equal(requests[0].childrenAges[0],7);assert.equal(requests[0].legs[0].destination,'PVR');assert.equal(requests[0].legs[1].date,base.returnDate);
 result=await run({airline:'AA'});assert.equal(result.total,1);assert.equal(result.alternativeTotal,0);
 result=await run({airline:'',airlineText:''});assert.equal(result.total,2);assert.equal(result.alternativeTotal,0);
 result=await run({refundable:'1',nonstop:'1'},[journey('AA',500,{refundable:false}),journey('AS',400,{stops:1}),journey('UA',700),journey('AC',400,{currency:'CAD'}),journey('DL',550)]);assert.equal(result.alternativeTotal,1);assert.equal(result.alternatives[0].segments[0].code,'DL');
 result=await run({placement:'cabin'});assert.equal(result.alternativeTotal,0,'Unknown pet eligibility must not bypass cabin filter');
 result=await run({},[]);assert.equal(result.total,0);assert.equal(result.alternativeTotal,0);
 result=await run({airline:'AA'},[journey('AA',500,{returnCode:'AS'}),journey('UA',550)]);assert.equal(result.total,0);assert.equal(result.alternativeTotal,2,'Mixed operating-carrier journeys must be labeled alternatives');
 const cleared=api.fields({...base,showAllAirlines:'1',multiFrom1:'PVR',multiTo1:'LAX',multiDate1:date(38),tripType:'multicity'});assert.equal(cleared.airline,'');assert.equal(cleared.airlineText,'');assert.equal(cleared.multiLegs[0].to,'LAX');assert.equal(cleared.maxPrice,'600');assert.equal(cleared.adults,2);
 payload=[journey('AS',450)];kept=[];let locals;const req={query:base,session:{},user:null};await api.show(req,{set(){},render(name,value){locals=value;},status(){return this;},send(message){throw Error(message);}},error=>{throw error;});
 assert.equal(locals.result.showingAlternatives,true);assert.equal(locals.form.airline,'ZZ');assert.equal(kept[0].flightForm.airline,'');assert.equal(kept[0].flightSegments[0].code,'AS');assert.equal(locals.nearbyTiles.find(t=>t.selected).amount,null,'Other airline prices must not be labeled as selected-airline nearby prices');
 const html=await ejs.renderFile(path.join(root,'views/regulations/flightShopping.ejs'),{...locals,layout(){}});assert.match(html,/Other airlines for this trip/);assert.match(html,/Requested Airline/);assert.match(html,/1 other-airline options/);assert.match(html,/name="showAllAirlines"/);assert.match(html,/450\.00 USD/);assert.match(html,/Airline pet requirements/);assert.match(html,/fixture-selection-1/);
 const noFallback=await ejs.renderFile(path.join(root,'views/partials/flightAirlineAlternatives.ejs'),{form:api.fields(base),result:{total:1}});assert.ok(!noFallback.includes('Other airlines for this trip'));
 console.log('PASS airline fallback from one provider response; strict airline matching, same trip, passengers, refund/budget/currency/nonstop/pet filters; multi-city compare-all preservation; checkout carrier context; nearby-date isolation; rendered offers, policies and currency.');
})().catch(error=>{console.error(error);process.exitCode=1;});
