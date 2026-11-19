'use strict';
const checkedAt='2026-11-18';
const CONTACTS={
 DL:{checkedAt:'2026-11-19',url:'https://www.delta.com/us/en/pet-travel/shipping-your-pet',label:'Read Delta eligibility and contact instructions',modes:['hold','cargo'],unavailable:true,phone:'+18003522746',phoneLabel:'+1 800 352 2746 (Delta Cargo)',source:'https://www.delta.com/us/en/special-circumstances/military-travel/pets',instructions:'Checked pets and pet cargo are unavailable to ordinary travelers. Checked-pet exceptions apply to eligible active U.S. military or State Department Foreign Service families with active transfer orders. Cargo is currently restricted to eligible military/FSO shipments; service-dog exceptions require separate confirmation. The eligible checked-pet fee is generally US$200 per check-in, or C$200 departing Canada / EUR200 departing Europe; stopovers can add charges. This is not a cargo quote. Call Delta to establish eligibility before requesting space or a price.'},
 TK:{url:'https://www.turkishairlines.com/en-int/any-questions/traveling-with-pets/pet-fee-calculator/',label:'Open Turkish Airlines pet-fee calculator',modes:['cabin','hold'],instructions:'Enter the origin, destination and combined pet-and-carrier weight. Check each leg and any stopover separately; ask Turkish Airlines to confirm acceptance and pet space.',source:'https://www.turkishairlines.com/en-us/any-questions/traveling-with-pets/fees-for-carrying-pets/'},
 LO:{url:'https://www.lot.com/be/en/help-center/contact/forms/transport-of-animals-form',label:'Contact LOT about pet transport',modes:['cabin','hold'],instructions:'Use the official contact page to choose your local Contact Center, WhatsApp or Messenger. Ask for the pet price and space on every leg; LOT displays the applicable fee during booking or Manage your booking.'},
 BA:{url:'https://www.iagcargo.com/en/products/pets/',label:'Find the correct British Airways pet-quote service',instructions:'For UK departures, use the PetAir UK quote link on this page. For other origins, use the Pets form to reach a specialist for your route. This is a separate cargo arrangement, not a cabin-pet reservation.',source:'https://www.britishairways.com/content/information/travel-assistance/travelling-with-pets'},
 SQ:{url:'https://www.singaporeair.com/get-help/travelling-with-pets',label:'Send a pet-travel enquiry to Singapore Airlines',modes:['hold'],instructions:'Use the official pet-travel enquiry form. Provide your itinerary, species, breed, combined weight and crate dimensions; confirm the price and acceptance for every operating flight.'},
 QF:{url:'https://freight.qantas.com/en-au/pets/pet-travel-faqs',label:'Check Qantas pet quote and booking instructions',instructions:'Australian domestic pet travel and international pet shipping use different booking processes. Follow the route-specific instructions; international travel may require a pet travel specialist.',source:'https://freight.qantas.com/en-au'},
 KH:{url:'https://www.alohaaircargo.com/specialized-shipping/',label:'Contact Aloha Air Cargo for a complete pet quote',phone:'+18089425642',phoneLabel:'+1 888 942 5642 (US toll-free)',instructions:'Ask for the Loveable Pet Air Service. Give the Hawaii island route, travel date, actual combined weight and kennel dimensions/model. Request the complete price including fuel, terminal charges and taxes.'},
 M6:{url:'https://amerijet.com/get-a-quote/',label:'Request an Amerijet live-animal cargo quote',phone:'+13055935500',phoneLabel:'+1 305 593 5500 (US office)',instructions:'For a live-animal online quote, Amerijet requires a MyCargo account. Alternatively, call the cargo sales team. Specify the route, dates, species, breed, combined weight and crate dimensions; ask which handling and customs charges are included.',source:'https://www.amerijet.com/contact-us/'},
 VS:{url:'https://www.virginatlanticcargo.com/gb/en/book/pets2.html',label:'Check Virgin Atlantic pet-service status',unavailable:true,instructions:'Virgin Atlantic Cargo currently says its pet product is unavailable. Confirm any change with the airline or choose another operating carrier; a price enquiry does not establish that this service can be booked.'},
 CV:{url:'https://www.cargolux.com/your-shipment-s-journey/embargoed-goods/',label:'Check Cargolux individual pet-booking restrictions',instructions:'Cargolux lists an embargo on pets booked by an individual person. Review the current restrictions and ask an approved freight professional about eligibility before requesting a shipping quote.'}
};
function safe(url){try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')?u.href:'';}catch{return '';}}
function build(item,records=[]){
 if(item.kind!=='flight')return [];
 const mode=item.petTravelMode||(['cabin','hold','cargo'].includes(item.flightForm?.placement)?item.flightForm.placement:'hold');
 const groups=new Map();
 for(const leg of item.flightSegments||[]){
  const code=String(leg.code||'').toUpperCase(),name=leg.operator||leg.policy?.name||code||'Operating airline',key=code+':'+name;
  if(!groups.has(key))groups.set(key,{code,name,legs:[],policy:leg.policy});
  groups.get(key).legs.push([leg.from,leg.to].filter(Boolean).join(' → '));
 }
 return [...groups.values()].map(group=>{
  const entry=CONTACTS[group.code],specific=entry&&(!entry.modes||entry.modes.includes(mode))?entry:null;
  const record=records.find(r=>String(r.airlineCode||'').toUpperCase()===group.code),notes=require('./petServiceEligibility').conditions(record,mode),blocked=require('./petServiceEligibility').restrictions(record,mode);
  const official=safe(group.policy?.official)||safe(record?.petPolicyURL),local=typeof group.policy?.url==='string'&&/^\/airlines\/[a-z0-9%-]+$/i.test(group.policy.url)?group.policy.url:'';
  const url=safe(specific?.url)||official||local||'/contactUs?service=pet-reservation';
  return {code:group.code,name:group.name,legs:group.legs,mode,url,label:specific?.label||(official?'Open airline pet instructions':local?'Review airline details and contact instructions':'Ask PetVoyage to find the correct pet-booking contact'),
   eligibilityNotes:notes,instructions:blocked.length?blocked.map(n=>n.message).join(' '):(specific?.instructions||(mode==='cargo'?'Ask the operating airline to direct you to its live-animal cargo office or approved pet shipper. Request a written route-specific quote, including crate, handling, transfer and destination charges.':'Use the airline pet instructions to reach its reservations team or regional contact page. Ask whether your pet can travel on each flight, how to add it to the booking and what the complete fee will be.')),
   phone:specific?.phone||'',phoneLabel:specific?.phoneLabel||'',source:safe(specific?.source)||safe(specific?.url)||official,
   checkedAt:specific?(specific.checkedAt||checkedAt):'',unavailable:!!specific?.unavailable||blocked.length>0,contactUnverified:!specific&&!official};
 });
}
module.exports={build,safe,CONTACTS};
