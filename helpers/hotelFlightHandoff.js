'use strict';
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
function build(item){
 if(item.kind!=='hotel'||!/^(CONFIRMED|BOOKED|SUCCESS|COMPLETED)$/i.test(item.receipt?.status||'')||['cancelled','pending','uncertain'].includes(item.cancellation?.state))return null;
 const stay=item.hotelSettings||{},query=new URLSearchParams({tripType:'roundtrip',currency:['USD','CAD','EUR','GBP','MXN'].includes(item.currency)?item.currency:'USD'});
 let destination=typeof stay.destination==='string'?stay.destination:'';
 if(!destination&&typeof item.hotelSearchUrl==='string'&&item.hotelSearchUrl.startsWith('/hotels?'))destination=new URL(item.hotelSearchUrl,'https://www.petvoyage.ai').searchParams.get('destination')||'';
 destination=destination.replace(/[<>\r\n]/g,' ').trim().slice(0,220);if(destination)query.set('toText',destination);
 if(validDate(stay.checkin)&&validDate(stay.checkout)&&stay.checkout>stay.checkin){query.set('depart',stay.checkin);query.set('returnDate',stay.checkout);}
 const rooms=Number(stay.rooms),perRoom=Number(stay.adults),adults=rooms*perRoom;
 if(Number.isInteger(adults)&&adults>=1&&adults<=9)query.set('adults',String(adults));
 const species=[...new Set((item.selectedPets||[]).map(p=>p.species))];if(species.length===1)query.set('pet',['dog','cat','bird'].includes(species[0])?species[0]:'other');else if(species.length===2&&species.includes('dog')&&species.includes('cat'))query.set('pet','dog-and-cat');else if(species.length)query.set('pet','other');
 if(item.environment==='sandbox')query.set('environment','sandbox');
 return {destination,href:'/flights/searchFlights?'+query.toString(),group:adults>9,dates:query.has('depart')};
}
module.exports={build};
