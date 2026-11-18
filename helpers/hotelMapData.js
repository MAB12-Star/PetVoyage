function point(hotel){
 const location=hotel.location||{};
 const rawLat=location.latitude??location.lat,rawLon=location.longitude??location.lng??location.lon;
 if(rawLat===undefined||rawLat===null||rawLat===''||rawLon===undefined||rawLon===null||rawLon==='')return null;
 const lat=Number(rawLat),lon=Number(rawLon);
 return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
}
function build(hotels,currency,example=false){
 return (hotels||[]).map((hotel,index)=>{
  const location=point(hotel);if(!location)return null;
  return {...location,example:!!example,name:String(hotel.name||'Hotel'),address:String(hotel.address||''),amount:Number.isFinite(hotel.rate?.total)?hotel.rate.total:null,currency,dialog:'property-'+index,number:index+1};
 }).filter(Boolean);
}
function json(data){return JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');}
module.exports={point,build,json};
