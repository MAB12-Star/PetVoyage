'use strict';
const countries=require('../data/nuitee-guest-countries.json'),normalize=v=>String(v||'').trim().replace(/\s+/g,' ').toLowerCase();
async function prepare(item,raw,ratesFor=require('./nuiteeHotelProduction').ratesFor){
 if(!Number.isFinite(item.amount)||item.amount<0)throw Error('This room price is unavailable. Choose another room before continuing.');
 const nationality=String(raw||'').trim().toUpperCase();if(!countries.some(c=>c.code===nationality))throw Error('Choose the primary guest nationality in guest details.');
 const previous=item.hotelSettings.nationality||item.hotelSettings.exampleMarket;const refresh=item.roomUnavailable||nationality!==previous;
 if(refresh){const settings={...item.hotelSettings,nationality,examplePricing:false};let rates;try{rates=await ratesFor([{id:item.hotelId}],settings);}catch{throw Error('Room availability could not be checked right now. Your details are saved; retry or choose another room. No payment has started.');}
 const original=item.hotelRateMatch||{};const match=(rates.get(item.hotelId)||[]).find(rate=>rate.refundable===original.refundable&&normalize(rate.meal)===normalize(original.meal)&&(original.mappedRoomId!==undefined&&rate.mappedRoomId!==undefined?String(rate.mappedRoomId)===String(original.mappedRoomId):normalize(rate.room)===normalize(original.room)));
 if(!match)throw Error('This selected room and rate could not be confirmed. Retry availability or choose another room. No payment has started.');
 const changed=match.total!==item.amount;item.offerId=match.offerId;item.amount=match.total;item.total=match.total;item.expires=Date.now()+20*60000;item.roomUnavailable=false;item.hotelSettings=settings;item.quoteIsExample=false;return {changed};
 }
 item.total=item.amount;
 item.hotelSettings={...item.hotelSettings,nationality,examplePricing:false};item.quoteIsExample=false;return {changed:false};
}
module.exports={prepare};
