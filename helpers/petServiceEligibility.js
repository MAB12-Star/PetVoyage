'use strict';
function restrictions(record,mode){
 return (record?.petItineraryRules||[]).filter(r=>r.mode===mode&&r.ordinaryPetsProhibited).map(r=>({mode,message:r.message,source:r.source||'',exception:r.exception||'',checkedAt:r.checkedAt||''}));
}
function label(record,mode,fallback){return restrictions(record,mode).length?'Unavailable for ordinary travelers':fallback;}
module.exports={restrictions,label};

