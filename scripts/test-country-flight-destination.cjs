'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),ejs=require('ejs');
const choice=require('../helpers/flightDestinationChoice'),api=require('../helpers/nuiteeFlightProduction'),back=require('../helpers/flightSearchReturnUrl');
const day=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
const base={from:'OAK',fromText:'Oakland San Francisco Bay Airport',toText:'Austria',depart:day,tripType:'oneway',adults:'2',currency:'USD',airline:'OS'};
(async()=>{
 let form=api.fields(base);assert.equal(form.destinationCountry,'Austria');assert.equal(form.to,'');assert.equal(form.toText,'');assert.throws(()=>api.validate(form),/Choose a destination city or airport in Austria/);
 let model=choice.choice(form);assert.equal(model.code,'AT');assert.ok(model.airports.some(a=>a.code==='VIE'));assert.ok(model.airports.every(a=>a.country==='AT'));
 const html=await ejs.renderFile(path.join(__dirname,'../views/partials/flightDestinationChoice.ejs'),{destinationChoice:model,form});assert.match(html,/Where in Austria are you going/);assert.match(html,/name="toText"[\s\S]*?required/);assert.match(html,/Type a destination city/);assert.match(html,/data-country-airport="VIE"/);assert.ok(!html.includes('data-country-airport="SYD"'));assert.match(html,/flexible/);assert.match(html,/Change country/);
 form=api.fields({...base,to:'VIE',destinationCountry:'Austria'});assert.match(form.toText,/VIE/);assert.doesNotThrow(()=>api.validate(form));assert.match(back({flightForm:form}),/destinationCountry=Austria/);
 const change=new URL(choice.choice(form).changeUrl,'https://www.petvoyage.ai');assert.equal(change.searchParams.get('from'),'OAK');assert.equal(change.searchParams.get('adults'),'2');assert.equal(change.searchParams.get('airline'),'OS');assert.equal(change.searchParams.get('to'),null);assert.equal(change.searchParams.get('nuiteeSearch'),null);assert.equal(change.searchParams.get('destinationCountry'),null);
 form=api.fields({...base,to:'SYD',destination:'Austria'});assert.throws(()=>api.validate(form),/destination airport in Austria/);
 form=api.fields({...base,toText:'Vienna',destination:'Austria'});assert.equal(form.destinationCountry,'Austria');assert.equal(form.toText,'');
 form=api.fields({...base,toText:'',to:'VIE',destinationCountry:'AT'});assert.equal(form.destinationCountry,'Austria');assert.match(form.toText,/VIE/);
 form=api.fields({...base,toText:'Sydney',to:'SYD',country:'US'});assert.equal(form.destinationCountry,'');assert.doesNotThrow(()=>api.validate(form));assert.equal(choice.choice(form),null,'Booking nationality must not constrain arrival country');
 form=api.fields({...base,to:'VIE',destinationCountry:'Austria',depart:''});assert.throws(()=>api.validate(form),/future departure date/);
 form=api.fields({...base,to:'VIE',destinationCountry:'Austria',tripType:'roundtrip'});assert.throws(()=>api.validate(form),/return date/);
 console.log('PASS country-only handoff, scoped real airports, required arrival and dates, wrong-country rejection, exact airport prefill, booking nationality isolation, accessible rendered picker/flexible choices, and context-preserving return/change links.');
})().catch(error=>{console.error(error);process.exitCode=1;});
