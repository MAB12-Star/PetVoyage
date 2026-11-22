'use strict';
const {readFile}=require('node:fs/promises'),{join}=require('node:path'),{homedir}=require('node:os');
async function enabled(kind){
 if(!['flight','hotel'].includes(kind))return false;
 try{const flags=JSON.parse(await readFile(join(homedir(),'.petvoyage-customer-booking-enabled'),'utf8'));return flags[kind]===true&&flags.launchVerified===true&&!!await require('./tripEmail').configuration();}catch{return false;}
}
async function account(req,res,next){
 if(req.user?.role==='admin')return next();
 if(!req.user)return res.redirect(303,'/auth/login');
 // Customers retain access to their saved bookings and cancellations even if new sales are paused.
 req.customerTravelEnabled=true;return next();
}
async function browse(req,res,next){
 if(req.user?.role==='admin')return next();
 if(!await enabled((req.path==='/hotels'||req.path.startsWith('/hotel-reviews/')||req.params?.kind==='hotel')?'hotel':'flight'))return res.status(503).send('Online booking is being prepared. Please contact admin@petvoyage.ai for help.');
 req.customerTravelBrowsing=true;req.query.environment='production';return next();
}
function searchBudget(req){
 if(req.user?.role==='admin')return true;
 if(!req.session)return false;
 let bucket=req.session.travelSearchBudget;
 if(!bucket||bucket.until<Date.now())bucket=req.session.travelSearchBudget={until:Date.now()+600000,count:0};
 return ++bucket.count<=12;
}
async function navigation(_req,res,next){res.locals.customerHotelsEnabled=await enabled('hotel');next();}
module.exports={enabled,account,browse,searchBudget,navigation};
