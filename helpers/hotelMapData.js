function price(total,settings={}){
 const valid=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
 if(!Number.isFinite(total)||total<0||!valid(settings.checkin)||!valid(settings.checkout))return null;
 const nights=(Date.parse(settings.checkout)-Date.parse(settings.checkin))/86400000,rooms=Number(settings.rooms);
 if(!Number.isInteger(nights)||nights<1||!Number.isInteger(rooms)||rooms<1)return null;
 return {nightly:total/nights/rooms,nights,rooms};
}
function point(hotel){
 const location=hotel.location||{};
 const rawLat=location.latitude??location.lat,rawLon=location.longitude??location.lng??location.lon;
 if(rawLat===undefined||rawLat===null||rawLat===''||rawLon===undefined||rawLon===null||rawLon==='')return null;
 const lat=Number(rawLat),lon=Number(rawLon);
 return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
}
function build(hotels,currency,example=false,settings={}){
 return (hotels||[]).map((hotel,index)=>{
  const location=point(hotel);if(!location)return null;
  const nightly=price(hotel.rate?.total,settings);
  return {...location,nightly:!!nightly,nights:nightly?.nights,rooms:nightly?.rooms,total:hotel.rate?.total,example:!!example,name:String(hotel.name||'Hotel'),address:String(hotel.address||''),amount:nightly?nightly.nightly:Number.isFinite(hotel.rate?.total)?hotel.rate.total:null,currency,dialog:'property-'+index,number:index+1};
 }).filter(Boolean);
}
function json(data){return JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');}
module.exports={point,build,json,price};
