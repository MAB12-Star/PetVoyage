const mongoose=require('mongoose'),{randomUUID}=require('node:crypto');
const collection=()=>mongoose.connection.collection('private_pet_profiles');
async function list(owner){return collection().find({owner:String(owner)}).project({owner:0}).sort({name:1}).limit(20).toArray();}
async function save(owner,body){
  if(body.action==='delete'){if(!/^[a-f0-9-]{36}$/.test(body.id||''))throw Error('Choose a saved pet.');await collection().deleteOne({_id:body.id,owner:String(owner)});return;}
  const clean=(key,max)=>typeof body[key]==='string'?body[key].trim().slice(0,max):'';
  const name=clean('name',80),species=clean('species',20),weight=Number(body.weight);
  if(!name||!['dog','cat','bird','ferret','reptile','other'].includes(species)||!Number.isFinite(weight)||weight<=0||weight>300)throw Error('Enter a name, species and valid weight in kilograms.');
  if((await list(owner)).length>=20)throw Error('You can save up to 20 pets.');
  await collection().insertOne({_id:randomUUID(),owner:String(owner),name,species,weight,breed:clean('breed',120),carrier:clean('carrier',180),history:clean('history',1200),updatedAt:new Date()});
}
module.exports={list,save};
