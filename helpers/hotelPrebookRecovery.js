'use strict';
// Refresh a definitively rejected prebook offer once. Never retry a booking or payment.
async function run(item,dependencies={}){
 const request=dependencies.request||require('./travelProvider').request,prepare=dependencies.prepare||require('./hotelCheckoutQuote').prepare;
 const send=()=>request('hotel',item.environment,'rates/prebook',{offerId:item.offerId,usePaymentSdk:true});
 try{return {data:await send()};}catch(error){
  if(Number(error.code)!==2001)throw error;
  const oldOffer=item.offerId;item.roomUnavailable=true;
  let quote;
  try{quote=await prepare(item,item.hotelRateMarket||item.hotelSettings.nationality||item.hotelSettings.exampleMarket);}catch(refreshError){
   item.stage='review';item.roomUnavailable=true;item.quoteIsExample=false;
   return {review:true,message:'The selected room rate is no longer available. Your guest details are saved. Choose a fresh room offer for your dates. No payment has started.'};
  }
  if(!item.offerId||item.offerId===oldOffer){item.stage='review';item.roomUnavailable=true;item.quoteIsExample=false;return {review:true,message:'The hotel did not return a fresh room offer. Choose another available room or try new dates. No payment has started.'};}
  if(quote.changed){item.stage='review';return {review:true,message:'A fresh matching room is available at an updated price. Review the new total and continue if you accept it. No payment has started.'};}
  try{return {data:await send(),refreshed:true};}catch(retryError){
   if(Number(retryError.code)!==2001)throw retryError;
   item.stage='review';item.roomUnavailable=true;item.quoteIsExample=false;
   return {review:true,message:'The hotel could not confirm this room after a fresh availability check. Choose another room for these dates. No payment has started.'};
  }
 }
}
module.exports={run};
