'use strict';
const catalog=require('../public/data/destination-airports.json');
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
function country(value){const text=String(value||'').trim(),code=catalog.countryNames[text.toUpperCase()]?text.toUpperCase():catalog.countryCodes[normalize(text)];return code?{code,name:catalog.countryNames[code]}:null;}
function apply(form,query){
 const selected=country(query.destinationCountry)||country(query.destination)||(!form.to?country(form.toText):null);
 form.destinationCountry=selected?.name||'';
 if(selected){const airport=catalog.airports.find(a=>a.code===form.to&&a.country===selected.code);form.toText=airport?label(airport):form.to?form.toText:'';}
 return form;
}
function label(airport){return [airport.city,airport.name].filter(Boolean).join(' — ')+' ('+airport.code+')';}
function choice(form){const selected=country(form.destinationCountry);if(!selected)return null;const airports=catalog.airports.filter(a=>a.country===selected.code).sort((a,b)=>label(a).localeCompare(label(b)));const params=new URLSearchParams(require('./flightSearchReturnUrl')({flightForm:form}).split('?')[1]);for(const key of ['nuiteeSearch','destinationCountry','to','toText'])params.delete(key);return {...selected,airports,changeUrl:'/flights/searchFlights?'+params};}
function validate(form,providerVerified=false){const selected=country(form.destinationCountry);if(!selected)return;if(!form.to)throw Error('Choose a destination city or airport in '+selected.name+' before searching.');if(!providerVerified&&!catalog.airports.some(a=>a.code===form.to&&a.country===selected.code))throw Error('Choose a destination airport in '+selected.name+', or change the destination country.');}
function matchesCountry(airport,code){const known=catalog.airports.find(a=>a.code===airport.iata);return known?known.country===code:country(airport.country)?.code===code;}
async function verifyProvider(form){const selected=country(form.destinationCountry);if(!selected||!form.to||catalog.airports.some(a=>a.code===form.to))return false;const raw=await require('./travelLookups').get(form.environment,'flights/airports',{q:form.to},3600000);return (Array.isArray(raw.data)?raw.data:[raw.data]).flatMap(g=>g.airports||[]).some(a=>a.iata===form.to&&matchesCountry(a,selected.code));}
function airportLabel(code){const airport=catalog.airports.find(a=>a.code===code);return airport?label(airport):code;}
module.exports={apply,choice,validate,country,label,matchesCountry,verifyProvider,airportLabel};
