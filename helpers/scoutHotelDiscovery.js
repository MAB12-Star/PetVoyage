'use strict';
const lookups=require('./travelLookups'),catalog=require('../public/data/destination-airports.json');
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
async function discover(country,city='',env='production'){
 const code=catalog.countryCodes[norm(country)]||Object.keys(catalog.countryNames).find(c=>norm(catalog.countryNames[c])===norm(country));if(!code)throw Error('Choose a supported destination country.');
 const raw=await lookups.get(env,'hotels',{countryCode:code,...(city?{cityName:city}:{}),limit:24},900000);const items=Array.isArray(raw.data)?raw.data:[];const hotels=[];
 for(let i=0;i<items.length;i+=3){const batch=await Promise.all(items.slice(i,i+3).map(async item=>{try{const response=await lookups.get(env,'hotel',{hotelId:item.id},900000);const h=require('./nuiteeHotelProduction').policyFor(item,response.data||{});if(h.prohibited||!h.image)return null;return {id:h.id,allowed:h.allowed,conflict:h.conflict,name:h.name,image:h.image,address:h.address,stars:h.stars,rating:h.rating,status:h.status,dogs:h.dogs,cats:h.cats,policy:h.policy};}catch{return null;}}));hotels.push(...batch.filter(Boolean));}
 return {hotels:hotels.sort((a,b)=>Number(b.allowed&&!b.conflict)-Number(a.allowed&&!a.conflict)).slice(0,4),country,city,notice:'Actual hotel properties and photos from the provider. Pet acceptance can be conditional; confirm species, size and fees with the hotel. Enter stay dates to check rooms and prices.'};
}
async function handle(req,res){res.set('Cache-Control','private, no-store');try{if(!require('./bookingWorkspace').sameSite(req))return res.sendStatus(403);const country=typeof req.query.country==='string'?req.query.country.trim().slice(0,100):'',city=typeof req.query.city==='string'?req.query.city.trim().slice(0,100):'';return res.json(await discover(country,city));}catch(error){return res.status(503).json({error:error.message||'Hotel properties could not load. Retry or open Hotels.'});}}
module.exports={discover,handle};
