
const {randomUUID}=require('node:crypto');
const {readFile}=require('node:fs/promises');
const {join}=require('node:path');
const {homedir}=require('node:os');
const offers=new Map();
function keep(req,item){
 const now=Date.now();
 for(const [id,value] of offers)if(value.expires<now)offers.delete(id);
 if(offers.size>=1000)return '';
 const id=randomUUID();
 offers.set(id,{...item,owner:String(req.user._id),expires:now+12*60*1000});
 return id;
}
async function show(req,res,next){
 res.set('Cache-Control','private, no-store');res.set('X-Robots-Tag','noindex, nofollow');
 const item=offers.get(req.params.id);
 if(!item||item.expires<Date.now()||item.owner!==String(req.user._id))return res.status(410).send('This selection has expired. Please search again.');
 let verification=null,error='';
 if(item.kind==='flight'){
  try{
   const key=(await readFile(join(homedir(),'.petvoyage-nuitee-'+item.environment),'utf8')).trim();
   const response=await fetch('https://api.liteapi.travel/v3.0/flights/verify',{method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),
    headers:{'X-API-Key':key,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({offerId:item.offerId})});
   const payload=await response.json();
   if(!response.ok||payload.error)throw Error('This fare could not be rechecked. Return to search for a fresh offer.');
   const data=Array.isArray(payload.data)?payload.data[0]:payload.data;
   const price=data?.journey?.pricing?.display;
   if(price&&Number.isFinite(price.total)&&price.currency===item.currency)verification={amount:price.total,currency:price.currency,changed:price.total!==item.amount};
   else error='Nuitée returned the offer verification without a recognized final price. Payment remains unavailable.';
  }catch(err){error=err.message.includes('fare could')?err.message:'The fare check is unavailable. Please try a fresh search.';}
 }
 try{return res.render('experience/adminTravelCheckout',{title:'Review your selection | PetVoyage',robots:'noindex, nofollow',selection:item,verification,error});}
 catch(err){next(err);}
}
module.exports={keep,show};
