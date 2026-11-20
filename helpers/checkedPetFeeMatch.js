'use strict';
const display=new Intl.DisplayNames(['en'],{type:'region'});
const names=codes=>new Set(codes.split(' ').map(c=>display.of(c)));
const south=names('AR BO BR CL CO EC FK GF GY PE PY SR UY VE');
const europe=names('AL AD AT BE BG BA HR CY CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MC ME NL MK NO PL PT RO SM RS SK SI ES SE CH TR UA GB VA');
const longhaul=names('US AU NZ ZA');
function score(fee,origin,destination,leg){
 const rule=fee.calculation?.routeRule;if(!rule)return null;
 if(rule.kind==='countryPair'){const expand=list=>(list||[]).flatMap(c=>c==='EUROPE'?[...europe]:[display.of(c)]),origins=expand(rule.originCountries),destinations=expand(rule.destinationCountries);const match=!(rule.internationalOnly&&origin===destination)&&((origins.includes(origin)&&destinations.includes(destination))||(rule.bidirectional&&origins.includes(destination)&&destinations.includes(origin)));return match?(rule.priority||100)-(fee.calculation?.rangeFallback?1:0):0;}
 if(rule.kind==='airportPairs'){return (rule.pairs||[]).some(([a,b])=>leg.from===a&&leg.to===b||rule.bidirectional&&leg.from===b&&leg.to===a)?100:0;}
 if(rule.kind==='domestic')return origin===display.of(rule.country)&&origin===destination&&!(rule.country==='CL'&&(leg.from==='IPC'||leg.to==='IPC'))?100:0;
 if(rule.kind==='latam-regional')return leg.from==='IPC'||leg.to==='IPC'||(leg.from==='PUJ'&&leg.to==='MIA')||(leg.from==='MIA'&&leg.to==='PUJ')||(south.has(origin)&&south.has(destination))||(south.has(origin)&&['AUA','PUJ','SJO','CUN','MBJ'].includes(leg.to))||(south.has(destination)&&['AUA','PUJ','SJO','CUN','MBJ'].includes(leg.from))?90:0;
 if(rule.kind==='latam-longhaul')return (south.has(origin)&&(longhaul.has(destination)||europe.has(destination)||leg.to==='MEX'))||(south.has(destination)&&(longhaul.has(origin)||europe.has(origin)||leg.from==='MEX'))?90:0;
 return 0;
}
function eligible(fee,item,pet,countries,leg){
 const c=fee.calculation||{};
 if(c.displayOnly)return false;
 const date=String(leg?.depart||'').slice(0,10);
 if(date&&c.blackouts?.some(b=>date>=b.from&&date<=b.through))return false;
 const sale=item.pointOfSaleCountry||item.hotelSettings?.pointOfSaleCountry;
 if(c.saleExcludedCountries?.includes(sale))return false;
 if(c.saleMarketRequired&&!sale)return false;
 const dimensions=['length','width','height'].map(k=>Number(pet.carrierMeasurements?.[k]));const measured=dimensions.every(n=>Number.isFinite(n)&&n>0);
 if(c.crateMeasurementsRequired&&!measured)return false;
 if(measured&&c.maxCrateCm&&dimensions.some((n,i)=>n>c.maxCrateCm[i]))return false;
 if(measured&&c.minCrateOutsideCm&&dimensions.every((n,i)=>n<=c.minCrateOutsideCm[i]))return false;
 const issue=item.ticketIssuedAt||item.receipt?.issuedAt;
 if(c.issuedFrom&&issue&&String(issue).slice(0,10)<c.issuedFrom)return false;
 let max=c.maxCombinedKg;
 if(c.max32Countries?.some(code=>Object.values(countries).includes(display.of(code))))max=32;
 const petKg=Number(pet.weight),crateKg=Number(pet.carrierMeasurements?.carrierWeight)||0;
 if(max&&Number.isFinite(petKg)&&petKg+crateKg>max)return false;
 return true;
}
module.exports={score,eligible};
