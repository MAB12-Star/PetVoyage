'use strict';
const {randomUUID}=require('node:crypto'),mongoose=require('mongoose');
const offers=()=>mongoose.connection.collection('public_travel_selections');
async function create(selection){
 if(selection.environment!=='production'||!await require('./customerTravelAccess').enabled(selection.kind))throw Error('Customer booking is not available yet.');
 const id=randomUUID(),owner='public-offer',expiresAt=new Date(Date.now()+20*60000),store=require('./travelCheckoutStore');
 const item={...selection,id,owner,createdAt:new Date().toISOString()};
 await offers().insertOne({_id:id,owner,environment:'production',kind:item.kind,payload:await store.encrypt(item),expiresAt});return id;
}
async function claim(req,id){
 if(!req.user)return null;
 const doc=await offers().findOne({_id:id,expiresAt:{$gt:new Date()}});if(!doc)return null;
 const store=require('./travelCheckoutStore'),selection=await store.decrypt(doc);
 if(!await require('./customerTravelAccess').enabled(selection.kind))return null;
 const {id:old,owner,createdAt,...fields}=selection;
 // The shared offer contains no customer data; each account gets its own checkout.
 return store.create(req,fields);
}
module.exports={create,claim};
