'use strict';
const EMAIL='admin@petvoyage.ai';
const clean=value=>String(value||'').replace(/[\r\n<>]/g,' ').trim().slice(0,160);
function build(item){
 const test=item.environment!=='production'||!!item.rehearsalId;
 const reference=clean(item.receipt?.reference||item.receipt?.id||item.id);
 const subject='PetVoyage '+(test?'TEST booking ':'')+'cancellation / refund help · '+reference;
 const lines=['Hello PetVoyage,','I need help reviewing cancellation, refund or travel-credit options for this booking. This email is a support inquiry, not a completed cancellation.',...(test?['TEST BOOKING — no real reservation or refund should be assumed.']:[]),'Booking type: '+(item.kind==='hotel'?'Hotel':'Flight'),'Provider reference: '+(clean(item.receipt?.reference)||'Not supplied'),'Provider booking ID: '+(clean(item.receipt?.id)||'Not supplied'),'Current booking status: '+(clean(item.receipt?.status)||'Not supplied')];
 if(item.kind==='flight')for(const code of item.receipt?.airlineReservations||[])if(code.airlinePnr)lines.push('Airline reservation code: '+clean(code.airlineCode)+' '+clean(code.airlinePnr));
 lines.push('Saved booking: https://www.petvoyage.ai/travel-checkout/'+encodeURIComponent(item.id),'My question:','');
 return {email:EMAIL,href:'mailto:'+EMAIL+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(lines.join('\n\n'))};
}
module.exports={build};
