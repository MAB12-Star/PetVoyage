'use strict';
function restrictions(record,mode){
 return (record?.petItineraryRules||[]).filter(r=>r.mode===mode&&r.ordinaryPetsProhibited).map(r=>({mode,message:r.message,source:r.source||'',exception:r.exception||'',checkedAt:r.checkedAt||''}));
}
function conditions(record,mode){
 return (record?.petItineraryRules||[]).filter(r=>r.mode===mode).map(r=>{
  const scope=[r.internationalOnly?'International itineraries only':'',r.selfTransfer?'Self-transfer itineraries only':'',r.excludedCountries?.length?'Affected countries: '+r.excludedCountries.join(', '):''].filter(Boolean).join('. ');
  const rules=[r.connections==='prohibited'?'Connecting flights are not permitted for this pet service.':'',r.connections==='confirmation_required'?'Connecting flights require airline confirmation.':'',r.maxConnections!==undefined?'Maximum connections: '+r.maxConnections+'.':'',r.sameOperatingCarrierOnly?'All connected flights must use the same operating airline.':'',r.maxLayoverMinutesExclusive!==undefined?'Layover must be shorter than '+r.maxLayoverMinutesExclusive+' minutes.':''].filter(Boolean).join(' ');
  return {mode,message:r.message||rules||'Confirm this route-specific restriction with the operating airline.',source:r.source||'',exception:r.exception||'',checkedAt:r.checkedAt||r.sourceDate||'',scope,details:rules,limitation:r.reviewLimitation||''};
 });
}
function label(record,mode,fallback){return restrictions(record,mode).length?'Unavailable for ordinary travelers':fallback;}
module.exports={restrictions,conditions,label};

