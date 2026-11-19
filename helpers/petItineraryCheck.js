const identities=require('./airlineIdentity');
function assess(item,records=[]){
 const legs=item.flightSegments||[],mode=item.petTravelMode||item.flightForm?.placement||'cabin',groups=new Map(),directionsKnown=legs.every(l=>l.direction);
 for(const leg of legs){const key=leg.direction||'unknown';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(leg)}
 const reversePair=!directionsKnown&&legs.length===2&&legs[0].from===legs[1].to&&legs[0].to===legs[1].from&&!!item.flightForm?.returnDate;
 const connected=directionsKnown?[...groups.values()].filter(g=>g.length>1):reversePair?[]:legs.length>1?[legs]:[];
 const findings=[];
 for(const record of records){
  if(!identities.matchesOperatingCarrier(record,legs))continue;
  const relevant=legs.filter(l=>l.code===record.airlineCode);if(!relevant.length)continue;
  for(const rule of record.petItineraryRules||[]){
   if(rule.mode!==mode||rule.selfTransfer)continue;
   const connectionGroups=connected.filter(g=>g.some(l=>l.code===record.airlineCode));
   let level='',reason='';
   if(rule.ordinaryPetsProhibited){level='restricted';reason=rule.message;}
   if(rule.excludedCountries?.length){
    const countries=relevant.flatMap(l=>[item.airportCountries?.[l.from],item.airportCountries?.[l.to]]);
    if(countries.some(c=>c&&rule.excludedCountries.includes(c))){level='restricted';reason=rule.message;}
    else if(countries.some(c=>!c)){level=level||'confirmation_required';reason=reason||rule.message+' Airport-country applicability needs confirmation.';}
   }
   if(connectionGroups.length){
    const countries=connectionGroups.flatMap(g=>g.flatMap(l=>[item.airportCountries?.[l.from],item.airportCountries?.[l.to]]));
    const international=rule.internationalOnly&&countries.every(Boolean)?new Set(countries).size>1:rule.internationalOnly?null:true;
    if(international!==false){
     if(rule.connections==='prohibited'){level=directionsKnown&&international!==null?'restricted':'confirmation_required';reason=rule.message||record.airlineCode+' published rules exclude '+(mode==='hold'?'checked-hold':'cabin')+' pets on connecting flights. Do not treat a fee estimate as permission to fly.';}
     else if(rule.connections==='confirmation_required'){level=level||'confirmation_required';reason=reason||rule.message;}
     if(rule.maxConnections!==undefined&&connectionGroups.some(g=>g.length-1>rule.maxConnections)){level=directionsKnown?'restricted':'confirmation_required';reason=rule.message;}
     if(rule.sameOperatingCarrierOnly&&connectionGroups.some(g=>g.some(l=>l.code&&l.code!==record.airlineCode))){level=directionsKnown?'restricted':'confirmation_required';reason=rule.message;}
     if(rule.maxLayoverMinutesExclusive!==undefined){
      for(const group of connectionGroups)for(let n=1;n<group.length;n++){
       const arrive=group[n-1].arrive,depart=group[n].depart,offset=v=>typeof v==='string'&&/(?:Z|[+-]\d{2}:\d{2})$/i.test(v);
       if(!offset(arrive)||!offset(depart)){level=level||'confirmation_required';reason=reason||rule.message+' Precise layover time needs confirmation.';continue;}
       const minutes=(Date.parse(depart)-Date.parse(arrive))/60000;
       if(!Number.isFinite(minutes)||minutes<0){level=level||'confirmation_required';reason=reason||'Connection times need confirmation.';}
       else if(minutes>=rule.maxLayoverMinutesExclusive){level=directionsKnown?'restricted':'confirmation_required';reason=rule.message;}
      }
     }
    }
   }
   if(level)findings.push({level,ordinaryPetsProhibited:!!rule.ordinaryPetsProhibited,code:record.airlineCode,mode,source:rule.source||'',sourceDate:rule.sourceDate||'',text:reason||'Confirm the operating airline’s itinerary restrictions.',limitation:rule.reviewLimitation||''});
  }
 }
 if(connected.length&&!findings.length)findings.push({level:'confirmation_required',text:'Pet acceptance must be checked for the complete connection, every operating airline, transfer arrangements and transit entry requirements. A per-airline pet listing alone does not confirm this itinerary.',source:'',code:''});
 return {status:findings.some(f=>f.level==='restricted')?'restricted':'confirmation_required',hasConnections:connected.length>0,directionsKnown,mode,findings};
}
async function check(item){
 const codes=[...new Set((item.flightSegments||[]).map(l=>l.code))],records=await require('../models/airline').find({airlineCode:{$in:codes}}).select('airlineCode name identityReview petItineraryRules').lean();
 let airportCountries=item.airportCountries;
 if(records.some(r=>(r.petItineraryRules||[]).some(x=>x.internationalOnly||x.excludedCountries?.length))){
  airportCountries={...airportCountries};const timeline=require('./tripTimeline');
  await Promise.all([...new Set((item.flightSegments||[]).flatMap(l=>[l.from,l.to]))].map(async code=>{if(!airportCountries[code])airportCountries[code]=timeline.countryName(await timeline.airport(code,item.environment));}));
 }
 return assess({...item,airportCountries},records);
}
module.exports={assess,check};
