'use strict';
// Refresh provider state only; never cancel, rebook or collect/refund money here.
function due(item, now=Date.now()) {
 return !!item?.receipt?.id && !item.rehearsalId && ['flight','hotel'].includes(item.kind) && ['sandbox','production'].includes(item.environment) && now-Date.parse(item.providerStatusAttemptAt||0)>60000;
}
function create(deps={}) {
 const store=deps.store||require('./travelCheckoutStore');
 const reconcile=deps.reconcile||(item=>require('./productionTravelCheckout').reconcile(item));
 async function refresh(original) {
  if(!due(original))return original;
  const item=await store.claim(original.id,original.owner); if(!item)return original;
  try {
   if(!due(item))return item;
   item.providerStatusAttemptAt=new Date().toISOString();
   try {
    if(await reconcile(item)){item.providerStatusCheckedAt=new Date().toISOString();delete item.providerStatusError;await store.save(item);await store.recordBooking(item);}
   } catch { item.providerStatusError=true; }
   await store.save(item); return item;
  } finally {await store.release(item);}
 }
 async function batch(items) {
  const selected=items.filter(item=>due(item)).sort((a,b)=>Date.parse(a.providerStatusAttemptAt||0)-Date.parse(b.providerStatusAttemptAt||0)).slice(0,5);
  const refreshed=new Map(await Promise.all(selected.map(async item=>[item.id,await refresh(item).catch(()=>item)])));
  return items.map(item=>refreshed.get(item.id)||item);
 }
 return {refresh,batch};
}
module.exports={due,create};
