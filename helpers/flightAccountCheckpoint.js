'use strict';
const pathFor=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id)?'/travel-checkout/'+id:'';
function returnTo(req){const saved=req.session?.bookingAccountReturn;if(!saved||!Number.isFinite(saved.at)||Date.now()-saved.at>1800000||saved.at>Date.now()+60000)return '';return /^\/travel-checkout\/[a-f0-9-]{36}$/i.test(saved.path||'')?saved.path:'';}
function capture(req,_res,next){req.bookingReturnTo=returnTo(req);next();}
function account(req,res,next){
 res.set('Cache-Control','private, no-store');
 if(req.user)return next();
 const target=pathFor(req.params.id);if(!target||!req.session)return res.sendStatus(401);
 req.session.bookingAccountReturn={path:target,at:Date.now()};req.session.currentPage=target;req.session.redirectUrl=target;
 return res.redirect(303,'/auth/login');
}
function clear(req){if(req.session)delete req.session.bookingAccountReturn;}
async function pets(item,list=require('./savedPets').list){
 if(item.kind!=='flight'||item.rehearsalId)return;
 const selected=item.selectedPets||[];
 if(!selected.length)throw Error('Select at least one saved pet for this trip before continuing. Add a pet profile if needed, then review its rules and estimate.');
 const saved=await list(item.owner);
 for(const pet of selected){
  const current=saved.find(p=>p._id===pet._id);
  if(!current||!current.name||!['dog','cat','bird','ferret','reptile','other'].includes(current.species)||!Number.isFinite(current.weight)||current.weight<=0)throw Error('A selected pet profile is incomplete or unavailable. Return to Review & details and choose a complete pet profile.');
  for(const key of ['species','weight','breed','carrier','history','carrierMeasurements'])if(JSON.stringify(current[key])!==JSON.stringify(pet[key]))throw Error('A pet profile changed. Return to Review & details and save your pets again to refresh their rules and estimate.');
 }
}
module.exports={account,capture,returnTo,clear,pets,pathFor};
