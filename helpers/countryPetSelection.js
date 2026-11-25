'use strict';
const {speciesKey}=require('./journeyPlanner');
const slug=value=>String(value||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
function resolve(doc,requested){
 const keys=Object.keys(doc?.regulationsByPetType||{}),value=String(requested||'').trim(),normalized=slug(value);
 const exact=keys.find(key=>slug(key)===normalized);if(exact)return exact;
 if(!normalized || normalized==='all')return keys[0];
 if(['dog','cat','bird','ferret','other','reptile'].includes(normalized))return speciesKey(doc,normalized);
 return undefined;
}
function appliesTo(doc,key,list=[]){
 if(!list.length)return true;
 const species=['dog','cat','ferret','bird','reptile','other'].filter(p=>speciesKey(doc,p)===key);
 return list.map(slug).some(value=>value===slug(key)||species.includes(value));
}
module.exports={resolve,appliesTo};
