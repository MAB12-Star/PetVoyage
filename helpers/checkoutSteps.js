'use strict';
const {randomUUID}=require('node:crypto');
const stages=['review','extras','payment-review','payment','booked'];
function previous(item,target){return !item.receipt&&stages.indexOf(item.stage)>=0&&['review','extras','payment-review'].includes(target)&&stages.indexOf(target)<stages.indexOf(item.stage);}
async function back(item,target,provider){
 if(!previous(item,target))throw Error('Return to a completed step before payment confirmation. Future steps must be completed in order.');
 if(item.expires<Date.now())throw Error('This quote expired. Start a fresh search before changing your booking.');
 if(item.secretKey){
  const payment=await provider.verifyPayment(item);
  if(!['requires_payment_method','requires_confirmation'].includes(payment.status))throw Error('Payment has already started or is awaiting confirmation. Check payment and booking status before changing this checkout.');
 }
 item.stage=target;delete item.acceptedTotal;delete item.acceptedCurrency;
 item.returnNonce=randomUUID();item.paymentVersion=(item.paymentVersion||0)+1;
}
const details=item=>JSON.stringify({travelers:item.travelers,contact:item.contact,holder:item.holder,guests:item.guests,offerId:item.offerId});
module.exports={stages,previous,back,details};
