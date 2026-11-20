'use strict';
const text=(query,key,max=220)=>typeof query[key]==='string'?query[key].trim().slice(0,max):'';
function read(form,query){
 form.tripType=['roundtrip','oneway','multicity'].includes(text(query,'tripType',12))?text(query,'tripType',12):(form.returnDate?'roundtrip':query.nuiteeSearch==='1'?'oneway':'roundtrip');
 form.multiLegs=[];
 for(let i=1;i<=3;i++){const leg={from:text(query,'multiFrom'+i,3).toUpperCase(),to:text(query,'multiTo'+i,3).toUpperCase(),date:text(query,'multiDate'+i,10),fromText:text(query,'multiFromText'+i),toText:text(query,'multiToText'+i)};if(Object.values(leg).some(Boolean))form.multiLegs.push(leg);}
 if(form.tripType!=='roundtrip')form.returnDate='';
 return form;
}
function validate(form){
 if(form.tripType==='roundtrip'&&!form.returnDate)throw Error('Choose a return date, or select One way.');
 if(form.tripType!=='multicity')return;
 if(!form.multiLegs?.length)throw Error('Add at least a second flight for a multi-city trip.');
 let previous=form.depart;const maxDate=new Date();maxDate.setMonth(maxDate.getMonth()+11);
 for(const leg of form.multiLegs){if(!/^[A-Z]{3}$/.test(leg.from)||!/^[A-Z]{3}$/.test(leg.to)||leg.from===leg.to)throw Error('Choose different origin and destination airports for every flight.');if(!/^\d{4}-\d{2}-\d{2}$/.test(leg.date)||!Number.isFinite(Date.parse(leg.date))||new Date(leg.date).toISOString().slice(0,10)!==leg.date||leg.date<previous||new Date(leg.date)>maxDate)throw Error('Choose valid multi-city dates in travel order, within the next 11 months.');previous=leg.date;}
}
function legs(form){if(form.tripType==='multicity')return [{origin:form.from,destination:form.to,date:form.depart},...(form.multiLegs||[]).map(l=>({origin:l.from,destination:l.to,date:l.date}))];const out=[{origin:form.from,destination:form.to,date:form.depart,direction:'OUTBOUND'}];if(form.returnDate)out.push({origin:form.to,destination:form.from,date:form.returnDate,direction:'INBOUND'});return out;}
function markSegments(segments,form){
 if(form.tripType!=='multicity')return segments;
 const requested=legs(form);let index=0;
 for(const segment of segments){segment.direction=requested[index]?'JOURNEY_'+(index+1):undefined;if(segment.to===requested[index]?.destination)index++;}
 if(index!==requested.length)for(const segment of segments)segment.direction=undefined;
 return segments;
}
module.exports={read,validate,legs,markSegments};

