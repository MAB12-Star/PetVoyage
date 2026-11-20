'use strict';
const catalog=require('../public/data/destination-airports.json');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
function ideas(plan){
 const country=catalog.countryCodes[norm(plan.destination)]||Object.keys(catalog.countryNames).find(k=>norm(catalog.countryNames[k])===norm(plan.destination));
 let airports=catalog.airports.filter(a=>a.country===country&&a.city);
 const preferred=['GRU','GIG','BSB','MEX','PVR','CUN','CDG','NCE','LYS','LHR','EDI','MAN','SYD','MEL','BNE','YYZ','YVR','YUL','BZE','MAD','BCN','FCO','MXP','NRT','HND','KIX'];
 airports.sort((a,b)=>(preferred.includes(a.code)?preferred.indexOf(a.code):999)-(preferred.includes(b.code)?preferred.indexOf(b.code):999)||a.city.localeCompare(b.city));
 const unique=[];for(const a of airports){if(plan.destinationAirport&&a.code!==plan.destinationAirport)continue;if(plan.destinationCity&&!norm(a.city).includes(norm(plan.destinationCity))&&!norm(plan.destinationCity).includes(norm(a.city)))continue;if(unique.some(x=>norm(x.city)===norm(a.city)))continue;unique.push(a);if(unique.length===4)break;}
 return unique.map(a=>{const params=new URLSearchParams(Object.entries(plan).filter(([,v])=>typeof v==='string'||typeof v==='boolean'));params.set('destinationCity',a.city);params.set('destinationAirport',a.code);return {...a,url:'/plan?'+params};});
}
module.exports={ideas};
