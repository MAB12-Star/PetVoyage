'use strict';
function segments(item){return [...new Set([...(item.services||[]).filter(s=>s.category==='seat').map(s=>s.segmentKey),...(item.flightSegments||[]).map((s,i)=>s.key||'flight-'+i)])];}
const token=(p,segment)=>p+':'+encodeURIComponent(segment);
function validate(item,selected,submitted){
 const skips=Array.isArray(submitted)?submitted:typeof submitted==='string'?[submitted]:[];
 const decisions=[];
 for(let p=0;p<item.passengerCount;p++)for(const segment of segments(item)){
  const chosen=selected.find(ch=>ch.passengerIndex===p&&(item.services||[]).some(s=>s.serviceId===ch.serviceId&&s.category==='seat'&&s.segmentKey===segment));
  const skip=skips.includes(token(p,segment));
  if(chosen&&skip)throw Error('Choose a seat or continue without one for each flight, not both.');
  if(!chosen&&!skip){const label=item.segmentLabels?.[segment]||'each flight leg';throw Error('Review seats for passenger '+(p+1)+' · '+label+'. Choose a seat or explicitly continue without one.');}
  decisions.push({passengerIndex:p,segmentKey:segment,decision:chosen?'selected':'skipped'});
 }
 return decisions;
}
module.exports={segments,token,validate};
