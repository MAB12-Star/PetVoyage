'use strict';
const {createHash}=require('node:crypto');
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const clean=value=>String(value||'').replace(/[\r\n<>]/g,' ').slice(0,200);
const final=s=>/^CANCELLED(?:_WITH_CHARGES)?$/i.test(s||'');
function snapshot(item){
 const r=item.receipt||{},refund=item.cancellation?.result;
 return {status:r.status||'',codes:(r.airlineReservations||[]).map(c=>({airline:clean(c.airlineCode),code:clean(c.airlinePnr)})),legs:(item.flightSegments||[]).map(l=>({from:clean(l.from),to:clean(l.to),depart:clean(l.depart),arrive:clean(l.arrive),airline:clean(l.operator)})),hotel:item.kind==='hotel'?{checkin:item.hotelSettings?.checkin,checkout:item.hotelSettings?.checkout,...(r.hotelConfirmationCode?{confirmation:clean(r.hotelConfirmationCode)}:{})}:null,refund:refund?.currency===item.currency?{amount:Number.isFinite(refund.refund_amount)?refund.refund_amount:null,fee:Number.isFinite(refund.cancellation_fee)?refund.cancellation_fee:null,currency:refund.currency}:null,setupProgress:item.conciergeRequest?.selected?{status:item.conciergeRequest.progress?.status||'new',reference:clean(item.conciergeRequest.progress?.reference)}:null,concierge:item.kind==='flight'&&require('./petFlightConcierge').state(item)==='ready'};
}
function event(before,after){
 if(!before)return final(after.status)?'cancelled':/^(CONFIRMED|TICKETED|ISSUED|BOOKED|SUCCESS|COMPLETED)$/i.test(after.status)?'confirmed':'pending';
 if(final(after.status)&&!final(before.status))return 'cancelled';
 if(final(after.status)&&hash(before.refund)!==hash(after.refund))return 'refund';
 if(hash({status:before.status,codes:before.codes,legs:before.legs,hotel:before.hotel})!==hash({status:after.status,codes:after.codes,legs:after.legs,hotel:after.hotel}))return /^(CONFIRMED|TICKETED|ISSUED|BOOKED|SUCCESS|COMPLETED)$/i.test(after.status)&&!/^(CONFIRMED|TICKETED|ISSUED|BOOKED|SUCCESS|COMPLETED)$/i.test(before.status)?'confirmed':'updated';
 if(!final(after.status)&&(before.setupProgress||(after.setupProgress&&after.setupProgress.status!=='new'))&&hash(before.setupProgress)!==hash(after.setupProgress))return 'pet_setup_updated';
 return '';
}
function htmlBody(lines){return require('./emailBrand').render(lines);}
function message(item,type){
 const s=snapshot(item),money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:item.currency,currencyDisplay:'code'}).format(v);
 const label={pending:'Booking awaiting confirmation',confirmed:'Booking confirmed',updated:'Your booking has changed',cancelled:'Booking cancelled',refund:'Refund update',reminder:'Your upcoming trip',staff:'Pet-flight setup ready',pet_setup_updated:'Your pet-flight setup update'}[type];
 const reference=clean(item.receipt?.reference||item.receipt?.id),url='https://www.petvoyage.ai/travel-checkout/'+encodeURIComponent(item.id);
 const taskUrl='https://www.petvoyage.ai/toDoList'+(item.tripId?'?trip='+encodeURIComponent(item.tripId):'')+'#pv-travel-tasks';
 const lines=[label,clean(item.name),'Booking reference: '+reference,'Status: '+clean(s.status)];let hotelTasksShown=false;
 if(type==='pending')lines.push(item.kind==='hotel'?'Your room booking is awaiting provider confirmation. Do not pay again or make another reservation while it is pending.':'Your booking is awaiting provider confirmation. Payment or an airline code alone is not an issued ticket. Do not pay again while it is pending.');
 if(!final(s.status)){
  for(const code of s.codes)lines.push('Airline reservation code: '+code.airline+' '+code.code);
  for(const leg of s.legs)lines.push(leg.from+' → '+leg.to+' | '+leg.airline+' | '+leg.depart+' → '+leg.arrive+' (local airport times)');
  if(s.hotel){
   lines.push('Stay: '+s.hotel.checkin+' to '+s.hotel.checkout);
   if(s.hotel.confirmation)lines.push('Hotel confirmation number: '+s.hotel.confirmation);
   if(/^(CONFIRMED|BOOKED|SUCCESS|COMPLETED)$/i.test(s.status)&&!['cancelled','pending','uncertain'].includes(item.cancellation?.state)){
    const pets=(item.selectedPets||[]).map(p=>clean(p.name)+' ('+clean(p.species)+')').join(', ');
    lines.push(pets?'Next: ask the hotel to confirm '+pets+' and any pet fee in writing. Room confirmation alone does not confirm pet acceptance.':'Next: review check-in arrangements and any hotel-payable charges in your saved room details.');
    lines.push('My To-Do — your stay dates and follow-up tasks: '+taskUrl);hotelTasksShown=true;
    const flights=require('./hotelFlightHandoff').build(item);
    if(flights)lines.push('Still need flights? Search flights for this stay: https://www.petvoyage.ai'+flights.href,'Stay dates and destination are suggestions. Choose your airports and review flight dates and travelers, allowing for travel time and time-zone differences.');
   }
  }
  if(type==='staff')lines.push('A customer requested PetVoyage pet-flight setup. Review the booking and selected pets in the staff queue. Passenger confirmation does not confirm pet space.','Staff queue: https://www.petvoyage.ai/admin/pet-flight-requests');
  else if(item.kind==='flight'&&type==='pet_setup_updated'){const progress=require('./petFlightConcierge').progress(item);lines.push('Pet-flight setup: '+progress.label);if(progress.status==='confirmed')lines.push('PetVoyage has recorded airline acceptance for every selected pet and flight leg. Pet confirmation reference: '+clean(progress.reference),'Keep the airline’s written confirmation and receipt with your trip. Review any separate airline pet payment arrangements in your booking.');else if(progress.status==='unable')lines.push('Contact PetVoyage to review the reason and alternatives.');else lines.push('Open your booking for setup details. No new request is needed.');}
  else if(item.kind==='flight')lines.push(item.conciergeRequest?.selected?'PetVoyage pet-flight setup is requested. Our team will contact you about the details needed after passenger confirmation and airline codes are available. Pet space still requires separate airline confirmation.':'Next: arrange your pet with each operating airline after passenger confirmation. Open your booking for the airline links and instructions. Passenger tickets do not reserve pet space.');
 }else{
  if(s.refund?.amount!==null&&Number.isFinite(s.refund?.amount))lines.push('Provider-reported refund: '+money(s.refund.amount));
  if(s.refund?.fee!==null&&Number.isFinite(s.refund?.fee))lines.push('Cancellation penalty: '+money(s.refund.fee));
  lines.push('Refund arrival at your payment method is not yet verified. Separately arranged pet services may need their own cancellation.');
 }
 lines.push('View your booking: '+url);if(!hotelTasksShown)lines.push('My To-Do: '+taskUrl);lines.push('Sign in with the account used to make this booking.','Questions? Reply to admin@petvoyage.ai','PetVoyage');
 return {subject:'PetVoyage · '+label+' · '+clean(item.name),text:lines.join('\n\n'),html:htmlBody(lines)};
}
module.exports={snapshot,event,message,hash,final};
