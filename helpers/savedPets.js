const mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const collection=()=>mongoose.connection.collection('private_pet_profiles');
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
const round=n=>Math.round(n*1000)/1000;
async function list(owner){return collection().find({owner:String(owner)}).project({owner:0}).sort({name:1}).limit(20).toArray();}
function fields(body){
 const clean=(key,max)=>typeof body[key]==='string'?body[key].trim().slice(0,max):'';
 const name=clean('name',80),species=clean('species',20),unit=clean('weightUnit',5)||'kg',entered=Number(body.weight);
 if(!name||!['dog','cat','bird','ferret','reptile','other'].includes(species)||!['kg','lb'].includes(unit)||!Number.isFinite(entered)||entered<=0)throw Error('Enter a name, species and valid pet weight.');
 const weight=round(unit==='lb'?entered*0.45359237:entered);
 if(weight<=0||weight>300)throw Error('Check the pet weight and selected unit.');
 const dimensionUnit=clean('dimensionUnit',5)||'cm',carrierUnit=clean('carrierWeightUnit',5)||'kg';
 if(!['cm','in'].includes(dimensionUnit)||!['kg','lb'].includes(carrierUnit))throw Error('Choose valid carrier measurement units.');
 const measures={};
 for(const key of ['length','width','height','carrierWeight']){
  if(body[key]===undefined||body[key]===''){measures[key]=null;continue;}
  const value=Number(body[key]);if(!Number.isFinite(value)||value<=0||value>1000)throw Error('Enter positive carrier measurements, or leave unknown measurements blank.');
  measures[key]=round(key==='carrierWeight'?(carrierUnit==='lb'?value*0.45359237:value):(dimensionUnit==='in'?value*2.54:value));
 }
 if(measures.carrierWeight>300)throw Error('Check the empty carrier weight.');
 const carrierType=clean('carrierType',15);if(carrierType&&!['soft','hard','other','unknown'].includes(carrierType))throw Error('Choose a carrier type.');
 const hasCarrier=Object.values(measures).some(v=>v!==null)||(carrierType&&carrierType!=='unknown');
 const carrier=hasCarrier?[carrierType&&carrierType!=='unknown'?carrierType+' carrier':'',...['length','width','height'].map(k=>measures[k]===null?'?':measures[k])].filter(Boolean).join(' / ')+' cm'+(measures.carrierWeight?' / '+measures.carrierWeight+' kg empty':''):'';
 return {name,species,weight,weightUnit:unit,breed:clean('breed',120),carrier,carrierType,carrierMeasurements:measures,dimensionUnit,carrierWeightUnit:carrierUnit,history:clean('history',1200),updatedAt:new Date()};
}
async function save(owner,body){
 if(body.action==='delete'){if(!validId(body.id))throw Error('Choose a saved pet.');const r=await collection().deleteOne({_id:body.id,owner:String(owner)});if(!r.deletedCount)throw Error('That pet was not found in your account.');return null;}
 const data=fields(body);
 if(body.id){if(!validId(body.id))throw Error('Choose a saved pet.');const r=await collection().updateOne({_id:body.id,owner:String(owner)},{$set:data});if(!r.matchedCount)throw Error('That pet was not found in your account.');return body.id;}
 if((await list(owner)).length>=20)throw Error('You can save up to 20 pets.');
 const id=randomUUID();await collection().insertOne({_id:id,owner:String(owner),...data});return id;
}
function select(item,pets){
 item.selectedPets=pets;
 if(item.kind==='hotel'){item.petLines=pets.map(p=>p.name+' | '+p.species+' | '+(p.breed||'Breed not supplied')+' | '+p.weight+' kg');item.petLines.push('The hotel must confirm pet acceptance, room limits and any pet fee.');return;}
 item.petLines=pets.map(p=>p.name+' | '+p.species+' | '+(p.breed||'Breed not supplied')+' | '+p.weight+' kg | Carrier: '+(p.carrier||'Not supplied')+(p.history?' | Recent countries: '+p.history:''));
 item.petLines.push('Saved details do not confirm airline acceptance, space or a pet fee. Confirm every pet with every operating airline.');
}
async function attach(checkoutId,owner,petId){
 if(!validId(checkoutId))throw Error('Return to your saved checkout to choose this pet.');
 const store=require('./travelCheckoutStore');let item;
 try{
  item=await store.claim(checkoutId,owner);if(!item)throw Error('Your checkout is processing. Return to it to choose your pet.');
  if(item.stage!=='review'||item.receipt)throw Error('The pet was saved. This checkout has already started; review it before changing pets.');
  const pets=await list(owner),ids=new Set((item.selectedPets||[]).map(p=>p._id));if(petId)ids.add(petId);else for(const id of [...ids])if(!pets.some(p=>p._id===id))ids.delete(id);
  const selected=pets.filter(p=>ids.has(p._id));if(selected.length>10)throw Error('Choose up to ten pets for this trip.');
  select(item,selected);await store.save(item,true);
 }finally{if(item?._lease)await store.release(item);}
}
module.exports={list,save,fields,select,attach,validId};
