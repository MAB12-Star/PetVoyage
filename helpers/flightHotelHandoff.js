'use strict';
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}/.test(s)&&Number.isFinite(Date.parse(s.slice(0,10)))?s.slice(0,10):'';
function build(item){
 if(item.kind!=='flight'||! /^(CONFIRMED|TICKETED|ISSUED)$/i.test(item.receipt?.status||'')||['cancelled','pending','uncertain'].includes(item.cancellation?.state))return null;
 const form=item.flightForm||{},legs=item.flightSegments||[];
 const arrival=legs.find(l=>l.to===form.to),checkin=date(arrival?.arrive)||date(form.depart);
 if(!checkin)return null;
 const back=legs.find(l=>l.direction==='INBOUND'),returnDate=date(back?.depart)||date(form.returnDate);
 const checkout=returnDate>checkin?returnDate:new Date(Date.parse(checkin+'T12:00:00Z')+86400000).toISOString().slice(0,10);
 const city=String(form.toText||form.to||arrival?.to||'').split('·')[0].split(',')[0].trim().slice(0,120);
 if(!city)return null;
 const query=new URLSearchParams({destination:city,checkin,checkout,currency:item.currency||'USD',environment:item.environment==='sandbox'?'sandbox':'production',rooms:'1',adults:String(Math.max(1,Math.min(6,Number(form.adults)||1))),children:form.children||'',pets:item.selectedPets?.length?'allowed':'all'});
 return {city,checkin,checkout,suggestedCheckout:!(returnDate>checkin),href:'/hotels?'+query.toString()};
}
module.exports={build};
