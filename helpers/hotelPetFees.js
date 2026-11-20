'use strict';
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
function fromDetails(details){
 const fee=details.petFee;if(fee&&finite(fee.amount)&&/^[A-Z]{3}$/.test(fee.currency||''))return {amount:fee.amount,currency:fee.currency,basis:String(fee.basis||'Confirm billing basis'),payAtHotel:true,source:'Provider hotel policy'};
 const text=(details.policies||[]).map(p=>String(p.description||'').replace(/<[^>]*>/g,' ')).join(' ');const m=text.match(/\bpets?\s+(?:fee|charge|surcharge)\s*(?:is|of|:|-)?\s*([A-Z]{3})\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)(?![\d,.])([^.!\n]{0,100})/i);
 if(!m)return null;const tail=m[3].toLowerCase(),night=/per night|nightly/.test(tail),stay=/per stay/.test(tail),pet=/per pet|per animal/.test(tail),room=/per room|per accommodation/.test(tail);if(!(night||stay)||!(pet||room))return null;
 return {amount:Number(m[2].replaceAll(',','')),currency:m[1].toUpperCase(),basis:'per '+(pet?'pet':'room')+' per '+(night?'night':'stay'),payAtHotel:true,source:'Provider hotel fee description'};
}
function summary(item){
 const lines=[];for(const [room,term] of (item.hotelTerms||[]).entries())for(const fee of term.fees||[]){if(!/\bpet\b|\bpets\b|\banimal\b/i.test(fee.description||fee.name||''))continue;const amount=finite(fee.amount)?fee.amount:finite(fee.amount?.amount)?fee.amount.amount:null,currency=fee.currency||fee.amount?.currency||'';lines.push({description:fee.description||fee.name,amount,currency,included:fee.included===true,payAtHotel:fee.included===false,source:'Confirmed provider room terms',basis:'Provider fee line for room '+(room+1)});}
 if(!lines.length&&item.hotelPetPolicy?.petFee){const fee=item.hotelPetPolicy.petFee,pets=item.selectedPets?.length||0,rooms=Number(item.hotelSettings?.rooms)||1,nights=(Date.parse(item.hotelSettings?.checkout)-Date.parse(item.hotelSettings?.checkin))/86400000,basis=String(fee.basis||'').toLowerCase();let multiplier=null;if(/per (?:room|accommodation) per stay/.test(basis))multiplier=rooms;else if(/per (?:room|accommodation) per night/.test(basis)&&nights>0)multiplier=rooms*nights;else if(/per pet per stay/.test(basis)&&pets)multiplier=pets;else if(/per pet per night/.test(basis)&&pets&&nights>0)multiplier=pets*nights;
 lines.push({description:'Hotel pet fee',amount:finite(fee.amount)&&multiplier!==null?Math.round(fee.amount*multiplier*100)/100:null,unitAmount:fee.amount,currency:fee.currency,basis:fee.basis,included:false,payAtHotel:true,estimated:true,source:item.hotelPetPolicy.source||fee.source||'Hotel policy'});}
 return {lines,unknown:!lines.length||lines.some(l=>l.amount===null),requirements:item.hotelPetPolicy?.policy||item.hotelPetPolicy?.explanation||'Hotel pet acceptance, limits and fees need confirmation.'};
}
module.exports={fromDetails,summary};
