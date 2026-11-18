function assess(item,records=[]){
 const legs=item.flightSegments||[],mode=item.petTravelMode||item.flightForm?.placement||'cabin',groups=new Map();
 const directionsKnown=legs.every(l=>l.direction);
 for(const l of legs){const key=l.direction||'unknown';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(l)}
 const reversePair=!directionsKnown&&legs.length===2&&legs[0].from===legs[1].to&&legs[0].to===legs[1].from&&!!item.flightForm?.returnDate;
 const connected=directionsKnown?[...groups.values()].filter(g=>g.length>1):reversePair?[]:legs.length>1?[legs]:[];
 const findings=[];
 for(const record of records){
  const applicable=connected.some(g=>g.some(l=>l.code===record.airlineCode));if(!applicable)continue;
  for(const rule of record.petItineraryRules||[]){
   if(rule.mode!==mode||rule.selfTransfer||rule.connections!=='prohibited')continue;
   findings.push({level:directionsKnown?'restricted':'confirmation_required',code:record.airlineCode,mode,source:rule.source,sourceDate:rule.sourceDate||'',text:record.airlineCode+' published rules exclude checked-hold pets on connecting flights. Do not treat a price estimate as permission to fly. Confirm current rules with the airline.',limitation:rule.reviewLimitation||''});
  }
 }
 if(connected.length&&!findings.length)findings.push({level:'confirmation_required',text:'Pet acceptance must be checked for the complete connection, every operating airline, transfer arrangements and transit entry requirements. A per-airline pet listing alone does not confirm this itinerary.',source:'',code:''});
 return {status:findings.some(f=>f.level==='restricted')?'restricted':'confirmation_required',hasConnections:connected.length>0,directionsKnown,mode,findings};
}
async function check(item){const codes=[...new Set((item.flightSegments||[]).map(l=>l.code))];const records=await require('../models/airline').find({airlineCode:{$in:codes}}).select('airlineCode petItineraryRules').lean();return assess(item,records)}
module.exports={assess,check};
