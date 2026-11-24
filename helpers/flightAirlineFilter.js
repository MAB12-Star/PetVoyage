'use strict';
const code=value=>String(value||'').trim().toUpperCase();
function matches(journey,selected){const wanted=code(selected);if(!wanted)return true;if(wanted.includes(','))return wanted.split(',').some(value=>matches(journey,value));const segments=journey.segments||[];return segments.length>0&&segments.every(segment=>code(segment.code)===wanted||code(segment.marketingCode)===wanted);}
function choices(journeys,form){
 const carriers=new Map();for(const journey of journeys)for(const segment of journey.segments||[]){for(const [value,label] of [[segment.code,segment.operator],[segment.marketingCode,segment.marketing]]){const normalized=code(value);if(/^[A-Z0-9]{2,3}$/.test(normalized)&&!carriers.has(normalized))carriers.set(normalized,label||normalized);}}
 return [...carriers].map(([value,name])=>{const count=journeys.filter(j=>matches(j,value)).length;return {value,label:name+' ('+value+')',count,detail:'Includes eligible partner-operated itineraries; pet rules follow each operator',href:require('./flightSearchReturnUrl')({flightForm:{...form,airline:value,airlineText:name}})};}).filter(row=>row.count>0).sort((a,b)=>a.label.localeCompare(b.label));
}
module.exports={matches,choices};
