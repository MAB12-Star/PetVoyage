const offsets=[-3,-2,-1,0,1,2,3];
async function boundedMap(values,fn){const out=new Array(values.length);let next=0;await Promise.all([0,1].map(async()=>{while(next<values.length){const i=next++;out[i]=await fn(values[i]);}}));return out;}
const shift=(date,days)=>new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
function link(form){
 const query=new URLSearchParams({nuiteeSearch:'1'});
 for(const [key,value] of Object.entries(form)){
  if(typeof value==='boolean'){if(value)query.set(key,'1');}
  else if(typeof value!=='object'&&value!==undefined&&value!==null&&String(value)!=='')query.set(key,String(value));
 }
 return '/flights/searchFlights?'+query.toString();
}
async function compare(form,current,search,selectedOffsets=offsets){
 return boundedMap(selectedOffsets,async offset=>{
  const candidate={...form,depart:shift(form.depart,offset),returnDate:form.returnDate?shift(form.returnDate,offset):''};
  const row={depart:candidate.depart,returnDate:candidate.returnDate,selected:offset===0,amount:null,notice:'No matching offers',href:link(candidate)};
  if(candidate.depart<new Date().toISOString().slice(0,10)){row.notice='Past date';return row;}
  try{const result=offset===0?current:await search(candidate,{timeoutMs:45000});const prices=(result.journeys||[]).flatMap(j=>j.offers.map(o=>o.amount)).filter(Number.isFinite);if(Number.isFinite(result.searchTabs?.cheapest))row.amount=result.searchTabs.cheapest;else if(prices.length)row.amount=Math.min(...prices);}
  catch(error){row.notice=/already running/.test(error.message)?'Search busy · select date':/timeout|abort/i.test(error.message)?'Timed out · select date':'Price check unavailable · select date';}
  return row;
 });
}

function tiles(form,current){const prices=(current.journeys||[]).flatMap(j=>j.offers.map(o=>o.amount)).filter(Number.isFinite);return offsets.map(offset=>{const next={...form,depart:shift(form.depart,offset),returnDate:form.returnDate?shift(form.returnDate,offset):''};return {depart:next.depart,returnDate:next.returnDate,selected:offset===0,past:next.depart<new Date().toISOString().slice(0,10),amount:offset===0?(Number.isFinite(current.searchTabs?.cheapest)?current.searchTabs.cheapest:prices.length?Math.min(...prices):null):null,href:link(next)};});}
module.exports={compare,shift,link,tiles};
