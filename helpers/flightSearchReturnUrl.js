'use strict';
module.exports=function(selection){
 const form=selection.flightForm||{},params=new URLSearchParams({nuiteeSearch:'1'});
 const keys=['destinationCountry','from','to','fromText','toText','depart','returnDate','tripType','adults','children','infants','cabin','currency','pet','placement','breed','weight','dimensions','sort','bags','airline','airlineText','country','maxPrice','environment'];
 for(let i=1;i<=3;i++)keys.push('multiFrom'+i,'multiTo'+i,'multiDate'+i,'multiFromText'+i,'multiToText'+i);
 for(const key of keys)if(['string','number'].includes(typeof form[key])&&String(form[key]))params.set(key,String(form[key]).slice(0,220));
 for(const key of ['nonstop','refundable'])if(form[key]===true||form[key]==='1')params.set(key,'1');
 for(const [i,leg] of (form.multiLegs||[]).entries()){if(i>=3)break;for(const [field,value] of Object.entries({From:leg.from,To:leg.to,Date:leg.date}))if(value)params.set('multi'+field+(i+1),String(value));}
 return '/flights/searchFlights?'+params;
};
