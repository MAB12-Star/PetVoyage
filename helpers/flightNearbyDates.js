const shift=(date,days)=>new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
function link(form){
 const query=new URLSearchParams({nuiteeSearch:'1'});
 for(const [key,value] of Object.entries(form)){
  if(typeof value==='boolean'){if(value)query.set(key,'1');}
  else if(typeof value!=='object'&&value!==undefined&&value!==null&&String(value)!=='')query.set(key,String(value));
 }
 return '/flights/searchFlights?'+query.toString();
}
async function compare(form,current,search){
 const rows=[];
 for(const offset of [-1,0,1]){
  const candidate={...form,depart:shift(form.depart,offset),returnDate:form.returnDate?shift(form.returnDate,offset):''};
  const row={depart:candidate.depart,returnDate:candidate.returnDate,selected:offset===0,amount:null,notice:'No matching offers',href:link(candidate)};
  if(candidate.depart<new Date().toISOString().slice(0,10)){row.notice='Past date';rows.push(row);continue;}
  try{
   const result=offset===0?current:await search(candidate);
   const prices=result.journeys.flatMap(journey=>journey.offers.map(offer=>offer.amount)).filter(Number.isFinite);
   if(prices.length)row.amount=Math.min(...prices);
  }catch{row.notice='Price check unavailable';}
  rows.push(row);
 }
 return rows;
}
function tiles(form,current){const prices=(current.journeys||[]).flatMap(j=>j.offers.map(o=>o.amount)).filter(Number.isFinite);return [-1,0,1].map(offset=>{const next={...form,depart:shift(form.depart,offset),returnDate:form.returnDate?shift(form.returnDate,offset):''};return {depart:next.depart,returnDate:next.returnDate,selected:offset===0,past:next.depart<new Date().toISOString().slice(0,10),amount:offset===0&&prices.length?Math.min(...prices):null,href:link(next)};});}
module.exports={compare,shift,link,tiles};
